// Buscador, filtros y tarjetas de jugadores.
import { measure, prefs } from "./prefs.js";
import { catalog, isBench, slotOf } from "./store.js";
import { $, POSITIONS, STATS, esc, flag, photo, plain } from "./ui.js";

export function setupFilters(onChange) {
  $("filterTeam").insertAdjacentHTML("beforeend", catalog.teams
    .map((item) => `<option value="${esc(item.code)}">${item.ranking}. ${esc(item.name)}</option>`).join(""));
  $("filterPosition").insertAdjacentHTML("beforeend", Object.entries(POSITIONS)
    .map(([code, name]) => `<option value="${code}">${name}</option>`).join(""));
  $("search").addEventListener("input", onChange);
  ["filterTeam", "filterPosition", "sortBy"].forEach((id) => $(id).addEventListener("change", onChange));
}

export function results() {
  const query = plain($("search").value.trim());
  const country = $("filterTeam").value;
  const position = $("filterPosition").value;
  const sort = $("sortBy").value;
  const favorite = (player) => player.team === prefs.favorite;
  const score = (player) => player.stats[sort] ?? player[sort] ?? 0;
  // Todo se ordena de mayor a menor, salvo la edad: primero los más jóvenes.
  const direction = sort === "age" ? -1 : 1;
  return catalog.players
    .filter((player) => (!country || player.team === country)
      && (!position || player.position === position)
      && (!query || plain(`${player.name} ${player.club.name}`).includes(query)))
    .sort((a, b) => favorite(b) - favorite(a) || direction * (score(b) - score(a)) || b.ovr - a.ovr || a.name.localeCompare(b.name));
}

function cardHtml(player, compared) {
  const slot = slotOf(player.id);
  const sort = $("sortBy").value;
  let detail = measure(player.height);
  if (STATS[sort]) detail = `${STATS[sort]} ${player.stats[sort]}`;
  else if (sort === "age") detail = `${player.age} años`;
  const name = esc(player.name);
  const bench = isBench(slot);
  return `<article class="card-player${slot ? " in-team" : ""}${bench ? " on-bench" : ""}" data-player-card="${esc(player.id)}">
    <button class="card-open" type="button" data-action="open" aria-label="Ver ficha de ${name}"></button>
    <div class="card-top">
      <p class="card-ovr">${player.ovr}<span>${player.position}</span></p>
      ${flag(player.team)}
    </div>
    <div class="card-photo">${photo(player)}</div>
    <h3>${name}</h3>
    <p class="card-club">${esc(player.club.name)}</p>
    <p class="card-detail">${detail}</p>
    <div class="card-actions">
      <button class="btn btn-sm ${slot ? "btn-in" : "btn-add"}" type="button" data-action="toggle" aria-label="${slot ? "Quitar" : "Añadir"} a ${name}">
        <i class="bi ${slot ? (bench ? "bi-person-badge" : "bi-check-lg") : "bi-plus-lg"}" aria-hidden="true"></i> ${slot ? (bench ? "En banca" : `En ${slot}`) : "Añadir"}
      </button>
      <button class="btn btn-sm btn-quiet" type="button" data-action="compare" aria-pressed="${compared.includes(player.id)}" aria-label="Comparar a ${name}" title="Comparar">
        <i class="bi bi-bar-chart-steps" aria-hidden="true"></i>
      </button>
    </div>
  </article>`;
}

export function renderCatalog(compared) {
  const players = results();
  $("resultCount").textContent = `${players.length} ${players.length === 1 ? "jugador" : "jugadores"}`;
  $("cards").innerHTML = players.map((player) => cardHtml(player, compared)).join("")
    || `<div class="no-results"><p>Ningún jugador coincide con estos filtros.</p>
        <button class="btn btn-quiet" type="button" data-action="reset">Quitar filtros</button></div>`;
}
