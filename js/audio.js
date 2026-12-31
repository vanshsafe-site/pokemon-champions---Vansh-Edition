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

function playNoiseBurst(duration, freqStart, freqEnd, filterType = "bandpass", vol = 0.08) {
  const c = ensureCtx();
  const len = Math.max(1, Math.floor(c.sampleRate * duration));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freqStart, c.currentTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), c.currentTime + duration);
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start();
}

export function playMoveSfx(moveType = "normal") {
  const c = ensureCtx();
  const t = String(moveType || "normal").toLowerCase();

  if (t === "electric") {
    // Crackling high-voltage zap
    playTone(960, 0.07, "sawtooth", 0.07, 0);
    playTone(1320, 0.08, "square", 0.055, 0.045);
    playNoiseBurst(0.14, 3400, 900, "highpass", 0.06);
  } else if (t === "fire") {
    // Fiery whoosh
    playNoiseBurst(0.24, 900, 260, "bandpass", 0.11);
    playTone(220, 0.16, "sawtooth", 0.04, 0);
  } else if (t === "water") {
    // Pressurized splash whoosh
    playNoiseBurst(0.22, 1800, 480, "bandpass", 0.09);
    playTone(460, 0.12, "sine", 0.06, 0.02);
  } else if (t === "psychic" || t === "fairy") {
    // Shimmering chime
    playTone(880, 0.18, "sine", 0.075, 0);
    playTone(1318.5, 0.22, "triangle", 0.055, 0.05);
  } else if (t === "ice") {
    // Crisp crystalline ping
    playTone(1480, 0.12, "sine", 0.065, 0);
    playTone(2093, 0.15, "triangle", 0.05, 0.04);
  } else if (t === "ground" || t === "rock") {
    // Low seismic rumble
    playNoiseBurst(0.25, 320, 90, "lowpass", 0.12);
    playTone(92, 0.2, "triangle", 0.09, 0);
  } else if (t === "ghost" || t === "dark" || t === "poison") {
    // Eerie descending swell
    playTone(420, 0.2, "sawtooth", 0.055, 0);
    playTone(240, 0.22, "triangle", 0.065, 0.06);
  } else if (t === "dragon") {
    // Deep dragon energy sweep
    playTone(185, 0.22, "sawtooth", 0.07, 0);
    playTone(370, 0.18, "square", 0.045, 0.05);
  } else if (t === "steel") {
    // Metallic clang
    playTone(1120, 0.1, "square", 0.05, 0);
    playTone(690, 0.14, "triangle", 0.06, 0.02);
  } else if (t === "flying") {
    // Air slice whoosh
    playNoiseBurst(0.18, 2200, 700, "bandpass", 0.085);
  } else {
    // Default punchy launch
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
