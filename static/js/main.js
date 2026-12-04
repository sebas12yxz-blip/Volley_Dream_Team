// Une el estado con la interfaz y responde a las acciones del usuario.
import * as store from "./store.js";
import { renderCatalog, setupFilters } from "./catalog.js";
import { renderCourt } from "./court.js";
import { closePlayer, openCompare, openPlayer, renderTray } from "./modals.js";
import { setupSettings } from "./settings.js";
import { $, POSITIONS, hideToast, plain, toast } from "./ui.js";

let activeSlot = null; // Espacio de la cancha que se está rellenando.
let savedPosition = ""; // Filtro de posición anterior a elegir un espacio.
let compared = [];
let arranging = false; // Modo para cambiar jugadores de zona.
let moving = null; // Primer espacio elegido para el cambio.

const isNarrow = () => matchMedia("(max-width: 991.98px)").matches;

function render() {
  renderCourt(arranging ? moving : activeSlot, arranging);
  renderCatalog(compared);
  renderTray(compared);
  $("picking").hidden = !activeSlot;
  if (activeSlot) {
    const { position } = store.SLOTS.find((slot) => slot.id === activeSlot);
    $("pickingText").textContent = `Elige ${POSITIONS[position].toLowerCase()} para ${activeSlot}`;
  }
}

function startPicking(slotId) {
  arranging = false;
  if (!activeSlot) savedPosition = $("filterPosition").value;
  activeSlot = slotId;
  $("filterPosition").value = store.SLOTS.find((slot) => slot.id === slotId).position;
  $("search").value = "";
  $("filterTeam").value = "";
  render();
  if (isNarrow()) $("catalog").scrollIntoView();
}

function stopPicking() {
  if (!activeSlot) return;
  activeSlot = null;
  $("filterPosition").value = savedPosition;
}

function assign(playerId, slotId) {
  const wasPicking = activeSlot;
  const replaced = store.playerIn(slotId);
  const player = store.catalog.byId.get(playerId);
  const swapping = store.slotOf(playerId);
  stopPicking();
  store.assign(playerId, slotId);
  let message = `${player.name} ya está en tu equipo`;
  if (swapping) message = `${player.name} pasa a ${slotId}`;
  else if (replaced) message = `${player.name} entra por ${replaced.name}`;
  toast(message, { canUndo: true });
  if (wasPicking && isNarrow()) $("courtPanel").scrollIntoView();
}

function remove(slotId) {
  const player = store.playerIn(slotId);
  store.removeFrom(slotId);
  toast(`${player.name} sale del equipo`, { canUndo: true });
}

function toggleArranging() {
  stopPicking();
  arranging = !arranging;
  moving = null;
  render();
}

// El primer toque elige el espacio y el segundo hace el cambio.
function move(slotId) {
  const first = moving;
  moving = first ? null : slotId;
  if (first && first !== slotId) {
    hideToast();
    store.swapZones(first, slotId);
  } else {
    render();
  }
  document.querySelector(`[data-slot="${slotId}"] .slot-main`).focus();
}

function rotate(forward) {
  hideToast();
  store.rotate(forward);
}

// Botón rápido de la tarjeta. Si hay dos titulares posibles, decide el usuario en la ficha.
function toggle(playerId) {
  const { position } = store.catalog.byId.get(playerId);
  const slots = store.slotsFor(position);
  const current = store.slotOf(playerId);
  if (slots.includes(activeSlot) && current !== activeSlot) return assign(playerId, activeSlot);
  if (current) return remove(current);
  const target = slots.find((slot) => !store.playerIn(slot)) ?? (slots.length === 1 ? slots[0] : null);
  return target ? assign(playerId, target) : openPlayer(playerId, activeSlot);
}

