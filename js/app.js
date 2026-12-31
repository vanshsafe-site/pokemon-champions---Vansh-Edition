import * as THREE from "../lib/three/three.module.min.js";
import { GLTFLoader } from "../lib/three/GLTFLoader.js";
import { DRACOLoader } from "../lib/three/DRACOLoader.js";
import { resolvePokemon3DModel } from "./pokemon3d-api.js";
import { fetchPokemonData, calculateDamage, getEffectiveness, effectivenessLabel, TYPE_COLORS } from "./pokeapi.js";
import { startMusic, toggleMusic, playMoveSfx, playDamageSfx, playFaintSfx, playPokeballSfx } from "./audio.js";
import { createMoveVfxSystem } from "./move-vfx.js";

// Handpicked verified animated 3D roster (6 Pokémon)
const ANIMATED_ROSTER = [
  "Greninja", "Charizard", "Pikachu",
  "Dragonite", "Scizor", "Infernape"
];

const POKEMON_CONFIG = {
  greninja:  { scale: 1.95, yOffset: 0.0, rotOffset: 0, sat: 1.15 },
  charizard: { scale: 2.35, yOffset: 0.0, rotOffset: 0, sat: 1.35 },
  pikachu:   { scale: 1.15, yOffset: 0.0, rotOffset: 0, sat: 1.25 },
  dragonite: { scale: 2.25, yOffset: 0.0, rotOffset: 0, sat: 1.25 },
  scizor:    { scale: 1.95, yOffset: 0.0, rotOffset: 0, sat: 1.25 },
  infernape: { scale: 2.15, yOffset: 0.0, rotOffset: 0, sat: 1.25 },
};

const container = document.getElementById("arena-3d");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040714);
scene.fog = new THREE.FogExp2(0x040714, 0.018);

// Fixed Over-The-Shoulder Champions Camera + Intro Orbit State
const FIXED_CAM_POS = new THREE.Vector3(-2.9, 2.65, 6.5);
const FIXED_CAM_LOOK = new THREE.Vector3(0.75, 0.95, -1.6);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.copy(FIXED_CAM_POS);
camera.lookAt(FIXED_CAM_LOOK);

let introActive = false;
let introTimer = 0;
const INTRO_DURATION = 4.6;
let lockCountdown = 0;
let lockInterval = null;
let breakCamActive = false;
let breakCamIndex = 0;

// Camera shake state driven by bespoke move VFX (Earthquake, Flare Blitz, Outrage, etc.)
let shakeTime = 0;
let shakeDuration = 0;
let shakeMagnitude = 0;
const moveVfx = createMoveVfxSystem(scene, camera, (mag, dur) => {
  if (mag >= shakeMagnitude || shakeTime <= 0) {
    shakeMagnitude = mag;
    shakeDuration = dur;
    shakeTime = dur;
  }
});

// Cinematic camera shots cycled during the 4-second breaks
const BREAK_CAMERA_SHOTS = [
  { pos: new THREE.Vector3(-4.2, 1.55, 2.2),  look: new THREE.Vector3(-1.35, 1.05, 1.9) },  // Low hero: Player
  { pos: new THREE.Vector3(4.6, 1.65, -0.4),  look: new THREE.Vector3(2.1, 1.15, -2.5) },   // Low hero: Opponent
  { pos: new THREE.Vector3(-5.8, 2.1, -0.6),  look: new THREE.Vector3(0.4, 1.0, -0.3) },    // Side-on duel
  { pos: new THREE.Vector3(0.4, 6.2, 7.2),    look: new THREE.Vector3(0.4, 0.9, -0.4) },    // High stadium sweep
];

// Balanced 3-Point Stadium Lighting
scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 0.72));
const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
keyLight.position.set(5, 14, 7);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
rimLight.position.set(-7, 7, -8);
scene.add(rimLight);
const warmRim = new THREE.DirectionalLight(0xfbbf24, 0.35);
warmRim.position.set(7, 4, -4);
scene.add(warmRim);
const overheadLight = new THREE.SpotLight(0xffffff, 1.85, 42, Math.PI * 0.38, 0.55, 1.0);
overheadLight.position.set(0, 12.5, 0);
scene.add(overheadLight);

// Procedural Stadium Environment Reflections
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0x090d1f);
const envTop = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
envTop.position.set(0, 10, 0);
envTop.rotation.x = Math.PI / 2;
const envLeft = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
envLeft.position.set(-10, 3, 0);
envLeft.rotation.y = Math.PI / 2;
const envRight = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
envRight.position.set(10, 3, 0);
envRight.rotation.y = -Math.PI / 2;
const envBack = new THREE.Mesh(new THREE.PlaneGeometry(18, 4), new THREE.MeshBasicMaterial({ color: 0xe11d48 }));
envBack.position.set(0, 4, -10);
envScene.add(envTop, envLeft, envRight, envBack);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
pmrem.dispose();

