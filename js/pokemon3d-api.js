// Pokemon 3D API Resolver & Cache
// Fetches and indexes 3D .glb model URLs from https://pokemon-3d-api.onrender.com/v1/pokemon

const API_URL = "https://pokemon-3d-api.onrender.com/v1/pokemon";
const CACHE_KEY = "phd_pokemon3d_index_v1";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function toKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

let indexPromise = null;

/**
 * Builds a fast lookup map from normalized form/species names to model URLs.
 */
function buildIndex(pokemonList) {
  const byExact = new Map(); // normalized form name -> { regular, shiny }
  const bySpecies = new Map(); // normalized base name -> { regular, shiny, forms: [...] }

  for (const entry of pokemonList) {
    if (!entry || !Array.isArray(entry.forms) || !entry.forms.length) continue;

    // Find base regular & shiny forms for fallback
    const baseRegular =
      entry.forms.find((f) => f.formName === "regular") || entry.forms[0];
    const baseShiny =
      entry.forms.find((f) => f.formName === "shiny") || baseRegular;

    const speciesKey = toKey(baseRegular.name);
    bySpecies.set(speciesKey, {
      id: entry.id,
      regular: baseRegular.model,
      shiny: baseShiny.model,
      forms: entry.forms,
    });

    for (const form of entry.forms) {
      if (!form.name || !form.model) continue;
      const isShiny =
        form.formName === "shiny" ||
        form.formName === "megaShiny" ||
        /^shiny\s+/i.test(form.name) ||
        /\bshiny\b/i.test(form.formName || "");

      const cleanName = form.name.replace(/^shiny\s+/i, "");
      const key = toKey(cleanName);

      if (!byExact.has(key)) {
        byExact.set(key, { regular: null, shiny: null });
      }
      const slot = byExact.get(key);
      if (isShiny) {
        slot.shiny = form.model;
      } else {
        slot.regular = form.model;
      }

      // Also index "Species Mega" <-> "Mega Species"
      if (/^mega\s+/i.test(cleanName)) {
        const swapped = cleanName.replace(/^mega\s+(.+)$/i, "$1 mega");
        const sKey = toKey(swapped);
        if (!byExact.has(sKey)) byExact.set(sKey, { regular: null, shiny: null });
        const sSlot = byExact.get(sKey);
        if (isShiny) sSlot.shiny = form.model;
        else sSlot.regular = form.model;
      }
      // Also index "G-Max Species" <-> "Species Gmax"
      if (/^g-max\s+/i.test(cleanName)) {
        const swapped = cleanName.replace(/^g-max\s+(.+)$/i, "$1 gmax");
        const sKey = toKey(swapped);
        if (!byExact.has(sKey)) byExact.set(sKey, { regular: null, shiny: null });
        const sSlot = byExact.get(sKey);
        if (isShiny) sSlot.shiny = form.model;
        else sSlot.regular = form.model;
      }
    }
  }

  return { byExact, bySpecies };
}

export async function getPokemon3DIndex() {
  if (indexPromise) return indexPromise;

  indexPromise = (async () => {
    try {
      const cachedRaw = localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && Date.now() - cached.ts < CACHE_TTL_MS && Array.isArray(cached.data)) {
          return buildIndex(cached.data);
        }
      }
    } catch (_) {}

    const res = await fetch(API_URL, { mode: "cors" });
    if (!res.ok) throw new Error(`Pokemon 3D API HTTP ${res.status}`);
    const json = await res.json();
    const list = Array.isArray(json) ? json : json.value || [];

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: list }));
    } catch (_) {}

    return buildIndex(list);
  })();

  return indexPromise;
}

/**
 * Resolves a Showdown species/sprite id (e.g. "charizard-mega-x", "pikachu", "ting-lu")
 * and shiny flag into a .glb model URL.
 */
export async function resolvePokemon3DModel(speciesOrId, isShiny = false) {
  const index = await getPokemon3DIndex();
  const key = toKey(speciesOrId);
  if (!key) return null;

  const exact = index.byExact.get(key);
  if (exact) {
    return (isShiny ? exact.shiny || exact.regular : exact.regular || exact.shiny) || null;
  }

  // Try stripping common Showdown suffixes to find base species
  const baseKey = toKey(
    String(speciesOrId)
      .split("-")[0]
  );
  const species = index.bySpecies.get(baseKey);
  if (species) {
    return (isShiny ? species.shiny || species.regular : species.regular || species.shiny) || null;
  }

  return null;
}
