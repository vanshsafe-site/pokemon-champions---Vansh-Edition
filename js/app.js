import * as THREE from "../lib/three/three.module.min.js";
import { GLTFLoader } from "../lib/three/GLTFLoader.js";
import { DRACOLoader } from "../lib/three/DRACOLoader.js";
import { resolvePokemon3DModel } from "./pokemon3d-api.js";
import { fetchPokemonData, calculateDamage, getEffectiveness, effectivenessLabel, TYPE_COLORS } from "./pokeapi.js";
import { startMusic, toggleMusic, playMoveSfx, playDamageSfx, playFaintSfx, playPokeballSfx, playPokemonCry } from "./audio.js";
import { createMoveVfxSystem } from "./move-vfx.js";

// Verified animated 3D roster (populated from js/animated-roster.json scan of all 1,206 GLBs)
const FAVORITE_NAMES = ["Greninja", "Charizard", "Pikachu", "Dragonite", "Scizor", "Infernape"];
let ANIMATED_ENTRIES = [
  { id: 658, name: "Greninja", formName: "regular", animCount: 1, model: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/658.glb", shinyModel: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/658.glb" },
  { id: 6,   name: "Charizard", formName: "regular", animCount: 1, model: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/6.glb", shinyModel: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/6.glb" },
  { id: 25,  name: "Pikachu", formName: "regular", animCount: 1, model: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/25.glb", shinyModel: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/25.glb" },
  { id: 149, name: "Dragonite", formName: "regular", animCount: 62, model: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/149.glb", shinyModel: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/149.glb" },
  { id: 212, name: "Scizor", formName: "regular", animCount: 1, model: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/212.glb", shinyModel: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/212.glb" },
  { id: 392, name: "Infernape", formName: "regular", animCount: 1, model: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/392.glb", shinyModel: "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/392.glb" },
];
let ANIMATED_ROSTER = ANIMATED_ENTRIES.map((e) => e.name);
const rosterByName = new Map(ANIMATED_ENTRIES.map((e) => [e.name.toLowerCase(), e]));

function getRosterEntry(name) {
  return rosterByName.get(String(name || "").toLowerCase()) || null;
}

async function loadScannedRoster() {
  try {
    const res = await fetch("./js/animated-roster.json");
    if (!res.ok) return;
    const all = await res.json();
    // Keep all battle-ready regular animated species + awesome Mega/G-Max/regional forms
    const filtered = all.filter((e) => {
      if (!e || !e.model || !e.animCount) return false;
      if (e.name === "Zygarde Cell" || e.name === "Cosmoem" || e.name === "Ditto") return false;
      return e.formName === "regular";
    });
    // Put our 6 handpicked favorites first, then sort the rest by Pokedex ID
    filtered.sort((a, b) => {
      const ia = FAVORITE_NAMES.indexOf(a.name);
      const ib = FAVORITE_NAMES.indexOf(b.name);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.id - b.id;
    });
    ANIMATED_ENTRIES = filtered;
    ANIMATED_ROSTER = filtered.map((e) => e.name);
    rosterByName.clear();
    filtered.forEach((e) => rosterByName.set(e.name.toLowerCase(), e));
    const pill = document.getElementById("roster-count-pill");
    if (pill) pill.textContent = `${filtered.length} Animated Pokémon`;
    buildHomeGrid(document.getElementById("home-search")?.value || "");
  } catch (_) {}
}

const POKEMON_CONFIG = {
  greninja:     { scale: 1.95, yOffset: 0.0,  rotOffset: 0, sat: 1.15 },
  charizard:    { scale: 2.35, yOffset: 0.0,  rotOffset: 0, sat: 1.35 },
  pikachu:      { scale: 1.15, yOffset: 0.0,  rotOffset: 0, sat: 1.25 },
  dragonite:    { scale: 2.25, yOffset: 0.0,  rotOffset: 0, sat: 1.25 },
  scizor:       { scale: 1.95, yOffset: 0.0,  rotOffset: 0, sat: 1.25 },
  infernape:    { scale: 2.15, yOffset: 0.0,  rotOffset: 0, sat: 1.25 },
  mewtwo:       { scale: 2.15, yOffset: 0.0,  rotOffset: 0, sat: 1.18 },
  skeledirge:   { scale: 2.1,  yOffset: -0.02, rotOffset: 0, sat: 1.22 },
  lugia:        { scale: 2.5,  yOffset: 0.35, rotOffset: 0, sat: 1.15 },
  moltres:      { scale: 2.2,  yOffset: 0.35, rotOffset: 0, sat: 1.28 },
  feraligatr:   { scale: 2.15, yOffset: 0.0,  rotOffset: 0, sat: 1.2 },
  zekrom:       { scale: 2.45, yOffset: 0.0,  rotOffset: 0, sat: 1.15 },
  dragapult:    { scale: 2.25, yOffset: 0.28, rotOffset: 0, sat: 1.18 },
  baxcalibur:   { scale: 2.35, yOffset: 0.0,  rotOffset: 0, sat: 1.18 },
  koraidon:     { scale: 2.4,  yOffset: 0.0,  rotOffset: 0, sat: 1.22 },
  miraidon:     { scale: 2.4,  yOffset: 0.25, rotOffset: 0, sat: 1.2 },
  gholdengo:    { scale: 1.85, yOffset: 0.0,  rotOffset: 0, sat: 1.22 },
  kingambit:    { scale: 2.1,  yOffset: 0.0,  rotOffset: 0, sat: 1.2 },
  annihilape:   { scale: 2.0,  yOffset: 0.0,  rotOffset: 0, sat: 1.18 },
  "flutter mane": { scale: 1.55, yOffset: 0.35, rotOffset: 0, sat: 1.2 },
  "chien-pao":  { scale: 2.0,  yOffset: 0.0,  rotOffset: 0, sat: 1.15 },
  "chi-yu":     { scale: 1.25, yOffset: 0.3,  rotOffset: 0, sat: 1.28 },
  "ting-lu":    { scale: 2.35, yOffset: 0.0,  rotOffset: 0, sat: 1.15 },
  "wo-chien":   { scale: 2.05, yOffset: 0.0,  rotOffset: 0, sat: 1.18 },
};

const container = document.getElementById("arena-3d");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040714);
scene.fog = new THREE.FogExp2(0x040714, 0.018);

// Fixed Over-The-Shoulder Champions Camera + Intro Orbit State
const FIXED_CAM_POS = new THREE.Vector3(-3.75, 2.85, 7.65);
const FIXED_CAM_LOOK = new THREE.Vector3(0.75, 1.0, -1.8);
const ARENA_MIDPOINT = new THREE.Vector3(0.4, 0.95, -0.35);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.copy(FIXED_CAM_POS);
const currentCamLook = FIXED_CAM_LOOK.clone();
camera.lookAt(currentCamLook);

let introActive = false;
let introTimer = 0;
let introTimers = [];
const INTRO_DURATION = 4.6;
let lockCountdown = 0;
let lockInterval = null;
let breakCamActive = false;
let breakCamIndex = 0;
let moveCamShot = null; // { pos, look, speed }
let moveCamSeq = 0;

// Camera angles for attack charge (focus attacker) & impact (switch to defender)
const MOVE_CHARGE_CAMS = {
  player: { pos: new THREE.Vector3(-4.15, 1.85, 4.95), look: new THREE.Vector3(-1.95, 1.1, 2.75), speed: 0.11 },
  foe:    { pos: new THREE.Vector3(5.05, 2.05, -5.75), look: new THREE.Vector3(2.75, 1.15, -3.45), speed: 0.11 },
};
const MOVE_HIT_CAMS = {
  player: { pos: new THREE.Vector3(0.85, 1.95, 0.35),  look: new THREE.Vector3(-1.95, 1.05, 2.75), speed: 0.14 },
  foe:    { pos: new THREE.Vector3(-0.35, 2.15, -0.55), look: new THREE.Vector3(2.75, 1.15, -3.45), speed: 0.14 },
};
const MOVE_WIDE_HIT_CAMS = {
  player: { pos: new THREE.Vector3(2.35, 2.8, 1.4),    look: new THREE.Vector3(-1.95, 0.85, 2.75), speed: 0.12 },
  foe:    { pos: new THREE.Vector3(-1.95, 2.95, -0.9), look: new THREE.Vector3(2.75, 0.9, -3.45), speed: 0.12 },
};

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

