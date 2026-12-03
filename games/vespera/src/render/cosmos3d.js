import * as THREE from '../../lib/three.module.min.js';
import { EPOCHS } from '../data/epochs.js';
import { DISTRICTS } from '../data/districts.js';

const CAMERA_PRESETS = {
  prelude: { theta: 0.56, phi: 1.24, radius: 31.0, target: [-6.8, -0.2, 3.8], fov: 40 },
  grand:   { theta: 0.54, phi: 1.23, radius: 30.5, target: [-0.8, -0.4, 0.2], fov: 42 },
  ring:    { theta: 0.24, phi: 1.44, radius: 12.2, target: [1.4, 1.8, 2.6], fov: 44 },
  prow:    { theta: 2.86, phi: 1.34, radius: 17.5, target: [0.0, 0.2, 5.2], fov: 48 },
  wide:    { theta: 0.42, phi: 1.18, radius: 42.0, target: [2.4, -1.0, -2.2], fov: 38 },
};

function createRadialGlowTexture(innerRgba, midRgba, outerRgba = 'rgba(0,0,0,0)') {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, innerRgba);
  g.addColorStop(0.28, midRgba);
  g.addColorStop(0.7, 'rgba(0,0,0,0.06)');
  g.addColorStop(1.0, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCityStripTexture(accentHex, seedOffset = 0) {
  const w = 512;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural band seams
  ctx.strokeStyle = 'rgba(215, 200, 175, 0.10)';
  ctx.lineWidth = 1;
  for (let y = 16; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  let s = 1337 + seedOffset * 919;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const col = new THREE.Color(accentHex);
  const warmGold = new THREE.Color(0xf6cf88);
  const bone = new THREE.Color(0xfff4df);

  // Illuminated avenue ribbons
  for (let lane = 0; lane < 4; lane++) {
    const y = 22 + lane * 26;
    ctx.fillStyle = `rgba(${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}, 0.14)`;
    ctx.fillRect(0, y, w, 4);
  }

  // Dense miniature city windows / terraced plazas
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(rand() * (w - 8));
    const y = 12 + Math.floor(rand() * (h - 24));
    const bw = 2 + Math.floor(rand() * 12);
    const bh = 1.5 + rand() * 3.5;
    const mix = rand();
    const chosen = mix < 0.45 ? warmGold : mix < 0.82 ? col : bone;
    const alpha = 0.25 + rand() * 0.72;
    ctx.fillStyle = `rgba(${Math.round(chosen.r * 255)}, ${Math.round(chosen.g * 255)}, ${Math.round(chosen.b * 255)}, ${alpha.toFixed(2)})`;
    ctx.fillRect(x, y, bw, bh);
  }

  // Prominent civic beacon arches
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rand() * (w - 20));
    const y = 26 + Math.floor(rand() * (h - 52));
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 10);
    grad.addColorStop(0, 'rgba(255, 240, 205, 0.92)');
    grad.addColorStop(0.5, `rgba(${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(col.b * 255)}, 0.35)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CosmosRenderer {
  constructor(container) {
    this.container = container;
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    // Scene & Renderer
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05060a);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1200);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Smooth cinematic orbital camera state
    this.camPresetName = 'prelude';
    this.camTargetState = { ...CAMERA_PRESETS.prelude };
    this.camCurrent = {
      theta: CAMERA_PRESETS.prelude.theta,
      phi: CAMERA_PRESETS.prelude.phi,
      radius: CAMERA_PRESETS.prelude.radius,
      tx: CAMERA_PRESETS.prelude.target[0],
      ty: CAMERA_PRESETS.prelude.target[1],
      tz: CAMERA_PRESETS.prelude.target[2],
      fov: CAMERA_PRESETS.prelude.fov,
    };
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.userInteractedAt = -100;
    this.isPrelude = true;

    // Visual transition & effect state
    this.currentEpochId = EPOCHS[0].id;
    this.targetVisuals = EPOCHS[0].visuals;
    this.vigilDim = 0; // 0..1 smooth dim for moments of silence
    this.vigilTimer = 0;
    this.epochPulse = 0;
    this.selectedDistrictId = null;

    // Dynamic visual targets smoothed per frame
    this.smoothState = {
      bgColor: new THREE.Color(EPOCHS[0].visuals.bgHex),
      nebulaA: new THREE.Vector3(...EPOCHS[0].visuals.nebulaA),
      nebulaB: new THREE.Vector3(...EPOCHS[0].visuals.nebulaB),
      nebulaIntensity: EPOCHS[0].visuals.nebulaIntensity,
      keyColor: new THREE.Color(EPOCHS[0].visuals.keyColor),
      keyIntensity: EPOCHS[0].visuals.keyIntensity,
      keyPos: new THREE.Vector3(...EPOCHS[0].visuals.keyPos),
      rimColor: new THREE.Color(EPOCHS[0].visuals.rimColor),
      rimIntensity: EPOCHS[0].visuals.rimIntensity,
      ambientColor: new THREE.Color(EPOCHS[0].visuals.ambientColor),
      ambientIntensity: EPOCHS[0].visuals.ambientIntensity,
      plumeIntensity: 0.72,
      radiatorHeat: 0.56,
      dustSpeed: 1.0,
    };

    // Scene builders
    this._setupLighting();
    this._buildSkyDome();
    this._buildStarfield();
    this._buildCosmicDust();
    this._buildEpochLandmarks();
    this._buildArkVespera();
    this._setupProbesAndDrones();
    this._bindInput();

    this.setEpoch(EPOCHS[0], true);
  }

  _setupLighting() {
    this.ambientLight = new THREE.AmbientLight(0x262d3d, 0.72);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0x9ab4d6, 0x161214, 0.45);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xf6d5a3, 2.8);
    this.keyLight.position.set(-32, 16, -24);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x6488b4, 1.15);
    this.rimLight.position.set(24, -14, 28);
    this.scene.add(this.rimLight);

    // Subtle warm point light emanating from the illuminated inner ring onto the central spine
    this.ringGlowLight = new THREE.PointLight(0xffcf88, 2.4, 24, 1.6);
    this.ringGlowLight.position.set(0, 0, 2.4);
    this.scene.add(this.ringGlowLight);

    // Pulsing sapphire flash light used in Pulsar Meridian epoch
    this.pulsarLight = new THREE.DirectionalLight(0x88c4ff, 0.0);
    this.pulsarLight.position.set(-70, 26, -120);
    this.scene.add(this.pulsarLight);
  }

  _buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(520, 48, 32);
    this.skyUniforms = {
      uTime: { value: 0 },
      uBgColor: { value: new THREE.Color(0x05060a) },
      uNebulaA: { value: new THREE.Vector3(0.32, 0.22, 0.11) },
      uNebulaB: { value: new THREE.Vector3(0.09, 0.14, 0.24) },
      uNebulaIntensity: { value: 0.58 },
      uEpochPulse: { value: 0.0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform float uTime;
        uniform vec3 uBgColor;
        uniform vec3 uNebulaA;
        uniform vec3 uNebulaB;
        uniform float uNebulaIntensity;
        uniform float uEpochPulse;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.04 + vec3(1.7, 9.2, 4.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);

          // Tilted galactic equator
          float galY = d.y * 0.82 + d.x * 0.42 - d.z * 0.38;
          float band = exp(-abs(galY) * 3.8);
          float coreGlow = exp(-length(d - normalize(vec3(0.35, -0.1, -0.92))) * 2.1);

          vec3 p = d * 3.4 + vec3(0.0, 0.0, uTime * 0.004);
          float n1 = fbm(p);
          float n2 = fbm(p * 2.1 - vec3(n1 * 1.4));
          float wisps = smoothstep(0.32, 0.85, n2) * (band * 0.95 + 0.22);
          float dustLane = smoothstep(0.45, 0.72, fbm(d * 6.5 + vec3(2.0))) * band * 0.65;

          vec3 col = uBgColor;
          vec3 neb = mix(uNebulaB, uNebulaA, smoothstep(0.22, 0.78, n1));
          col += neb * wisps * uNebulaIntensity * 0.96;
          col += uNebulaA * coreGlow * uNebulaIntensity * 0.44;
          col += mix(uNebulaB, uNebulaA, 0.45) * band * uNebulaIntensity * 0.16;
          col *= (1.0 - dustLane * 0.48);

          // Subtle horizon veil during Epoch transit
          col += (uNebulaA + vec3(0.22, 0.16, 0.10)) * uEpochPulse * 0.28 * (0.4 + band);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);
  }

  _buildStarfield() {
    const count = 4200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color(0xfff5e4), // warm white
      new THREE.Color(0xcadfff), // blue-white
      new THREE.Color(0xf7d29b), // pale gold
      new THREE.Color(0x9fc0f0), // sapphire
      new THREE.Color(0xf0b284), // soft amber
    ];

    let seed = 42019;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      // Bias ~40% toward galactic plane for realistic majesty
      const inBand = rand() < 0.42;
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      let phi = Math.acos(2 * v - 1);
      if (inBand) {
        phi = Math.PI * 0.5 + (rand() - 0.5) * 0.46;
      }
      const r = 210 + rand() * 240;

      // Tilt galactic band slightly
      let x = r * Math.sin(phi) * Math.cos(theta);
      let y = r * Math.cos(phi);
      let z = r * Math.sin(phi) * Math.sin(theta);

      if (inBand) {
        const tilt = 0.48;
        const ny = y * Math.cos(tilt) - x * Math.sin(tilt);
        const nx = y * Math.sin(tilt) + x * Math.cos(tilt);
        x = nx;
        y = ny;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const c = palette[Math.floor(rand() * palette.length)];
      const lum = 0.45 + Math.pow(rand(), 1.8) * 0.55;
      colors[i * 3] = c.r * lum;
      colors[i * 3 + 1] = c.g * lum;
      colors[i * 3 + 2] = c.b * lum;

      sizes[i] = 0.9 + Math.pow(rand(), 3.6) * 4.4;
      phases[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uStarDim: { value: 1.0 },
    };

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: this.starUniforms,
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uPixelRatio;

        void main() {
          vColor = color;
          vTwinkle = 0.80 + 0.20 * sin(uTime * 1.15 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (280.0 / max(-mv.z, 1.0)), 1.0, 8.5);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uStarDim;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float core = exp(-d * d * 20.0);
          float halo = exp(-d * 4.4) * 0.48;
          float alpha = (core + halo) * vTwinkle * uStarDim;
          gl_FragColor = vec4(vColor * (1.28 + core * 0.85), alpha);
        }
      `,
    });

    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  _buildCosmicDust() {
    const count = 480;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
      speeds[i] = 0.4 + Math.random() * 1.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustSpeeds = speeds;
    this.dustGeo = geo;

    const glowTex = createRadialGlowTexture(
      'rgba(255,248,232,0.95)',
      'rgba(230,200,150,0.28)'
    );

    this.dustMat = new THREE.PointsMaterial({
      color: 0xe6c896,
      size: 0.34,
      map: glowTex,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.dustPoints = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dustPoints);
  }

  _buildEpochLandmarks() {
    this.landmarkRoot = new THREE.Group();
    this.scene.add(this.landmarkRoot);
    this.landmarks = {};

    const sharedGlowTex = createRadialGlowTexture(
      'rgba(255,255,255,1.0)',
      'rgba(255,220,170,0.34)'
    );

    // 1. RECEDING STAR (Epoch I: Solar Wake)
    {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 32, 32),
        new THREE.MeshBasicMaterial({ color: 0xfff0cf })
      );
      g.add(core);

      const halo1 = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: 0xffd284,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo1.scale.set(56, 56, 1);
      g.add(halo1);

      const halo2 = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: 0xb87638,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo2.scale.set(145, 48, 1);
      g.add(halo2);

      g.position.set(-48, 8, -148);
      this.landmarks['receding-star'] = g;
      this.landmarkRoot.add(g);
    }

    // 2. RED SUPERGIANT (Epoch II: The Cinder Giant)
    {
      const g = new THREE.Group();
      this.redGiantUniforms = {
        uTime: { value: 0 },
      };
      const starMat = new THREE.ShaderMaterial({
        uniforms: this.redGiantUniforms,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vWorldPos;
          varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vPos;
          uniform float uTime;

          float hash(vec3 p) {
            p = fract(p * 0.3183099 + 0.1);
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float noise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x),
                  mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
              mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
                  mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
          }
          float fbm(vec3 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * noise(p); p *= 2.05; a *= 0.5;
            }
            return v;
          }

          void main() {
            float n = fbm(vPos * 4.8 + vec3(uTime * 0.06, -uTime * 0.04, 0.0));
            float n2 = fbm(vPos * 10.0 - vec3(n * 1.4, uTime * 0.08, 0.0));
            float heat = clamp(n * 0.65 + n2 * 0.55, 0.0, 1.0);

            vec3 darkCrust = vec3(0.32, 0.05, 0.03);
            vec3 magma = vec3(0.95, 0.28, 0.10);
            vec3 bright = vec3(1.0, 0.78, 0.42);
            vec3 col = mix(darkCrust, magma, smoothstep(0.18, 0.65, heat));
            col = mix(col, bright, smoothstep(0.62, 0.94, heat));

            float limb = 1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0);
            col += vec3(1.0, 0.45, 0.16) * pow(limb, 2.2) * 1.25;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(56, 48, 48), starMat);
      g.add(sphere);

      const corona = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: 0xff5a28,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      corona.scale.set(205, 205, 1);
      g.add(corona);

      g.position.set(-28, -94, -152);
      this.landmarks['red-giant'] = g;
      this.landmarkRoot.add(g);
    }

    // 3. RINGED ICE GIANT + SHARDS (Epoch III: The Glass Graveyard)
    {
      const g = new THREE.Group();
      const planetMat = new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vPos;
          void main() {
            vec3 lightDir = normalize(vec3(-0.6, 0.55, 0.55));
            float ndl = max(dot(normalize(vNormal), lightDir), 0.0);
            float bands = 0.5 + 0.5 * sin(vPos.y * 18.0 + sin(vPos.x * 5.0) * 0.6);
            vec3 base = mix(vec3(0.24, 0.39, 0.50), vec3(0.58, 0.74, 0.84), bands);
            vec3 col = base * (0.06 + ndl * 0.95);
            float fresnel = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 3.0);
            col += vec3(0.55, 0.82, 0.98) * fresnel * (0.25 + ndl * 0.8);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      const planet = new THREE.Mesh(new THREE.SphereGeometry(34, 48, 48), planetMat);
      g.add(planet);

      const ringGeo = new THREE.RingGeometry(44, 88, 96);
      const ringMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vPos;
          void main() {
            float r = length(vPos.xy);
            float t = clamp((r - 44.0) / 44.0, 0.0, 1.0);
            float bands = 0.5 + 0.5 * sin(t * 42.0) * cos(t * 17.0);
            float gap = smoothstep(0.03, 0.06, abs(t - 0.56));
            float fade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.86, 1.0, t));
            vec3 col = mix(vec3(0.58, 0.74, 0.84), vec3(0.88, 0.94, 0.98), bands);
            float alpha = (0.18 + bands * 0.38) * gap * fade;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.41;
      ring.rotation.y = 0.28;
      g.add(ring);

      // Slow-tumbling distant crystalline monolith shards
      const shardGeo = new THREE.OctahedronGeometry(1.1, 0);
      const shardMat = new THREE.MeshStandardMaterial({
        color: 0xaad4ec,
        roughness: 0.25,
        metalness: 0.4,
        emissive: 0x162b3a,
      });
      this.iceShards = [];
      for (let i = 0; i < 18; i++) {
        const m = new THREE.Mesh(shardGeo, shardMat);
        const a = (i / 18) * Math.PI * 2;
        const rad = 54 + (i % 4) * 14;
        m.position.set(Math.cos(a) * rad, (Math.sin(i * 3.1) - 0.2) * 18, Math.sin(a) * rad * 0.5);
        m.scale.set(0.7 + (i % 3) * 0.6, 1.4 + (i % 2) * 1.1, 0.6 + (i % 4) * 0.3);
        g.add(m);
        this.iceShards.push(m);
      }

      g.position.set(-108, -16, -118);
      this.landmarks['ringed-ice-giant'] = g;
      this.landmarkRoot.add(g);
    }

    // 4. NEBULA NURSERY (Epoch IV: The Veil of Cassiopeia)
    {
      const g = new THREE.Group();
      const tealGlow = createRadialGlowTexture('rgba(140,248,236,0.9)', 'rgba(34,132,140,0.34)');
      const goldGlow = createRadialGlowTexture('rgba(255,228,168,0.9)', 'rgba(186,120,46,0.34)');

      const clouds = [
        { pos: [0, 0, 0], scale: [145, 92, 1], tex: tealGlow, op: 0.62 },
        { pos: [34, 18, -10], scale: [110, 76, 1], tex: goldGlow, op: 0.56 },
        { pos: [-42, -16, 8], scale: [120, 64, 1], tex: tealGlow, op: 0.45 },
        { pos: [14, -22, 4], scale: [95, 58, 1], tex: goldGlow, op: 0.40 },
      ];
      clouds.forEach((cfg) => {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: cfg.tex,
            transparent: true,
            opacity: cfg.op,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sp.position.set(...cfg.pos);
        sp.scale.set(...cfg.scale);
        g.add(sp);
      });

      // Newborn protostar cluster within the veil
      for (let i = 0; i < 7; i++) {
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: sharedGlowTex,
            color: i % 2 === 0 ? 0xc2fff8 : 0xffe4aa,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const angle = i * 1.1;
        const dist = i === 0 ? 0 : 8 + i * 4.5;
        s.position.set(Math.cos(angle) * dist, Math.sin(angle * 1.4) * dist * 0.6, 5);
        const sc = i === 0 ? 20 : 7 + (i % 3) * 3;
        s.scale.set(sc, sc, 1);
        g.add(s);
      }

      g.position.set(-34, -12, -150);
      this.landmarks['nebula-nursery'] = g;
      this.landmarkRoot.add(g);
    }

    // 5. PULSAR LIGHTHOUSE (Epoch V: The Pulsar Meridian)
    {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xe6f4ff })
      );
      g.add(core);

      const coreHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: 0x7cb8ff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      coreHalo.scale.set(44, 44, 1);
      g.add(coreHalo);

      // Tilted glowing accretion disk
      const disk = new THREE.Mesh(
        new THREE.RingGeometry(5.5, 24, 64),
        new THREE.MeshBasicMaterial({
          color: 0x5c96ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      disk.rotation.x = Math.PI * 0.44;
      g.add(disk);

      // Rotating twin relativistic lighthouse beams
      this.pulsarRotor = new THREE.Group();
      const beamGeo = new THREE.ConeGeometry(16, 175, 24, 1, true);
      const beamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          void main() {
            float fade = pow(vUv.y, 1.45) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
            vec3 col = mix(vec3(0.32, 0.56, 1.0), vec3(0.88, 0.96, 1.0), vUv.y);
            gl_FragColor = vec4(col, fade * 0.34);
          }
        `,
      });
      const beamTop = new THREE.Mesh(beamGeo, beamMat);
      beamTop.position.y = 87.5;
      beamTop.rotation.x = Math.PI;
      this.pulsarRotor.add(beamTop);

      const beamBot = new THREE.Mesh(beamGeo, beamMat);
      beamBot.position.y = -87.5;
      this.pulsarRotor.add(beamBot);

      this.pulsarRotor.rotation.z = 0.52;
      g.add(this.pulsarRotor);

      g.position.set(-112, -10, -116);
      this.landmarks['pulsar'] = g;
      this.landmarkRoot.add(g);
    }

    // 6. VOID ABYSS — Distant edge-on spiral galaxy (Epoch VI: The Great Stillness)
    {
      const g = new THREE.Group();
      const silverGlow = createRadialGlowTexture('rgba(225,232,248,0.8)', 'rgba(92,106,138,0.20)');
      const band = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: silverGlow,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      band.scale.set(135, 14, 1);
      band.material.rotation = 0.24;
      g.add(band);

      const nucleus = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: 0xdbe3f5,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      nucleus.scale.set(22, 12, 1);
      g.add(nucleus);

      g.position.set(-38, -8, -185);
      this.landmarks['void-abyss'] = g;
      this.landmarkRoot.add(g);
    }

    // 7. AURELIA DAWN — Habitable Emerald-Ocean Moon + Rising Sun (Epoch VII)
    {
      const g = new THREE.Group();
      this.aureliaUniforms = {
        uTime: { value: 0 },
      };
      const worldMat = new THREE.ShaderMaterial({
        uniforms: this.aureliaUniforms,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vPos;
          uniform float uTime;

          float hash(vec3 p) {
            p = fract(p * 0.3183099 + 0.1);
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float noise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x),
                  mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
              mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
                  mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
          }
          float fbm(vec3 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * noise(p); p *= 2.08; a *= 0.5;
            }
            return v;
          }

          void main() {
            vec3 lightDir = normalize(vec3(0.68, 0.38, 0.32));
            float ndl = dot(normalize(vNormal), lightDir);
            float day = smoothstep(-0.12, 0.24, ndl);

            float land = fbm(vPos * 3.8 + vec3(0.0, 0.4, uTime * 0.008));
            float clouds = fbm(vPos * 6.2 - vec3(uTime * 0.015, 0.0, 0.0));

            vec3 ocean = vec3(0.09, 0.34, 0.42);
            vec3 continent = mix(vec3(0.24, 0.48, 0.36), vec3(0.68, 0.56, 0.34), smoothstep(0.56, 0.78, land));
            vec3 surface = mix(ocean, continent, smoothstep(0.49, 0.54, land));
            surface = mix(surface, vec3(0.98, 0.92, 0.80), smoothstep(0.54, 0.78, clouds) * 0.65);

            // Warm sunrise terminator band
            float dawnBand = exp(-abs(ndl) * 8.0);
            vec3 col = surface * (0.04 + day * 1.05) + vec3(0.95, 0.58, 0.25) * dawnBand * 0.32;

            // Luminous sapphire-turquoise atmospheric limb scattering
            float fresnel = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 2.7);
            col += mix(vec3(0.32, 0.74, 0.88), vec3(1.0, 0.82, 0.48), dawnBand) * fresnel * (0.28 + day * 1.15);

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      this.aureliaMesh = new THREE.Mesh(new THREE.SphereGeometry(36, 48, 48), worldMat);
      g.add(this.aureliaMesh);

      // Rising K-dwarf golden sun peeking over Aurelia's limb
      const dawnSun = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: 0xffd68c,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      dawnSun.position.set(34, 22, -16);
      dawnSun.scale.set(84, 84, 1);
      g.add(dawnSun);

      g.position.set(-34, -38, -146);
      this.landmarks['aurelia-dawn'] = g;
      this.landmarkRoot.add(g);
    }

    Object.values(this.landmarks).forEach((m) => (m.visible = false));
  }

  _buildArkVespera() {
    this.ark = new THREE.Group();
    this.scene.add(this.ark);

    // Core architectural materials
    const hullDarkMat = new THREE.MeshStandardMaterial({
      color: 0x262b35,
      roughness: 0.52,
      metalness: 0.78,
    });
    const hullLightMat = new THREE.MeshStandardMaterial({
      color: 0x7e8592,
      roughness: 0.42,
      metalness: 0.72,
    });
    const brassFoilMat = new THREE.MeshStandardMaterial({
      color: 0xc89d54,
      roughness: 0.32,
      metalness: 0.86,
      emissive: 0x241606,
      emissiveIntensity: 0.4,
    });
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x4b5362,
      roughness: 0.6,
      metalness: 0.68,
    });

    // === 1. MONUMENTAL AXIAL SPINE (Z from -13.2 to +13.5) ===
    const spineCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.82, 23.5, 16),
      hullDarkMat
    );
    spineCore.rotation.x = Math.PI / 2;
    spineCore.position.z = -0.6;
    this.ark.add(spineCore);

    // Longitudinal architectural ribs along the spine
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.22, 21.5),
        hullLightMat
      );
      rib.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, -0.4);
      rib.rotation.z = a;
      this.ark.add(rib);
    }

    // Gold-foil structural collars along spine
    const collarZs = [-10.5, -7.2, -3.8, -0.4, 2.6, 5.8, 8.8];
    collarZs.forEach((z, idx) => {
      const r = idx === 4 ? 1.52 : idx === 2 ? 1.32 : 1.05;
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, idx === 4 ? 1.5 : 0.52, 16),
        idx % 2 === 0 ? brassFoilMat : hullLightMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.z = z;
      this.ark.add(collar);
    });

    // Forward Ice/Whipple Shield Bow Cone (+Z)
    const bowShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 2.65, 2.4, 24, 1, false),
      hullLightMat
    );
    bowShield.rotation.x = Math.PI / 2;
    bowShield.position.z = 10.6;
    this.ark.add(bowShield);

    const bowRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.14, 12, 32),
      brassFoilMat
    );
    bowRim.position.z = 9.45;
    this.ark.add(bowRim);

    // Forward Astrometry Spire & Dish
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.18, 4.4, 12),
      hullLightMat
    );
    spire.rotation.x = Math.PI / 2;
    spire.position.z = 13.4;
    this.ark.add(spire);

    const dish = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.05, 8, 24),
      brassFoilMat
    );
    dish.position.z = 12.2;
    this.ark.add(dish);

    // Bow Navigation Strobe Beacon
    const glowTex = createRadialGlowTexture('rgba(255,244,218,1)', 'rgba(232,188,112,0.35)');
    this.bowBeacon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffe8b8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.bowBeacon.position.set(0, 0, 15.65);
    this.bowBeacon.scale.set(1.1, 1.1, 1);
    this.ark.add(this.bowBeacon);

    // === 2. PRIMARY HABITATION RING (z = 2.6, radius = 6.2) ===
    this.primaryRing = new THREE.Group();
    this.primaryRing.position.z = 2.6;
    this.ark.add(this.primaryRing);

    // Outer armored structural keel torus
    const outerKeel = new THREE.Mesh(
      new THREE.TorusGeometry(6.35, 0.34, 14, 96),
      hullDarkMat
    );
    this.primaryRing.add(outerKeel);

    // Twin delicate gold trim rings flanking the outer hull
    [-0.58, 0.58].forEach((zOff) => {
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(6.22, 0.075, 10, 96),
        brassFoilMat
      );
      trim.position.z = zOff;
      this.primaryRing.add(trim);
    });

    // Six Radial Sector Arcs (matching the 6 Colony Districts!)
    this.sectorMeshes = {};
    this.sectorHighlightMeshes = {};
    this.spokeTransitBeads = [];

    DISTRICTS.forEach((d, idx) => {
      const arcSpan = (Math.PI * 2) / 6;
      const startAngle = d.angleStart;
      const midAngle = startAngle + arcSpan * 0.5;

      // Outer structural shell segment
      const segGroup = new THREE.Group();
      const shellGeo = new THREE.CylinderGeometry(
        6.18,
        6.18,
        1.16,
        24,
        1,
        true,
        startAngle + Math.PI / 2 + 0.03,
        arcSpan - 0.06
      );
      const shellMesh = new THREE.Mesh(shellGeo, hullLightMat);
      shellMesh.rotation.x = Math.PI / 2;
      segGroup.add(shellMesh);

      // Inner Illuminated Living City Deck (emissive custom procedural city texture!)
      const cityTex = createCityStripTexture(d.accentHex, idx + 1);
      const innerGeo = new THREE.CylinderGeometry(
        5.84,
        5.84,
        0.96,
        24,
        1,
        true,
        startAngle + Math.PI / 2 + 0.03,
        arcSpan - 0.06
      );
      const innerMat = new THREE.MeshStandardMaterial({
        map: cityTex,
        emissiveMap: cityTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 1.55,
        roughness: 0.35,
        metalness: 0.2,
        side: THREE.DoubleSide,
      });
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      innerMesh.rotation.x = Math.PI / 2;
      segGroup.add(innerMesh);

      // Outer edge observation window band (so exterior shots glow richly from every angle!)
      const sideWindowGeo = new THREE.TorusGeometry(6.02, 0.14, 8, 20, arcSpan - 0.08);
      const sideWindowMat = new THREE.MeshBasicMaterial({
        color: d.accentHex,
        transparent: true,
        opacity: 0.72,
      });
      const sideFront = new THREE.Mesh(sideWindowGeo, sideWindowMat);
      sideFront.position.z = 0.52;
      sideFront.rotation.z = startAngle + 0.04;
      segGroup.add(sideFront);

      const sideBack = new THREE.Mesh(sideWindowGeo, sideWindowMat);
      sideBack.position.z = -0.52;
      sideBack.rotation.z = startAngle + 0.04;
      segGroup.add(sideBack);

      // District Selection Telemetry Arc (visible when inspected/selected)
      const hlGeo = new THREE.TorusGeometry(6.72, 0.065, 8, 28, arcSpan - 0.06);
      const hlMat = new THREE.MeshBasicMaterial({
        color: d.accentHex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
      });
      const hlMesh = new THREE.Mesh(hlGeo, hlMat);
      hlMesh.rotation.z = startAngle + 0.03;
      segGroup.add(hlMesh);

      this.primaryRing.add(segGroup);
      this.sectorMeshes[d.id] = { innerMat, sideWindowMat, baseColor: new THREE.Color(d.accentHex) };
      this.sectorHighlightMeshes[d.id] = hlMat;

      // Radial Elevator Spoke Truss connecting Spine Hub to Sector
      const spokeGroup = new THREE.Group();
      spokeGroup.rotation.z = midAngle;

      const spokeShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 4.7, 8),
        trussMat
      );
      spokeShaft.rotation.z = Math.PI / 2;
      spokeShaft.position.x = 3.55;
      spokeGroup.add(spokeShaft);

      // Twin parallel tension struts
      [-0.22, 0.22].forEach((zOff) => {
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(4.6, 0.045, 0.045),
          hullLightMat
        );
        strut.position.set(3.55, 0, zOff);
        spokeGroup.add(strut);
      });

      // Tiny glowing elevator capsule gliding along spoke
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe4aa })
      );
      spokeGroup.add(bead);
      this.spokeTransitBeads.push({ mesh: bead, phase: idx * 1.05 });

      // Bulkhead divider rib between sectors
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.24, 1.34),
        hullDarkMat
      );
      rib.position.set(Math.cos(startAngle) * 6.08, Math.sin(startAngle) * 6.08, 0);
      rib.rotation.z = startAngle;
      this.primaryRing.add(rib);

      this.primaryRing.add(spokeGroup);
    });

    // === 3. SECONDARY COUNTER-ROTATING RING (z = -3.8, radius = 4.45) ===
    this.secondaryRing = new THREE.Group();
    this.secondaryRing.position.z = -3.8;
    this.ark.add(this.secondaryRing);

    const secTorus = new THREE.Mesh(
      new THREE.TorusGeometry(4.45, 0.30, 12, 72),
      hullDarkMat
    );
    this.secondaryRing.add(secTorus);

    const secInnerTex = createCityStripTexture(0x88b4d8, 99);
    this.secGlowMat = new THREE.MeshStandardMaterial({
      map: secInnerTex,
      emissiveMap: secInnerTex,
      emissive: new THREE.Color(0xc8dcf0),
      emissiveIntensity: 1.15,
      roughness: 0.4,
      side: THREE.DoubleSide,
    });
    const secInner = new THREE.Mesh(
      new THREE.CylinderGeometry(4.18, 4.18, 0.62, 64, 1, true),
      this.secGlowMat
    );
    secInner.rotation.x = Math.PI / 2;
    this.secondaryRing.add(secInner);

    // 4 Spokes + Cryo/Hydroponic Drum Pods on Secondary Ring
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), trussMat);
      sp.rotation.z = Math.PI / 2 + a;
      sp.position.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0);
      this.secondaryRing.add(sp);

      // Exterior cylindrical storage pods
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.5, 12), hullLightMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(Math.cos(a) * 4.85, Math.sin(a) * 4.85, 0);
      this.secondaryRing.add(pod);
    }

    // === 4. AFT CRUCIFORM THERMAL RADIATOR FINS (z = -9.6) ===
    this.radiatorUniforms = {
      uHeat: { value: 0.56 },
      uTime: { value: 0 },
    };
    const radiatorMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: this.radiatorUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uHeat;
        uniform float uTime;

        void main() {
          // Longitudinal thermal louver lines
          float louver = smoothstep(0.08, 0.16, abs(fract(vUv.x * 16.0) - 0.5));
          float crossRib = smoothstep(0.04, 0.08, abs(fract(vUv.y * 6.0) - 0.5));
          // Hotter closer to reactor spine (vUv.y near 0)
          float grad = (1.0 - vUv.y * 0.72) * uHeat;
          float pulse = 0.94 + 0.06 * sin(uTime * 1.8 - vUv.y * 5.0);
          float h = clamp(grad * pulse, 0.0, 1.0);

          vec3 coldMetal = vec3(0.10, 0.11, 0.14);
          vec3 ember = vec3(0.76, 0.24, 0.08);
          vec3 hot = vec3(1.0, 0.68, 0.26);

          vec3 col = mix(coldMetal, ember, smoothstep(0.18, 0.65, h));
          col = mix(col, hot, smoothstep(0.65, 1.0, h));
          col *= (0.45 + 0.55 * louver * crossRib);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const finGeo = new THREE.PlaneGeometry(5.8, 3.8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const finHolder = new THREE.Group();
      finHolder.rotation.z = a;
      finHolder.position.z = -9.8;

      const fin = new THREE.Mesh(finGeo, radiatorMat);
      fin.rotation.y = Math.PI / 2;
      fin.position.set(0, 2.95, 0);
      finHolder.add(fin);

      // Edge frame bars
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.1, 0.12), hullDarkMat);
      bar.position.set(0, 2.95, 2.9);
      finHolder.add(bar);

      this.ark.add(finHolder);
    }

    // === 5. AFT FUSION DRIVE BELL & VOLUMETRIC ION PLUME (z = -13.2) ===
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.85, 2.2, 24, 1, true),
      hullDarkMat
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = -12.8;
    this.ark.add(nozzle);

    const magRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.11, 10, 32),
      brassFoilMat
    );
    magRing.position.z = -13.85;
    this.ark.add(magRing);

    this.plumeUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0.72 },
    };
    const plumeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.plumeUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIntensity;

        void main() {
          // vUv.y = 1 near nozzle, 0 at tail tip
          float core = pow(vUv.y, 1.65);
          float shimmer = 0.86 + 0.14 * sin(vUv.y * 28.0 - uTime * 9.5);
          vec3 outerCol = vec3(0.28, 0.56, 0.96);
          vec3 innerCol = vec3(1.0, 0.88, 0.64);
          vec3 col = mix(outerCol, innerCol, pow(vUv.y, 2.6));
          float alpha = core * shimmer * clamp(uIntensity, 0.15, 1.5) * 0.62;
          gl_FragColor = vec4(col * (1.0 + uIntensity * 0.35), alpha);
        }
      `,
    });

    const plumeGeo = new THREE.ConeGeometry(1.45, 14.5, 24, 1, true);
    this.plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
    this.plumeMesh.rotation.x = Math.PI / 2;
    this.plumeMesh.position.z = -21.0;
    this.ark.add(this.plumeMesh);

    // Core furnace glow sprite inside magnetic nozzle
    this.engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0x99d0ff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.engineGlow.position.set(0, 0, -13.9);
    this.engineGlow.scale.set(5.2, 5.2, 1);
    this.ark.add(this.engineGlow);
  }

  _setupProbesAndDrones() {
    const glowTex = createRadialGlowTexture('rgba(255,244,210,1)', 'rgba(230,185,110,0.35)');
    this.drones = [];
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: i % 2 === 0 ? 0xffdf9e : 0xa5d8f0,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.scale.set(0.42, 0.42, 1);
      this.ark.add(sp);
      this.drones.push({
        sprite: sp,
        radius: 6.9 + (i % 3) * 0.9,
        zCenter: i < 5 ? 2.6 : -3.8,
        speed: (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 4) * 0.08),
        phase: (i / 8) * Math.PI * 2,
      });
    }

    this.activeProbes = [];
    this.probeGlowTex = glowTex;
  }

  launchProbe() {
    const group = new THREE.Group();
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.probeGlowTex,
        color: 0xffebb8,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.scale.set(1.6, 1.6, 1);
    group.add(sp);

    // Subtle trail line
    const trailPts = [];
    for (let i = 0; i < 16; i++) trailPts.push(new THREE.Vector3(0, 0, 14));
    const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPts);
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xe8c37a,
      transparent: true,
      opacity: 0.72,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    this.scene.add(trailLine);
    this.scene.add(group);

    const driftAngle = (Math.random() - 0.5) * 0.85;
    const driftElev = (Math.random() - 0.5) * 0.5;
    this.activeProbes.push({
      group,
      trailLine,
      trailPts,
      pos: new THREE.Vector3(0, 0, 14.5),
      vel: new THREE.Vector3(Math.sin(driftAngle) * 5.2, driftElev * 3.8, 12.5),
      age: 0,
      maxAge: 9.5,
    });
  }

  triggerVigilDarkness(duration = 5.5) {
    this.vigilTimer = duration;
  }

  triggerEpochSurge() {
    this.epochPulse = 1.0;
  }

  setSelectedDistrict(districtId) {
    this.selectedDistrictId = districtId;
  }

  setEpoch(epoch, instant = false) {
    if (!epoch) return;
    if (this.currentEpochId !== epoch.id && !instant) {
      this.triggerEpochSurge();
    }
    this.currentEpochId = epoch.id;
    this.targetVisuals = epoch.visuals;

    // Toggle visible landmark
    Object.entries(this.landmarks).forEach(([key, group]) => {
      group.visible = key === epoch.visuals.landmarkType;
    });

    if (instant) {
      const v = epoch.visuals;
      this.smoothState.bgColor.setHex(v.bgHex);
      this.smoothState.nebulaA.set(...v.nebulaA);
      this.smoothState.nebulaB.set(...v.nebulaB);
      this.smoothState.nebulaIntensity = v.nebulaIntensity;
      this.smoothState.keyColor.setHex(v.keyColor);
      this.smoothState.keyIntensity = v.keyIntensity;
      this.smoothState.keyPos.set(...v.keyPos);
      this.smoothState.rimColor.setHex(v.rimColor);
      this.smoothState.rimIntensity = v.rimIntensity;
      this.smoothState.ambientColor.setHex(v.ambientColor);
      this.smoothState.ambientIntensity = v.ambientIntensity;
      this.dustMat.color.setHex(v.dustColor);
    }
  }

  setCameraPreset(name) {
    const p = CAMERA_PRESETS[name];
    if (!p) return;
    this.camPresetName = name;
    this.isPrelude = name === 'prelude';
    this.camTargetState = {
      theta: p.theta,
      phi: p.phi,
      radius: p.radius,
      target: [...p.target],
      fov: p.fov,
    };
  }

  _bindInput() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    const activePointers = new Map();
    let lastPinchDist = 0;

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture?.(e.pointerId);
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.isDragging = false;
      } else {
        this.isDragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist > 0) {
          this.camTargetState.radius = Math.max(9.5, Math.min(54, this.camTargetState.radius + (lastPinchDist - dist) * 0.055));
          this.userInteractedAt = this.elapsed;
        }
        lastPinchDist = dist;
        return;
      }
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };

      this.camTargetState.theta -= dx * 0.0055;
      this.camTargetState.phi = Math.max(0.32, Math.min(Math.PI - 0.32, this.camTargetState.phi - dy * 0.0045));
      this.userInteractedAt = this.elapsed;
    });

    const endDrag = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
      if (activePointers.size === 1) {
        const pt = Array.from(activePointers.values())[0];
        this.lastPointer = { x: pt.x, y: pt.y };
        this.isDragging = true;
      } else {
        this.isDragging = false;
      }
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.camTargetState.radius = Math.max(9.5, Math.min(54, this.camTargetState.radius + e.deltaY * 0.018));
        this.userInteractedAt = this.elapsed;
      },
      { passive: false }
    );
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  update(simState) {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // 1. Sync Epoch visuals smoothly
    const v = this.targetVisuals;
    const lerpRate = Math.min(1, dt * 1.15);

    this.smoothState.bgColor.lerp(new THREE.Color(v.bgHex), lerpRate);
    this.smoothState.nebulaA.lerp(new THREE.Vector3(...v.nebulaA), lerpRate);
    this.smoothState.nebulaB.lerp(new THREE.Vector3(...v.nebulaB), lerpRate);
    this.smoothState.nebulaIntensity += (v.nebulaIntensity - this.smoothState.nebulaIntensity) * lerpRate;

    this.smoothState.keyColor.lerp(new THREE.Color(v.keyColor), lerpRate);
    this.smoothState.keyIntensity += (v.keyIntensity - this.smoothState.keyIntensity) * lerpRate;
    this.smoothState.keyPos.lerp(new THREE.Vector3(...v.keyPos), lerpRate);

    this.smoothState.rimColor.lerp(new THREE.Color(v.rimColor), lerpRate);
    this.smoothState.rimIntensity += (v.rimIntensity - this.smoothState.rimIntensity) * lerpRate;

    this.smoothState.ambientColor.lerp(new THREE.Color(v.ambientColor), lerpRate);
    this.smoothState.ambientIntensity += (v.ambientIntensity - this.smoothState.ambientIntensity) * lerpRate;

    this.scene.background.copy(this.smoothState.bgColor);
    this.skyUniforms.uTime.value = this.elapsed;
    this.skyUniforms.uBgColor.value.copy(this.smoothState.bgColor);
    this.skyUniforms.uNebulaA.value.copy(this.smoothState.nebulaA);
    this.skyUniforms.uNebulaB.value.copy(this.smoothState.nebulaB);
    this.skyUniforms.uNebulaIntensity.value = this.smoothState.nebulaIntensity;

    this.epochPulse = Math.max(0, this.epochPulse - dt * 0.36);
    this.skyUniforms.uEpochPulse.value = this.epochPulse;

    this.keyLight.color.copy(this.smoothState.keyColor);
    this.keyLight.intensity = this.smoothState.keyIntensity;
    this.keyLight.position.copy(this.smoothState.keyPos);

    this.rimLight.color.copy(this.smoothState.rimColor);
    this.rimLight.intensity = this.smoothState.rimIntensity;

    this.ambientLight.color.copy(this.smoothState.ambientColor);
    this.ambientLight.intensity = this.smoothState.ambientIntensity;

    this.dustMat.color.lerp(new THREE.Color(v.dustColor), lerpRate);
    this.starUniforms.uTime.value = this.elapsed;
    // Slight star dimming in Great Stillness for stark existential loneliness
    const targetStarDim = this.currentEpochId === 'great-stillness' ? 0.54 : 1.0;
    this.starUniforms.uStarDim.value += (targetStarDim - this.starUniforms.uStarDim.value) * lerpRate;

    // 2. Animate Epoch Celestial Landmarks
    if (this.redGiantUniforms) this.redGiantUniforms.uTime.value = this.elapsed;
    if (this.aureliaUniforms) this.aureliaUniforms.uTime.value = this.elapsed;

    if (this.iceShards && this.landmarks['ringed-ice-giant'].visible) {
      this.iceShards.forEach((m, i) => {
        m.rotation.x += dt * (0.08 + (i % 3) * 0.04);
        m.rotation.y += dt * (0.10 + (i % 2) * 0.05);
      });
    }

    // Sweeping Pulsar Lighthouse Beam & Hull Illumination Flash
    if (this.landmarks['pulsar'].visible && this.pulsarRotor) {
      this.pulsarRotor.rotation.y = this.elapsed * 1.35;
      const sweep = Math.pow(Math.max(0, Math.sin(this.elapsed * 1.35)), 10.0);
      this.pulsarLight.intensity = sweep * 4.2;
    } else {
      this.pulsarLight.intensity *= 0.9;
    }

    // Aurelia grows closer during Epoch VII
    if (this.landmarks['aurelia-dawn'].visible && simState) {
      const progress = Math.max(0, Math.min(1, (simState.distanceLy - 168) / 12));
      const scale = 0.72 + progress * 0.65;
      this.landmarks['aurelia-dawn'].scale.setScalar(scale);
      this.aureliaMesh.rotation.y = this.elapsed * 0.035;
    }

    // 3. Ark Vespera Rotational Mechanics & Systemic Reactivity
    const speedFactor = simState && !simState.paused ? (simState.speedMult >= 8 ? 2.15 : simState.speedMult >= 3 ? 1.5 : 1.0) : 0.45;
    this.primaryRing.rotation.z -= dt * 0.16 * speedFactor;
    this.secondaryRing.rotation.z += dt * 0.22 * speedFactor;

    // Gentle zero-g pitch/roll breath
    this.ark.rotation.x = Math.sin(this.elapsed * 0.19) * 0.025;
    this.ark.rotation.y = Math.cos(this.elapsed * 0.14) * 0.032;

    // Spoke elevator capsules
    this.spokeTransitBeads.forEach((b) => {
      const r = 1.65 + (0.5 + 0.5 * Math.sin(this.elapsed * 0.95 + b.phase)) * 3.85;
      b.mesh.position.set(r, 0, 0);
    });

    // Autonomous maintenance drones
    this.drones.forEach((d) => {
      const a = this.elapsed * d.speed + d.phase;
      d.sprite.position.set(
        Math.cos(a) * d.radius,
        Math.sin(a) * d.radius,
        d.zCenter + Math.sin(a * 2.1) * 0.85
      );
    });

    // Vigil darkness effect
    if (this.vigilTimer > 0) {
      this.vigilTimer = Math.max(0, this.vigilTimer - dt);
      this.vigilDim += (0.86 - this.vigilDim) * Math.min(1, dt * 2.2);
    } else {
      this.vigilDim += (0 - this.vigilDim) * Math.min(1, dt * 1.4);
    }

    // Update each of the 6 Ring Sectors based on live power allocation & colony vitals!
    const hullFactor = simState ? Math.max(0.25, simState.resources.hull / 100) : 1.0;
    const energyFactor = simState ? Math.max(0.2, simState.resources.energy / 100) : 1.0;
    DISTRICTS.forEach((d) => {
      const sec = this.sectorMeshes[d.id];
      const power = simState ? (simState.districtPower[d.id] ?? d.basePower) : d.basePower;
      const powerBrightness = 0.28 + power * 0.56;
      const flicker =
        hullFactor < 0.45 && Math.sin(this.elapsed * 14 + d.angleStart * 7) > 0.75 ? 0.45 : 1.0;
      const targetEmissive = powerBrightness * (0.65 + energyFactor * 0.55) * (1 - this.vigilDim) * flicker;

      sec.innerMat.emissiveIntensity += (targetEmissive - sec.innerMat.emissiveIntensity) * Math.min(1, dt * 4);
      sec.sideWindowMat.opacity = Math.max(0.08, Math.min(0.95, targetEmissive * 0.55));

      // District selection halo arc
      const hlMat = this.sectorHighlightMeshes[d.id];
      const isSelected = this.selectedDistrictId === d.id;
      const targetOp = isSelected ? 0.72 + 0.22 * Math.sin(this.elapsed * 4.0) : 0.0;
      hlMat.opacity += (targetOp - hlMat.opacity) * Math.min(1, dt * 7);
    });

    this.ringGlowLight.intensity = 2.4 * (1 - this.vigilDim * 0.85) * (0.55 + energyFactor * 0.55);
    this.bowBeacon.material.opacity = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(this.elapsed * 2.2), 3);

    // Engine plume & Radiator thermal response
    const posturePlume = simState ? simState.getPosture().plumeIntensity : 0.72;
    const postureHeat = simState ? simState.getPosture().radiatorHeat : 0.56;
    const targetPlume = simState && simState.resources.energy <= 2 ? 0.08 : posturePlume;
    const targetHeat = Math.min(1.0, postureHeat + (this.currentEpochId === 'cinder-giant' ? 0.28 : 0));

    this.smoothState.plumeIntensity += (targetPlume - this.smoothState.plumeIntensity) * Math.min(1, dt * 2.5);
    this.smoothState.radiatorHeat += (targetHeat - this.smoothState.radiatorHeat) * Math.min(1, dt * 1.8);

    this.plumeUniforms.uTime.value = this.elapsed;
    this.plumeUniforms.uIntensity.value = this.smoothState.plumeIntensity;
    this.plumeMesh.scale.set(
      0.85 + this.smoothState.plumeIntensity * 0.28,
      0.65 + this.smoothState.plumeIntensity * 0.55,
      0.85 + this.smoothState.plumeIntensity * 0.28
    );
    this.engineGlow.scale.setScalar(3.2 + this.smoothState.plumeIntensity * 2.8);

    this.radiatorUniforms.uTime.value = this.elapsed;
    this.radiatorUniforms.uHeat.value = this.smoothState.radiatorHeat;

    // 4. Streaming Cosmic Dust Particles (forward sensation of drift)
    const dustPos = this.dustGeo.attributes.position;
    const driftSpeed = (simState && !simState.paused ? (simState.speedMult >= 8 ? 3.8 : simState.speedMult >= 3 ? 2.2 : 1.0) : 0.35) * (0.6 + this.smoothState.plumeIntensity * 0.85);
    for (let i = 0; i < dustPos.count; i++) {
      let z = dustPos.getZ(i) - dt * (3.2 * this.dustSpeeds[i] * driftSpeed);
      if (z < -55) z += 110;
      dustPos.setZ(i, z);
    }
    dustPos.needsUpdate = true;
    this.dustMat.opacity = 0.26 + v.dustDensity * 0.16;

    // 5. Update Launched Deep-Space Probes
    for (let i = this.activeProbes.length - 1; i >= 0; i--) {
      const p = this.activeProbes[i];
      p.age += dt;
      p.pos.addScaledVector(p.vel, dt);
      p.group.position.copy(p.pos);
      const fade = 1.0 - Math.max(0, (p.age - p.maxAge * 0.55) / (p.maxAge * 0.45));
      p.group.children[0].material.opacity = fade;
      p.trailLine.material.opacity = fade * 0.65;

      p.trailPts.pop();
      p.trailPts.unshift(p.pos.clone());
      p.trailLine.geometry.setFromPoints(p.trailPts);

      if (p.age >= p.maxAge) {
        this.scene.remove(p.group);
        this.scene.remove(p.trailLine);
        p.trailLine.geometry.dispose();
        this.activeProbes.splice(i, 1);
      }
    }

    // 6. Smooth Cinematic Orbital Camera
    if (this.isPrelude) {
      this.camTargetState.theta += dt * 0.045;
    } else if (!this.isDragging && this.elapsed - this.userInteractedAt > 5.0) {
      // Ultra-subtle serene living drift
      this.camTargetState.theta += dt * 0.012;
    }

    const camLerp = Math.min(1, dt * 3.4);
    this.camCurrent.theta += (this.camTargetState.theta - this.camCurrent.theta) * camLerp;
    this.camCurrent.phi += (this.camTargetState.phi - this.camCurrent.phi) * camLerp;
    this.camCurrent.radius += (this.camTargetState.radius - this.camCurrent.radius) * camLerp;
    this.camCurrent.tx += (this.camTargetState.target[0] - this.camCurrent.tx) * camLerp;
    this.camCurrent.ty += (this.camTargetState.target[1] - this.camCurrent.ty) * camLerp;
    this.camCurrent.tz += (this.camTargetState.target[2] - this.camCurrent.tz) * camLerp;
    this.camCurrent.fov += (this.camTargetState.fov - this.camCurrent.fov) * camLerp;

    if (Math.abs(this.camera.fov - this.camCurrent.fov) > 0.02) {
      this.camera.fov = this.camCurrent.fov;
      this.camera.updateProjectionMatrix();
    }

    const breathX = Math.sin(this.elapsed * 0.31) * 0.14;
    const breathY = Math.cos(this.elapsed * 0.24) * 0.10;
    // Aspect-aware distance compensation so SPLIT & mobile portrait views never crop the bow spire or aft plume
    const aspectComp = this.camera.aspect < 1.32 ? 1.32 / Math.max(0.56, this.camera.aspect) : 1.0;
    const r = this.camCurrent.radius * (this.camPresetName === 'ring' ? 1.0 : aspectComp);
    const sinPhi = Math.sin(this.camCurrent.phi);

    this.camera.position.set(
      this.camCurrent.tx + r * sinPhi * Math.sin(this.camCurrent.theta) + breathX,
      this.camCurrent.ty + r * Math.cos(this.camCurrent.phi) + breathY,
      this.camCurrent.tz + r * sinPhi * Math.cos(this.camCurrent.theta)
    );
    this.camera.lookAt(this.camCurrent.tx, this.camCurrent.ty, this.camCurrent.tz);

    this.renderer.render(this.scene, this.camera);
  }
}
