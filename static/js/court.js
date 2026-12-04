// Cancha, datos del club y métricas en tiempo real.
import { measure } from "./prefs.js";
import { SLOTS, lineup, playerIn, team } from "./store.js";
import { $, POSITIONS, esc, flag, lastName, photo } from "./ui.js";

function average(values) {
  const known = values.filter((value) => value != null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
}

function computeMetrics() {
  const players = lineup();
  const only = (...positions) => players.filter((player) => positions.includes(player.position));
  return [
    { label: "Media", value: average(players.map((player) => player.ovr)), main: true },
    { label: "Ataque", value: average(only("OPP", "OH", "MB").map((player) => player.stats.attack)) },
    { label: "Bloqueo", value: average(only("S", "OPP", "OH", "MB").map((player) => player.stats.block)) },
    { label: "Recep. y defensa", value: average(only("OH", "L").flatMap((player) => [player.stats.reception, player.stats.defense])) },
    { label: "Estatura", value: average(players.map((player) => player.height)), format: (cm) => measure(cm).replace(" cm", "<small> cm</small>") },
  ];
}

// Negro o blanco, según cuál se lea mejor sobre el color del uniforme.
function inkFor(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#0b1120" : "#ffffff";
}

// Orden de lectura: delanteros, zagueros y líbero.
const READING_ORDER = [4, 3, 2, 5, 6, 1, undefined];

function slotHtml({ id, position }, activeSlot, arranging) {
  const player = playerIn(id);
  const active = activeSlot === id ? " is-active" : "";
  const zone = team.rotation[id];
  const area = zone ? `z${zone}` : id;
  const zoneHtml = zone ? `<span class="zone">${zone}</span>` : "";
  if (arranging) {
    const who = player ? `${esc(player.name)}, ${id}` : id;
    return `<div class="slot${player ? "" : " is-empty"}${active}" data-slot="${id}" style="grid-area:${area}">
      <button class="slot-main" type="button" data-action="move" aria-pressed="${activeSlot === id}" aria-label="Mover a ${who}, zona ${zone}" ${zone ? "" : "disabled"}>
        ${player ? `${photo(player)}<span class="plate"><b>${player.ovr}</b><span class="plate-name">${lastName(player)}</span></span>` : '<span class="slot-plus"><i class="bi bi-arrow-left-right" aria-hidden="true"></i></span>'}
        <span class="slot-label">${zoneHtml} <b>${id}</b></span>
      </button>
    </div>`;
  }
  if (!player) {
    return `<div class="slot is-empty${active}" data-slot="${id}" style="grid-area:${area}">
      <button class="slot-main" type="button" data-action="pick" aria-label="Elegir ${POSITIONS[position].toLowerCase()} para ${id}">
        <span class="slot-plus"><i class="bi bi-plus-lg" aria-hidden="true"></i></span>
        <span class="slot-label">${zoneHtml} <b>${id}</b> ${POSITIONS[position]}</span>
      </button>
    </div>`;
  }
  return `<div class="slot${active}" data-slot="${id}" style="grid-area:${area}">
    <button class="slot-main" type="button" data-action="open" aria-label="Ver a ${esc(player.name)}, ${id}">
      ${photo(player)}
      <span class="plate"><b>${player.ovr}</b><span class="plate-name">${lastName(player)}</span></span>
      <span class="slot-label">${zoneHtml} ${flag(player.team)} <b>${id}</b></span>
    </button>
    <button class="slot-remove" type="button" data-action="remove" aria-label="Quitar a ${esc(player.name)}"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
  </div>`;
}

export function renderCourt(activeSlot, arranging) {
  const root = document.documentElement.style;
  root.setProperty("--kit", team.color);
  root.setProperty("--kit-ink", inkFor(team.color));
  if (document.activeElement !== $("teamName")) $("teamName").value = team.name;
  $("teamColor").value = team.color;
  $("scoreName").textContent = team.name.trim() || "Mi Dream Team";
  $("scoreCount").textContent = `${lineup().length} de ${SLOTS.length} titulares`;
  $("court").innerHTML = READING_ORDER
    .map((zone) => SLOTS.find((slot) => team.rotation[slot.id] === zone))
    .map((slot) => slotHtml(slot, activeSlot, arranging)).join("");
  $("rotationName").textContent = arranging ? "Toca dos jugadores para cambiarlos de zona" : `Armador en ${team.rotation.S}`;
  $("rotationTurn").hidden = arranging;
  $("arrange").setAttribute("aria-pressed", arranging);
  $("arrange").textContent = arranging ? "Listo" : "Acomodar";
  $("metrics").innerHTML = computeMetrics().map(({ label, value, main, format = Math.round }) => `
    <div class="metric${main ? " is-main" : ""}">
      <dt>${label}</dt>
      <dd>${value == null ? "—" : format(value)}</dd>
    </div>`).join("");
}