// Cinematic camera shots cycled during the 4-second breaks (aligned to widened stage positions)
const BREAK_CAMERA_SHOTS = [
  { pos: new THREE.Vector3(-4.9, 1.6, 3.1),   look: new THREE.Vector3(-1.95, 1.05, 2.75) }, // Low hero: Player
  { pos: new THREE.Vector3(5.6, 1.75, -1.2),  look: new THREE.Vector3(2.75, 1.15, -3.45) }, // Low hero: Opponent
  { pos: new THREE.Vector3(-6.8, 2.35, -1.2), look: new THREE.Vector3(0.4, 1.0, -0.35) },   // Side-on duel
  { pos: new THREE.Vector3(0.4, 6.8, 8.6),    look: new THREE.Vector3(0.4, 0.9, -0.35) },   // High stadium sweep
];

// Balanced 3-Point Stadium Lighting with Real Soft Shadows
scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 0.78));
const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
keyLight.position.set(5, 14, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 36;
keyLight.shadow.camera.left = -10;
keyLight.shadow.camera.right = 10;
keyLight.shadow.camera.top = 10;
keyLight.shadow.camera.bottom = -10;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
rimLight.position.set(-7, 7, -8);
scene.add(rimLight);
const warmRim = new THREE.DirectionalLight(0xfbbf24, 0.45);
warmRim.position.set(7, 4, -4);
scene.add(warmRim);
const overheadLight = new THREE.SpotLight(0xffffff, 2.2, 42, Math.PI * 0.4, 0.55, 1.0);
overheadLight.position.set(0, 12.5, 0);
scene.add(overheadLight);

// ── Custom GLSL Atmospheric Sky Dome (Live-Transitions Between Stadium Themes!) ──
const skyUniforms = {
  uTime: { value: 0 },
  uHorizon: { value: new THREE.Color(0.08, 0.09, 0.24) },
  uMid: { value: new THREE.Color(0.03, 0.045, 0.14) },
  uZenith: { value: new THREE.Color(0.01, 0.015, 0.05) },
  uAurora1: { value: new THREE.Color(0.05, 0.22, 0.38) },
  uAurora2: { value: new THREE.Color(0.22, 0.07, 0.28) },
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(75, 48, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uHorizon;
      uniform vec3 uMid;
      uniform vec3 uZenith;
      uniform vec3 uAurora1;
      uniform vec3 uAurora2;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.35, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.92, h));
        float wave = sin(dir.x * 5.0 + uTime * 0.25) * cos(dir.z * 4.5 - uTime * 0.18);
        float band = smoothstep(0.12, 0.38, h) * (1.0 - smoothstep(0.38, 0.72, h));
        col += mix(uAurora1, uAurora2, wave * 0.5 + 0.5) * band * 0.32;
        float rim = exp(-h * 9.5);
        col += uHorizon * rim * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(skyDome);

// ── Live-Transitioning Stadium Theme Presets (one seamless stadium!) ──
const STADIUM_THEMES = [
  {
    id: "aurora", label: "Arena: Aurora",
    horizon: 0x14173d, mid: 0x080b24, zenith: 0x02040d, aurora1: 0x0d3861, aurora2: 0x381247,
    floorBase: 0x060916, arch: 0x38bdf8, wall: 0x131738, fog: 0x040714, starsOpacity: 0.9,
    keyCol: 0xfff7ed, keyInt: 1.35, hemiSky: 0xdbeafe, hemiInt: 0.78,
  },
  {
    id: "gold", label: "Arena: Gold",
    horizon: 0x3d220a, mid: 0x1f1108, zenith: 0x0b0604, aurora1: 0xb45309, aurora2: 0x7c2d12,
    floorBase: 0x120a05, arch: 0xfacc15, wall: 0x2a180d, fog: 0x140a04, starsOpacity: 0.65,
    keyCol: 0xfde68a, keyInt: 1.55, hemiSky: 0xfef3c7, hemiInt: 0.85,
  },
  {
    id: "day", label: "Arena: Daylight",
    horizon: 0x60a5fa, mid: 0x2563eb, zenith: 0x1e3a8a, aurora1: 0xe0f2fe, aurora2: 0x93c5fd,
    floorBase: 0x0f1f3d, arch: 0xffffff, wall: 0x1e3a5f, fog: 0x1e3a8a, starsOpacity: 0.08,
    keyCol: 0xffffff, keyInt: 1.75, hemiSky: 0xe0f2fe, hemiInt: 1.15,
  },
];
let themeIdx = 0;
let currentTheme = STADIUM_THEMES[0];
let autoThemeTimer = 0;
const AUTO_THEME_INTERVAL = 18; // seconds between automatic smooth arena transitions
const _tCol = new THREE.Color();

function cycleStadiumTheme(silent = false) {
  themeIdx = (themeIdx + 1) % STADIUM_THEMES.length;
  currentTheme = STADIUM_THEMES[themeIdx];
  autoThemeTimer = 0;
  const btn = document.getElementById("btn-theme");
  if (btn) btn.textContent = currentTheme.label;
  if (!silent) showToast(`Stadium transitioning → ${currentTheme.label.replace("Arena: ", "")}`, "skip");
}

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

// ── Custom GLSL Photorealistic Wet-Obsidian Holographic Stadium Floor ──
const floorUniforms = {
  uTime: { value: 0 },
  uBase: { value: new THREE.Color(0x060916) },
  uPlayerPos: { value: new THREE.Vector2(-1.95, 2.75) },
  uFoePos: { value: new THREE.Vector2(2.75, -3.45) },
  uPlayerCol: { value: new THREE.Color(0x38bdf8) },
  uFoeCol: { value: new THREE.Color(0xfacc15) },
};
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(24, 96),
  new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBase;
      uniform vec2 uPlayerPos;
      uniform vec2 uFoePos;
      uniform vec3 uPlayerCol;
      uniform vec3 uFoeCol;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        vec3 base = uBase;

        // Subtle high-tech arena grid lines
        vec2 grid = abs(fract(p * 1.15 - 0.5) - 0.5) / fwidth(p * 1.15);
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        base += vec3(0.09, 0.16, 0.32) * line * 0.24 * (1.0 - smoothstep(8.0, 20.0, dist));

        // Crisp anti-aliased Championship center ring & divider line
        float rOuter = smoothstep(0.09, 0.0, abs(dist - 4.8));
        float rInner = smoothstep(0.07, 0.0, abs(dist - 1.55));
        float centerBand = smoothstep(0.06, 0.0, abs(p.x * 0.78 + p.y * 0.62));
        base += vec3(0.28, 0.72, 1.0) * rOuter * 0.55;
        base += vec3(0.98, 0.82, 0.25) * rInner * 0.65;
        base += vec3(0.35, 0.55, 0.95) * centerBand * smoothstep(5.0, 1.2, abs(dist - 1.55)) * 0.22;

        // Animated energy pulse sweeping outward from center
        float pulseR = mod(uTime * 2.2, 16.0);
        float pulse = smoothstep(0.75, 0.0, abs(dist - pulseR)) * (1.0 - pulseR / 16.0);
        base += vec3(0.22, 0.78, 1.0) * pulse * 0.28;

        // Dynamic Fresnel reflection sheen from overhead stadium lights
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(viewDir.y, 0.0), 3.2);
        base += vec3(0.14, 0.22, 0.42) * fresnel * 0.62;

        // Wet specular stage glow pools radiating beneath both fighters
        float dp = length(p - uPlayerPos);
        float df = length(p - uFoePos);
        base += uPlayerCol * exp(-dp * dp * 0.16) * 0.42;
        base += uFoeCol * exp(-df * df * 0.16) * 0.42;

        // Smooth edge vignette into stadium wall shadow
        float vig = 1.0 - smoothstep(10.0, 22.0, dist);
        base *= (0.45 + 0.55 * vig);

        gl_FragColor = vec4(base, 1.0);
      }
    `,
  })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Subtle GLSL Volumetric Overhead Spotlight Cones illuminating both stages
function createVolumetricCone(targetPos, colorHex) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(colorHex) } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float vertical = smoothstep(0.0, 0.45, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        float rim = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float alpha = vertical * pow(rim, 1.5) * 0.085;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 2.35, 13.5, 32, 1, true), mat);
  cone.position.set(targetPos.x, 6.75, targetPos.z);
  scene.add(cone);
  return cone;
}
createVolumetricCone(new THREE.Vector3(-1.95, 0, 2.75), 0x38bdf8);
createVolumetricCone(new THREE.Vector3(2.75, 0, -3.45), 0xfacc15);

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

// Fixed Pokemon Slots (~2 steps extra distance between trainers)
const slots = {
  player: { group: new THREE.Group(), pos: new THREE.Vector3(-1.95, 0, 2.75), pivot: null, model: null, mixer: null, token: 0, data: null, shiny: false, hitTimer: 0, stageRing: null, spawnProgress: 0 },
  foe: { group: new THREE.Group(), pos: new THREE.Vector3(2.75, 0, -3.45), pivot: null, model: null, mixer: null, token: 0, data: null, shiny: false, hitTimer: 0, stageRing: null, spawnProgress: 0 },
};
slots.player.group.position.copy(slots.player.pos);
slots.foe.group.position.copy(slots.foe.pos);

function createPokemonStage(accentColor) {
  const stage = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.38, 0.14, 64),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.22, metalness: 0.78 })
  );
  base.receiveShadow = true;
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

function computeGroundedBounds(root) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const bodyPts = [];
  const allPts = [];

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes.position) return;
    const n = (obj.name || "").toLowerCase();
    // Skip obvious stray VFX / flame / shadow / helper meshes that distort grounding
    const isHelper = /effect|shadow|dummy|locator|fx_|_fx|particle|aura|beam|flame_obj|bird/.test(n);
    const pos = obj.geometry.attributes.position;
    const stride = Math.max(1, Math.floor(pos.count / 160));
    if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();

    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i);
      if (obj.isSkinnedMesh && obj.skeleton) obj.applyBoneTransform(i, v);
      v.applyMatrix4(obj.matrixWorld);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) continue;
      const pt = [v.x, v.y, v.z];
      allPts.push(pt);
      if (!isHelper) bodyPts.push(pt);
    }
  });

  const pts = bodyPts.length >= 20 ? bodyPts : allPts;
  if (!pts.length) {
    return { size: new THREE.Vector3(1, 1, 1), minY: 0, anchorX: 0, anchorZ: 0 };
  }

  const ys = pts.map((p) => p[1]).sort((a, b) => a - b);
  const xs = pts.map((p) => p[0]).sort((a, b) => a - b);
  const zs = pts.map((p) => p[2]).sort((a, b) => a - b);

  // Use robust percentiles (2%–98%) so thin stray spikes below feet don't float the model (e.g. Skeledirge)
  const q = (arr, frac) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * frac)))];
  const minY = q(ys, 0.02);
  const maxY = q(ys, 0.98);
  const size = new THREE.Vector3(
    Math.max(0.01, q(xs, 0.98) - q(xs, 0.02)),
    Math.max(0.01, maxY - minY),
    Math.max(0.01, q(zs, 0.98) - q(zs, 0.02))
  );

  // Anchor X/Z using the MEDIAN of vertices (so long tails like Mewtwo's never yank the body off-center!)
  const midX = q(xs, 0.5);
  const midZ = q(zs, 0.5);
  return { size, minY, anchorX: midX, anchorZ: midZ };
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
  const start = side === "player" ? new THREE.Vector3(-4.8, 1.85, 6.2) : new THREE.Vector3(6.2, 2.3, -6.5);
  const end = slot.pos.clone().add(new THREE.Vector3(0, STAGE_TOP_Y + 0.18, 0));
  ball.position.copy(start);
  scene.add(ball);
  playPokeballSfx();
  activeBalls.push({ mesh: ball, start, end, t: 0, duration: 0.52, onPop, popped: false });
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
    const end = side === "player" ? new THREE.Vector3(-4.8, 1.85, 6.2) : new THREE.Vector3(6.2, 2.3, -6.5);
    ball.position.copy(start);
    scene.add(ball);
    activeBalls.push({ mesh: ball, start, end, t: 0, duration: 0.48, onPop: onComplete, popped: false });
  }, 380);
}

function loadGlbWithRetry(url, retries = 2) {
  if (!url) return Promise.reject(new Error("Empty GLB URL"));
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const tryLoad = () => {
      attempt++;
      gltfLoader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          if (attempt <= retries) {
            setTimeout(tryLoad, 450 * attempt);
          } else {
            reject(err || new Error(`Failed to load ${url}`));
          }
        }
      );
    };
    tryLoad();
  });
}

async function loadSlot(side, name, isShiny, existingData = null) {
  const slot = slots[side];
  const token = ++slot.token;
  slot.shiny = isShiny;

  const entry = getRosterEntry(name);
  if (existingData) {
    slot.data = existingData;
    updateHud();
  } else {
    try {
      const data = await fetchPokemonData(entry ? entry.id : name);
      if (slot.token !== token) return;
      data.name = name;
      slot.data = data;
      // Keep team member data synced
      const team = side === "player" ? playerBattleTeam : foeBattleTeam;
      const idx = side === "player" ? playerActiveIdx : foeActiveIdx;
      if (team[idx] && team[idx].name === name) team[idx].data = data;
      updateHud();
    } catch (_) {}
  }

  if (slot.pivot) {
    slot.group.remove(slot.pivot);
    slot.pivot = null;
    slot.model = null;
    slot.mixer = null;
    slot.typeAura = null;
  }

  // Build ordered URL candidates: try shiny first (if rolled), then ALWAYS fall back to regular model!
  const regularUrl = entry ? entry.model : await resolvePokemon3DModel(name, false);
  const shinyUrl = isShiny ? (entry?.shinyModel || await resolvePokemon3DModel(name, true)) : null;
  const candidates = [];
  if (shinyUrl && shinyUrl !== regularUrl) candidates.push({ url: shinyUrl, isShiny: true });
  if (regularUrl) candidates.push({ url: regularUrl, isShiny: false });

  let gltf = null;
  let usedShiny = false;
  for (const cand of candidates) {
    if (slot.token !== token) return;
    try {
      const loaded = await loadGlbWithRetry(cand.url, 2);
      if (slot.token !== token) return;
      // If a shiny model is static (0 anims) and we still have a regular model to try, prefer the animated regular one
      if ((!loaded.animations || !loaded.animations.length) && cand.isShiny && candidates.length > 1) {
        continue;
      }
      gltf = loaded;
      usedShiny = cand.isShiny;
      break;
    } catch (_) {
      // Try next candidate (e.g. shiny failed/404 -> fall back to regular)
    }
  }

  if (!gltf || slot.token !== token) return;
  if (slot.shiny !== usedShiny) {
    slot.shiny = usedShiny;
    updateHud();
  }

  const model = gltf.scene;
  const baseCfg = POKEMON_CONFIG[name.toLowerCase()];
  const cfg = {
    scale: (entry && entry.scale) ? entry.scale : (baseCfg?.scale ?? 1.6),
    yOffset: (entry && typeof entry.yOffset === "number") ? entry.yOffset : (baseCfg?.yOffset ?? 0),
    rotOffset: baseCfg?.rotOffset ?? 0,
    sat: baseCfg?.sat ?? 1.2,
  };
  tuneModelMaterials(model, cfg.sat);

  let mixer = null;
  if (gltf.animations && gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    // Prefer an idle/wait/stand clip when a model has multiple animations (e.g. Mewtwo, Dragonite, Feraligatr)
    const idleClip =
      gltf.animations.find((a) => /idle|wait|stand|breath|stay|ba_wait|0000/i.test(a.name || "")) ||
      gltf.animations[0];
    mixer.clipAction(idleClip).play();
    mixer.update(0.05);
  }

  const raw = computeGroundedBounds(model);
  const maxDim = Math.max(raw.size.x, raw.size.y, raw.size.z) || 1;
  const scale = cfg.scale / maxDim;
  model.scale.setScalar(scale);

  const scaled = computeGroundedBounds(model);
  model.position.x -= scaled.anchorX;
  model.position.z -= scaled.anchorZ;
  model.position.y -= scaled.minY - cfg.yOffset;

  const pivot = new THREE.Group();
  pivot.position.set(0, STAGE_TOP_Y, 0);
  pivot.add(model);

  const other = side === "player" ? slots.foe : slots.player;
  pivot.rotation.y = Math.atan2(other.pos.x - slot.pos.x, other.pos.z - slot.pos.z) + cfg.rotOffset;
  pivot.scale.setScalar(0.001);

  // Attach full-body type-based aura (moves cleanly with any animation, hides raw GLB look)
  slot.typeAura = attachTypeAura(model, pivot, slot.data?.types || [], scaled);

  slot.group.add(pivot);
  slot.pivot = pivot;
  slot.model = model;
  slot.baseScale = scale;
  slot.spawnProgress = -1;
  slot.mixer = mixer;

  throwPokeball(side, slot, () => {
    if (slot.token !== token) return;
    spawnImpactBurst(slot.pos, side === "player" ? 0x38bdf8 : 0xfacc15);
    const fallbackCry = entry && entry.id
      ? `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${entry.id}.ogg`
      : null;
    const cryUrl = slot.data?.cry || fallbackCry;
    if (cryUrl) playPokemonCry(cryUrl, 0.62, 1.0);
    slot.spawnProgress = 0;
  });
}

// ── Full-Body Type-Based Aura (hides rawness of GLB models, zero anchor drift) ──
function attachTypeAura(model, pivot, types, scaledBounds) {
  const primaryName = (types && types[0]) || "normal";
  const secondaryName = (types && types[1]) || primaryName;
  const col1 = new THREE.Color(TYPE_COLORS[primaryName] || "#94a3b8");
  const col2 = new THREE.Color(TYPE_COLORS[secondaryName] || "#e2e8f0");

  const h = Math.max(0.75, scaledBounds?.size?.y || 1.6);
  const w = Math.max(0.55, Math.max(scaledBounds?.size?.x || 1.0, scaledBounds?.size?.z || 1.0) * 0.56);

  // 1. Subtle bone-tracked emissive tint on the model itself (100% locked to animation!)
  model.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    child.castShadow = true;
    child.receiveShadow = true;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach((m) => {
      if ("emissive" in m) {
        m.emissive = col1.clone();
        m.emissiveIntensity = 0.14;
        m.needsUpdate = true;
      }
    });
  });

  // 2. Custom GLSL Holographic Fresnel Energy Shroud (smooth view-dependent rim glow)
  const shroudGeo = new THREE.CylinderGeometry(w * 1.18, w * 0.96, h * 1.22, 48, 1, true);
  shroudGeo.translate(0, h * 0.58, 0);
  const shroudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor1: { value: col1.clone() },
      uColor2: { value: col2.clone() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewPos))), 2.2);
        float vertical = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float scan = 0.65 + 0.35 * sin(vUv.y * 28.0 - uTime * 5.0);
        vec3 col = mix(uColor1, uColor2, vUv.y);
        gl_FragColor = vec4(col, fresnel * vertical * scan * 0.48);
      }
    `,
  });
  const shroud = new THREE.Mesh(shroudGeo, shroudMat);
  pivot.add(shroud);

  // 3. Soft radial glow core enveloping the Pokémon body center
  const haloMat = new THREE.SpriteMaterial({
    map: glowDotTex,
    color: col2,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, h * 0.52, 0);
  const haloScale = Math.max(w, h) * 1.85;
  halo.scale.set(haloScale, haloScale * 1.05, 1);
  pivot.add(halo);

  // 4. Colored PointLight casting type-matched glow onto the Pokémon & circular stage
  const light = new THREE.PointLight(col1.getHex(), 1.8, 5.5, 1.5);
  light.position.set(0, h * 0.62, 0.2);
  pivot.add(light);

  // 5. Gently rising, orbiting type-colored aura wisps around the full silhouette
  const wisps = [];
  const wispCount = 12;
  for (let i = 0; i < wispCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowDotTex,
      color: i % 2 === 0 ? col1 : col2,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const s = 0.08 + Math.random() * 0.08;
    sp.scale.setScalar(s);
    pivot.add(sp);
    wisps.push({
      sprite: sp,
      angle: (i / wispCount) * Math.PI * 2,
      radius: w * (0.72 + Math.random() * 0.45),
      life: Math.random(),
      speed: 0.35 + Math.random() * 0.3,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.65 + Math.random() * 0.45),
      height: h * 1.15,
      baseScale: s,
    });
  }

  return { shroud, shroudMat, halo, haloMat, haloScale, light, wisps, phase: Math.random() * Math.PI * 2 };
}

