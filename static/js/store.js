// Datos de jugadores y estado del equipo, guardado en localStorage.
const STORAGE_KEY = "volley-dream-team";
const DEFAULT_COLOR = "#00e5ff";

export const SLOTS = [
  { id: "OH1", position: "OH" },
  { id: "MB1", position: "MB" },
  { id: "OPP", position: "OPP" },
  { id: "OH2", position: "OH" },
  { id: "MB2", position: "MB" },
  { id: "S", position: "S" },
  { id: "L", position: "L" },
];

// Banca: 7 reservas que espejan a los titulares (convocatoria FIVB de 14).
export const BENCH = [
  { id: "S-SUB", position: "S" },
  { id: "OPP-SUB", position: "OPP" },
  { id: "OH1-SUB", position: "OH" },
  { id: "OH2-SUB", position: "OH" },
  { id: "MB1-SUB", position: "MB" },
  { id: "MB2-SUB", position: "MB" },
  { id: "L-SUB", position: "L" },
];
export const ALL_SLOTS = [...SLOTS, ...BENCH];
export const SQUAD_SIZE = ALL_SLOTS.length;

// Zona de cada titular al empezar. Los cruzados (1-4, 2-5, 3-6) quedan en diagonal.
const START_ROTATION = { S: 2, OH1: 3, MB1: 4, OPP: 5, OH2: 6, MB2: 1 };

export const catalog = { players: [], teams: [], byId: new Map(), teamByCode: new Map() };
export let team = emptyTeam();

const listeners = [];
let previous = null;

function emptyTeam() {
  return {
    name: "",
    color: DEFAULT_COLOR,
    slots: Object.fromEntries(ALL_SLOTS.map((slot) => [slot.id, null])),
    rotation: { ...START_ROTATION },
  };
}

// Acepta solo datos válidos: sirve para localStorage y para archivos importados.
function sanitize(raw) {
  const clean = emptyTeam();
  if (typeof raw?.name === "string") clean.name = raw.name.slice(0, 28);
  if (/^#[0-9a-f]{6}$/i.test(raw?.color)) clean.color = raw.color;
  const zones = Object.keys(START_ROTATION).map((slotId) => raw?.rotation?.[slotId]);
  if ([1, 2, 3, 4, 5, 6].every((zone) => zones.includes(zone))) {
    Object.keys(START_ROTATION).forEach((slotId, index) => { clean.rotation[slotId] = zones[index]; });
  }
  // Un jugador solo puede ocupar un puesto: titular o reserva, nunca ambos.
  const used = new Set();
  for (const { id, position } of ALL_SLOTS) {
    const player = catalog.byId.get(raw?.slots?.[id]);
    if (player?.position === position && !used.has(player.id)) {
      clean.slots[id] = player.id;
      used.add(player.id);
    }
  }
  return clean;
}

export async function loadCatalog() {
  const response = await fetch("/api/players");
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  catalog.players = data.players;
  catalog.teams = data.teams;
  catalog.rankingDate = data.ranking_date;
  catalog.byId = new Map(data.players.map((player) => [player.id, player]));
  catalog.teamByCode = new Map(data.teams.map((item) => [item.code, item]));
  try {
    team = sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    team = emptyTeam();
  }
}

export function subscribe(listener) {
  listeners.push(listener);
}

function save(next) {
  team = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(team));
  } catch {
    // Sin almacenamiento disponible, el equipo dura lo que dure la pestaña.
  }
  listeners.forEach((listener) => listener());
}

// Cambios de alineación: se pueden deshacer.
function commit(next) {
  previous = team;
  save(next);
}

export const undo = () => previous && save(previous);
export const setName = (name) => save({ ...team, name });
export const setColor = (color) => save({ ...team, color });
export const clearSlots = () => commit({ ...team, slots: emptyTeam().slots });
export const removeFrom = (slotId) => commit({ ...team, slots: { ...team.slots, [slotId]: null } });

