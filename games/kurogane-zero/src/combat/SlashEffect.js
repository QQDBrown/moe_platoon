import * as THREE from 'three';

const SLASH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SLASH_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uProgress;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  uniform float uDirection; // 1.0 = CCW sweep, -1.0 = CW sweep

  varying vec2 vUv;

  void main() {
    // u = along arc [0..1], v = radial [0 inner .. 1 outer blade tip]
    float u = uDirection > 0.0 ? vUv.x : (1.0 - vUv.x);
    float v = vUv.y;

    // Leading blade front races ahead; trailing plasma tail catches up & dissolves
    float head = clamp(uProgress * 1.65, 0.0, 1.05);
    float tail = clamp((uProgress - 0.16) * 1.38, 0.0, 1.05);

    if (u > head || u < tail) discard;

    float span = max(0.08, head - tail);
    float trailT = clamp((u - tail) / span, 0.0, 1.0); // 1 at blazing blade edge, 0 at fading tail

    // Crisp pixelated longitudinal plasma streaks
    float pxU = floor(u * 36.0);
    float pxV = floor(v * 14.0);
    float streakNoise = fract(sin(pxV * 91.7 + pxU * 13.3) * 43758.5453);

    // Blade width profile: sharp crescent tapering cleanly at tail & inner edge
    float radialEdge = smoothstep(0.0, 0.35, v) * smoothstep(1.0, 0.78, v);
    float outerHot = smoothstep(0.62, 0.94, v);
    float fadeTail = pow(trailT, 1.35);

    // Pixel dissolve near the fading tail
    float dissolve = step(0.18, fadeTail + streakNoise * 0.25 - (1.0 - v) * 0.28);
    if (dissolve < 0.5) discard;

    vec3 col = mix(uColorEdge, uColorCore, clamp(outerHot * 0.85 + pow(trailT, 2.2) * 0.7, 0.0, 1.0));
    // Hot white plasma ridge right along the cutting edge
    float whiteEdge = smoothstep(0.76, 0.94, v) * smoothstep(0.55, 0.98, trailT);
    col = mix(col, vec3(1.6, 1.65, 1.8), whiteEdge);

    float alpha = clamp(radialEdge * fadeTail * (1.0 - smoothstep(0.82, 1.0, uProgress)) * 1.4, 0.0, 1.0);
    gl_FragColor = vec4(col * 1.35, alpha);
  }