function updateTypeAura(aura, dt, t) {
  if (!aura) return;
  const pulse = 0.86 + Math.sin(t * 2.4 + aura.phase) * 0.14;
  if (aura.shroudMat.uniforms?.uTime) {
    aura.shroudMat.uniforms.uTime.value = t;
  } else {
    aura.shroudMat.opacity = 0.12 + Math.sin(t * 2.1 + aura.phase) * 0.05;
  }
  aura.shroud.rotation.y = t * 0.35;
  aura.haloMat.opacity = 0.19 + Math.sin(t * 1.8 + aura.phase) * 0.05;
  aura.halo.scale.set(aura.haloScale * pulse, aura.haloScale * 1.05 * pulse, 1);
  aura.light.intensity = 1.65 + Math.sin(t * 2.6 + aura.phase) * 0.35;

  for (const w of aura.wisps) {
    w.life += dt * w.speed;
    if (w.life >= 1) w.life = 0;
    w.angle += dt * w.orbitSpeed;
    const p = w.life;
    w.sprite.position.set(
      Math.cos(w.angle) * w.radius,
      0.08 + p * w.height,
      Math.sin(w.angle) * w.radius
    );
    w.sprite.material.opacity = Math.sin(p * Math.PI) * 0.78;
    w.sprite.scale.setScalar(w.baseScale * (0.75 + Math.sin(p * Math.PI) * 0.45));
  }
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

function showToast(msg, logKind = "") {
  const el = document.getElementById("battle-toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 1900);
  if (logKind !== "skip") addBattleLog(msg, logKind);
}

function addBattleLog(msg, kind = "") {
  const box = document.getElementById("log-entries");
  if (!box || /^Get ready|^Thinking break|^Next turn/i.test(msg)) return;
  const row = document.createElement("div");
  row.className = `log-entry${kind ? " " + kind : ""}`;
  row.textContent = msg;
  box.appendChild(row);
  while (box.children.length > 40) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

function spawnDamagePopup(worldPos, dmg, mult, crit) {
  const layer = document.getElementById("dmg-layer");
  if (!layer) return;
  const v = worldPos.clone().add(new THREE.Vector3(0, 1.85, 0)).project(camera);
  const x = (v.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
  if (v.z > 1) return;

  const el = document.createElement("div");
  let cls = "dmg-pop";
  let tag = "";
  if (mult === 0) { cls += " resist"; tag = "IMMUNE"; }
  else if (mult >= 4) { cls += " extreme"; tag = "4× EXTREMELY EFFECTIVE"; }
  else if (mult >= 2) { cls += " super"; tag = "SUPER EFFECTIVE"; }
  else if (mult < 1) { cls += " resist"; tag = "RESISTED"; }
  if (crit && mult > 0) { cls += " crit"; tag = tag ? `CRIT • ${tag}` : "CRITICAL HIT!"; }

  el.className = cls;
  el.style.left = `${Math.max(60, Math.min(window.innerWidth - 60, x))}px`;
  el.style.top = `${Math.max(70, Math.min(window.innerHeight - 90, y))}px`;
  el.innerHTML = `${mult === 0 ? "0" : `-${dmg}`}${tag ? `<span class="dmg-tag">${tag}</span>` : ""}`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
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

function clearIntroTimers() {
  introTimers.forEach((id) => clearTimeout(id));
  introTimers = [];
}

function lockMenuForSeconds(seconds, labelPrefix, useBreakCam = true) {
  clearInterval(lockInterval);
  menuLocked = true;
  breakCamActive = useBreakCam;
  if (useBreakCam) {
    breakCamIndex = (breakCamIndex + 1) % BREAK_CAMERA_SHOTS.length;
  }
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
      if (useBreakCam && lockCountdown === 2) {
        breakCamIndex = (breakCamIndex + 1) % BREAK_CAMERA_SHOTS.length;
      }
      showToast(`${labelPrefix} ${lockCountdown}s`);
    }
  }, 1000);
}

// ── 6v6 Team & Game Mode / Battle Tower State ──
const BEST_STREAK_KEY = "phd_champions_best_streak_v1";
let currentMode = "6v6"; // "6v6" | "tower" | "3v3"
let towerFloor = 1;
let towerStreak = 0;
let bestStreak = Number(localStorage.getItem(BEST_STREAK_KEY) || "0") || 0;
let currentRivalName = "Random Rival";

const TOWER_TRAINERS = [
  { name: "Ace Trainer Kai",      tier: "standard" },
  { name: "Veteran Maya",         tier: "standard" },
  { name: "Battle Girl Sora",     tier: "strong" },
  { name: "Dragon Tamer Leo",     tier: "strong" },
  { name: "Elite Four Elena",     tier: "elite" },
  { name: "Tower Tycoon Jin",     tier: "elite" },
  { name: "Champion Cynthia",     tier: "boss" },
  { name: "Grandmaster Leon",     tier: "boss" },
];

const UBER_POOL = ["Mewtwo", "Lugia", "Zekrom", "Koraidon", "Miraidon", "Eternatus", "Marshadow", "Landorus", "Dragonite", "Flutter Mane", "Chien-Pao", "Chi-Yu", "Kingambit", "Gholdengo", "Dragapult", "Urshifu"];
const STRONG_POOL = ["Greninja", "Charizard", "Dragonite", "Scizor", "Infernape", "Skeledirge", "Baxcalibur", "Garganacl", "Archaludon", "Gliscor", "Annihilape", "Feraligatr", "Great Tusk", "Iron Moth", "Iron Crown", "Gouging Fire", "Mimikyu", "Kleavor"];

let selectedTeamNames = ["Greninja", "Charizard", "Pikachu", "Dragonite", "Scizor", "Infernape"];
let playerBattleTeam = []; // [{ name, shiny, data, fainted }]
let foeBattleTeam = [];
let playerActiveIdx = 0;
let foeActiveIdx = 0;
let forcedSwitchActive = false;
let matchStats = { turns: 0, kos: 0, crits: 0, superHits: 0, totalDamage: 0, switches: 0 };

function getTeamSizeForMode() {
  return currentMode === "3v3" ? 3 : 6;
}

function pickTowerTeam(floor) {
  const trainer = TOWER_TRAINERS[Math.min(TOWER_TRAINERS.length - 1, floor - 1)];
  const pool =
    trainer.tier === "boss" ? UBER_POOL
    : trainer.tier === "elite" ? [...new Set([...UBER_POOL.slice(0, 10), ...STRONG_POOL])]
    : trainer.tier === "strong" ? STRONG_POOL
    : ANIMATED_ROSTER;
  const valid = pool.filter((n) => ANIMATED_ROSTER.includes(n));
  const picked = [];
  const bag = [...valid];
  while (picked.length < 6 && bag.length > 0) {
    picked.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]);
  }
  while (picked.length < 6) {
    picked.push(ANIMATED_ROSTER[Math.floor(Math.random() * ANIMATED_ROSTER.length)]);
  }
  return { trainerName: trainer.name, team: picked };
}