export const playerIn = (slotId) => catalog.byId.get(team.slots[slotId]) ?? null;
export const slotOf = (playerId) => ALL_SLOTS.find((slot) => team.slots[slot.id] === playerId)?.id ?? null;
export const slotInfo = (slotId) => ALL_SLOTS.find((slot) => slot.id === slotId);
export const isBench = (slotId) => slotId?.endsWith("-SUB") ?? false;
// Par directo: OH1 ↔ OH1-SUB.
export const pairOf = (slotId) => (isBench(slotId) ? slotId.slice(0, -4) : `${slotId}-SUB`);
export const slotsFor = (position) => SLOTS.filter((slot) => slot.position === position).map((slot) => slot.id);
export const benchFor = (position) => BENCH.filter((slot) => slot.position === position).map((slot) => slot.id);
export const lineup = () => SLOTS.map((slot) => playerIn(slot.id)).filter(Boolean);
export const reserves = () => BENCH.map((slot) => playerIn(slot.id)).filter(Boolean);
export const squad = () => ALL_SLOTS.map((slot) => playerIn(slot.id)).filter(Boolean);

// Si el jugador ya ocupa otro espacio (en la cancha o en la banca), los dos intercambian su lugar.
export function assign(playerId, slotId) {
  const slots = { ...team.slots };
  const current = slotOf(playerId);
  if (current) slots[current] = slots[slotId];
  slots[slotId] = playerId;
  commit({ ...team, slots });
}

// Adelantar sigue el giro del reglamento (2→1→6→5→4→3→2). Atrasar es el giro contrario.
export function rotate(forward) {
  const turn = (zone) => (forward ? (zone + 4) % 6 : zone % 6) + 1;
  commit({ ...team, rotation: Object.fromEntries(Object.entries(team.rotation).map(([id, zone]) => [id, turn(zone)])) });
}

export const resetRotation = () => commit({ ...team, rotation: { ...START_ROTATION } });

// Completa los 14 puestos libres (titulares y banca). Con todo lleno, sortea una convocatoria nueva.
export function autoFill() {
  const full = ALL_SLOTS.every((slot) => team.slots[slot.id]);
  const slots = full ? emptyTeam().slots : { ...team.slots };
  for (const { id, position } of ALL_SLOTS) {
    if (slots[id]) continue;
    const used = new Set(Object.values(slots));
    const options = catalog.players.filter((player) => player.position === position && !used.has(player.id));
    if (options.length) slots[id] = options[Math.floor(Math.random() * options.length)].id;
  }
  commit({ ...team, slots });
}

export const loadTeam = (raw) => commit(sanitize(raw));

const describe = ({ id, position }) => ({
  slot: id,
  position,
  playerId: team.slots[id],
  playerName: playerIn(id)?.name ?? null,
});

// Respaldo descargable: nombre, color, rotación, los 7 titulares (con su zona) y las 7 reservas.
export function exportData(ovr) {
  return {
    app: "volley-dream-team",
    version: 3,
    teamName: team.name.trim() || "Mi Dream Team",
    teamColor: team.color,
    exportedAt: new Date().toISOString(),
    ovr,
    rotation: { ...team.rotation },
    starters: SLOTS.map((slot) => ({ ...describe(slot), zone: team.rotation[slot.id] ?? null })),
    bench: BENCH.map(describe),
  };
}

export class ImportError extends Error {}

// Acepta el formato actual (starters + bench), el de la versión 2 (positions, solo titulares)
// y el primero ({ name, color, slots, rotation }).
export function importTeam(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ImportError("el archivo no es un .json válido");
  }
  const starters = raw?.starters ?? raw?.positions;
  if (Array.isArray(starters)) {
    const entries = [...starters, ...(Array.isArray(raw.bench) ? raw.bench : [])];
    raw = {
      name: raw.teamName,
      color: raw.teamColor,
      rotation: raw.rotation,
      slots: Object.fromEntries(entries.map((item) => [item?.slot, item?.playerId])),
    };
  }
  if (!raw?.slots || typeof raw.slots !== "object") throw new ImportError("el archivo no contiene un equipo de Volley Dream Team");
  const clean = sanitize(raw);
  const count = (slots) => slots.filter((slot) => clean.slots[slot.id]).length;
  const result = { starters: count(SLOTS), bench: count(BENCH) };
  if (!result.starters && !result.bench && Object.values(raw.slots).some(Boolean)) throw new ImportError("ningún jugador del archivo existe en el catálogo");
  commit(clean);
  return result;
}
