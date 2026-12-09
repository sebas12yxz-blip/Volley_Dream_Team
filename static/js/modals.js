// Ficha del jugador y comparador.
import { measure } from "./prefs.js";
import { benchFor, catalog, isBench, pairOf, playerIn, slotOf, slotsFor } from "./store.js";
import { $, POSITIONS, STATS, esc, flag, lastName, photo, radar } from "./ui.js";

const HANDS = { right: "Derecha", left: "Izquierda" };
const MEDALS = {
  gold: { label: "Oro", icon: "bi-trophy-fill" },
  silver: { label: "Plata", icon: "bi-award-fill" },
  bronze: { label: "Bronce", icon: "bi-award-fill" },
  award: { label: "Premio individual", icon: "bi-star-fill" },
};

let playerChart;
let compareChart;
// Lista que recorren las flechas de la ficha: el catálogo filtrado y ordenado, o la cancha.
const nav = { ids: [], index: 0, slot: null };
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Agrupa los títulos repetidos: "CEV Champions League ×4".
function achievementsHtml(player) {
  const groups = new Map();
  for (const item of player.achievements) {
    const key = `${item.type}|${item.title}`;
    if (!groups.has(key)) groups.set(key, { ...item, years: [] });
    groups.get(key).years.push(item.year);
  }
  if (!groups.size) return "<p>Sin títulos registrados.</p>";
  const order = Object.keys(MEDALS);
  return `<ul class="honours">${[...groups.values()]
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))
    .map(({ type, title, years }) => `<li class="medal-${type}">
      <i class="bi ${MEDALS[type].icon}" role="img" aria-label="${MEDALS[type].label}"></i>
      <span>${esc(title)}${years.length > 1 ? ` <b>×${years.length}</b>` : ""}<small>${type === "award" ? "" : `${MEDALS[type].label}, `}${esc(years.join(", "))}</small></span>
    </li>`).join("")}</ul>`;
}

function actionsHtml(player, activeSlot) {
  const button = (action, text, style = "btn-quiet", slot = "") =>
    `<button class="btn ${style}" type="button" data-action="${action}" data-slot="${slot}">${text}</button>`;
  const slots = slotsFor(player.position);
  const bench = benchFor(player.position);
  const current = slotOf(player.id);
  const compare = button("compare", "Comparar");
  if (current) {
    const group = isBench(current) ? bench : slots;
    const other = group.find((slot) => slot !== current);
    const pair = pairOf(current);
    const partner = playerIn(pair);
    // Titular ↔ suplente con su par directo (OH1 ↔ OH1-SUB).
    const cross = isBench(current)
      ? button("assign", partner ? `<i class="bi bi-arrow-left-right"></i> Titular por ${lastName(partner)}` : `<i class="bi bi-arrow-up"></i> Subir a titular`, "btn-quiet", pair)
      : button("assign", partner ? `<i class="bi bi-arrow-left-right"></i> Banca por ${lastName(partner)}` : `<i class="bi bi-arrow-down"></i> Enviar a la banca`, "btn-quiet", pair);
    return compare
      + button("remove", isBench(current) ? "Quitar de la banca" : "Quitar del equipo", "btn-quiet", current)
      + (other ? button("assign", `Mover a ${other}`, "btn-quiet", other) : "")
      + cross
      + button("pick", "Cambiar jugador", "btn-accent", current);
  }
  // Fuera del equipo: entrar como titular o ir a la banca. Si se está eligiendo un puesto, ese manda.
  const pickingBench = bench.includes(activeSlot);
  const options = (group, label, empty, accent) => {
    const target = group.includes(activeSlot) ? activeSlot : group.find((slot) => !playerIn(slot));
    return (target ? [target] : group).map((slot) => {
      const replaced = playerIn(slot);
      return button("assign", replaced ? `${label} por ${lastName(replaced)}` : empty, accent ? "btn-accent" : "btn-quiet", slot);
    }).join("");
  };
  return compare
    + options(bench, '<i class="bi bi-person-badge"></i> Banca', '<i class="bi bi-person-badge"></i> Añadir a la banca', pickingBench)
    + options(slots, "Titular", "Añadir como titular", !pickingBench);
}

