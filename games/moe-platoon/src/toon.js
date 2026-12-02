import * as THREE from 'three';

/**
 * Ultra-Fast Single-Program Anime Cel-Shading & Welded Inverted-Hull Outlines!
 * ZERO runtime `onBeforeCompile` shader branching -> Three.js uses ONE shared MeshToonMaterial
 * shader program across the entire scene, eliminating costly GPU gl.useProgram() switches!
 */
export const toonConfig = {
  outlinesEnabled: true,
  outlineUniforms: [],
  outlineMeshes: new Set(),
};

export function registerOutlineMesh(mesh) {
  mesh.visible = toonConfig.outlinesEnabled;
  mesh.userData.isOutline = true;
  toonConfig.outlineMeshes.add(mesh);
  return mesh;
}

function makeGradientMap(stops) {
  const data = new Uint8Array(stops.length * 4);
  for (let i = 0; i < stops.length; i++) {
    const v = stops[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, stops.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const GRADIENTS = {
  armor: makeGradientMap([96, 178, 255]),
  darkArmor: makeGradientMap([122, 172, 218, 255]),
  skin: makeGradientMap([214, 255]),
  hair: makeGradientMap([156, 216, 255]),
  foliage: makeGradientMap([136, 204, 255]),
};

export function createAnimeToonMaterial({
  color = 0xffffff,
  map = null,
  gradient = 'armor',
  emissive = 0x000000,
  emissiveIntensity = 1.0,
  side = THREE.FrontSide,
  transparent = false,
  opacity = 1.0,
  alphaTest = 0,
} = {}) {
  return new THREE.MeshToonMaterial({
    color,
    map,
    gradientMap: GRADIENTS[gradient] || GRADIENTS.armor,
    emissive,
    emissiveIntensity,
    side,
    transparent,
    opacity,
    alphaTest,
  });
}

export function computeSmoothOutlineNormals(geometry) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  if (!pos || !norm) return geometry;

  const accum = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 4000)},${Math.round(pos.getY(i) * 4000)},${Math.round(pos.getZ(i) * 4000)}`;
    let v = accum.get(k);
    if (!v) {
      v = [0, 0, 0];
      accum.set(k, v);
    }
    v[0] += norm.getX(i);
    v[1] += norm.getY(i);
    v[2] += norm.getZ(i);
  }

  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 4000)},${Math.round(pos.getY(i) * 4000)},${Math.round(pos.getZ(i) * 4000)}`;
    const v = accum.get(k);
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    smooth[i * 3 + 0] = v[0] / len;
    smooth[i * 3 + 1] = v[1] / len;
    smooth[i * 3 + 2] = v[2] / len;
  }

  geometry.setAttribute('aOutlineNormal', new THREE.BufferAttribute(smooth, 3));
  return geometry;
}

const outlineMaterialCache = new Map();

export function createOutlineMaterial(thickness = 0.02, color = 0x16181d) {
  const key = `${thickness.toFixed(4)}_${color}`;
  if (outlineMaterialCache.has(key)) return outlineMaterialCache.get(key);

  const thicknessUniform = { value: thickness };
  const enabledUniform = { value: toonConfig.outlinesEnabled ? 1.0 : 0.0 };
  toonConfig.outlineUniforms.push({
    thickness: thicknessUniform,
    enabled: enabledUniform,
    baseThickness: thickness,
  });

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uThickness: thicknessUniform,
      uEnabled: enabledUniform,
    },
    vertexShader: `
      attribute vec3 aOutlineNormal;
      uniform float uThickness;
      uniform float uEnabled;
      void main() {
        vec3 n = length(aOutlineNormal) > 0.001 ? normalize(aOutlineNormal) : normalize(normal);
        vec3 displaced = position + n * (uThickness * uEnabled);
        vec4 mvPos = vec4(displaced, 1.0);
        #ifdef USE_INSTANCING
          mvPos = instanceMatrix * mvPos;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uEnabled;
      void main() {
        if (uEnabled < 0.5) discard;
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
  });

  outlineMaterialCache.set(key, mat);
  return mat;
}

export function makeOutlinedMesh(geometry, material, {
  outline = 0.02,
  outlineColor = 0x16181d,
  castShadow = true,
  receiveShadow = true,
} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  if (outline > 0) {
    if (!geometry.attributes.aOutlineNormal) {
      computeSmoothOutlineNormals(geometry);
    }
    const outlineMesh = new THREE.Mesh(geometry, createOutlineMaterial(outline, outlineColor));
    outlineMesh.castShadow = false;
    outlineMesh.receiveShadow = false;
    outlineMesh.userData.sharedMaterial = true;
    outlineMesh.userData.sharedGeometry = true;
    registerOutlineMesh(outlineMesh);
    mesh.add(outlineMesh);
  }
  return mesh;
}

export function disposeHierarchy(obj) {
  obj.traverse((child) => {
    if (child.userData && child.userData.isOutline) {
      toonConfig.outlineMeshes.delete(child);
    }
    if (child.isMesh) {
      if (child.geometry && !child.userData.sharedGeometry) child.geometry.dispose();
      if (child.material && !child.userData.sharedMaterial) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) m.dispose();
      }
    }
  });
}

export function setOutlinesEnabled(enabled) {
  toonConfig.outlinesEnabled = enabled;
  for (const entry of toonConfig.outlineUniforms) {
    entry.enabled.value = enabled ? 1.0 : 0.0;
  }
  // Truly hide outline meshes so POTATO mode skips 100% of outline draw calls & vertices!
  for (const mesh of toonConfig.outlineMeshes) {
    mesh.visible = enabled;
  }
}