function updateModeUi() {
  const bestEl = document.getElementById("best-streak-home");
  if (bestEl) bestEl.textContent = String(bestStreak);
  const startBtn = document.getElementById("btn-start-battle");
  const modeMeta = document.getElementById("mode-meta");
  if (startBtn) {
    startBtn.textContent =
      currentMode === "tower" ? `ENTER BATTLE TOWER (FLOOR ${towerFloor})`
      : currentMode === "3v3" ? "START 3v3 QUICK BATTLE"
      : "START 6v6 BATTLE";
  }
  if (modeMeta) {
    const desc =
      currentMode === "tower" ? `Win-streak ladder vs named rivals • Current Streak: <strong>${towerStreak}</strong> • Best: <strong>${bestStreak}</strong>`
      : currentMode === "3v3" ? `Fast VGC-style 3v3 skirmish (uses your first 3 Pokémon) • Best Tower Streak: <strong>${bestStreak}</strong>`
      : `Full 6v6 team battle • Best Tower Streak: <strong>${bestStreak}</strong>`;
    modeMeta.innerHTML = desc;
  }
  const hudPill = document.getElementById("tower-hud-pill");
  if (hudPill) {
    if (currentMode === "tower") {
      hudPill.classList.remove("hidden");
      hudPill.textContent = `Tower #${towerFloor} • ${currentRivalName} • Streak ${towerStreak} (Best ${bestStreak})`;
    } else if (currentMode === "3v3") {
      hudPill.classList.remove("hidden");
      hudPill.textContent = `3v3 Quick Battle`;
    } else {
      hudPill.classList.add("hidden");
    }
  }
}

