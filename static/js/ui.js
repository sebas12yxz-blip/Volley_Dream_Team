// Textos y piezas visuales compartidas.
import { catalog, undo } from "./store.js";

export const POSITIONS = { S: "Armador", OPP: "Opuesto", OH: "Punta", MB: "Central", L: "Líbero" };
export const STATS = {
  attack: "Ataque",
  block: "Bloqueo",
  serve: "Saque",
  reception: "Recepción",
  defense: "Defensa",
  setting: "Armado",
};

export const $ = (id) => document.getElementById(id);

// Puestos que acaban de intercambiarse: la cancha y la banca los destacan en el siguiente pintado.
export const flash = new Set();
export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ENTITIES[char]);

// Texto sin tildes ni mayúsculas, para buscar.
export const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/gi, "l").toLowerCase();

export function flag(code) {
  const { flag: country, name } = catalog.teamByCode.get(code);
  return `<span class="fi fi-${esc(country)}" role="img" aria-label="${esc(name)}"></span>`;
}

export const lastName = (player) => esc(player.name.split(" ").slice(1).join(" ") || player.name);

function silhouette(player) {
  const initials = player.name.split(/[\s-]+/).map((word) => word[0]).slice(0, 2).join("");
  return `<svg class="photo silhouette" viewBox="0 0 120 130" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path class="sil-body" d="M46 50h28v20H46z"/>
    <path class="sil-body" d="M60 8c13 0 20 9 20 23S71 57 60 57 40 45 40 31 47 8 60 8z"/>
    <path class="sil-jersey" d="M44 62c4 8 28 8 32 0 14 4 27 8 32 20 5 12 6 30 6 48H6c0-18 1-36 6-48 5-12 18-16 32-20z"/>
    <text class="sil-text" x="60" y="112" text-anchor="middle">${esc(initials)}</text>
  </svg>`;
}

export function photo(player) {
  if (!player.image) return silhouette(player);
  return `<img class="photo" src="${esc(player.image)}" alt="" loading="lazy" data-player="${esc(player.id)}">`;
}

// Si una foto no carga, la sustituye la silueta.
document.addEventListener("error", (event) => {
  const id = event.target.dataset?.player;
  if (event.target.tagName === "IMG" && id) event.target.outerHTML = silhouette(catalog.byId.get(id));
}, true);

// tone: "success" o "error" añade una franja de color al aviso.
export function toast(message, { canUndo = false, tone = "" } = {}) {
  $("toastText").textContent = message;
  $("toastUndo").hidden = !canUndo;
  $("toast").dataset.tone = tone;
  bootstrap.Toast.getOrCreateInstance($("toast"), { delay: 4500 }).show();
}

export const hideToast = () => bootstrap.Toast.getOrCreateInstance($("toast")).hide();

// En el móvil, el aviso taparía los botones de la ficha.
document.addEventListener("show.bs.modal", hideToast);

$("toastUndo").addEventListener("click", () => {
  undo();
  hideToast();
});

const SERIES = ["#0891b2", "#e65f00"];

export function radar(canvas, players) {
  const font = { family: "Inter", size: 12 };
  const comparing = players.length > 1;
  const css = getComputedStyle(document.documentElement);
  const [line, muted, text] = ["--line", "--muted", "--text"].map((name) => css.getPropertyValue(name));
  // Al comparar, la escala se acerca a los valores para que se note la diferencia.
  const lowest = Math.min(...players.flatMap((player) => Object.values(player.stats)));
  const min = comparing ? Math.max(0, Math.floor((lowest - 10) / 10) * 10) : 0;
  return new Chart(canvas, {
    type: "radar",
    data: {
      labels: Object.values(STATS),
      datasets: players.map((player, index) => ({
        label: player.name,
        data: Object.keys(STATS).map((stat) => player.stats[stat]),
        borderColor: SERIES[index],
        backgroundColor: `${SERIES[index]}33`,
        pointBackgroundColor: SERIES[index],
        borderWidth: 2,
        pointRadius: 4,
        pointHitRadius: 16,
      })),
    },
    options: {
      maintainAspectRatio: false,
      animation: matchMedia("(prefers-reduced-motion: reduce)").matches ? false : { duration: 500 },
      scales: {
        r: {
          min,
          max: 100,
          ticks: { display: comparing, stepSize: comparing ? 10 : 25, color: muted, backdropColor: "transparent" },
          grid: { color: line },
          angleLines: { color: line },
          pointLabels: { color: text, font },
        },
      },
      plugins: {
        legend: { display: comparing, position: "bottom", labels: { color: text, font, usePointStyle: true } },
      },
    },
  });
}
