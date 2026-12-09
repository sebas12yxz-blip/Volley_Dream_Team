// Une el estado con la interfaz y responde a las acciones del usuario.
import * as store from "./store.js";
import { renderBench } from "./bench.js";
import { renderCatalog, results, setupFilters } from "./catalog.js";
import { courtOrder, renderCourt } from "./court.js";
import { closePlayer, openCompare, openPlayer, renderTray, setupPlayerNav } from "./modals.js";
import { renderSquadPill, setupNav } from "./nav.js";
import { prefs, setPref } from "./prefs.js";
import { setupSettings } from "./settings.js";
import { exportTeam, importTeam } from "./share.js";
import { renderShowroom, setupShowroom, showroomIds } from "./showroom.js";
import { $, POSITIONS, flash, hideToast, toast } from "./ui.js";

let activeSlot = null; // Espacio de la cancha o de la banca que se está rellenando.
let savedPosition = ""; // Filtro de posición anterior a elegir un espacio.
let compared = [];

const isNarrow = () => matchMedia("(max-width: 991.98px)").matches;

// La ficha recorre la lista filtrada del catálogo.
const openFromCatalog = (id) => openPlayer(id, activeSlot, results().map((player) => player.id));

const benchIds = () => store.BENCH.map((slot) => store.team.slots[slot.id]).filter(Boolean);
const sectionOf = (slotId) => $(store.isBench(slotId) ? "seccion-reservas" : "seccion-cancha");

function render() {
  renderCourt(activeSlot);
  renderBench(activeSlot);
  renderSquadPill();
  renderShowroom();
  renderCatalog(compared);
  renderTray(compared);
  flash.clear();
  $("picking").hidden = !activeSlot;
  if (activeSlot) {
    const { position } = store.slotInfo(activeSlot);
    const where = store.isBench(activeSlot) ? ` suplente (${activeSlot})` : ` para ${activeSlot}`;
    $("pickingText").textContent = `Elige ${POSITIONS[position].toLowerCase()}${where}`;
  }
}

function startPicking(slotId) {
  if (!activeSlot) savedPosition = $("filterPosition").value;
  activeSlot = slotId;
  $("filterPosition").value = store.slotInfo(slotId).position;
  $("search").value = "";
  $("filterTeam").value = "";
  render();
  // En escritorio el catálogo está junto a la cancha, pero debajo de la banca.
  if (isNarrow() || store.isBench(slotId)) $("seccion-catalogo").scrollIntoView({ behavior: "smooth" });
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
  const bench = store.isBench(slotId);
  stopPicking();
  if (swapping) [swapping, slotId].forEach((id) => flash.add(id));
  store.assign(playerId, slotId);
  let message = bench ? `${player.name} va a la banca` : `${player.name} ya está en tu equipo`;
  if (swapping && replaced) message = `Cambio: entra ${player.name} (${slotId}) y ${replaced.name} pasa a ${swapping}`;
  else if (swapping) message = `${player.name} pasa a ${bench ? "la banca" : slotId}`;
  else if (replaced) message = `${player.name} entra ${bench ? "a la banca " : ""}por ${replaced.name}`;
  toast(message, { canUndo: true });
  if (wasPicking && (isNarrow() || bench)) sectionOf(slotId).scrollIntoView({ behavior: "smooth" });
}

function remove(slotId) {
  const player = store.playerIn(slotId);
  store.removeFrom(slotId);
  toast(`${player.name} sale ${store.isBench(slotId) ? "de la banca" : "del equipo"}`, { canUndo: true });
}

function rotate(forward) {
  hideToast();
  store.rotate(forward);
}

// Botón rápido de la tarjeta: el puesto que se está eligiendo, si no el primer titular libre y
// después la banca. Con todo ocupado, decide el usuario en la ficha.
function toggle(playerId) {
  const { position } = store.catalog.byId.get(playerId);
  const current = store.slotOf(playerId);
  if (activeSlot && store.slotInfo(activeSlot).position === position && current !== activeSlot) return assign(playerId, activeSlot);
  if (current) return remove(current);
  const target = [...store.slotsFor(position), ...store.benchFor(position)].find((slot) => !store.playerIn(slot));
  return target ? assign(playerId, target) : openFromCatalog(playerId);
}

// Sustitución rápida desde la banca: el suplente y el titular intercambian sus puestos.
function swap(benchSlot, starterSlot) {
  const substitute = store.playerIn(benchSlot);
  const starter = store.playerIn(starterSlot);
  stopPicking();
  flash.add(benchSlot).add(starterSlot);
  store.assign(substitute.id, starterSlot);
  toast(starter ? `Cambio: entra ${substitute.name} por ${starter.name} en ${starterSlot}` : `${substitute.name} sube a titular en ${starterSlot}`, { canUndo: true });
}

function fillAll() {
  stopPicking();
  store.autoFill();
  toast(`Convocatoria completa: ${store.squad().length} jugadores`, { canUndo: true });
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

  $("bench").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    const slotId = event.target.closest("[data-slot]")?.dataset.slot;
    if (!button || !slotId) return;
    const { action } = button.dataset;
    if (action === "pick") startPicking(slotId);
    if (action === "open") openPlayer(store.team.slots[slotId], null, benchIds());
    if (action === "remove") remove(slotId);
    if (action === "swap") swap(slotId, button.dataset.target);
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
  $("autoFill").addEventListener("click", fillAll);
  $("clearCourt").addEventListener("click", () => {
    if (!store.squad().length) return;
    stopPicking();
    store.clearSlots();
    toast("Equipo vacío: cancha y banca", { canUndo: true });
  });
  $("exportBenchToggle").checked = prefs.exportBench !== false;
  $("exportBenchToggle").addEventListener("change", (event) => setPref("exportBench", event.target.checked));
  $("exportTeam").addEventListener("click", (event) => exportTeam(event.currentTarget));
  $("importTeam").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", importTeam);
  setupPlayerNav();
  setupBackToTop();
  setupNav();
  setupShowroom({
    open: (id) => openPlayer(id, null, showroomIds()),
    goCourt: () => window.scrollTo({ top: 0, behavior: "smooth" }),
    autoFill: fillAll,
  });
}

try {
  await store.loadCatalog();
  const date = new Date(`${store.catalog.rankingDate}T12:00`);
  $("footerYear").textContent = new Date().getFullYear();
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
