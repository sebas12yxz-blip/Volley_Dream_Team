// Barra superior: desplazamiento suave, sección activa (ScrollSpy) y progreso de la convocatoria.
import { SQUAD_SIZE, squad } from "./store.js";
import { $, reduceMotion } from "./ui.js";

const nav = () => $("appNav");
const links = () => [...document.querySelectorAll("#navLinks .nav-link[href^='#']")];
const sections = () => links().map((link) => document.querySelector(link.hash)).filter(Boolean);

// Alto de lo que queda fijo arriba (barra + marcador). Lo usan scroll-margin-top y el ScrollSpy.
function measureSticky() {
  const scorebug = document.querySelector(".scorebug");
  const height = nav().offsetHeight + (scorebug?.offsetHeight ?? 0);
  document.documentElement.style.setProperty("--nav-h", `${nav().offsetHeight}px`);
  document.documentElement.style.setProperty("--sticky-h", `${height}px`);
  return height;
}

function moveIndicator(link) {
  const indicator = $("navIndicator");
  if (!link || !link.offsetWidth) {
    indicator.style.opacity = "0";
    return;
  }
  indicator.style.opacity = "1";
  indicator.style.width = `${link.offsetWidth - 24}px`;
  indicator.style.transform = `translateX(${link.offsetLeft + 12}px)`;
}

let current = null;
function setActive(id) {
  if (id === current) return;
  current = id;
  links().forEach((link) => {
    const active = link.hash === `#${id}`;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  moveIndicator(links().find((link) => link.hash === `#${id}`));
}

// Activa la última sección cuyo título ya pasó por debajo de la barra.
// La cancha es la primera y queda activa al principio; al final de la página, el pie.
function spy() {
  const line = measureSticky() + 24;
  const all = sections();
  let active = all[0]?.id;
  for (const section of all.slice(1)) {
    if (section.getBoundingClientRect().top <= line) active = section.id;
  }
  // En escritorio la banca empieza a la altura de la cancha: arriba del todo manda la cancha.
  if (window.scrollY < 4) active = all[0]?.id;
  else if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) active = all.at(-1)?.id;
  setActive(active);
  nav().classList.toggle("is-scrolled", window.scrollY > 8);
}

function goTo(target) {
  const behavior = reduceMotion() ? "auto" : "smooth";
  // La cancha se queda fija en escritorio: su sitio real es el principio de la página.
  if (!target || target.id === "seccion-cancha") window.scrollTo({ top: 0, behavior });
  else target.scrollIntoView({ behavior, block: "start" });
}

export function renderSquadPill() {
  const count = squad().length;
  const pill = $("squadPill");
  const complete = count === SQUAD_SIZE;
  const changed = pill.dataset.count !== String(count);
  pill.dataset.count = count;
  pill.classList.toggle("is-complete", complete);
  $("squadPillText").textContent = `${count} / ${SQUAD_SIZE}`;
  $("squadPillIcon").className = `bi ${complete ? "bi-patch-check-fill" : "bi-people-fill"}`;
  pill.setAttribute("aria-label", complete ? `Plantilla completa: ${count} de ${SQUAD_SIZE} jugadores` : `Plantilla: ${count} de ${SQUAD_SIZE} jugadores`);
  if (changed && !reduceMotion()) {
    pill.classList.remove("is-bump");
    void pill.offsetWidth; // Reinicia la animación.
    pill.classList.add("is-bump");
  }
}

export function setupNav() {
  const collapse = $("navLinks");
  links().forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(document.querySelector(link.hash));
    // En el móvil, el menú se cierra al elegir una sección.
    if (collapse.classList.contains("show")) bootstrap.Collapse.getOrCreateInstance(collapse, { toggle: false }).hide();
  }));
  collapse.querySelector(".nav-menu-settings button").addEventListener("click", () => {
    bootstrap.Collapse.getOrCreateInstance(collapse, { toggle: false }).hide();
  });
  document.querySelectorAll("[data-scroll-top]").forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(null);
  }));

  let queued = false;
  const update = () => {
    queued = false;
    spy();
  };
  const schedule = () => {
    if (!queued) requestAnimationFrame(update);
    queued = true;
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", () => {
    current = null;
    schedule();
  });
  // El indicador se recoloca cuando cargan las fuentes o se abre el menú del móvil.
  document.fonts?.ready.then(() => { current = null; schedule(); });
  collapse.addEventListener("shown.bs.collapse", () => { current = null; schedule(); });
  new ResizeObserver(schedule).observe(document.querySelector(".scorebug"));
  update();
}
