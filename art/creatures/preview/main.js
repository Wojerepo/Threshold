// Contact sheet: real GLBs through GLTFLoader + AnimationMixer, a 1.78 m figure beside them.
import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'; import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); let r;
window.shot = async ({ file, views, w = 380, h = 420, cols = 6, human }) => {
  const g = await L.loadAsync(file), hu = human ? await L.loadAsync(human) : null, bad = [];
  r ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); const rows = Math.ceil(views.length / cols); r.setSize(w * cols, h * rows); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.setScissorTest(true); document.body.replaceChildren(r.domElement);
  const s = new THREE.Scene(), o = g.scene; s.add(o); o.traverse((x) => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; } }); if (hu) { hu.scene.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.frustumCulled = false; } }); s.add(hu.scene); }
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.95 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl); const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshStandardMaterial({ color: 0x5a564a, roughness: 1 })); s.add(wall);
  const spot = new THREE.SpotLight(0xffe8c4, 1, 0, 0.6, 0.6, 2); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.01; s.add(spot, spot.target); const hemi = new THREE.HemisphereLight(0xffffff, 0x777066, 1), key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); s.add(hemi, key);
  const mx = new THREE.AnimationMixer(o); let i = 0;
  for (const v of views) {
    const size = v.size ?? 2.2, cx = i % cols, cy = rows - 1 - Math.floor(i / cols); i++;
    mx.stopAllAction(); if (v.clip) { const a = g.animations.find((c) => c.name === v.clip); if (!a) bad.push(v.clip); else { mx.clipAction(a).reset().play(); mx.setTime(a.duration * Math.min(v.t ?? 0, 0.999)); } }
    if (hu) { hu.scene.visible = !!v.human; hu.scene.position.set(v.human || 0, 0, 0); }
    o.traverse((x) => { if (x.isMesh && x.name.startsWith('hair')) x.visible = !v.bald; }); const dark = v.dark; s.background = new THREE.Color(dark ? 0x020202 : 0x8b8d8f); s.fog = dark ? new THREE.FogExp2(0x030303, 0.05) : null; wall.visible = !!dark; wall.position.z = -(v.back ?? size * 0.8); hemi.intensity = dark ? 0.06 : 1.3; key.visible = !dark; spot.visible = !!dark; const c = new THREE.Vector3(...(v.at ?? [0, size * 0.42, 0])), yaw = ((v.yaw ?? 25) * Math.PI) / 180, d = size * 1.75;
    spot.position.set(c.x - size * 0.9, size * 1.5, c.z + size * 1.0); if (dark === 'flash') spot.position.set(c.x + Math.sin(yaw) * d + 0.2, c.y + 0.25, c.z + Math.cos(yaw) * d); spot.intensity = 26 * size * size; spot.target.position.copy(c);
    const cam = new THREE.PerspectiveCamera(34, w / h, 0.05, 200); cam.position.set(c.x + Math.sin(yaw) * d, c.y + size * (v.up ?? 0.08), c.z + Math.cos(yaw) * d); cam.lookAt(c); r.setViewport((cx) * w, cy * h, w, h); r.setScissor(cx * w, cy * h, w, h); r.render(s, cam);
  }
  let tris = 0, bones = 0; o.traverse((x) => { if (x.isMesh) tris += x.geometry.index.count / 3; if (x.isBone) bones++; });
  return { tris, bones, missing: bad, clips: g.animations.map((a) => `${a.name}:${a.duration.toFixed(2)}`) };
};
