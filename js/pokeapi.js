// PokéAPI integration + Signature Moves + Gen 6+ Type Effectiveness & Damage Mechanics

const POKEAPI_BASE = "https://pokeapi.co/api/v2";
const pokeCache = new Map();
const moveCache = new Map();

export const SIGNATURE_MOVES = {
  // Original 6 Favorites
  greninja:     ["water-shuriken", "ice-beam", "dark-pulse", "hydro-pump"],
  charizard:    ["flamethrower", "air-slash", "dragon-pulse", "solar-beam"],
  pikachu:      ["thunderbolt", "volt-tackle", "iron-tail", "quick-attack"],
  dragonite:    ["outrage", "extreme-speed", "earthquake", "fire-punch"],
  scizor:       ["bullet-punch", "x-scissor", "close-combat", "knock-off"],
  infernape:    ["close-combat", "flare-blitz", "thunder-punch", "mach-punch"],

  // Smogon Competitive Movesets (Ubers / OU / VGC)
  mewtwo:       ["psystrike", "aura-sphere", "ice-beam", "shadow-ball"],
  lugia:        ["aeroblast", "psychic", "earth-power", "ice-beam"],
  moltres:      ["flamethrower", "hurricane", "scorching-sands", "air-slash"],
  zekrom:       ["bolt-strike", "outrage", "dragon-claw", "crunch"],
  landorus:     ["earth-power", "sludge-wave", "psychic", "focus-blast"],
  deoxys:       ["psycho-boost", "ice-beam", "superpower", "knock-off"],
  victini:      ["v-create", "bolt-strike", "zen-headbutt", "u-turn"],
  marshadow:    ["spectral-thief", "close-combat", "shadow-sneak", "ice-punch"],
  eternatus:    ["dynamax-cannon", "sludge-bomb", "flamethrower", "energy-ball"],
  urshifu:      ["wicked-blow", "close-combat", "sucker-punch", "iron-head"],
  zarude:       ["power-whip", "darkest-lariat", "close-combat", "u-turn"],
  glastrier:    ["icicle-crash", "high-horsepower", "close-combat", "heavy-slam"],
  spectrier:    ["shadow-ball", "hex", "dark-pulse", "mud-shot"],
  koraidon:     ["collision-course", "flare-blitz", "outrage", "u-turn"],
  miraidon:     ["electro-drift", "draco-meteor", "dazzling-gleam", "overheat"],
  skeledirge:   ["torch-song", "shadow-ball", "earth-power", "snarl"],
  dragapult:    ["dragon-darts", "phantom-force", "u-turn", "flamethrower"],
  baxcalibur:   ["glaive-rush", "icicle-crash", "earthquake", "ice-shard"],
  gholdengo:    ["make-it-rain", "shadow-ball", "focus-blast", "dazzling-gleam"],
  kingambit:    ["kowtow-cleave", "sucker-punch", "iron-head", "low-kick"],
  annihilape:   ["rage-fist", "drain-punch", "close-combat", "ice-punch"],
  "flutter-mane": ["moonblast", "shadow-ball", "mystical-fire", "power-gem"],
  "great-tusk": ["headlong-rush", "close-combat", "ice-spinner", "knock-off"],
  "iron-moth":  ["fiery-dance", "sludge-wave", "energy-ball", "psychic"],
  "iron-thorns": ["wild-charge", "stone-edge", "earthquake", "ice-punch"],
  "iron-crown": ["tachyon-cutter", "psychic", "focus-blast", "volt-switch"],
  "gouging-fire": ["raging-fury", "outrage", "earthquake", "flare-blitz"],
  "chien-pao":  ["icicle-crash", "crunch", "sucker-punch", "sacred-sword"],
  "chi-yu":     ["overheat", "dark-pulse", "flamethrower", "psychic"],
  "ting-lu":    ["earthquake", "ruination", "payback", "heavy-slam"],
  "wo-chien":   ["giga-drain", "knock-off", "foul-play", "body-press"],
  feraligatr:   ["liquidation", "ice-punch", "crunch", "aqua-jet"],
  gliscor:      ["earthquake", "facade", "knock-off", "u-turn"],
  mimikyu:      ["play-rough", "shadow-claw", "shadow-sneak", "wood-hammer"],
  flygon:       ["earthquake", "outrage", "u-turn", "stone-edge"],
  garganacl:    ["salt-cure", "earthquake", "body-press", "stone-edge"],
  archaludon:   ["electro-shot", "flash-cannon", "draco-meteor", "body-press"],
  duraludon:    ["flash-cannon", "draco-meteor", "thunderbolt", "dark-pulse"],
  toxtricity:   ["overdrive", "sludge-wave", "volt-switch", "boomburst"],
  eevee:        ["double-edge", "quick-attack", "bite", "iron-tail"],
  vaporeon:     ["surf", "ice-beam", "shadow-ball", "flip-turn"],
  jolteon:      ["thunderbolt", "volt-switch", "shadow-ball", "alluring-voice"],
  flareon:      ["flare-blitz", "superpower", "quick-attack", "double-edge"],
  espeon:       ["psychic", "shadow-ball", "dazzling-gleam", "power-gem"],
  umbreon:      ["foul-play", "snarl", "payback", "body-slam"],
  leafeon:      ["leaf-blade", "knock-off", "x-scissor", "double-edge"],
  glaceon:      ["freeze-dry", "ice-beam", "shadow-ball", "water-pulse"],
  kleavor:      ["stone-axe", "x-scissor", "close-combat", "night-slash"],
  ursaluna:     ["facade", "headlong-rush", "fire-punch", "ice-punch"],
  basculegion:  ["wave-crash", "last-respects", "aqua-jet", "crunch"],
  sneasler:     ["dire-claw", "close-combat", "acrobatics", "u-turn"],
  overqwil:     ["gunk-shot", "crunch", "aqua-jet", "liquidation"],
  enamorus:     ["moonblast", "earth-power", "mystical-fire", "psychic"],
  drapion:      ["knock-off", "poison-jab", "earthquake", "ice-fang"],
  coalossal:    ["flamethrower", "power-gem", "earth-power", "solar-beam"],
  barraskewda:  ["liquidation", "close-combat", "flip-turn", "aqua-jet"],
  obstagoon:    ["knock-off", "facade", "close-combat", "gunk-shot"],
  bulbasaur:    ["giga-drain", "sludge-bomb", "power-whip", "knock-off"],
  haunter:      ["shadow-ball", "sludge-bomb", "dazzling-gleam", "thunderbolt"],
  onix:         ["earthquake", "rock-slide", "iron-tail", "body-press"],
  beedrill:     ["u-turn", "poison-jab", "drill-run", "knock-off"],
};