// Procedural Textures
function makeGlowDotTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.65, "rgba(255,255,255,0.22)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeLedBannerTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const g = c.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 1024, 0);
  bg.addColorStop(0, "#be123c");
  bg.addColorStop(0.25, "#e11d48");
  bg.addColorStop(0.5, "#1d4ed8");
  bg.addColorStop(0.75, "#e11d48");
  bg.addColorStop(1, "#be123c");
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = "rgba(255,255,255,0.16)";
  for (let x = -128; x < 1152; x += 64) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 28, 0);
    g.lineTo(x - 18, 128);
    g.lineTo(x - 46, 128);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "#fde047";
  g.fillRect(0, 0, 1024, 6);
  g.fillStyle = "#7dd3fc";
  g.fillRect(0, 122, 1024, 6);
  for (let x = 128; x < 1024; x += 256) {
    g.save();
    g.translate(x, 64);
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e11d48";
    g.beginPath(); g.arc(0, 0, 22, Math.PI, 0); g.fill();
    g.fillStyle = "#0f172a";
    g.fillRect(-24, -4, 48, 8);
    g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(10, 1);
  return tex;
}

const ledBannerTex = makeLedBannerTexture();
const glowDotTex = makeGlowDotTexture();

// Stadium Floor + Soft-Glowing Instanced LED Dots
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(24, 64),
  new THREE.MeshStandardMaterial({ color: 0x070c1c, roughness: 0.22, metalness: 0.55 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const dotGeo = new THREE.PlaneGeometry(0.32, 0.32);
dotGeo.rotateX(-Math.PI / 2);
const dotMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  map: glowDotTex,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const gridCount = 28 * 28;
const dots = new THREE.InstancedMesh(dotGeo, dotMat, gridCount);
const dummy = new THREE.Object3D();
const dotColor = new THREE.Color();
let idx = 0;
for (let x = -14; x < 14; x++) {
  for (let z = -14; z < 14; z++) {
    dummy.position.set(x * 0.85, 0.015, z * 0.85);
    dummy.updateMatrix();
    dots.setMatrixAt(idx, dummy.matrix);
    const dist = Math.hypot(x, z);
    if (dist < 4.5) dotColor.setHex(0xfacc15);
    else if (dist < 8.5) dotColor.setHex(0x38bdf8);
    else dotColor.setHex(0x334155);
    dots.setColorAt(idx, dotColor);
    idx++;
  }
}
dots.instanceColor.needsUpdate = true;
scene.add(dots);

// Full 360° Curved Stadium Wall, LED Banner & Gold Trim
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(16, 16, 4.5, 72, 1, true),
  new THREE.MeshStandardMaterial({ color: 0x131738, side: THREE.BackSide, roughness: 0.45, metalness: 0.3 })
);
wall.position.y = 2.25;
scene.add(wall);

const banner = new THREE.Mesh(
  new THREE.CylinderGeometry(15.82, 15.82, 1.15, 72, 1, true),
  new THREE.MeshBasicMaterial({ map: ledBannerTex, side: THREE.BackSide })
);
banner.position.y = 3.72;
scene.add(banner);

const wallTrim = new THREE.Mesh(
  new THREE.CylinderGeometry(15.78, 15.78, 0.14, 72, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.BackSide })
);
wallTrim.position.y = 0.25;
scene.add(wallTrim);

// Twinkling Starry Night Sky Dome (replaces floating pill audience!)
const starCount = 700;
const starPos = new Float32Array(starCount * 3);
const starColors = new Float32Array(starCount * 3);
const starPalette = [new THREE.Color(0xffffff), new THREE.Color(0xbae6fd), new THREE.Color(0xfef08a), new THREE.Color(0xe9d5ff)];
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * Math.PI * 0.42; // upper hemisphere above stadium wall
  const r = 48 + Math.random() * 14;
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = 4.6 + r * Math.cos(phi) * 0.7;
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  const c = starPalette[i % starPalette.length];
  starColors[i * 3] = c.r;
  starColors[i * 3 + 1] = c.g;
  starColors[i * 3 + 2] = c.b;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