function renderPartyBalls(elId, team, activeIdx) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = "";
  team.forEach((m, i) => {
    const dot = document.createElement("span");
    dot.className = "p-ball" + (m.fainted ? " fainted" : i === activeIdx ? " active" : "");
    dot.title = `${m.name}${m.fainted ? " (Fainted)" : ""}`;
    el.appendChild(dot);
  });
}

function updateHud() {
  const p = slots.player.data;
  const f = slots.foe.data;
  renderPartyBalls("player-balls", playerBattleTeam, playerActiveIdx);
  renderPartyBalls("foe-balls", foeBattleTeam, foeActiveIdx);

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

  const switchBtn = document.getElementById("btn-switch");
  const hasBenchAlive = playerBattleTeam.some((m, i) => i !== playerActiveIdx && !m.fainted);
  if (switchBtn) {
    switchBtn.disabled = battleOver || busy || menuLocked || !hasBenchAlive;
  }

  const stack = document.getElementById("move-stack");
  stack.innerHTML = "";
  if (p && p.moves) {
    for (const move of p.moves) {
      const mult = f ? getEffectiveness(move.type, f.types) : 1;
      const eff = effectivenessLabel(mult);
      const effCls = mult === 0 ? "eff-immune" : mult >= 4 ? "eff-extreme" : mult >= 2 ? "eff-super" : mult < 1 ? "eff-resist" : "";
      const btn = document.createElement("button");
      btn.className = "move-pill";
      btn.disabled = battleOver || busy || menuLocked || forcedSwitchActive || move.pp <= 0;
      btn.innerHTML = `
        <span class="move-type-dot" style="background:${TYPE_COLORS[move.type] || "#64748b"}">${move.type.slice(0, 3)}</span>
        <div class="move-info">
          <div class="move-title">${move.name}</div>
          <div class="move-eff ${effCls}">${eff}${move.priority > 0 ? " • Priority" : ""}</div>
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
  forcedSwitchActive = false;
  moveCamShot = null;
  moveCamSeq++;
  document.getElementById("switch-modal").classList.add("hidden");
  const pAlive = playerBattleTeam.filter((m) => !m.fainted).length;
  const fAlive = foeBattleTeam.filter((m) => !m.fainted).length;
  const title = document.getElementById("result-title");
  const sub = document.getElementById("result-sub");
  const retryBtn = document.getElementById("btn-retry");

  if (currentMode === "tower") {
    if (playerWon) {
      towerStreak++;
      if (towerStreak > bestStreak) {
        bestStreak = towerStreak;
        localStorage.setItem(BEST_STREAK_KEY, String(bestStreak));
      }
      const clearedFloor = towerFloor;
      towerFloor++;
      title.textContent = `FLOOR ${clearedFloor} CLEARED!`;
      title.classList.remove("defeat");
      sub.textContent = `Defeated ${currentRivalName}! Streak: ${towerStreak} • Best: ${bestStreak}`;
      retryBtn.textContent = `Next Battle (Floor ${towerFloor}) →`;
      retryBtn.dataset.action = "next-tower";
    } else {
      const endedStreak = towerStreak;
      towerStreak = 0;
      towerFloor = 1;
      title.textContent = "TOWER RUN ENDED";
      title.classList.add("defeat");
      sub.textContent = `Defeated by ${currentRivalName}. Streak: ${endedStreak} • Best: ${bestStreak}`;
      retryBtn.textContent = "Restart Tower";
      retryBtn.dataset.action = "restart-tower";
    }
  } else {
    title.textContent = playerWon ? "VICTORY!" : "DEFEAT!";
    title.classList.toggle("defeat", !playerWon);
    const label = currentMode === "3v3" ? "3v3" : "6v6";
    sub.textContent = playerWon
      ? `You won the ${label} battle! Remaining Pokémon: ${pAlive} - ${fAlive}`
      : `Your entire team fainted! Final score: ${pAlive} - ${fAlive}`;
    retryBtn.textContent = "Retry";
    retryBtn.dataset.action = "retry";
  }

  const badgeEl = document.getElementById("result-badge");
  const statsEl = document.getElementById("result-stats");
  if (badgeEl) {
    let badgeText = "";
    if (currentMode === "tower" && playerWon) {
      if (towerStreak >= 8) badgeText = "👑 Grandmaster Crown";
      else if (towerStreak >= 5) badgeText = "🥈 Tower Silver Medal";
      else if (towerStreak >= 3) badgeText = "🥉 Bronze Ribbon Unlocked";
    } else if (playerWon && matchStats.kos >= 3 && matchStats.turns <= 8) {
      badgeText = "⚡ Sweep Victory";
    }
    badgeEl.textContent = badgeText;
    badgeEl.classList.toggle("hidden", !badgeText);
  }
  if (statsEl) {
    statsEl.innerHTML = [
      { lbl: "Turns", val: matchStats.turns },
      { lbl: "KOs", val: matchStats.kos },
      { lbl: "Crits", val: matchStats.crits },
      { lbl: "Super Eff.", val: matchStats.superHits },
      { lbl: "Damage", val: matchStats.totalDamage },
      { lbl: "Switches", val: matchStats.switches },
    ].map((s) => `<div class="r-stat"><div class="rs-val">${s.val}</div><div class="rs-lbl">${s.lbl}</div></div>`).join("");
  }

  updateModeUi();
  updateHud();
  document.getElementById("result-modal").classList.remove("hidden");
}

function pickBestFoeSwitchIndex() {
  const candidates = foeBattleTeam
    .map((m, i) => ({ m, i }))
    .filter(({ m, i }) => !m.fainted && i !== foeActiveIdx);
  if (!candidates.length) return -1;
  // Prefer a healthy foe whose moves/type match well against player's active Pokémon
  const pTypes = slots.player.data?.types || [];
  let best = candidates[0];
  let bestScore = -999;
  for (const c of candidates) {
    let score = Math.random() * 0.5;
    if (c.m.data && pTypes.length) {
      for (const mv of c.m.data.moves || []) {
        score = Math.max(score, getEffectiveness(mv.type, pTypes));
      }
    }
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best.i;
}

function openSwitchModal(isForced = false) {
  forcedSwitchActive = isForced;
  const modal = document.getElementById("switch-modal");
  const title = document.getElementById("switch-title");
  const cancelBtn = document.getElementById("btn-close-switch");
  const grid = document.getElementById("switch-grid");
  title.textContent = isForced ? "Pokémon Fainted! Choose Your Next Fighter" : "Switch Pokémon (Uses Your Turn!)";
  cancelBtn.style.display = isForced ? "none" : "";

  grid.innerHTML = "";
  playerBattleTeam.forEach((m, i) => {
    const entry = getRosterEntry(m.name);
    const sprite = (m.data && m.data.icon) || (entry ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${entry.id}.png` : "");
    const hpPct = m.data ? Math.max(0, Math.round((m.data.hp / m.data.maxHp) * 100)) : 100;
    const isActive = i === playerActiveIdx;
    const btn = document.createElement("button");
    btn.className = "switch-item" + (isActive ? " active-mon" : "");
    btn.disabled = m.fainted || isActive;
    btn.innerHTML = `
      <img src="${sprite}" alt="${m.name}" />
      <div class="switch-meta">
        <div class="switch-name">${m.name}${m.shiny ? " ✨" : ""}</div>
        <div class="switch-hp-bar"><div class="switch-hp-fill" style="width:${m.fainted ? 0 : hpPct}%"></div></div>
        <div class="switch-sub">${m.fainted ? "Fainted" : isActive ? "In Battle" : `${hpPct}% HP`}</div>
      </div>
    `;
    btn.addEventListener("click", () => performPlayerSwitch(i, isForced));
    grid.appendChild(btn);
  });

  modal.classList.remove("hidden");
}