`;

function createArcRibbonGeometry(innerR, outerR, arcAngle, segments = 26) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ang = -arcAngle * 0.5 + t * arcAngle;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);

    // Taper tips slightly for an ultra-sleek katana crescent silhouette
    const tipPinch = Math.sin(t * Math.PI);
    const rIn = innerR + (outerR - innerR) * (1.0 - Math.pow(tipPinch, 0.45)) * 0.55;
    const rOut = outerR;

    const vi = i * 2;
    positions[vi * 3 + 0] = sin * rIn;
    positions[vi * 3 + 1] = 0;
    positions[vi * 3 + 2] = cos * rIn;

    positions[(vi + 1) * 3 + 0] = sin * rOut;
    positions[(vi + 1) * 3 + 1] = 0;
    positions[(vi + 1) * 3 + 2] = cos * rOut;

    uvs[vi * 2 + 0] = t;
    uvs[vi * 2 + 1] = 0;
    uvs[(vi + 1) * 2 + 0] = t;
    uvs[(vi + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export class SlashEffectManager {
  constructor(scene) {
    this.scene = scene;
    this.slashes = [];
    this.rings = [];
    this.waves = [];

    this.geoWide = createArcRibbonGeometry(0.95, 3.75, Math.PI * 0.96, 28);
    this.geoSpin = createArcRibbonGeometry(1.05, 4.05, Math.PI * 1.98, 42);
    this.geoSlam = createArcRibbonGeometry(0.9, 4.2, Math.PI * 0.78, 24);
    this.geoWave = createArcRibbonGeometry(0.65, 2.55, Math.PI * 0.7, 16);
    this.geoRing = new THREE.RingGeometry(0.7, 1.0, 24);
    this.geoRing.rotateX(-Math.PI / 2);
  }

  spawnSlash({
    x,
    y = 1.25,
    z,
    yaw,
    type = 'right', // 'right' | 'left' | 'spin' | 'overhead' | 'iai'
    scale = 1.0,
    overdrive = false,
  }) {
    let geo = this.geoWide;
    let duration = 0.29;
    let tiltX = 0;
    let tiltZ = 0.24;
    let direction = 1.0;

    let colorCore = overdrive ? new THREE.Color(0xffd166) : new THREE.Color(0x38f6ff);
    let colorEdge = overdrive ? new THREE.Color(0xff2e63) : new THREE.Color(0x6366f1);

    if (type === 'left') {
      direction = -1.0;
      tiltZ = -0.28;
      colorEdge = overdrive ? new THREE.Color(0xff6b00) : new THREE.Color(0xff2e88);
    } else if (type === 'spin') {
      geo = this.geoSpin;
      duration = 0.38;
      tiltZ = 0.08;
      direction = 1.0;
      colorCore = overdrive ? new THREE.Color(0xfff099) : new THREE.Color(0x00f5ff);
      colorEdge = new THREE.Color(0xff2e63);
    } else if (type === 'overhead') {
      geo = this.geoSlam;
      duration = 0.3;
      tiltZ = Math.PI * 0.48; // Vertical overhead cleave!
      tiltX = -0.15;
      direction = 1.0;
      colorCore = new THREE.Color(0xfff5c0);
      colorEdge = overdrive ? new THREE.Color(0xff2e63) : new THREE.Color(0x00e5ff);
    } else if (type === 'iai') {
      geo = this.geoSlam;
      duration = 0.26;
      tiltZ = 0.05;
      scale *= 1.38;
      colorCore = new THREE.Color(0xffffff);
      colorEdge = new THREE.Color(0x00f5ff);
    }

    const mat = new THREE.ShaderMaterial({
      vertexShader: SLASH_VERTEX,
      fragmentShader: SLASH_FRAGMENT,
      uniforms: {
        uProgress: { value: 0 },
        uColorCore: { value: colorCore },
        uColorEdge: { value: colorEdge },
        uDirection: { value: direction },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(tiltX, yaw, tiltZ);
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);

    this.slashes.push({
      mesh,
      mat,
      elapsed: 0,
      duration,
    });
  }

  spawnShockRing(x, z, maxRadius, color = 0x00f5ff, duration = 0.38) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.geoRing, mat);
    mesh.position.set(x, 0.09, z);
    mesh.scale.setScalar(0.4);
    this.scene.add(mesh);
    this.rings.push({
      mesh,
      mat,
      elapsed: 0,
      duration,
      maxRadius,
    });
  }

  spawnCrescentWave({
    x,
    z,
    yaw,
    damage,
    speed = 24,
    range = 15,
    scale = 1.0,
    color = 0x00f5ff,
    overdrive = false,
  }) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: SLASH_VERTEX,
      fragmentShader: SLASH_FRAGMENT,
      uniforms: {
        uProgress: { value: 0.45 },
        uColorCore: { value: new THREE.Color(overdrive ? 0xffe066 : color) },
        uColorEdge: { value: new THREE.Color(overdrive ? 0xff2e63 : 0x5b21b6) },
        uDirection: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(this.geoWave, mat);
    mesh.position.set(x, 1.15, z);
    mesh.rotation.y = yaw;
    mesh.scale.set(scale * 1.05, 1, scale * 0.9);
    this.scene.add(mesh);

    this.waves.push({
      mesh,
      mat,
      x,
      z,
      vx: Math.sin(yaw) * speed,
      vz: Math.cos(yaw) * speed,
      yaw,
      damage,
      radius: 2.15 * scale,
      traveled: 0,
      maxRange: range,
      hitIds: new Set(),
      alive: true,
    });
  }

  update(dt, onWaveTick) {
    // Update slash arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.elapsed += dt;
      const p = s.elapsed / s.duration;
      if (p >= 1) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.slashes.splice(i, 1);
      } else {
        s.mat.uniforms.uProgress.value = p;
      }
    }

    // Update shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.elapsed += dt;
      const t = r.elapsed / r.duration;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        r.mesh.scale.setScalar(0.35 + ease * r.maxRadius);
        r.mat.opacity = (1 - t) * 0.9;
      }
    }

    // Update traveling crescent waves
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      const step = Math.hypot(w.vx * dt, w.vz * dt);
      w.x += w.vx * dt;
      w.z += w.vz * dt;
      w.traveled += step;
      w.mesh.position.set(w.x, 1.12, w.z);
      const lifeRatio = w.traveled / w.maxRange;
      w.mat.uniforms.uProgress.value = 0.35 + lifeRatio * 0.58;

      if (onWaveTick) onWaveTick(w);

      if (!w.alive || w.traveled >= w.maxRange) {
        this.scene.remove(w.mesh);
        w.mat.dispose();
        this.waves.splice(i, 1);
      }
    }
  }

  clear() {
    for (const s of this.slashes) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    for (const w of this.waves) {
      this.scene.remove(w.mesh);
      w.mat.dispose();
    }
    this.slashes = [];
    this.rings = [];
    this.waves = [];
  }
}