const starsMat = new THREE.PointsMaterial({
  size: 0.42,
  map: glowDotTex,
  vertexColors: true,
  transparent: true,
  opacity: 0.92,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const stars = new THREE.Points(starGeo, starsMat);
scene.add(stars);

// Glowing Cyan Arches, Neon Pillars & Spotlights
const arches = [];
for (let i = 0; i < 16; i++) {
  const angle = (i / 16) * Math.PI * 2;
  const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.085, 16, 32, Math.PI), mat);
  arch.position.set(Math.sin(angle) * 15.2, 1.4, Math.cos(angle) * 15.2);
  arch.lookAt(0, 1.4, 0);
  scene.add(arch);
  arches.push(arch);

  const pillarAngle = angle + Math.PI / 16;
  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 4.35, 0.13),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  );
  pillar.position.set(Math.sin(pillarAngle) * 15.45, 2.2, Math.cos(pillarAngle) * 15.45);
  scene.add(pillar);

  if (i % 2 === 0) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    bulb.position.set(Math.sin(angle) * 14.9, 4.45, Math.cos(angle) * 14.9);
    scene.add(bulb);
  }
}

// Floating golden stadium light motes
const moteCount = 70;
const motePos = new Float32Array(moteCount * 3);
for (let i = 0; i < moteCount; i++) {
  motePos[i * 3] = (Math.random() - 0.5) * 18;
  motePos[i * 3 + 1] = Math.random() * 5.2 + 0.5;
  motePos[i * 3 + 2] = (Math.random() - 0.5) * 18;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(
  moteGeo,
  new THREE.PointsMaterial({ color: 0xfde68a, size: 0.08, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
);
scene.add(motes);

// Subtle soft-fading light rays from floor dots
const rayCanvas = document.createElement("canvas");
rayCanvas.width = 16;
rayCanvas.height = 128;
const rCtx = rayCanvas.getContext("2d");
const rGrad = rCtx.createLinearGradient(0, 128, 0, 0);
rGrad.addColorStop(0, "rgba(255,255,255,0.85)");
rGrad.addColorStop(0.35, "rgba(255,255,255,0.22)");
rGrad.addColorStop(1, "rgba(255,255,255,0)");
rCtx.fillStyle = rGrad;
rCtx.fillRect(0, 0, 16, 128);
const rayTex = new THREE.CanvasTexture(rayCanvas);

const discoBeams = [];
const beamColors = [0x38bdf8, 0xf472b6, 0xfacc15, 0xa855f7, 0x4ade80];
const beamGeo = new THREE.CylinderGeometry(0.14, 0.015, 5.8, 12, 1, true);
beamGeo.translate(0, 2.9, 0);
for (let i = 0; i < 20; i++) {
  const mat = new THREE.MeshBasicMaterial({
    color: beamColors[i % beamColors.length],
    map: rayTex,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(beamGeo, mat);
  const gx = Math.floor((Math.random() - 0.5) * 16) * 0.85;
  const gz = Math.floor((Math.random() - 0.5) * 16) * 0.85;
  beam.position.set(gx, 0.015, gz);
  scene.add(beam);
  discoBeams.push({ mesh: beam, phase: i * 0.9, speed: 0.55 + (i % 4) * 0.15 });
}

// Loaders
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("./lib/three/draco/");
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

// Fixed Pokemon Slots
const slots = {
  player: { group: new THREE.Group(), pos: new THREE.Vector3(-1.35, 0, 1.9), pivot: null, model: null, mixer: null, token: 0, data: null, shiny: false, hitTimer: 0, stageRing: null, spawnProgress: 0 },
  foe: { group: new THREE.Group(), pos: new THREE.Vector3(2.1, 0, -2.5), pivot: null, model: null, mixer: null, token: 0, data: null, shiny: false, hitTimer: 0, stageRing: null, spawnProgress: 0 },
};
slots.player.group.position.copy(slots.player.pos);
slots.foe.group.position.copy(slots.foe.pos);

function createPokemonStage(accentColor) {
  const stage = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.38, 0.14, 64),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.72 })
  );
  base.position.y = 0.07;
  stage.add(base);
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(1.16, 64),
    new THREE.MeshBasicMaterial({ color: accentColor, map: glowDotTex, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.142;
  stage.add(inner);
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(1.14, 1.24, 64),
    new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.145;
  stage.add(rim);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 32),
    new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.55, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.144;
  stage.add(shadow);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.36, 1.41, 64, 1, 0, Math.PI * 1.4),
    new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  stage.add(halo);
  return { stage, halo };
}

const pStage = createPokemonStage(0x38bdf8);
slots.player.group.add(pStage.stage);
slots.player.stageRing = pStage.halo;
const fStage = createPokemonStage(0xfacc15);
slots.foe.group.add(fStage.stage);
slots.foe.stageRing = fStage.halo;
scene.add(slots.player.group);
scene.add(slots.foe.group);

const STAGE_TOP_Y = 0.145;

function tuneModelMaterials(model, satBoost = 1.2) {
  model.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if (m.color && satBoost !== 1) {
        const hsl = { h: 0, s: 0, l: 0 };
        m.color.getHSL(hsl);
        m.color.setHSL(hsl.h, Math.min(1, hsl.s * satBoost), Math.max(0.05, hsl.l * 0.94));
      }
      if ("metalness" in m) m.metalness = Math.min(0.18, Math.max(0.08, m.metalness || 0.1));
      if ("roughness" in m) m.roughness = 0.52;
      if ("envMapIntensity" in m) m.envMapIntensity = 0.45;
      m.needsUpdate = true;
    });
  });
}