function performPlayerSwitch(newIdx, isForced) {
  if (newIdx === playerActiveIdx || playerBattleTeam[newIdx]?.fainted) return;
  document.getElementById("switch-modal").classList.add("hidden");
  forcedSwitchActive = false;
  busy = true;
  updateHud();

  const sendOutNew = () => {
    playerActiveIdx = newIdx;
    const next = playerBattleTeam[newIdx];
    showToast(`Go, ${next.name}!`);
    loadSlot("player", next.name, next.shiny, next.data).then(() => {
      updateHud();
      if (isForced) {
        // Forced switch after faint is FREE — your turn resumes cleanly
        setTimeout(() => {
          busy = false;
          if (!battleOver) lockMenuForSeconds(4, "Next turn...");
        }, 750);
      } else {
        // Voluntary switch SKIPS your turn — opponent immediately gets a free attack!
        setTimeout(() => {
          const f = slots.foe.data;
          if (!f || battleOver) { busy = false; updateHud(); return; }
          const foeMove = f.moves[Math.floor(Math.random() * f.moves.length)];
          performAttack("foe", foeMove, () => {
            busy = false;
            lockMenuForSeconds(4, "Thinking break...");
          });
        }, 900);
      }
    });
  };

  if (isForced || !slots.player.pivot || slots.player.data?.hp <= 0) {
    sendOutNew();
  } else {
    matchStats.switches++;
    showToast(`Come back, ${slots.player.data.name}!`);
    recallPokemonToBall("player", sendOutNew);
  }
}

document.getElementById("btn-switch").addEventListener("click", () => {
  if (battleOver || busy || menuLocked) return;
  openSwitchModal(false);
});
document.getElementById("btn-close-switch").addEventListener("click", () => {
  if (forcedSwitchActive) return;
  document.getElementById("switch-modal").classList.add("hidden");
});

function performAttack(attackerSide, move, onDone) {
  const defenderSide = attackerSide === "player" ? "foe" : "player";
  const attacker = slots[attackerSide].data;
  const defender = slots[defenderSide].data;
  move.pp = Math.max(0, move.pp - 1);

  const { dmg, mult, crit } = calculateDamage(attacker, defender, move);
  showToast(`${attacker.name} used ${move.name}!`);
  playMoveSfx(move.type);

  const moveSlug = move.slug || String(move.name || "").toLowerCase().replace(/\s+/g, "-");
  const isWideMove = /earthquake|earth-power|headlong-rush|high-horsepower|draco-meteor|solar-beam|hydro-pump|flare-blitz|outrage|make-it-rain/.test(moveSlug);
  const seq = ++moveCamSeq;

  // Phase 1: Focus camera closely on the attacking Pokémon while the move charges/loads
  moveCamShot = MOVE_CHARGE_CAMS[attackerSide];

  // Phase 2: Right before impact, sweep to the defending Pokémon side (just like official Pokémon games)
  const hitCamPreDelay = move.damageClass === "physical" ? 260 : 420;
  setTimeout(() => {
    if (seq !== moveCamSeq || battleOver) return;
    moveCamShot = isWideMove ? MOVE_WIDE_HIT_CAMS[defenderSide] : MOVE_HIT_CAMS[defenderSide];
  }, hitCamPreDelay);

  moveVfx.playMove(moveSlug, slots[attackerSide].pos, slots[defenderSide].pos, TYPE_COLORS[move.type] || "#38bdf8", () => {
    if (seq === moveCamSeq && !battleOver) {
      moveCamShot = isWideMove ? MOVE_WIDE_HIT_CAMS[defenderSide] : MOVE_HIT_CAMS[defenderSide];
    }
    playDamageSfx(mult);
    spawnDamagePopup(slots[defenderSide].pos, dmg, mult, crit);
    if (attackerSide === "player") {
      matchStats.totalDamage += dmg;
      if (crit && mult > 0) matchStats.crits++;
      if (mult >= 2) matchStats.superHits++;
    }
    if (dmg > 0) slots[defenderSide].hitTimer = 0.28;
    defender.hp = Math.max(0, defender.hp - dmg);
    updateHud();

    if (mult === 0) showToast(`It doesn't affect ${defender.name}...`);
    else if (crit) showToast(`A critical hit! (-${dmg})`, "crit");
    else if (mult >= 2) showToast(`Super effective! (-${dmg})`, "super");

    if (defender.hp === 0) {
      if (defenderSide === "foe") matchStats.kos++;
      playFaintSfx();
      const defEntry = getRosterEntry(defender.name);
      const faintCry = defender.cry || (defEntry?.id
        ? `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${defEntry.id}.ogg`
        : null);
      if (faintCry) playPokemonCry(faintCry, 0.58, 0.72);
      showToast(`${defender.name} fainted!`, "faint");
      const defTeam = defenderSide === "player" ? playerBattleTeam : foeBattleTeam;
      const defIdx = defenderSide === "player" ? playerActiveIdx : foeActiveIdx;
      if (defTeam[defIdx]) defTeam[defIdx].fainted = true;
      updateHud();

      setTimeout(() => {
        recallPokemonToBall(defenderSide, () => {
          moveCamShot = null;
          const remaining = defTeam.some((m) => !m.fainted);
          if (!remaining) {
            endBattle(defenderSide === "foe");
            return;
          }
          if (defenderSide === "foe") {
            const nextFoeIdx = pickBestFoeSwitchIndex();
            foeActiveIdx = nextFoeIdx;
            const nextFoe = foeBattleTeam[nextFoeIdx];
            showToast(`Opponent sent out ${nextFoe.name}!`);
            loadSlot("foe", nextFoe.name, nextFoe.shiny, nextFoe.data).then(() => {
              busy = false;
              lockMenuForSeconds(4, "Next turn...");
            });
          } else {
            // Forced FREE switch for player
            busy = false;
            openSwitchModal(true);
          }
        });
      }, 450);
      return;
    }
    if (onDone) {
      setTimeout(() => {
        if (seq === moveCamSeq) moveCamShot = null;
        onDone();
      }, 950);
    }
  }, { type: move.type, damageClass: move.damageClass });
}