const TYPE_CHART = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

export const TYPE_COLORS = {
  normal: "#9ca3af", fire: "#f97316", water: "#38bdf8", electric: "#facc15",
  grass: "#4ade80", ice: "#67e8f9", fighting: "#ef4444", poison: "#a855f7",
  ground: "#d97706", flying: "#818cf8", psychic: "#ec4899", bug: "#84cc16",
  rock: "#b45309", ghost: "#7c3aed", dragon: "#6366f1", dark: "#475569",
  steel: "#94a3b8", fairy: "#f472b6",
};

export function getEffectiveness(moveType, defenderTypes) {
  let mult = 1;
  const chart = TYPE_CHART[moveType] || {};
  for (const t of defenderTypes) {
    if (chart[t] !== undefined) mult *= chart[t];
  }
  return mult;
}

export function effectivenessLabel(mult) {
  if (mult === 0) return "No effect";
  if (mult >= 4) return "Extremely effective";
  if (mult >= 2) return "Super effective";
  if (mult < 1) return "Not very effective";
  return "Effective";
}

// Authentic Gen 6+ Lv.50 damage calculation (with STAB, crit, and 0.85-1.00 roll)
export function calculateDamage(attacker, defender, move) {
  const mult = getEffectiveness(move.type, defender.types);
  if (mult === 0) return { dmg: 0, mult, crit: false, stab: false };

  const isPhys = move.damageClass === "physical";
  const atk = isPhys ? attacker.atk : attacker.spa;
  const def = isPhys ? defender.def : defender.spd;
  const stab = attacker.types.includes(move.type) ? 1.5 : 1.0;
  const crit = Math.random() < 1 / 24;
  const critMult = crit ? 1.5 : 1.0;
  const roll = 0.85 + Math.random() * 0.15;

  // Water Shuriken hits 2-5 times (average 3 -> effective ~45-75 power)
  const effectivePower = move.slug === "water-shuriken" ? 15 * (2 + Math.floor(Math.random() * 4)) : move.power;

  const base = (((2 * 50) / 5 + 2) * effectivePower * (atk / def)) / 50 + 2;
  const dmg = Math.max(1, Math.floor(base * stab * mult * critMult * roll));
  return { dmg, mult, crit, stab: stab > 1 };
}