function computeSkinnedBox(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
    const pos = obj.geometry.attributes.position;
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.update();
      for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 120))) {
        v.fromBufferAttribute(pos, i);
        obj.applyBoneTransform(i, v);
        v.applyMatrix4(obj.matrixWorld);
        box.expandByPoint(v);
      }
    } else {
      box.union(new THREE.Box3().setFromObject(obj));
    }
  });
  return box;
}

// 3D Pokeball Throw
const activeBalls = [];
function createPokeballMesh() {
  const ball = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.22, metalness: 0.3 })
  );
  const bottom = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.2 })
  );
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.178, 0.018, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  band.rotation.x = Math.PI / 2;
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  button.position.set(0, 0, 0.17);
  ball.add(top, bottom, band, button);
  return ball;
}

function throwPokeball(side, slot, onPop) {
  const ball = createPokeballMesh();
  const start = side === "player" ? new THREE.Vector3(-4.2, 1.8, 5.2) : new THREE.Vector3(5.6, 2.2, -5.5);
  const end = slot.pos.clone().add(new THREE.Vector3(0, STAGE_TOP_Y + 0.18, 0));
  ball.position.copy(start);
  scene.add(ball);
  playPokeballSfx();
  activeBalls.push({ mesh: ball, start, end, t: 0, duration: 0.48, onPop, popped: false });
}

function recallPokemonToBall(side, onComplete) {
  const slot = slots[side];
  if (!slot.pivot) {
    if (onComplete) onComplete();
    return;
  }
  playPokeballSfx();
  spawnImpactBurst(slot.pos, 0xe11d48);
  slot.recalling = true;
  slot.recallProgress = 0;

  // After shrink finishes, zip Pokeball back to trainer
  setTimeout(() => {
    const ball = createPokeballMesh();
    const start = slot.pos.clone().add(new THREE.Vector3(0, STAGE_TOP_Y + 0.5, 0));
    const end = side === "player" ? new THREE.Vector3(-4.2, 1.8, 5.2) : new THREE.Vector3(5.6, 2.2, -5.5);
    ball.position.copy(start);
    scene.add(ball);
    activeBalls.push({ mesh: ball, start, end, t: 0, duration: 0.45, onPop: onComplete, popped: false });
  }, 380);
}

async function loadSlot(side, name, isShiny) {
  const slot = slots[side];
  const token = ++slot.token;
  slot.shiny = isShiny;

  try {
    const data = await fetchPokemonData(name);
    if (slot.token !== token) return;
    slot.data = data;
    updateHud();
  } catch (_) {}

  if (slot.pivot) {
    slot.group.remove(slot.pivot);
    slot.pivot = null;
    slot.model = null;
    slot.mixer = null;
  }

  const url = await resolvePokemon3DModel(name, isShiny);
  if (!url || slot.token !== token) return;

  let gltf;
  try {
    gltf = await new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej));
  } catch (_) {
    return;
  }
  if (slot.token !== token || !gltf.animations || !gltf.animations.length) return;

  const model = gltf.scene;
  const cfg = POKEMON_CONFIG[name.toLowerCase()] || { scale: 1.95, yOffset: 0, rotOffset: 0, sat: 1.2 };
  tuneModelMaterials(model, cfg.sat);

  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(gltf.animations[0]).play();
  mixer.update(0.05);

  const rawBox = computeSkinnedBox(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const scale = cfg.scale / (Math.max(rawSize.x, rawSize.y, rawSize.z) || 1);
  model.scale.setScalar(scale);

  const scaledBox = computeSkinnedBox(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y - cfg.yOffset;

  const pivot = new THREE.Group();
  pivot.position.set(0, STAGE_TOP_Y, 0);
  pivot.add(model);

  const other = side === "player" ? slots.foe : slots.player;
  pivot.rotation.y = Math.atan2(other.pos.x - slot.pos.x, other.pos.z - slot.pos.z) + cfg.rotOffset;
  pivot.scale.setScalar(0.001);

  slot.group.add(pivot);
  slot.pivot = pivot;
  slot.model = model;
  slot.baseScale = scale;
  slot.spawnProgress = -1;
  slot.mixer = mixer;

  throwPokeball(side, slot, () => {
    if (slot.token !== token) return;
    spawnImpactBurst(slot.pos, side === "player" ? 0x38bdf8 : 0xfacc15);
    slot.spawnProgress = 0;
  });
}

// VFX
const particles = [];
function spawnImpactBurst(pos, colorHex) {
  const center = pos.clone().add(new THREE.Vector3(0, 1.05, 0));
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending })
  );
  core.position.copy(center);
  scene.add(core);
  particles.push({ type: "flash", mesh: core, life: 0, maxLife: 0.28 });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.58, 32),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  );
  ring.position.copy(center);
  ring.lookAt(camera.position);
  scene.add(ring);
  particles.push({ type: "flash", mesh: ring, life: 0, maxLife: 0.36 });

  for (let i = 0; i < 16; i++) {
    const streak = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 1.15, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffffff : colorHex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    streak.position.copy(center);
    streak.rotation.set(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2);
    scene.add(streak);
    particles.push({ type: "streak", mesh: streak, life: 0, maxLife: 0.32 });
  }
}

