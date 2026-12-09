// Banca de suplentes: 7 reservas que espejan a los titulares, con sustitución rápida.
import { BENCH, pairOf, playerIn, slotsFor } from "./store.js";
import { $, POSITIONS, esc, flag, flash, lastName, photo } from "./ui.js";

const SHORT = { S: "ARM", OPP: "OPP", OH: "PUN", MB: "CEN", L: "LIB" };

// Swap directo para armador, opuesto y líbero. Puntas y centrales eligen a cuál de los dos titulares reemplazan.
function swapHtml(slotId, player) {
  const name = esc(player.name);
  const pair = pairOf(slotId);
  const targets = slotsFor(player.position);
  if (targets.length === 1) {
    const starter = playerIn(pair);
    const label = starter ? `Cambiar a ${name} por ${esc(starter.name)}` : `Subir a ${name} a titular (${pair})`;
    return `<button class="bench-swap" type="button" data-action="swap" data-target="${pair}" aria-label="${label}" title="${label}">
      <i class="bi bi-arrow-left-right" aria-hidden="true"></i></button>`;
  }
  // El par directo va primero.
  const ordered = [pair, ...targets.filter((id) => id !== pair)];
  return `<div class="dropdown bench-swap-menu">
    <button class="bench-swap" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Cambiar a ${name} con un titular" title="Sustitución">
      <i class="bi bi-arrow-left-right" aria-hidden="true"></i></button>
    <ul class="dropdown-menu dropdown-menu-end">
      <li><h3 class="dropdown-header">Entra ${lastName(player)} por…</h3></li>
      ${ordered.map((id) => {
        const starter = playerIn(id);
        return `<li><button class="dropdown-item" type="button" data-action="swap" data-target="${id}">
          <b>${id}</b> ${starter ? esc(starter.name) : "<span>Puesto libre</span>"}${id === pair ? ' <small>par directo</small>' : ""}</button></li>`;
      }).join("")}
    </ul>
  </div>`;
}

// Cada jugador se sienta en su tramo de banca: respaldo, cojín del color del uniforme y patas.
const seat = (card) => `<div class="bench-spot">${card}<span class="bench-seat" aria-hidden="true"></span></div>`;

function cardHtml({ id, position }, activeSlot) {
  const player = playerIn(id);
  const state = (activeSlot === id ? " is-active" : "") + (flash.has(id) ? " is-flash" : "");
  if (!player) {
    return seat(`<div class="bench-card is-empty${state}" data-slot="${id}">
      <button class="bench-pick" type="button" data-action="pick" aria-label="Elegir ${POSITIONS[position].toLowerCase()} suplente para ${id}">
        <span class="bench-plus"><i class="bi bi-plus-lg" aria-hidden="true"></i></span>
        <span class="bench-empty-text"><b>${POSITIONS[position]}</b><small>${id}</small></span>
      </button>
    </div>`);
  }
  return seat(`<div class="bench-card${state}" data-slot="${id}">
    <button class="bench-open" type="button" data-action="open" aria-label="Ver a ${esc(player.name)}, ${id}"></button>
    <div class="bench-photo">${photo(player)}<span class="bench-number">${player.number}</span></div>
    <div class="bench-info">
      <p class="bench-top"><b class="bench-ovr">${player.ovr}</b><span class="bench-pos">${SHORT[position]}</span>${flag(player.team)}</p>
      <p class="bench-name">${lastName(player)}</p>
      <p class="bench-slot">${id}</p>
    </div>
    <div class="bench-tools">
      ${swapHtml(id, player)}
      <button class="bench-remove" type="button" data-action="remove" aria-label="Quitar a ${esc(player.name)} de la banca" title="Quitar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    </div>
  </div>`);
}

export function renderBench(activeSlot) {
  const count = BENCH.filter((slot) => playerIn(slot.id)).length;
  $("benchCount").textContent = `${count} / ${BENCH.length}`;
  $("benchCount").classList.toggle("is-full", count === BENCH.length);
  $("bench").innerHTML = BENCH.map((slot) => cardHtml(slot, activeSlot)).join("");
}