export async function fetchMoveData(moveNameOrUrl) {
  const key = moveNameOrUrl.toLowerCase();
  if (moveCache.has(key)) return structuredClone(moveCache.get(key));
  const url = key.startsWith("http") ? moveNameOrUrl : `${POKEAPI_BASE}/move/${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Move fetch failed: ${key}`);
  const d = await res.json();
  const move = {
    slug: d.name,
    name: d.name.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    type: d.type.name,
    power: d.power || 60,
    pp: d.pp || 15,
    maxPp: d.pp || 15,
    priority: d.priority || 0,
    damageClass: d.damage_class?.name || "special",
  };
  moveCache.set(key, move);
  return structuredClone(move);
}

export async function fetchPokemonData(nameOrId) {
  const raw = String(nameOrId || "greninja").toLowerCase().trim();
  const slug = /^\d+$/.test(raw) ? raw : raw.replace(/\s+/g, "-");
  if (pokeCache.has(slug)) return structuredClone(pokeCache.get(slug));

  const res = await fetch(`${POKEAPI_BASE}/pokemon/${slug}`);
  if (!res.ok) throw new Error(`PokéAPI 404: ${slug}`);
  const d = await res.json();

  const stats = {};
  for (const s of d.stats) stats[s.stat.name] = s.base_stat;

  // Use handpicked signature 4-move set when available (check canonical species name)
  const speciesKey = String(d.name || "").toLowerCase();
  const sigMoves = SIGNATURE_MOVES[slug] || SIGNATURE_MOVES[speciesKey];
  const loadedMoves = [];
  if (sigMoves) {
    const results = await Promise.allSettled(sigMoves.map((m) => fetchMoveData(m)));
    for (const r of results) {
      if (r.status === "fulfilled") loadedMoves.push(r.value);
    }
  }
  if (loadedMoves.length < 4) {
    // Smart competitive fallback: sample later learnset/TM moves (not just alphabetical Gen 1 Normal moves)
    const types = d.types.map((t) => t.type.name);
    const preferPhys = (stats.attack || 80) >= (stats["special-attack"] || 80);
    const allUrls = d.moves.map((m) => m.move.url);
    const step = Math.max(1, Math.floor(allUrls.length / 22));
    const sampleUrls = [];
    for (let i = 0; i < allUrls.length && sampleUrls.length < 22; i += step) {
      sampleUrls.push(allUrls[i]);
    }
    const results = await Promise.allSettled(sampleUrls.map((u) => fetchMoveData(u)));
    const pool = results
      .filter((r) => r.status === "fulfilled" && r.value.power >= 55 && !loadedMoves.some((x) => x.slug === r.value.slug))
      .map((r) => r.value);

    // Score by STAB + matching atk/spa class + power (penalize Normal slightly to avoid 4 Normal moves)
    pool.sort((a, b) => {
      const score = (m) =>
        m.power +
        (types.includes(m.type) ? 35 : 0) +
        ((preferPhys ? m.damageClass === "physical" : m.damageClass === "special") ? 20 : 0) +
        (m.type === "normal" ? -22 : 0);
      return score(b) - score(a);
    });

    for (const m of pool) {
      if (loadedMoves.length >= 4) break;
      loadedMoves.push(m);
    }
  }

  // Authentic Lv.50 stat formula (31 IV, 0 EV)
  const calcStat = (base, isHp = false) =>
    isHp ? Math.floor((2 * base + 31) * 50 / 100) + 60 : Math.floor((2 * base + 31) * 50 / 100) + 5;

  const maxHp = calcStat(stats.hp || 80, true);
  const poke = {
    id: d.id,
    name: d.name.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    slug: d.name,
    types: d.types.map((t) => t.type.name),
    icon: d.sprites?.front_default || "",
    cry: d.cries?.latest || d.cries?.legacy || null,
    maxHp,
    hp: maxHp,
    atk: calcStat(stats.attack || 80),
    def: calcStat(stats.defense || 80),
    spa: calcStat(stats["special-attack"] || 80),
    spd: calcStat(stats["special-defense"] || 80),
    spe: calcStat(stats.speed || 80),
    moves: loadedMoves.slice(0, 4),
  };

  pokeCache.set(slug, poke);
  return structuredClone(poke);
}