function spawnParticleBurst(fromPos, toPos, colorHex, onHit) {
  const start = fromPos.clone().add(new THREE.Vector3(0, 1.05, 0));
  const end = toPos.clone().add(new THREE.Vector3(0, 1.05, 0));
  for (let i = 0; i < 16; i++) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 12),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    mesh.position.copy(start);
    scene.add(mesh);
    particles.push({
      type: "travel",
      mesh,
      start: start.clone(),
      end: end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)),
      delay: Math.random() * 0.1,
      life: 0,
      maxLife: 0.3,
      onHit: i === 0 ? () => { spawnImpactBurst(toPos, colorHex); if (onHit) onHit(); } : null,
    });
  }
}

function showToast(msg) {
  const el = document.getElementById("battle-toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 1900);
}

function renderTypes(elId, types) {
  const el = document.getElementById(elId);
  el.innerHTML = (types || []).map((t) => `<span class="type-mini" style="background:${TYPE_COLORS[t] || "#64748b"}">${t}</span>`).join("");
}

function updateHpBar(el, pct) {
  el.style.width = `${pct}%`;
  el.style.background = pct > 50 ? "linear-gradient(90deg,#4ade80,#a3e635)" : pct > 20 ? "linear-gradient(90deg,#facc15,#eab308)" : "linear-gradient(90deg,#f87171,#ef4444)";
}

let battleOver = false;
let busy = false;
let menuLocked = false;

function lockMenuForSeconds(seconds, labelPrefix) {
  clearInterval(lockInterval);
  menuLocked = true;
  breakCamActive = true;
  breakCamIndex = (breakCamIndex + 1) % BREAK_CAMERA_SHOTS.length;
  lockCountdown = seconds;
  updateHud();
  showToast(`${labelPrefix} ${lockCountdown}s`);
  lockInterval = setInterval(() => {
    lockCountdown--;
    if (battleOver) {
      clearInterval(lockInterval);
      menuLocked = false;
      breakCamActive = false;
      return;
    }
    if (lockCountdown <= 0) {
      clearInterval(lockInterval);
      menuLocked = false;
      breakCamActive = false;
      updateHud();
      showToast("Your turn! Choose a move.");
    } else {
      // Switch to a second angle halfway through the 4s break
      if (lockCountdown === 2) breakCamIndex = (breakCamIndex + 1) % BREAK_CAMERA_SHOTS.length;
      showToast(`${labelPrefix} ${lockCountdown}s`);
    }
  }, 1000);
}

function updateHud() {
  const p = slots.player.data;
  const f = slots.foe.data;
  if (p) {
    document.getElementById("player-name").textContent = p.name;
    document.getElementById("player-icon").src = p.icon;
    document.getElementById("player-shiny-badge").classList.toggle("hidden", !slots.player.shiny);
    renderTypes("player-types", p.types);
    const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
    updateHpBar(document.getElementById("player-hp"), pct);
    document.getElementById("player-hp-num").innerHTML = `${p.hp} <small>/${p.maxHp}</small>`;
  }
  if (f) {
    document.getElementById("foe-name").textContent = f.name;
    document.getElementById("foe-icon").src = f.icon;
    document.getElementById("foe-shiny-badge").classList.toggle("hidden", !slots.foe.shiny);
    renderTypes("foe-types", f.types);
    const pct = Math.max(0, Math.round((f.hp / f.maxHp) * 100));
    updateHpBar(document.getElementById("foe-hp"), pct);
    document.getElementById("foe-pct").textContent = `${pct}%`;
  }

  const stack = document.getElementById("move-stack");
  stack.innerHTML = "";
  if (p && p.moves) {
    for (const move of p.moves) {
      const mult = f ? getEffectiveness(move.type, f.types) : 1;
      const eff = effectivenessLabel(mult);
      const btn = document.createElement("button");
      btn.className = "move-pill";
      btn.disabled = battleOver || busy || menuLocked || move.pp <= 0;
      btn.innerHTML = `
        <span class="move-type-dot" style="background:${TYPE_COLORS[move.type] || "#64748b"}">${move.type.slice(0, 3)}</span>
        <div class="move-info">
          <div class="move-title">${move.name}</div>
          <div class="move-eff">${eff}${move.priority > 0 ? " • Priority" : ""}</div>
        </div>
        <div class="move-pp-box">${move.pp}<small>/${move.maxPp}</small></div>
      `;
      btn.addEventListener("click", () => executeTurn(move));
      stack.appendChild(btn);
    }
  }
}

function endBattle(playerWon) {
  battleOver = true;
  busy = false;
  updateHud();
  const title = document.getElementById("result-title");
  const sub = document.getElementById("result-sub");
  title.textContent = playerWon ? "VICTORY!" : "DEFEAT!";
  title.classList.toggle("defeat", !playerWon);
  sub.textContent = playerWon
    ? `${slots.player.data.name} defeated ${slots.foe.data.name}!`
    : `${slots.player.data.name} fainted! Better luck next time.`;
  document.getElementById("result-modal").classList.remove("hidden");
}

function performAttack(attackerSide, move, onDone) {
  const defenderSide = attackerSide === "player" ? "foe" : "player";
  const attacker = slots[attackerSide].data;
  const defender = slots[defenderSide].data;
  move.pp = Math.max(0, move.pp - 1);

  const { dmg, mult, crit } = calculateDamage(attacker, defender, move);
  showToast(`${attacker.name} used ${move.name}!`);
  playMoveSfx();

  const moveSlug = move.slug || String(move.name || "").toLowerCase().replace(/\s+/g, "-");
  moveVfx.playMove(moveSlug, slots[attackerSide].pos, slots[defenderSide].pos, TYPE_COLORS[move.type] || "#38bdf8", () => {
    playDamageSfx(mult);
    if (dmg > 0) slots[defenderSide].hitTimer = 0.28;
    defender.hp = Math.max(0, defender.hp - dmg);
    updateHud();

    if (mult === 0) showToast(`It doesn't affect ${defender.name}...`);
    else if (crit) showToast(`A critical hit!`);

    if (defender.hp === 0) {
      playFaintSfx();
      showToast(`${defender.name} fainted!`);
      setTimeout(() => {
        recallPokemonToBall(defenderSide, () => endBattle(defenderSide === "foe"));
      }, 450);
      return;
    }
    if (onDone) setTimeout(onDone, 950);
  });
}

function executeTurn(playerMove) {
  if (busy || battleOver || !slots.player.data || !slots.foe.data || playerMove.pp <= 0) return;
  busy = true;
  updateHud();

  const p = slots.player.data;
  const f = slots.foe.data;
  const foeMove = f.moves[Math.floor(Math.random() * f.moves.length)];

  // Authentic priority + Speed turn order
  let playerFirst = true;
  if (foeMove.priority !== playerMove.priority) {
    playerFirst = playerMove.priority > foeMove.priority;
  } else if (f.spe !== p.spe) {
    playerFirst = p.spe > f.spe;
  } else {
    playerFirst = Math.random() < 0.5;
  }

  if (playerFirst) {
    performAttack("player", playerMove, () => {
      performAttack("foe", foeMove, () => {
        busy = false;
        lockMenuForSeconds(4, "Thinking break...");
      });
    });
  } else {
    performAttack("foe", foeMove, () => {
      performAttack("player", playerMove, () => {
        busy = false;
        lockMenuForSeconds(4, "Thinking break...");
      });
    });
  }
}

// Home Screen & Battle Start Flow
let selectedPlayer = "Greninja";
let currentFoe = "Charizard";

function buildHomeGrid() {
  const grid = document.getElementById("home-grid");
  grid.innerHTML = "";
  ANIMATED_ROSTER.forEach((name) => {
    const card = document.createElement("button");
    card.className = `fighter-card${name === selectedPlayer ? " selected" : ""}`;
    card.innerHTML = `<img src="" alt="${name}" /><span class="f-name">${name}</span>`;
    card.addEventListener("click", () => {
      selectedPlayer = name;
      grid.querySelectorAll(".fighter-card").forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
    });
    fetchPokemonData(name).then((d) => {
      const img = card.querySelector("img");
      if (img && d.icon) img.src = d.icon;
    }).catch(() => {});
    grid.appendChild(card);
  });
}

function startBattle(playerName, foeName) {
  clearInterval(lockInterval);
  battleOver = false;
  busy = true;
  menuLocked = true;
  currentFoe = foeName;
  document.getElementById("result-modal").classList.add("hidden");
  document.getElementById("home-screen").classList.add("hidden");

  // Auto-play battle music when battle starts
  startMusic();
  document.getElementById("btn-music").textContent = "Music: ON";

  // Force fullscreen + landscape lock on supported mobile browsers
  forceMobileFullscreen();

  // 1 in 10 shiny chance for each Pokemon
  const playerShiny = Math.random() < 0.1;
  const foeShiny = Math.random() < 0.1;

  // Stagger Pokeball throws slightly so both enter cleanly
  loadSlot("player", playerName, playerShiny);
  setTimeout(() => loadSlot("foe", foeName, foeShiny), 450);

  // Start cinematic orbit + VS slash
  introActive = true;
  introTimer = 0;
  const slash = document.getElementById("vs-slash");
  document.getElementById("vs-left").textContent = playerName;
  document.getElementById("vs-right").textContent = foeName;
  slash.classList.add("hidden");

  setTimeout(() => {
    if (!battleOver) slash.classList.remove("hidden");
  }, 1400);

  setTimeout(() => {
    slash.classList.add("hidden");
  }, 3400);

  setTimeout(() => {
    introActive = false;
    camera.position.copy(FIXED_CAM_POS);
    camera.lookAt(FIXED_CAM_LOOK);
    busy = false;
    if (!battleOver) lockMenuForSeconds(4, "Get ready...");
  }, INTRO_DURATION * 1000);
}

document.getElementById("btn-start-battle").addEventListener("click", () => {
  const candidates = ANIMATED_ROSTER.filter((n) => n !== selectedPlayer);
  const randomFoe = candidates[Math.floor(Math.random() * candidates.length)] || "Charizard";
  startBattle(selectedPlayer, randomFoe);
});

document.getElementById("btn-retry").addEventListener("click", () => {
  startBattle(selectedPlayer, currentFoe);
});

const goHome = () => {
  battleOver = false;
  busy = false;
  document.getElementById("result-modal").classList.add("hidden");
  document.getElementById("home-screen").classList.remove("hidden");
};
document.getElementById("btn-back-home").addEventListener("click", goHome);
document.getElementById("btn-home").addEventListener("click", goHome);

document.getElementById("btn-music").addEventListener("click", (e) => {
  const on = toggleMusic();
  e.currentTarget.textContent = on ? "Music: ON" : "Music: OFF";
});

const isMobileDevice = () =>
  window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function forceMobileFullscreen() {
  if (!isMobileDevice()) return;
  const el = document.documentElement;
  const isFs = document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
  if (!isFs) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) {
      Promise.resolve(req.call(el)).then(() => {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock("landscape").catch(() => {});
        }
      }).catch(() => {});
    }
  } else if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock("landscape").catch(() => {});
  }
}

