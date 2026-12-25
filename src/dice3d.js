// The 3D table: four ivory dice, lit and shadowed over the CSS walnut background.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };

// Box face order is +x -x +y -y +z -z; opposite faces add up to seven.
const FACES = [3, 4, 1, 6, 2, 5];
const UP = new THREE.Vector3(0, 1, 0);
const NORMALS = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
const RADIUS = 0.15;

const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = t => Math.min(1, Math.max(0, t));
const easeOut = (t, p) => 1 - Math.pow(1 - t, p);

// Colour and normal maps for one face; the normals describe a drilled spherical dimple.
function faceMaps(value) {
  const S = 512, R = S * 0.092, step = S * 0.235;
  const make = () => Object.assign(document.createElement('canvas'), { width: S, height: S });
  const colour = make(), normal = make();
  const c = colour.getContext('2d'), n = normal.getContext('2d');
  c.fillStyle = '#f1e2c0'; c.fillRect(0, 0, S, S);
  n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, S, S);
  const px = n.getImageData(0, 0, S, S);
  for (const [gx, gy] of PIPS[value]) {
    const cx = S / 2 + gx * step, cy = S / 2 + gy * step;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, '#2b1a12'); g.addColorStop(0.9, '#1a0d08'); g.addColorStop(1, '#6b4f35');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = (x - cx) / R, dy = (y - cy) / R, d = Math.hypot(dx, dy);
      if (d > 1) continue;
      const k = 0.85 * Math.min(1, (1 - d) * 8), nx = -dx * k, ny = dy * k;
      const i = (y * S + x) * 4;
      px.data[i] = 128 + 127 * nx; px.data[i + 1] = 128 + 127 * ny;
      px.data[i + 2] = 128 + 127 * Math.sqrt(1 - nx * nx - ny * ny);
    }
  }
  n.putImageData(px, 0, 0);
  const map = new THREE.CanvasTexture(colour), normalMap = new THREE.CanvasTexture(normal);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = normalMap.anisotropy = 8;
  return { map, normalMap };
}

