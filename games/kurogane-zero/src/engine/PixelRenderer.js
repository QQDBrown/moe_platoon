import * as THREE from 'three';

const POST_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Ultra-fast performance-tuned pixelated post-shader:
// 5-tap cross bloom (vs 13-tap), crisp 4-tap depth outlines, lightweight Bayer dither!
const POST_FRAGMENT = /* glsl */ `
  precision mediump float;

  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;
  uniform float uTime;
  uniform float uDamageFlash;
  uniform float uOverdrive;
  uniform float uHitFlash;
  uniform float uWarpFlash;

  varying vec2 vUv;

  float linearizeDepth(float depth) {
    float z = depth * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  // Fast bitwise-free 2x2 / 4x4 ordered dither approximation
  float fastDither(vec2 p) {
    vec2 m = mod(floor(p), 2.0);
    return (m.x * 0.5 + m.y * 0.25 + mod(m.x + m.y, 2.0) * 0.25) - 0.375;
  }

  vec3 bloomTap(vec3 c) {
    float lum = max(c.r, max(c.g, c.b));
    return c * smoothstep(0.68, 0.98, lum);
  }

  void main() {
    vec2 pixelCoord = floor(vUv * uResolution);
    vec2 uv = (pixelCoord + 0.5) / uResolution;
    vec2 texel = 1.0 / uResolution;

    vec3 col = texture2D(tDiffuse, uv).rgb;
    if (uHitFlash > 0.05 || uDamageFlash > 0.05) {
      float ch = (uHitFlash * 0.8 + uDamageFlash * 1.4) * texel.x;
      col.r = texture2D(tDiffuse, uv + vec2(ch, 0.0)).r;
      col.b = texture2D(tDiffuse, uv - vec2(ch, 0.0)).b;
    }

    // Fast 4-neighbor cross neon bloom
    vec3 glow =
      bloomTap(texture2D(tDiffuse, uv + vec2( texel.x, 0.0)).rgb) +
      bloomTap(texture2D(tDiffuse, uv + vec2(-texel.x, 0.0)).rgb) +
      bloomTap(texture2D(tDiffuse, uv + vec2(0.0,  texel.y)).rgb) +
      bloomTap(texture2D(tDiffuse, uv + vec2(0.0, -texel.y)).rgb);

    // Crisp foreground depth silhouette ink outline
    float dC = linearizeDepth(texture2D(tDepth, uv).r);
    float dMax = max(
      max(linearizeDepth(texture2D(tDepth, uv + vec2(texel.x, 0.0)).r),
          linearizeDepth(texture2D(tDepth, uv - vec2(texel.x, 0.0)).r)),
      max(linearizeDepth(texture2D(tDepth, uv + vec2(0.0, texel.y)).r),
          linearizeDepth(texture2D(tDepth, uv - vec2(0.0, texel.y)).r))
    );
    float edgeDiff = dMax - dC;
    float thresh = max(0.55, dC * 0.045);
    float outline = smoothstep(thresh, thresh * 2.0, edgeDiff)
      * (1.0 - smoothstep(0.75, 0.98, max(col.r, max(col.g, col.b))))
      * (1.0 - smoothstep(58.0, 115.0, dC)) * 0.58;

    col = mix(col, vec3(0.02, 0.025, 0.05), outline);
    col += glow * (0.17 + uOverdrive * 0.07);

    // Fast gamma encode (linear render target -> crisp sRGB) + retro quantization
    col = sqrt(clamp(col * 1.12, 0.0, 1.0));
    float dither = fastDither(pixelCoord) / 28.0;
    col = floor((col + dither) * 28.0 + 0.5) / 28.0;

    // Subtle edge effects
    vec2 c = vUv * 2.0 - 1.0;
    float rad = dot(c, c);
    col *= 1.0 - rad * 0.13;

    if (uOverdrive > 0.01) {
      col += vec3(0.28, 0.08, 0.2) * smoothstep(0.45, 1.35, rad) * uOverdrive;
    }
    if (uDamageFlash > 0.01) {
      col = mix(col, vec3(1.0, 0.12, 0.2), clamp(smoothstep(0.2, 1.25, rad) * uDamageFlash * 0.68, 0.0, 0.68));
    }
    if (uWarpFlash > 0.01) {
      col = mix(col, vec3(1.0, 0.98, 0.9), clamp(uWarpFlash, 0.0, 0.92));
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export const PIXEL_PRESETS = [
  { label: 'PERF (180p)', height: 180 },
  { label: 'CHUNK (216p)', height: 216 },
  { label: 'CRISP (270p)', height: 270 },
  { label: 'HD-PX (360p)', height: 360 },
];

export class PixelRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.presetIndex = 2; // Default CRISP (270p) — ultra-fast at 480x270!

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Dynamic shadow map disabled for ~2x GPU performance — replaced by crisp instanced ground blob shadows!
    this.renderer.shadowMap.enabled = false;

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postUniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(480, 270) },
      uNear: { value: 0.5 },
      uFar: { value: 110.0 },
      uTime: { value: 0 },
      uDamageFlash: { value: 0 },
      uOverdrive: { value: 0 },
      uHitFlash: { value: 0 },
      uWarpFlash: { value: 0 },
    };

    const quadMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERTEX,
      fragmentShader: POST_FRAGMENT,
      uniforms: this.postUniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat));

    this.renderTarget = null;
    this.pixelWidth = 480;
    this.pixelHeight = 270;

    this.resize(window.innerWidth, window.innerHeight);
  }

  setPreset(index) {
    this.presetIndex = ((index % PIXEL_PRESETS.length) + PIXEL_PRESETS.length) % PIXEL_PRESETS.length;
    this.resize(window.innerWidth, window.innerHeight);
    return PIXEL_PRESETS[this.presetIndex];
  }

  getPreset() {
    return PIXEL_PRESETS[this.presetIndex];
  }

  resize(viewWidth, viewHeight) {
    const w = Math.max(240, viewWidth);
    const h = Math.max(200, viewHeight);
    const aspect = w / h;

    const presetH = PIXEL_PRESETS[this.presetIndex].height;
    let targetW;
    let targetH;
    if (aspect < 0.85) {
      // Portrait mobile phones: keep pixels 100% square without squishing horizontal FOV!
      targetW = Math.max(168, Math.round(presetH * 0.78));
      targetH = Math.max(200, Math.round(targetW / aspect));
    } else {
      targetH = presetH;
      targetW = Math.max(160, Math.round(targetH * aspect));
    }

    this.pixelWidth = targetW;
    this.pixelHeight = targetH;

    this.renderer.setSize(targetW, targetH, false);

    if (this.renderTarget) {
      if (this.renderTarget.depthTexture) this.renderTarget.depthTexture.dispose();
      this.renderTarget.dispose();
    }

    const depthTexture = new THREE.DepthTexture(targetW, targetH);
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;

    // Standard 8-bit RGBA render target: maximum GPU speed & zero half-float bandwidth overhead!
    this.renderTarget = new THREE.WebGLRenderTarget(targetW, targetH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture,
    });

    this.postUniforms.tDiffuse.value = this.renderTarget.texture;
    this.postUniforms.tDepth.value = depthTexture;
    this.postUniforms.uResolution.value.set(targetW, targetH);

    return aspect;
  }

  render(scene, camera, effects) {
    this.postUniforms.uNear.value = camera.near;
    this.postUniforms.uFar.value = camera.far;
    this.postUniforms.uTime.value = effects.time || 0;
    this.postUniforms.uDamageFlash.value = effects.damageFlash || 0;
    this.postUniforms.uOverdrive.value = effects.overdrive || 0;
    this.postUniforms.uHitFlash.value = effects.hitFlash || 0;
    this.postUniforms.uWarpFlash.value = effects.warpFlash || 0;

    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(scene, camera);

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }
}