function renderPlayer(id, activeSlot) {
  const player = catalog.byId.get(id);
  const country = catalog.teamByCode.get(player.team);
  const estimated = new Set(player.estimated ?? []);
  // Los valores sin fuente oficial se marcan con ≈ y una nota al pasar el cursor.
  const fact = (label, value, key) => estimated.has(key)
    ? `<div><dt>${label}</dt><dd class="is-estimated" title="Valor aproximado, estimado a partir de sus partidos"><span aria-hidden="true">≈</span>${esc(value)}<span class="visually-hidden"> (aproximado)</span></dd></div>`
    : `<div><dt>${label}</dt><dd>${esc(value ?? "—")}</dd></div>`;
  $("playerModalBody").innerHTML = `
    <div class="profile">
      <div class="profile-photo">
        ${photo(player)}
        <p class="profile-ovr">${player.ovr}<span>Media</span></p>
      </div>
      <div class="profile-main">
        <p class="profile-country">${flag(player.team)} ${esc(country.name)}, n.º ${country.ranking} del ranking FIVB</p>
        <h2 id="playerModalTitle">${esc(player.name)}</h2>
        <p class="profile-role">${POSITIONS[player.position]}, dorsal ${player.number}</p>
        <p class="profile-club"><i class="bi bi-shield-fill" aria-hidden="true"></i><span><b>${esc(player.club.name)}</b>${esc(player.club.league)}</span></p>
        <p>${esc(player.summary)}</p>
        <p class="profile-strength"><i class="bi bi-lightning-charge-fill" aria-hidden="true"></i> Punto fuerte: <b>${esc(player.strength)}</b></p>
        <dl class="facts">
          ${fact("Edad", player.age)}
          ${fact("Estatura", measure(player.height))}
          ${fact("Alcance en ataque", measure(player.spike_reach), "spike_reach")}
          ${fact("Alcance en bloqueo", measure(player.block_reach), "block_reach")}
          ${fact("Mano", HANDS[player.hand], "hand")}
        </dl>
      </div>
      <section class="profile-stats">
        <h3>Estadísticas</h3>
        <div class="radar"><canvas id="playerRadar" role="img" aria-label="Gráfico de radar de ${esc(player.name)}"></canvas></div>
        <dl class="stat-list">${Object.entries(STATS).map(([key, label]) => `<div><dt>${label}</dt><dd>${player.stats[key]}</dd></div>`).join("")}</dl>
      </section>
      <section class="profile-honours"><h3>Palmarés</h3>${achievementsHtml(player)}</section>
    </div>`;
  $("playerModalActions").innerHTML = actionsHtml(player, activeSlot);
  $("playerModal").dataset.player = id;
  playerChart?.destroy();
  playerChart = radar($("playerRadar"), [player]);
}

function renderNav() {
  const { ids, index } = nav;
  const many = ids.length > 1;
  $("playerPrev").hidden = !many;
  $("playerNext").hidden = !many;
  $("playerNavCount").textContent = many ? `${index + 1} / ${ids.length}` : "";
  if (!many) return;
  const name = (offset) => catalog.byId.get(ids[(index + offset + ids.length) % ids.length]).name;
  $("playerPrev").setAttribute("aria-label", `Jugador anterior: ${name(-1)}`);
  $("playerNext").setAttribute("aria-label", `Jugador siguiente: ${name(1)}`);
}

// ids: lista por la que se podrá navegar. Si no incluye al jugador, solo se ve su ficha.
export function openPlayer(id, activeSlot, ids = [id]) {
  nav.ids = ids.includes(id) ? [...ids] : [id];
  nav.index = nav.ids.indexOf(id);
  nav.slot = activeSlot;
  renderPlayer(id, activeSlot);
  renderNav();
  bootstrap.Modal.getOrCreateInstance($("playerModal")).show();
}

// Cambia de jugador sin cerrar la ficha; la lista es circular.
// Ilumina la flecha de la dirección del movimiento (clic, teclado o deslizamiento) y apaga la otra.
let litTimer;
function lightArrow(step) {
  const [on, off] = step > 0 ? ["playerNext", "playerPrev"] : ["playerPrev", "playerNext"];
  $(off).classList.remove("is-lit");
  $(on).classList.add("is-lit");
  clearTimeout(litTimer);
  litTimer = setTimeout(() => $(on).classList.remove("is-lit"), 450);
}

