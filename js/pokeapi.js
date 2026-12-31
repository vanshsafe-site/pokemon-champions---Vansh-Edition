// PokéAPI integration + Signature Moves + Gen 6+ Type Effectiveness & Damage Mechanics

const POKEAPI_BASE = "https://pokeapi.co/api/v2";
const pokeCache = new Map();
const moveCache = new Map();

export const SIGNATURE_MOVES = {
  greninja:  ["water-shuriken", "ice-beam", "dark-pulse", "hydro-pump"],
  charizard: ["flamethrower", "air-slash", "dragon-pulse", "solar-beam"],
  pikachu:   ["thunderbolt", "volt-tackle", "iron-tail", "quick-attack"],
  dragonite: ["outrage", "extreme-speed", "earthquake", "fire-punch"],
  scizor:    ["bullet-punch", "x-scissor", "close-combat", "knock-off"],
  infernape: ["close-combat", "flare-blitz", "thunder-punch", "mach-punch"],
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

export async function fetchPokemonData(name) {
  const slug = String(name || "greninja").toLowerCase().trim().replace(/\s+/g, "-");
  if (pokeCache.has(slug)) return structuredClone(pokeCache.get(slug));

  const res = await fetch(`${POKEAPI_BASE}/pokemon/${slug}`);
  if (!res.ok) throw new Error(`PokéAPI 404: ${slug}`);
  const d = await res.json();

  const stats = {};
  for (const s of d.stats) stats[s.stat.name] = s.base_stat;

  // Use handpicked signature 4-move set when available
  const sigMoves = SIGNATURE_MOVES[slug];
  const loadedMoves = [];
  if (sigMoves) {
    const results = await Promise.allSettled(sigMoves.map((m) => fetchMoveData(m)));
    for (const r of results) {
      if (r.status === "fulfilled") loadedMoves.push(r.value);
    }
  }
  if (loadedMoves.length < 4) {
    const candidateMoves = d.moves.slice(0, 24).map((m) => m.move.url);
    for (const url of candidateMoves) {
      if (loadedMoves.length >= 4) break;
      try {
        const m = await fetchMoveData(url);
        if (m.power >= 40 && !loadedMoves.some((x) => x.slug === m.slug)) loadedMoves.push(m);
      } catch (_) {}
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