// Re-enter fullscreen on mobile touch if the user isn't currently fullscreen
document.addEventListener("pointerdown", () => {
  if (isMobileDevice() && !document.fullscreenElement && !document.webkitFullscreenElement) {
    forceMobileFullscreen();
  }
}, { passive: true });

buildHomeGrid();

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  // Slightly widen FOV on ultra-wide mobile landscape screens so both stages stay framed
  camera.fov = aspect > 1.9 ? 47 : 42;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", resize);
resize();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (slots.player.mixer) slots.player.mixer.update(dt);
  if (slots.foe.mixer) slots.foe.mixer.update(dt);

  for (const [side, slot] of Object.entries(slots)) {
    if (slot.stageRing) slot.stageRing.rotation.z = t * (side === "player" ? 0.45 : -0.45);
    if (slot.pivot) {
      if (slot.recalling) {
        slot.recallProgress = Math.min(1, (slot.recallProgress || 0) + dt * 2.8);
        const s = Math.max(0.001, 1 - slot.recallProgress * slot.recallProgress);
        slot.pivot.scale.setScalar(s);
        if (slot.recallProgress >= 1) {
          slot.pivot.visible = false;
          slot.recalling = false;
        }
      } else if (slot.spawnProgress >= 0 && slot.spawnProgress < 1) {
        slot.spawnProgress = Math.min(1, slot.spawnProgress + dt * 3.8);
        const ease = 1 - Math.pow(1 - slot.spawnProgress, 3);
        slot.pivot.scale.setScalar(Math.max(0.001, ease));
      } else if (slot.spawnProgress >= 1) {
        slot.pivot.scale.setScalar(1);
      }
      if (slot.hitTimer > 0) {
        slot.hitTimer = Math.max(0, slot.hitTimer - dt);
        const shake = Math.sin(slot.hitTimer * 55) * 0.14 * (slot.hitTimer / 0.28);
        slot.pivot.position.set(shake, STAGE_TOP_Y, 0);
      } else {
        slot.pivot.position.set(0, STAGE_TOP_Y, 0);
      }
    }
  }

  for (let i = activeBalls.length - 1; i >= 0; i--) {
    const b = activeBalls[i];
    b.t += dt;
    const p = Math.min(b.t / b.duration, 1);
    b.mesh.position.lerpVectors(b.start, b.end, p);
    b.mesh.position.y += Math.sin(p * Math.PI) * 2.1;
    b.mesh.rotation.x += dt * 16;
    b.mesh.rotation.z += dt * 9;
    if (p >= 1) {
      if (!b.popped) { b.popped = true; if (b.onPop) b.onPop(); }
      scene.remove(b.mesh);
      activeBalls.splice(i, 1);
    }
  }

  // Cinematic intro orbit OR break broadcast shots -> fixed battle angle
  if (introActive) {
    introTimer += dt;
    const p = Math.min(introTimer / INTRO_DURATION, 1);
    const orbitAngle = Math.PI * 2 * p - Math.PI * 0.6;
    const r = 7.4;
    const center = new THREE.Vector3(0.35, 0.9, -0.3);
    if (p < 0.82) {
      camera.position.set(
        center.x + Math.cos(orbitAngle) * r,
        2.55 + Math.sin(p * Math.PI) * 0.9,
        center.z + Math.sin(orbitAngle) * r
      );
      camera.lookAt(center);
    } else {
      camera.position.lerp(FIXED_CAM_POS, 0.12);
      camera.lookAt(FIXED_CAM_LOOK);
    }
  } else if (breakCamActive && !battleOver) {
    const shot = BREAK_CAMERA_SHOTS[breakCamIndex];
    camera.position.lerp(shot.pos, 0.055);
    camera.lookAt(shot.look);
  } else {
    camera.position.lerp(FIXED_CAM_POS, 0.08);
    camera.lookAt(FIXED_CAM_LOOK);
  }

  // Apply realistic camera shake from heavy moves like Earthquake & Flare Blitz
  if (shakeTime > 0) {
    shakeTime = Math.max(0, shakeTime - dt);
    const falloff = shakeDuration > 0 ? shakeTime / shakeDuration : 0;
    const amp = shakeMagnitude * falloff;
    camera.position.x += (Math.random() - 0.5) * amp;
    camera.position.y += (Math.random() - 0.5) * amp;
  }

  moveVfx.update(dt, t);

  // Stadium & starry sky idle animations
  ledBannerTex.offset.x = t * 0.06;
  arches.forEach((arch, i) => { arch.material.opacity = 0.55 + Math.sin(t * 2.2 + i * 0.55) * 0.35; });
  motes.rotation.y = t * 0.04;
  stars.rotation.y = t * 0.008;
  starsMat.opacity = 0.8 + Math.sin(t * 1.4) * 0.12;

  for (const b of discoBeams) {
    b.mesh.rotation.x = Math.sin(t * b.speed + b.phase) * 0.26;
    b.mesh.rotation.z = Math.cos(t * (b.speed * 0.85) + b.phase) * 0.26;
    b.mesh.material.opacity = 0.05 + Math.abs(Math.sin(t * 1.6 + b.phase)) * 0.06;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    if (pt.delay > 0) { pt.delay -= dt; pt.mesh.visible = false; continue; }
    pt.mesh.visible = true;
    pt.life += dt;
    const p = Math.min(pt.life / pt.maxLife, 1);
    if (pt.type === "flash") { pt.mesh.scale.setScalar(1 + p * 2.8); pt.mesh.material.opacity = 1 - p; }
    else if (pt.type === "streak") { pt.mesh.scale.set(1 - p * 0.5, 1 + p * 2.2, 1 - p * 0.5); pt.mesh.material.opacity = 1 - p; }
    else { pt.mesh.position.lerpVectors(pt.start, pt.end, p); pt.mesh.material.opacity = 1 - p * 0.5; }
    if (p >= 1) { if (pt.onHit) pt.onHit(); scene.remove(pt.mesh); particles.splice(i, 1); }
  }
  renderer.render(scene, camera);
}
animate();