export function stepPlayer(step) {
  const total = nav.ids.length;
  if (total < 2 || !$("playerModal").classList.contains("show")) return;
  nav.index = (nav.index + step + total) % total;
  renderPlayer(nav.ids[nav.index], nav.slot);
  renderNav();
  lightArrow(step);
  const body = $("playerModalBody");
  body.scrollTop = 0;
  if (!reduceMotion()) {
    body.animate(
      [{ opacity: 0, transform: `translateX(${step * 28}px)` }, { opacity: 1, transform: "none" }],
      { duration: 240, easing: "cubic-bezier(.2, .7, .2, 1)" },
    );
  }
}

// Flechas, teclado (← → Esc) y deslizamiento horizontal en pantallas táctiles.
export function setupPlayerNav() {
  const modal = $("playerModal");
  $("playerPrev").addEventListener("click", () => stepPlayer(-1));
  $("playerNext").addEventListener("click", () => stepPlayer(1));

  const typing = (target) => target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
  const onKey = (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || typing(event.target)) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      // Con teclado, la flecha clicada antes suelta el foco y el cursor deja de iluminarla.
      modal.classList.add("is-keyboard");
      if (document.activeElement?.classList.contains("player-nav")) modal.focus({ preventScroll: true });
      stepPlayer(event.key === "ArrowRight" ? 1 : -1);
    } else if (event.key === "Escape") closePlayer();
    else return;
    event.preventDefault();
  };
  modal.addEventListener("mousemove", () => modal.classList.remove("is-keyboard"));
  modal.addEventListener("shown.bs.modal", () => document.addEventListener("keydown", onKey));
  modal.addEventListener("hide.bs.modal", () => document.removeEventListener("keydown", onKey));

  let start = null;
  const content = $("playerModalContent");
  content.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, { passive: true });
  content.addEventListener("touchend", (event) => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) stepPlayer(dx < 0 ? 1 : -1);
  }, { passive: true });
}

export function closePlayer() {
  bootstrap.Modal.getOrCreateInstance($("playerModal")).hide();
}

export function openCompare(ids) {
  const players = ids.map((id) => catalog.byId.get(id));
  const rows = [
    ["Media", ...players.map((player) => player.ovr)],
    ...Object.entries(STATS).map(([key, label]) => [label, ...players.map((player) => player.stats[key])]),
    ["Estatura", ...players.map((player) => player.height)],
  ];
  const cell = (value, rival, text = value) => `<td${rival != null && value > rival ? ' class="wins"' : ""}>${text}</td>`;
  $("compareModalBody").innerHTML = `
    <h2 id="compareModalTitle">Frente a frente</h2>
    <div class="versus">
      <div class="radar"><canvas id="compareRadar" role="img" aria-label="Comparación de ${players.map((player) => esc(player.name)).join(" y ")}"></canvas></div>
      <table>
        <thead><tr><th scope="col"><span class="visually-hidden">Estadística</span></th>${players.map((player) => `<th scope="col">${flag(player.team)} ${lastName(player)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(([label, a, b]) => `<tr><th scope="row">${label}</th>${label === "Estatura" ? cell(a, b, measure(a)) + cell(b, a, measure(b)) : cell(a, b) + cell(b, a)}</tr>`).join("")}</tbody>
      </table>
    </div>`;
  compareChart?.destroy();
  compareChart = radar($("compareRadar"), players);
  bootstrap.Modal.getOrCreateInstance($("compareModal")).show();
}

export function renderTray(compared) {
  const tray = $("compareTray");
  tray.hidden = !compared.length;
  if (!compared.length) return;
  const players = compared.map((id) => catalog.byId.get(id));
  const position = POSITIONS[players[0].position].toLowerCase();
  const names = players.map((player) => `<b>${esc(player.name)}</b>`).join(" y ");
  tray.innerHTML = `
    <p>${names}${players.length < 2 ? `. Elige otro jugador (${position}) para comparar.` : ""}</p>
    ${players.length === 2 ? '<button class="btn btn-sm btn-accent" type="button" data-action="show">Comparar</button>' : ""}
    <button class="btn btn-sm btn-quiet" type="button" data-action="clear">Cancelar</button>`;
}