function executeTurn(playerMove) {
  if (busy || battleOver || !slots.player.data || !slots.foe.data || playerMove.pp <= 0) return;
  matchStats.turns++;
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

// ── Home Teambuilder (6-Slot Picker) & Battle Start Flow ──
function renderTeamStrip() {
  const slotsEl = document.getElementById("tb-team-slots");
  const countEl = document.getElementById("tb-count-label");
  if (!slotsEl) return;
  if (countEl) countEl.textContent = `Your Team (${selectedTeamNames.length}/6)`;
  slotsEl.innerHTML = "";
  for (let i = 0; i < 6; i++) {
    const name = selectedTeamNames[i];
    const btn = document.createElement("button");
    btn.type = "button";
    if (name) {
      const entry = getRosterEntry(name);
      const sprite = entry ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${entry.id}.png` : "";
      btn.className = "tb-slot filled";
      btn.title = `Click to remove ${name}`;
      btn.innerHTML = `<img src="${sprite}" alt="${name}" /><span>${name}</span>`;
      btn.addEventListener("click", () => {
        selectedTeamNames.splice(i, 1);
        renderTeamStrip();
        buildHomeGrid(document.getElementById("home-search")?.value || "");
      });
    } else {
      btn.className = "tb-slot";
      btn.innerHTML = `<span>+ Slot ${i + 1}</span>`;
    }
    slotsEl.appendChild(btn);
  }
}

function buildHomeGrid(filter = "") {
  const grid = document.getElementById("home-grid");
  if (!grid) return;
  renderTeamStrip();
  const q = filter.trim().toLowerCase();
  const list = q
    ? ANIMATED_ENTRIES.filter((e) => e.name.toLowerCase().includes(q) || String(e.id) === q)
    : ANIMATED_ENTRIES;

  grid.innerHTML = "";
  list.forEach((entry) => {
    const name = entry.name;
    const inTeam = selectedTeamNames.includes(name);
    const card = document.createElement("button");
    card.className = `fighter-card${inTeam ? " selected" : ""}`;
    const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${entry.id}.png`;
    const animTag = entry.animCount > 1 ? `<span class="f-anims">${entry.animCount} anims</span>` : "";
    card.innerHTML = `<img src="${spriteUrl}" loading="lazy" alt="${name}" /><span class="f-name">${name}</span>${animTag}`;
    card.addEventListener("click", () => {
      const existing = selectedTeamNames.indexOf(name);
      if (existing !== -1) {
        selectedTeamNames.splice(existing, 1);
      } else if (selectedTeamNames.length < 6) {
        selectedTeamNames.push(name);
      } else {
        showToast("Team is full (6/6)! Click a team slot to remove one.");
        return;
      }
      renderTeamStrip();
      buildHomeGrid(document.getElementById("home-search")?.value || "");
    });
    grid.appendChild(card);
  });
}

function generateRandomTeam(exclude = []) {
  const pool = ANIMATED_ROSTER.filter((n) => !exclude.includes(n));
  const picked = [];
  while (picked.length < 6 && pool.length > 0) {
    const i = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(i, 1)[0]);
  }
  return picked;
}

const homeSearch = document.getElementById("home-search");
if (homeSearch) {
  homeSearch.addEventListener("input", (e) => buildHomeGrid(e.target.value));
}

document.getElementById("btn-random-team")?.addEventListener("click", () => {
  selectedTeamNames = generateRandomTeam();
  buildHomeGrid(homeSearch?.value || "");
});

document.getElementById("btn-clear-team")?.addEventListener("click", () => {
  selectedTeamNames = [];
  buildHomeGrid(homeSearch?.value || "");
});

const SAVED_TEAM_KEY = "phd_champions_saved_team_v1";
document.getElementById("btn-save-team")?.addEventListener("click", () => {
  if (!selectedTeamNames.length) {
    showToast("Add at least 1 Pokémon before saving!", "skip");
    return;
  }
  localStorage.setItem(SAVED_TEAM_KEY, JSON.stringify(selectedTeamNames));
  showToast(`Saved team (${selectedTeamNames.length}/6)!`, "skip");
});

document.getElementById("btn-load-team")?.addEventListener("click", () => {
  try {
    const raw = localStorage.getItem(SAVED_TEAM_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed) || !parsed.length) {
      showToast("No saved team found yet.", "skip");
      return;
    }
    selectedTeamNames = parsed.filter((n) => ANIMATED_ROSTER.includes(n)).slice(0, 6);
    buildHomeGrid(homeSearch?.value || "");
    showToast(`Loaded saved team (${selectedTeamNames.length}/6)!`, "skip");
  } catch (_) {}
});

document.getElementById("btn-log")?.addEventListener("click", () => {
  document.getElementById("battle-log")?.classList.toggle("hidden");
});
document.getElementById("btn-close-log")?.addEventListener("click", () => {
  document.getElementById("battle-log")?.classList.add("hidden");
});
document.getElementById("btn-theme")?.addEventListener("click", cycleStadiumTheme);

function prefetchTeam(team) {
  team.forEach((m) => {
    if (m.data) return;
    const entry = getRosterEntry(m.name);
    fetchPokemonData(entry ? entry.id : m.name)
      .then((d) => { d.name = m.name; if (!m.data) m.data = d; })
      .catch(() => {});
  });
}

function start6v6Battle(pNames, fNames) {
  clearInterval(lockInterval);
  clearIntroTimers();
  battleOver = false;
  busy = true;
  menuLocked = true;
  forcedSwitchActive = false;
  breakCamActive = false;
  breakCamIndex = -1;
  moveCamShot = null;
  moveCamSeq++;
  matchStats = { turns: 0, kos: 0, crits: 0, superHits: 0, totalDamage: 0, switches: 0 };
  document.getElementById("switch-modal").classList.add("hidden");
  document.getElementById("result-modal").classList.add("hidden");
  document.getElementById("home-screen").classList.add("hidden");
  const logBox = document.getElementById("log-entries");
  if (logBox) logBox.innerHTML = "";

  // Auto-play battle music & mobile fullscreen
  startMusic();
  document.getElementById("btn-music").textContent = "Music: ON";
  forceMobileFullscreen();

  // Independent 1-in-10 shiny roll for EVERY Pokémon on both 6-mon teams!
  playerBattleTeam = pNames.map((name) => ({ name, shiny: Math.random() < 0.1, data: null, fainted: false }));
  foeBattleTeam = fNames.map((name) => ({ name, shiny: Math.random() < 0.1, data: null, fainted: false }));
  playerActiveIdx = 0;
  foeActiveIdx = 0;

  const pLead = playerBattleTeam[0];
  const fLead = foeBattleTeam[0];

  // Throw out lead Pokémon staggered so both cries & Pokéballs play cleanly
  loadSlot("player", pLead.name, pLead.shiny);
  introTimers.push(setTimeout(() => loadSlot("foe", fLead.name, fLead.shiny), 950));

  // Prefetch the rest of both benches in background so switches feel instant
  introTimers.push(setTimeout(() => { prefetchTeam(playerBattleTeam.slice(1)); prefetchTeam(foeBattleTeam.slice(1)); }, 1200));

  // Start cinematic orbit + VS slash
  introActive = true;
  introTimer = 0;
  const slash = document.getElementById("vs-slash");
  document.getElementById("vs-left").textContent = pLead.name;
  document.getElementById("vs-right").textContent = fLead.name;
  slash.classList.add("hidden");

  introTimers.push(setTimeout(() => {
    if (!battleOver) slash.classList.remove("hidden");
  }, 1400));

  introTimers.push(setTimeout(() => {
    slash.classList.add("hidden");
  }, 3400));

  introTimers.push(setTimeout(() => {
    introActive = false;
    breakCamActive = false;
    moveCamShot = null;
    camera.position.copy(FIXED_CAM_POS);
    currentCamLook.copy(FIXED_CAM_LOOK);
    camera.lookAt(currentCamLook);
    busy = false;
    // Open on the normal wide battle angle (both Pokémon visible), not the opponent close-up!
    if (!battleOver) lockMenuForSeconds(4, "Get ready...", false);
  }, INTRO_DURATION * 1000));
}