function contactTexture() {
  const el = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const c = el.getContext('2d'), g = c.createRadialGradient(64, 64, 22, 64, 64, 64);
  g.addColorStop(0, 'rgba(12,4,0,.95)'); g.addColorStop(0.55, 'rgba(12,4,0,.45)'); g.addColorStop(1, 'rgba(12,4,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(el);
}

export function createTable(canvas, stage) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight('#ffe2b8', 3.1);
  key.position.set(-3.2, 6.5, -2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -7, near: 0.5, far: 18 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#0a0300', opacity: 0.58 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const geometry = new RoundedBoxGeometry(1, 1, 1, 7, RADIUS);
  const materials = FACES.map(v => new THREE.MeshPhysicalMaterial({
    ...faceMaps(v), roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.22 }));
  const contactMap = contactTexture();
  const dice = [0, 1, 2, 3].map(() => {
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.castShadow = mesh.receiveShadow = true;
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.004;
    scene.add(mesh, contact);
    return { mesh, contact, slot: 0, x: 0, z: 0, yaw: 0, value: 1 };
  });

  let running = 0;   // id of the current animation; bumping it cancels that animation
  const matrix = new THREE.Matrix4();
  // Height at which a rotated rounded cube just touches the table.
  function restingHeight(q) {
    const e = matrix.makeRotationFromQuaternion(q).elements;
    return (0.5 - RADIUS) * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) + RADIUS;
  }
  function facing(value, yaw) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[value]), UP);
    return q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  }
  function place(die, x, z, lift, q) {
    die.mesh.quaternion.copy(q);
    die.mesh.position.set(x, restingHeight(q) + lift, z);
    die.contact.position.x = x; die.contact.position.z = z;
    die.contact.rotation.z = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
    die.contact.material.opacity = 1 / (1 + lift * 5);
  }

  // Dice sit in one line on a wide stage, or 2x2 on a squarer one. In both, slots 0 and 1 of
  // the grouped layout are the left pair and slots 2 and 3 the right pair.
  const LAYOUTS = {
    line: { loose: [[-1.92, 0], [-0.64, 0], [0.64, 0], [1.92, 0]],
      grouped: [[-1.9, 0], [-0.83, 0], [0.83, 0], [1.9, 0]], halfX: 2.48, halfZ: 0.62, lens: 13 },
    square: { loose: [[-0.67, -0.65], [0.67, -0.65], [-0.67, 0.65], [0.67, 0.65]],
      grouped: [[-0.79, -0.62], [-0.79, 0.62], [0.79, -0.62], [0.79, 0.62]], halfX: 1.3, halfZ: 1.27, lens: 30 },
  };
  let layout = LAYOUTS.square, arrangement = 'loose';
  const settle = () => dice.forEach(d => {
    [d.x, d.z] = layout[arrangement][d.slot];
    place(d, d.x, d.z, 0, facing(d.value, d.yaw));
  });

  // Camera: looks down with a slight tilt, framed so the dice fill #stage.
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  const direction = new THREE.Vector3(0, 1, 0.3).normalize();
  const corner = new THREE.Vector3();
  function resize() {
    const r = stage.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (!r.width || !r.height) return;
    const next = r.width / r.height > 1.5 ? LAYOUTS.line : LAYOUTS.square;
    if (next !== layout) { layout = next; running++; settle(); }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5));
    renderer.setSize(W, H, false);
    camera.fov = layout.lens;   // a long lens keeps the end dice from tilting into the light's glare
    camera.aspect = r.width / r.height;
    camera.clearViewOffset();
    const fits = d => {
      camera.position.copy(direction).multiplyScalar(d).add(new THREE.Vector3(0, 0.35, 0.04));
      camera.lookAt(0, 0.35, 0.04);
      camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      for (const x of [-layout.halfX, layout.halfX]) for (const z of [-layout.halfZ, layout.halfZ]) for (const y of [0, 1]) {
        corner.set(x, y, z).project(camera);
        if (Math.abs(corner.x) > 0.97 || Math.abs(corner.y) > 0.98) return false;
      }
      return true;
    };
    let lo = 3, hi = 90;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; fits(mid) ? hi = mid : lo = mid; }
    fits(hi);
    camera.setViewOffset(r.width, r.height, -r.left, -r.top, W, H);
    draw();
  }
  const draw = () => renderer.render(scene, camera);

  function animate(ms, frame) {
    const id = ++running;
    return new Promise(done => {
      const start = performance.now();
      const tick = now => {
        if (id !== running) return done(false);
        const t = clamp01((now - start) / ms);
        frame(t); draw();
        t < 1 ? requestAnimationFrame(tick) : done(true);
      };
      requestAnimationFrame(tick);
    });
  }

  function rest(values) {
    dice.forEach((d, i) => {
      d.slot = i; d.yaw = rand(-0.16, 0.16); d.value = values[i];
    });
    arrangement = 'loose';
    settle();
    draw();
  }

  // Throw from below the screen edge. The faces are decided first; the tumble unwinds into them.
  function roll(values, ms) {
    const spin = new THREE.Quaternion(), q = new THREE.Quaternion();
    arrangement = 'loose';
    const throws = dice.map((d, i) => {
      const [x, z] = layout.loose[i];
      Object.assign(d, { slot: i, x, z, yaw: rand(-0.17, 0.17), value: values[i] });
      return { d, target: facing(d.value, d.yaw), fromX: x * 1.3 + rand(-0.3, 0.3), fromZ: z + 7.5,
        axis: new THREE.Vector3(-1, rand(-0.35, 0.35), rand(-0.45, 0.45)).normalize(),
        turns: rand(2.1, 2.9) * Math.PI * 2, height: rand(1.5, 2.1),
        delay: (z > 0 ? 0.07 : 0) + rand(0, 0.05), span: rand(0.84, 0.88) };
    });
    return animate(ms, t => {
      for (const a of throws) {
        const u = clamp01((t - a.delay) / a.span), travel = easeOut(u, 2.6);
        // Three bounces, each shorter and lower than the last.
        let lift = 0;
        for (const [from, to, h] of [[-0.3, 0.3, 1], [0.3, 0.56, 0.36], [0.56, 0.72, 0.1]])
          if (u >= from && u < to) { const k = (u - from) / (to - from); lift = 4 * k * (1 - k) * h * a.height; }
        spin.setFromAxisAngle(a.axis, -a.turns * Math.pow(1 - u, 2.2));
        q.copy(spin).multiply(a.target);
        place(a.d, a.fromX + (a.d.x - a.fromX) * travel, a.fromZ + (a.d.z - a.fromZ) * travel, lift, q);
      }
    });
  }

  // Slide the dice into two pairs: order = [left, left, right, right] dice indexes.
  function group(order, ms) {
    arrangement = 'grouped';
    const inLine = layout === LAYOUTS.line;
    const moves = order.map((n, i) => {
      const d = dice[n], [x1, z1] = layout.grouped[i];
      d.slot = i;
      // In a line, dice going left swing behind and dice going right swing in front, so none collide.
      return { d, x0: d.x, z0: d.z, yaw0: d.yaw, x1, z1, hop: inLine ? 0.25 : 0.15 + i * 0.42,
        swing: inLine && Math.abs(x1 - d.x) > 0.5 ? Math.sign(x1 - d.x) * 0.56 : 0 };
    });
    return animate(ms, t => {
      const e = t * t * (3 - 2 * t);
      for (const m of moves) {
        const far = Math.min(1, Math.hypot(m.x1 - m.x0, m.z1 - m.z0) / 1.2);
        m.d.x = m.x0 + (m.x1 - m.x0) * e; m.d.z = m.z0 + (m.z1 - m.z0) * e + Math.sin(Math.PI * t) * m.swing; m.d.yaw = m.yaw0 * (1 - e);
        place(m.d, m.d.x, m.d.z, far > 0.4 ? Math.sin(Math.PI * t) * m.hop : 0, facing(m.d.value, m.d.yaw));
      }
    });
  }

  new ResizeObserver(resize).observe(stage);
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextrestored', draw);
  return { rest, roll, group };
}

// Same interface with plain drawn dice, for browsers without WebGL.
export function createFlatTable(stage, dieSvg) {
  stage.classList.add('flat');
  let shown = [];
  const show = v => { shown = v; stage.innerHTML = v.map(dieSvg).join(''); };
  return {
    rest: show,
    roll: (values, ms) => new Promise(done => {
      const timer = setInterval(() => show(values.map(() => 1 + Math.floor(Math.random() * 6))), 90);
      setTimeout(() => { clearInterval(timer); show(values); done(true); }, ms);
    }),
    group: async ([a, b, c, d], ms, values) => { 
      const square = getComputedStyle(stage).gridTemplateColumns.split(' ').length === 2;
      stage.innerHTML = (square ? [a, c, b, d] : [a, b, c, d]).map(i => dieSvg(values[i])).join('');
      return true;
    },
  };
}
