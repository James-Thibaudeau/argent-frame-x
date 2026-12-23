// shadows.js — the key light's shadows: two maps of how far its light gets,
// one close round the mech and fine enough for its fingers, one wide enough
// for the walls and the bosses. They are only made here; it is post.js that
// darkens the picture with them, and only by as much of each pixel's light as
// is the key's (gbuffer.js), so what is lit by lamps or glows by itself keeps
// its light.
//
// What casts is on the CAST layer: everything that is in a place, and the
// place too where it is open to the sky.

import * as THREE from 'three';
import { LAYER } from './gbuffer.js';

const Z = new THREE.Vector3(), Y = new THREE.Vector3(), X = new THREE.Vector3(), AT = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), UP2 = new THREE.Vector3(1, 0, 0);
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export function createShadows(renderer, scene, { size = 2048, reach = [22, 170] } = {}) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3 });
  const maps = reach.map((r, i) => {
    const camera = new THREE.OrthographicCamera(-r, r, r, -r, 0, 2), n = i ? size : Math.min(size, 2048);
    camera.layers.set(LAYER.CAST);
    const target = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthTexture: new THREE.DepthTexture(n, n, THREE.UnsignedIntType) });
    target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter;
    return { camera, target, r, n, matrix: new THREE.Matrix4(), deep: 0, made: false };
  });
  let turn = 0;
  // Texels of a map stay on the same spots of the world as it follows the mech,
  // or its edges would crawl.
  function aim(m, dir, focus) {
    Z.copy(dir).normalize();
    X.crossVectors(Math.abs(Z.y) > 0.98 ? UP2 : UP, Z).normalize(); Y.crossVectors(Z, X);
    const texel = 2 * m.r / m.n, a = Math.round(focus.dot(X) / texel) * texel, b = Math.round(focus.dot(Y) / texel) * texel, c = focus.dot(Z);
    m.deep = m.r * 2 + 260;             // how much of the light's way is looked along
    AT.set(0, 0, 0).addScaledVector(X, a).addScaledVector(Y, b).addScaledVector(Z, c + m.deep * 0.5);
    m.camera.matrixAutoUpdate = false;
    m.camera.matrix.makeBasis(X, Y, Z).setPosition(AT);
    m.camera.matrixWorld.copy(m.camera.matrix); m.camera.matrixWorldInverse.copy(m.camera.matrix).invert();
    m.camera.far = m.deep; m.camera.updateProjectionMatrix();
  }
  function draw(m) {
    m.matrix.copy(BIAS).multiply(m.camera.projectionMatrix).multiply(m.camera.matrixWorldInverse);
    const was = scene.overrideMaterial, env = scene.environment;
    scene.overrideMaterial = material;
    renderer.setRenderTarget(m.target);
    renderer.render(scene, m.camera);
    scene.overrideMaterial = was; scene.environment = env;
    m.made = true;
  }
  return {
    maps,
    // dir: where the light comes from. focus: the mech. ahead: what the wide
    // one is laid round, further on where the camera looks.
    update(dir, focus, ahead) {
      aim(maps[0], dir, focus); draw(maps[0]);
      // The wide one is made every other frame: it moves little.
      if (maps[1] && (turn++ % 2 === 0 || !maps[1].made)) { aim(maps[1], dir, ahead); draw(maps[1]); }
    },
    forget() { for (const m of maps) m.made = false; },
    dispose() { for (const m of maps) { m.target.depthTexture.dispose(); m.target.dispose(); } material.dispose(); },
  };
}
