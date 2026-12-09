// Showroom: carrusel de los 7 titulares en vitrina, sincronizado con la cancha.
import { measure } from "./prefs.js";
import { catalog, playerIn } from "./store.js";
import { $, POSITIONS, esc, flag } from "./ui.js";

const ORDER = ["S", "OH1", "OH2", "OPP", "MB1", "MB2", "L"];
const ROLE = { S: "Setter", OPP: "Opposite", OH: "Outside", MB: "Middle", L: "Libero" };

// Ficha técnica: las cinco cifras que mejor describen cada puesto.
function specs(player) {
  const stat = (key, label, icon) => ({ label, icon, value: player.stats[key], bar: true });
  const size = [
    { label: "Estatura", icon: "bi-arrows-vertical", value: measure(player.height) },
    { label: "Alc. ataque", icon: "bi-arrow-up-circle", value: measure(player.spike_reach) },
  ];
  if (player.position === "L") return [...size, stat("reception", "Recepción", "bi-shield-check"), stat("defense", "Defensa", "bi-shield-fill"), stat("setting", "Armado", "bi-hand-index")];
  const first = player.position === "S" ? stat("setting", "Armado", "bi-hand-index") : stat("attack", "Ataque", "bi-lightning-charge-fill");
  return [...size, first, stat("block", "Bloqueo", "bi-bricks"), stat("serve", "Saque", "bi-bullseye")];
}

const lineupIds = () => ORDER.map((slot) => ({ slot, player: playerIn(slot) })).filter((item) => item.player);

let items = [];
let index = 0;
let signature = "";
let handlers = {};

function slideHtml({ slot, player }, position) {
  const country = catalog.teamByCode.get(player.team);
  const watermark = position % 2 ? `#${player.number}` : ROLE[player.position];
  return `<article class="show-slide" id="showSlide${position}" role="group" aria-roledescription="diapositiva" aria-label="${position + 1} de ${items.length}: ${esc(player.name)}" data-index="${position}">
    <p class="show-watermark" aria-hidden="true">${esc(watermark)}</p>
    <div class="show-visual">
      <div class="show-spot" aria-hidden="true"></div>
      <div class="show-figure">
        <div class="show-photo">${player.image ? `<img src="${esc(player.image)}" alt="" data-player="${esc(player.id)}">` : ""}</div>
        <div class="show-badge"><b>${player.ovr}</b><span>Media</span>${flag(player.team)}</div>
      </div>
    </div>
    <div class="show-info">
      <p class="show-eyebrow"><span class="show-slot">${slot}</span> ${POSITIONS[player.position]} · Dorsal ${player.number}</p>
      <h3 class="show-name">${esc(player.name)}</h3>
      <p class="show-meta">${flag(player.team)} ${esc(country.name)} <span aria-hidden="true">·</span> <i class="bi bi-shield-fill" aria-hidden="true"></i> ${esc(player.club.name)}</p>
      <p class="show-summary">${esc(player.summary)}</p>
      <dl class="show-specs">${specs(player).map(({ label, icon, value, bar }) => `
        <div class="show-spec">
          <dt><i class="bi ${icon}" aria-hidden="true"></i> ${label}</dt>
          <dd>${esc(value)}</dd>
          ${bar ? `<span class="show-bar" aria-hidden="true"><span style="--value:${value}%"></span></span>` : ""}
        </div>`).join("")}
      </dl>
      <button class="btn btn-accent show-cta" type="button" data-action="open" data-player="${esc(player.id)}">Ver ficha completa <i class="bi bi-arrow-right" aria-hidden="true"></i></button>
    </div>
  </article>`;
}

const promoHtml = () => `<article class="show-slide show-promo is-active" role="group" aria-label="Arma tu Dream Team">
    <p class="show-watermark" aria-hidden="true">Dream Team</p>
    <div class="show-promo-body">
      <p class="show-eyebrow">Showroom</p>
      <h3 class="show-name">Tu vitrina está vacía</h3>
      <p class="show-summary">Elige a tus 7 titulares en la cancha y aparecerán aquí como modelos estrella, con su ficha técnica completa.</p>
      <div class="show-promo-actions">
        <button class="btn btn-accent" type="button" data-action="go-court"><i class="bi bi-grid-3x3-gap-fill" aria-hidden="true"></i> Ir a la cancha</button>
        <button class="btn btn-quiet" type="button" data-action="autofill"><i class="bi bi-shuffle" aria-hidden="true"></i> Autocompletar</button>
      </div>
    </div>
  </article>`;

