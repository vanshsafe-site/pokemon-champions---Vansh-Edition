// Battle BGM (looped MP3) + 4 Sliced Hit SFX Clips from audio/hit-sfx.mp3

let ctx = null;
let bgm = null;
let musicPlaying = false;
let hitBuffer = null;
let hitLoading = false;
let hitCounter = 0;

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state === "suspended") ctx.resume();
  if (!hitBuffer && !hitLoading) loadHitBuffer();
  return ctx;
}

async function loadHitBuffer() {
  hitLoading = true;
  try {
    const res = await fetch("./audio/hit-sfx.mp3");
    const arr = await res.arrayBuffer();
    hitBuffer = await ensureCtx().decodeAudioData(arr);
  } catch (_) {
    hitBuffer = null;
  } finally {
    hitLoading = false;
  }
}

function playHitClip(clipIndex, volume = 0.85) {
  const c = ensureCtx();
  if (!hitBuffer) return false;
  const idx = Math.max(0, Math.min(3, clipIndex));
  const startOffset = idx * 1.0;
  if (startOffset >= hitBuffer.duration) return false;
  const dur = Math.min(1.0, hitBuffer.duration - startOffset);

  const src = c.createBufferSource();
  src.buffer = hitBuffer;

  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, c.currentTime);
  // Short gentle fade-out at the very end of the 1s slice to avoid clicks
  gain.gain.setValueAtTime(volume, c.currentTime + Math.max(0, dur - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);

  src.connect(gain);
  gain.connect(c.destination);
  src.start(0, startOffset, dur);
  return true;
}

function playTone(freq, duration, type = "sawtooth", vol = 0.08, delay = 0) {
  const c = ensureCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + delay);
  gain.gain.setValueAtTime(vol, c.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(c.currentTime + delay);
  osc.stop(c.currentTime + delay + duration);
}

export function startMusic() {
  ensureCtx();
  if (!bgm) {
    bgm = new Audio("./audio/battle-bgm.mp3");
    bgm.loop = true;
    bgm.volume = 0.4;
  }
  if (!musicPlaying) {
    musicPlaying = true;
    bgm.play().catch(() => {});
  }
  return true;
}

export function toggleMusic() {
  ensureCtx();
  if (!bgm) {
    bgm = new Audio("./audio/battle-bgm.mp3");
    bgm.loop = true;
    bgm.volume = 0.4;
  }
  if (musicPlaying) {
    musicPlaying = false;
    bgm.pause();
    return false;
  }
  musicPlaying = true;
  bgm.play().catch(() => {});
  return true;
}

export function playMoveSfx() {
  const c = ensureCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(580, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(190, c.currentTime + 0.14);
  gain.gain.setValueAtTime(0.1, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.14);
}

export function playDamageSfx(mult = 1) {
  // Cycle through all 4 1-second hit clips from hit-sfx.mp3
  let clipIndex;
  let vol = 0.85;
  if (mult >= 2) {
    clipIndex = (hitCounter++ % 2) === 0 ? 1 : 2;
    vol = 1.0;
  } else if (mult < 1) {
    clipIndex = 0;
    vol = 0.6;
  } else {
    clipIndex = hitCounter++ % 4;
    vol = 0.85;
  }

  const played = playHitClip(clipIndex, vol);
  if (!played) {
    playTone(mult >= 2 ? 440 : 180, 0.16, "square", 0.09);
  }
}

export function playFaintSfx() {
  playHitClip(3, 0.85);
  playTone(440, 0.15, "sawtooth", 0.08, 0.15);
  playTone(330, 0.15, "sawtooth", 0.08, 0.27);
  playTone(220, 0.3, "sawtooth", 0.08, 0.39);
}

export function playPokeballSfx() {
  playTone(520, 0.09, "sine", 0.1, 0);
  playTone(780, 0.11, "triangle", 0.12, 0.18);
  playTone(1040, 0.16, "sine", 0.09, 0.26);
}

const cryCache = new Map();
export function playPokemonCry(cryUrl, volume = 0.6, playbackRate = 1.0) {
  if (!cryUrl) return;
  try {
    let audio = cryCache.get(cryUrl);
    if (!audio) {
      audio = new Audio(cryUrl);
      audio.crossOrigin = "anonymous";
      audio.preload = "auto";
      cryCache.set(cryUrl, audio);
    }
    const clone = audio.cloneNode();
    clone.volume = Math.max(0, Math.min(1, volume));
    clone.playbackRate = playbackRate;
    clone.preservesPitch = false;
    clone.play().catch(() => {
      // Fallback to direct fresh Audio instance if cloning blocked
      const direct = new Audio(cryUrl);
      direct.volume = Math.max(0, Math.min(1, volume));
      direct.playbackRate = playbackRate;
      direct.preservesPitch = false;
      direct.play().catch(() => {});
    });
  } catch (_) {}
}