function toggleCompare(playerId) {
  const player = store.catalog.byId.get(playerId);
  const first = store.catalog.byId.get(compared[0]);
  if (compared.includes(playerId)) {
    compared = compared.filter((id) => id !== playerId);
  } else if (first && first.position !== player.position) {
    toast(`Solo puedes comparar jugadores de la misma posición que ${first.name}`);
    return;
  } else {
    compared = [...compared.slice(0, 1), playerId];
    if (compared.length === 2) openCompare(compared);
  }
  render();
}

function exportTeam() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(store.team, null, 2)], { type: "application/json" }));
  const name = plain(store.team.name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mi-dream-team";
  Object.assign(document.createElement("a"), { href: url, download: `${name}.json` }).click();
  URL.revokeObjectURL(url);
}

async function importTeam(event) {
  const [file] = event.target.files;
  if (!file) return;
  try {
    store.importTeam(await file.text());
    toast("Equipo importado", { canUndo: true });
  } catch {
    toast("Ese archivo no contiene un equipo válido");
  }
  event.target.value = "";
}

function bindEvents() {
  setupFilters((event) => {
    // Cambiar la posición a mano cancela la elección en curso.
    if (event.target.id === "filterPosition") activeSlot = null;
    render();
  });

  $("court").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    const slotId = event.target.closest("[data-slot]")?.dataset.slot;
    if (action === "pick") startPicking(slotId);
    if (action === "open") openPlayer(store.team.slots[slotId], null);
    if (action === "remove") remove(slotId);
    if (action === "move") move(slotId);
  });

  $("rotateForward").addEventListener("click", () => rotate(true));
  $("rotateBack").addEventListener("click", () => rotate(false));
  $("arrange").addEventListener("click", toggleArranging);
  $("resetRotation").addEventListener("click", () => {
    moving = null;
    store.resetRotation();
    toast("Rotación inicial", { canUndo: true });
  });

  $("cards").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    const id = event.target.closest("[data-player-card]")?.dataset.playerCard;
    if (action === "open") openPlayer(id, activeSlot);
    if (action === "toggle") toggle(id);
    if (action === "compare") toggleCompare(id);
    if (action === "reset") {
      ["search", "filterTeam", "filterPosition"].forEach((field) => { $(field).value = ""; });
      activeSlot = null;
      render();
    }
  });

  $("playerModalActions").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action, slot } = button.dataset;
    const id = $("playerModal").dataset.player;
    // Espera al cierre para que Bootstrap no superponga dos ventanas.
    $("playerModal").addEventListener("hidden.bs.modal", () => {
      if (action === "assign") assign(id, slot);
      if (action === "remove") remove(slot);
      if (action === "pick") startPicking(slot);
      if (action === "compare") toggleCompare(id);
    }, { once: true });
    closePlayer();
  });

  $("compareTray").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "show") openCompare(compared);
    if (action === "clear") {
      compared = [];
      render();
    }
  });

  $("cancelPicking").addEventListener("click", () => {
    stopPicking();
    render();
  });
  $("teamName").addEventListener("input", (event) => store.setName(event.target.value));
  $("teamColor").addEventListener("input", (event) => store.setColor(event.target.value));
  $("autoFill").addEventListener("click", () => {
    stopPicking();
    store.autoFill();
    toast("Equipo completo", { canUndo: true });
  });
  $("clearCourt").addEventListener("click", () => {
    if (!store.lineup().length) return;
    stopPicking();
    store.clearSlots();
    toast("Cancha vacía", { canUndo: true });
  });
  $("exportTeam").addEventListener("click", exportTeam);
  $("importTeam").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", importTeam);
}

try {
  await store.loadCatalog();
  const date = new Date(`${store.catalog.rankingDate}T12:00`);
  $("rankingDate").textContent = `Ranking FIVB del ${date.toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" })}`;
  bindEvents();
  store.subscribe(render);
  render();
  setupSettings(render).catch(console.error);
} catch (error) {
  console.error(error);
  $("cards").innerHTML = '<div class="no-results"><p>No se pudieron cargar los jugadores.</p><p id="loadError"></p></div>';
  $("loadError").textContent = error.message;
}
