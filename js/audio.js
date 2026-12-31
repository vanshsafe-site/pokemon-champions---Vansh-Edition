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

function playClipRange(startOffset, duration, volume = 0.9) {
  const c = ensureCtx();
  if (!hitBuffer) return false;
  if (startOffset >= hitBuffer.duration) return false;
  const dur = Math.min(duration, hitBuffer.duration - startOffset);
  if (dur <= 0) return false;

  const src = c.createBufferSource();
  src.buffer = hitBuffer;

  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, c.currentTime);
  gain.gain.setValueAtTime(volume, c.currentTime + Math.max(0, dur - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);

  src.connect(gain);
  gain.connect(c.destination);
  src.start(0, startOffset, dur);
  return true;
}

function playHitClip(clipIndex, volume = 0.85) {
  const idx = Math.max(0, Math.min(3, clipIndex));
  return playClipRange(idx * 1.0, 1.0, volume);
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
  if (mult === 0) return; // No effect -> no hit sound
  let played = false;
  if (mult >= 2) {
    // Super Effective: Clip 3 + Clip 4 combined (2s to end)
    played = playClipRange(2.0, 2.2, 1.0);
  } else if (mult < 1) {
    // Resisted / Not Very Effective: Clip 1 (0s to 1s)
    played = playHitClip(0, 0.8);
  } else {
    // Normal Damage: Clip 2 (1s to 2s)
    played = playHitClip(1, 0.9);
  }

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