let lastFoeNames = [];
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode || "6v6";
    if (currentMode === "tower") {
      towerFloor = 1;
      towerStreak = 0;
    }
    updateModeUi();
  });
});

function launchCurrentModeBattle() {
  const size = getTeamSizeForMode();
  if (selectedTeamNames.length < 6) {
    const fillers = generateRandomTeam(selectedTeamNames);
    while (selectedTeamNames.length < 6 && fillers.length) {
      selectedTeamNames.push(fillers.shift());
    }
  }
  const pTeam = selectedTeamNames.slice(0, size);
  if (currentMode === "tower") {
    const { trainerName, team } = pickTowerTeam(towerFloor);
    currentRivalName = trainerName;
    lastFoeNames = team.slice(0, 6);
    // Automatically morph the single stadium theme as you climb the Battle Tower!
    themeIdx = towerFloor >= 6 ? 2 : towerFloor >= 3 ? 1 : 0;
    currentTheme = STADIUM_THEMES[themeIdx];
    const tBtn = document.getElementById("btn-theme");
    if (tBtn) tBtn.textContent = currentTheme.label;
    showToast(`Floor ${towerFloor}: ${trainerName} challenges you!`);
  } else {
    currentRivalName = currentMode === "3v3" ? "Quick Rival" : "Random Rival";
    lastFoeNames = generateRandomTeam(pTeam.slice(0, 2)).slice(0, size);
  }
  updateModeUi();
  start6v6Battle(pTeam, lastFoeNames);
}

document.getElementById("btn-start-battle").addEventListener("click", launchCurrentModeBattle);

document.getElementById("btn-retry").addEventListener("click", (e) => {
  const action = e.currentTarget.dataset.action || "retry";
  if (currentMode === "tower" || action === "next-tower" || action === "restart-tower") {
    document.getElementById("result-modal").classList.add("hidden");
    launchCurrentModeBattle();
    return;
  }
  const size = getTeamSizeForMode();
  const fNames = lastFoeNames.length === size ? lastFoeNames : generateRandomTeam().slice(0, size);
  start6v6Battle(selectedTeamNames.slice(0, size), fNames);
});

const goHome = () => {
  clearInterval(lockInterval);
  clearIntroTimers();
  battleOver = false;
  busy = false;
  introActive = false;
  breakCamActive = false;
  forcedSwitchActive = false;
  moveCamShot = null;
  moveCamSeq++;
  matchStats = { turns: 0, kos: 0, crits: 0, superHits: 0, totalDamage: 0, switches: 0 };
  document.getElementById("switch-modal").classList.add("hidden");
  document.getElementById("result-modal").classList.add("hidden");
  document.getElementById("home-screen").classList.remove("hidden");
  updateModeUi();
  buildHomeGrid(homeSearch?.value || "");
};
updateModeUi();
document.getElementById("btn-back-home").addEventListener("click", goHome);
document.getElementById("btn-home").addEventListener("click", goHome);

document.getElementById("btn-music").addEventListener("click", (e) => {
  const on = toggleMusic();
  e.currentTarget.textContent = on ? "Music: ON" : "Music: OFF";
});

const fullscreenButtons = document.querySelectorAll(".desktop-fullscreen-control");
function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenButtons.forEach((button) => {
    button.textContent = isFullscreen ? "Exit Fullscreen" : "Fullscreen";
    button.setAttribute("aria-label", isFullscreen ? "Exit fullscreen" : "Enter fullscreen");
    button.setAttribute("aria-pressed", String(isFullscreen));
  });
}
fullscreenButtons.forEach((button) => button.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    console.error("Unable to change fullscreen mode:", error);
  }
}));
document.addEventListener("fullscreenchange", updateFullscreenButton);
if (!document.documentElement.requestFullscreen || !document.exitFullscreen) {
  fullscreenButtons.forEach((button) => {
    button.disabled = true;
    button.title = "Fullscreen is not supported by this browser";
  });
}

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
loadScannedRoster();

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
    if (slot.typeAura && slot.pivot && slot.pivot.visible) {
      updateTypeAura(slot.typeAura, dt, t);
    }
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

  // Cinematic intro orbit OR break broadcast shots -> smoothly interpolated fixed battle angle
  if (introActive) {
    introTimer += dt;
    const p = Math.min(introTimer / INTRO_DURATION, 1);
    const orbitAngle = Math.PI * 2 * p - Math.PI * 0.6;
    const r = 8.9;
    if (p < 0.82) {
      camera.position.set(
        ARENA_MIDPOINT.x + Math.cos(orbitAngle) * r,
        2.75 + Math.sin(p * Math.PI) * 1.0,
        ARENA_MIDPOINT.z + Math.sin(orbitAngle) * r
      );
      currentCamLook.lerp(ARENA_MIDPOINT, 0.14);
      camera.lookAt(currentCamLook);
    } else {
      camera.position.lerp(FIXED_CAM_POS, 0.12);
      currentCamLook.lerp(FIXED_CAM_LOOK, 0.12);
      camera.lookAt(currentCamLook);
    }
  } else if (moveCamShot && !battleOver) {
    camera.position.lerp(moveCamShot.pos, moveCamShot.speed);
    currentCamLook.lerp(moveCamShot.look, Math.min(0.22, moveCamShot.speed * 1.25));
    camera.lookAt(currentCamLook);
  } else if (breakCamActive && !battleOver) {
    const shot = BREAK_CAMERA_SHOTS[breakCamIndex];
    camera.position.lerp(shot.pos, 0.055);
    currentCamLook.lerp(shot.look, 0.075);
    camera.lookAt(currentCamLook);
  } else {
    camera.position.lerp(FIXED_CAM_POS, 0.08);
    currentCamLook.lerp(FIXED_CAM_LOOK, 0.09);
    camera.lookAt(currentCamLook);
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

  // Automatically cycle stadium themes smoothly every 18s during battle
  if (!battleOver) {
    autoThemeTimer += dt;
    if (autoThemeTimer >= AUTO_THEME_INTERVAL) {
      cycleStadiumTheme(true);
    }
  }

  // Smooth live transition of stadium theme right inside the single battle arena!
  const lerpK = 0.04;
  skyUniforms.uHorizon.value.lerp(_tCol.setHex(currentTheme.horizon), lerpK);
  skyUniforms.uMid.value.lerp(_tCol.setHex(currentTheme.mid), lerpK);
  skyUniforms.uZenith.value.lerp(_tCol.setHex(currentTheme.zenith), lerpK);
  skyUniforms.uAurora1.value.lerp(_tCol.setHex(currentTheme.aurora1), lerpK);
  skyUniforms.uAurora2.value.lerp(_tCol.setHex(currentTheme.aurora2), lerpK);
  floorUniforms.uBase.value.lerp(_tCol.setHex(currentTheme.floorBase), lerpK);
  wall.material.color.lerp(_tCol.setHex(currentTheme.wall), lerpK);
  scene.fog.color.lerp(_tCol.setHex(currentTheme.fog), lerpK);
  keyLight.color.lerp(_tCol.setHex(currentTheme.keyCol), lerpK);
  keyLight.intensity += (currentTheme.keyInt - keyLight.intensity) * lerpK;
  starsMat.opacity += (currentTheme.starsOpacity + Math.sin(t * 1.4) * 0.08 - starsMat.opacity) * lerpK;

  // Stadium, GLSL shaders & starry sky idle animations
  skyUniforms.uTime.value = t;
  floorUniforms.uTime.value = t;
  if (slots.player.data?.types?.[0]) floorUniforms.uPlayerCol.value.set(TYPE_COLORS[slots.player.data.types[0]] || "#38bdf8");
  if (slots.foe.data?.types?.[0]) floorUniforms.uFoeCol.value.set(TYPE_COLORS[slots.foe.data.types[0]] || "#facc15");
  ledBannerTex.offset.x = t * 0.06;
  arches.forEach((arch, i) => {
    arch.material.color.lerp(_tCol.setHex(currentTheme.arch), lerpK);
    arch.material.opacity = 0.55 + Math.sin(t * 2.2 + i * 0.55) * 0.35;
  });
  motes.rotation.y = t * 0.04;
  stars.rotation.y = t * 0.008;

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
