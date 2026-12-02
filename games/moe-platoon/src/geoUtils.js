import * as THREE from 'three';

/**
 * Lightweight zero-dependency BufferGeometry merger for static sub-parts sharing a material.
 * Slashes draw calls dramatically on low-end GPUs!
 */
export function mergeStaticGeometries(entries) {
  const nonIndexed = [];
  let totalVerts = 0;

  for (const { geo, matrix } of entries) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    totalVerts += g.attributes.position.count;
    nonIndexed.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset3 = 0;
  let offset2 = 0;
  for (const g of nonIndexed) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const u = g.attributes.uv.array;
    positions.set(p, offset3);
    normals.set(n, offset3);
    uvs.set(u, offset2);
    offset3 += p.length;
    offset2 += u.length;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

let cachedBlobTex = null;
let cachedBlobGeo = null;

/**
 * Ultra-fast soft radial contact shadow decal!
 * Replaces double-pass real-time shadow maps on integrated/low-end GPUs at ~0.01ms cost.
 */
export function getBlobShadowTexture() {
  if (cachedBlobTex) return cachedBlobTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(14, 16, 12, 0.52)');
  g.addColorStop(0.58, 'rgba(14, 16, 12, 0.30)');
  g.addColorStop(1.0, 'rgba(14, 16, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  cachedBlobTex = tex;
  return tex;
}

export function createContactShadow(scaleX = 2.8, scaleZ = 3.2, opacity = 0.85) {
  if (!cachedBlobGeo) {
    cachedBlobGeo = new THREE.PlaneGeometry(1, 1);
    cachedBlobGeo.rotateX(-Math.PI * 0.5);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: getBlobShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(cachedBlobGeo, mat);
  mesh.scale.set(scaleX, 1, scaleZ);
  mesh.position.y = 0.04;
  mesh.userData.sharedGeometry = true;
  return mesh;
}
