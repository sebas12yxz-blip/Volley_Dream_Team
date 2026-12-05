// Une el estado con la interfaz y responde a las acciones del usuario.
import * as store from "./store.js";
import { renderCatalog, results, setupFilters } from "./catalog.js";
import { courtOrder, renderCourt } from "./court.js";
import { closePlayer, openCompare, openPlayer, renderTray, setupPlayerNav } from "./modals.js";
import { setupSettings } from "./settings.js";
import { exportTeam, importTeam } from "./share.js";
import { $, POSITIONS, hideToast, toast } from "./ui.js";

let activeSlot = null; // Espacio de la cancha que se está rellenando.
let savedPosition = ""; // Filtro de posición anterior a elegir un espacio.
let compared = [];

const isNarrow = () => matchMedia("(max-width: 991.98px)").matches;

// La ficha recorre la lista filtrada del catálogo.
const openFromCatalog = (id) => openPlayer(id, activeSlot, results().map((player) => player.id));

function render() {
  renderCourt(activeSlot);
  renderCatalog(compared);
  renderTray(compared);
  $("picking").hidden = !activeSlot;
  if (activeSlot) {
    const { position } = store.SLOTS.find((slot) => slot.id === activeSlot);
    $("pickingText").textContent = `Elige ${POSITIONS[position].toLowerCase()} para ${activeSlot}`;
  }
}

function startPicking(slotId) {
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
  return target ? assign(playerId, target) : openFromCatalog(playerId);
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

// Botón "Volver arriba": aparece al bajar más de 350 px.
function setupBackToTop() {
  const button = $("toTop");
  let queued = false;
  const update = () => {
    queued = false;
    button.classList.toggle("is-visible", window.scrollY > 350);
  };
  window.addEventListener("scroll", () => {
    if (!queued) requestAnimationFrame(update);
    queued = true;
  }, { passive: true });
  button.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  update();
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
    if (action === "open") openPlayer(store.team.slots[slotId], null, courtOrder());
    if (action === "remove") remove(slotId);
  });

  $("rotateForward").addEventListener("click", () => rotate(true));
  $("rotateBack").addEventListener("click", () => rotate(false));
  $("resetRotation").addEventListener("click", () => {
    store.resetRotation();
    toast("Rotación inicial", { canUndo: true });
  });

  $("cards").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    const id = event.target.closest("[data-player-card]")?.dataset.playerCard;
    if (action === "open") openFromCatalog(id);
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
  $("exportTeam").addEventListener("click", (event) => exportTeam(event.currentTarget));
  $("importTeam").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", importTeam);
  setupPlayerNav();
  setupBackToTop();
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