function thumbsHtml() {
  return items.map(({ slot, player }, position) => `<button class="show-thumb" type="button" data-index="${position}" aria-controls="showSlide${position}" aria-label="Ver a ${esc(player.name)} (${slot})">
      <span class="show-thumb-photo">${player.image ? `<img src="${esc(player.image)}" alt="" loading="lazy" data-player="${esc(player.id)}">` : ""}</span>
      <span class="show-thumb-text"><b>${slot}</b>${esc(player.name.split(" ").slice(1).join(" ") || player.name)}</span>
    </button>`).join("");
}

const EASE = "cubic-bezier(.2, .7, .2, 1)";
const BOUNCE = "cubic-bezier(.34, 1.56, .64, 1)";

// Entrada de cada diapositiva con Web Animations: no depende de las transiciones CSS,
// así que se ve aunque el sistema tenga reducidas las animaciones.
function animateIn(slide, dir) {
  const run = (selector, frames, options) => slide.querySelectorAll(selector)
    .forEach((el, i) => el.animate(frames, { fill: "backwards", easing: EASE, ...options, delay: (options.delay ?? 0) + i * (options.stagger ?? 0) }));
  run(".show-watermark", [{ opacity: 0, transform: `translateX(${dir * 180}px)` }, { opacity: 1, transform: "none" }], { duration: 1200 });
  run(".show-spot", [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 900 });
  run(".show-photo", [
    { opacity: 0, transform: `translateX(${dir * 140}px) scale(.88) rotate(${dir * 4}deg)`, filter: "blur(8px) brightness(1.6)" },
    { opacity: 1, transform: "none", filter: "none" },
  ], { duration: 850, delay: 80 });
  run(".show-badge", [{ opacity: 0, transform: "translateY(-24px) scale(.5)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 480, easing: BOUNCE });
  run(".show-info > *", [{ opacity: 0, transform: `translateX(${dir * 60}px)` }, { opacity: 1, transform: "none" }], { duration: 650, delay: 180, stagger: 70 });
  run(".show-spec", [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 420, stagger: 60 });
  slide.querySelectorAll(".show-bar span").forEach((bar, i) => bar.animate(
    [{ width: "0%" }, { width: bar.style.getPropertyValue("--value") }],
    { duration: 900, delay: 600 + i * 80, easing: EASE, fill: "backwards" },
  ));
}

// La diapositiva que se va sale hacia el lado contrario y un barrido de luz cruza el escenario.
function animateOut(slide, dir) {
  slide.classList.add("is-leaving");
  slide.animate(
    [{ opacity: 1, transform: "none", filter: "none" }, { opacity: 0, transform: `translateX(${dir * -90}px) scale(.96)`, filter: "blur(4px)" }],
    { duration: 450, easing: EASE },
  ).finished.then(() => slide.classList.remove("is-leaving"), () => slide.classList.remove("is-leaving"));
  $("showSweep").animate(
    [{ opacity: 0, transform: `translateX(${dir * -100}%) skewX(-18deg)` }, { opacity: 1, offset: 0.4 }, { opacity: 0, transform: `translateX(${dir * 100}%) skewX(-18deg)` }],
    { duration: 750, easing: "ease-out" },
  );
}

function update(direction = 1, animate = true) {
  const stage = $("showStage");
  const previous = stage.querySelector(".show-slide.is-active");
  stage.querySelectorAll(".show-slide").forEach((slide) => {
    const active = Number(slide.dataset.index) === index;
    slide.classList.toggle("is-active", active);
    slide.setAttribute("aria-hidden", String(!active));
    slide.inert = !active;
    if (active && animate) animateIn(slide, direction);
  });
  if (animate && previous && Number(previous.dataset.index) !== index) animateOut(previous, direction);
  $("showThumbs").querySelectorAll(".show-thumb").forEach((thumb) => {
    const active = Number(thumb.dataset.index) === index;
    thumb.classList.toggle("is-active", active);
    thumb.setAttribute("aria-current", String(active));
  });
  $("showCounter").textContent = items.length ? `${String(index + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}` : "";
  restartProgress();
}

// La barra de progreso es el temporizador: al terminar su animación pasa a la siguiente.
function restartProgress() {
  const bar = $("showProgress");
  bar.classList.remove("is-running");
  void bar.offsetWidth;
  if (items.length > 1) bar.classList.add("is-running");
}

// Ilumina la flecha de la dirección del cambio (clic, teclado, deslizamiento o miniatura) y apaga la otra.
let litTimer;
function lightArrow(step) {
  const [on, off] = step > 0 ? ["showNext", "showPrev"] : ["showPrev", "showNext"];
  $(off).classList.remove("is-lit");
  $(on).classList.add("is-lit");
  clearTimeout(litTimer);
  litTimer = setTimeout(() => $(on).classList.remove("is-lit"), 500);
}

export function go(step, { lit = true } = {}) {
  if (items.length < 2) return;
  index = (index + step + items.length) % items.length;
  update(Math.sign(step) || 1);
  if (lit) lightArrow(step);
}

function jump(target) {
  if (target === index) return;
  const direction = target > index ? 1 : -1;
  index = target;
  update(direction);
  lightArrow(direction);
}

// Se repinta solo cuando cambian los titulares; sigue mostrando al mismo jugador si continúa.
export function renderShowroom() {
  const next = lineupIds();
  const nextSignature = next.map((item) => `${item.slot}:${item.player.id}`).join("|");
  if (nextSignature === signature) return;
  const showing = items[index]?.player.id;
  signature = nextSignature;
  items = next;
  const kept = items.findIndex((item) => item.player.id === showing);
  index = kept >= 0 ? kept : Math.min(index, Math.max(items.length - 1, 0));
  const root = $("seccion-carrusel");
  root.classList.toggle("is-empty", !items.length);
  root.classList.toggle("is-single", items.length === 1);
  $("showStage").innerHTML = items.length ? items.map(slideHtml).join("") : promoHtml();
  $("showThumbs").innerHTML = thumbsHtml();
  if (items.length) update(1, kept < 0);
  else restartProgress();
}

// Ids en el orden del carrusel, para recorrerlos en la ficha.
export const showroomIds = () => items.map((item) => item.player.id);

export function setupShowroom(actions) {
  handlers = actions;
  const root = $("seccion-carrusel");
  const frame = $("showFrame");
  // Siempre en movimiento: solo se detiene mientras no se ve (fuera de pantalla o pestaña oculta).
  const pauses = new Set();
  const pause = (reason, on) => {
    if (on) pauses.add(reason);
    else pauses.delete(reason);
    root.classList.toggle("is-paused", pauses.size > 0);
  };
  let visible = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    pause("hidden", !visible);
  }, { threshold: 0.3 }).observe(frame);
  document.addEventListener("visibilitychange", () => pause("tab", document.hidden));

  $("showPrev").addEventListener("click", () => go(-1));
  $("showNext").addEventListener("click", () => go(1));
  $("showProgress").addEventListener("animationend", () => go(1, { lit: false }));
  $("showThumbs").addEventListener("click", (event) => {
    const thumb = event.target.closest("[data-index]");
    if (thumb) jump(Number(thumb.dataset.index));
  });
  $("showStage").addEventListener("click", (event) => {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    if (target.dataset.action === "open") handlers.open?.(target.dataset.player);
    if (target.dataset.action === "go-court") handlers.goCourt?.();
    if (target.dataset.action === "autofill") handlers.autoFill?.();
  });

  // ← → mueven el carrusel cuando está a la vista y no hay una ventana abierta ni se está escribiendo.
  // Con teclado, el cursor deja de iluminar la flecha sobre la que quedó; al moverlo vuelve.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    if (!visible || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (document.querySelector(".modal.show, .offcanvas.show, .dropdown-menu.show")) return;
    if (event.target.closest?.("input, select, textarea, [contenteditable]:not([contenteditable='false'])")) return;
    root.classList.add("is-keyboard");
    go(event.key === "ArrowRight" ? 1 : -1);
    event.preventDefault();
  });
  root.addEventListener("mousemove", () => root.classList.remove("is-keyboard"));

  let start = null;
  frame.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, { passive: true });
  frame.addEventListener("touchend", (event) => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  }, { passive: true });
}
