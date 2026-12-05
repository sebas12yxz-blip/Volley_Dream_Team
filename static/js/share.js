// Exportar el equipo (imagen PNG de la cancha + respaldo .json) e importarlo desde un .json.
import { computeMetrics } from "./court.js";
import * as store from "./store.js";
import { $, plain, toast } from "./ui.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fileName = () => plain(store.team.name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mi-dream-team";

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Los SVG de flag-icons no declaran tamaño y html2canvas los dibuja en blanco:
// se descargan una vez y se pasan como data: URL con width y height.
const flagCache = new Map();

async function flagImages(root) {
  const urls = new Set([...root.querySelectorAll(".fi")]
    .map((el) => getComputedStyle(el).backgroundImage.match(/url\("?(.+?)"?\)/)?.[1]).filter(Boolean));
  await Promise.all([...urls].filter((url) => !flagCache.has(url)).map(async (url) => {
    try {
      const svg = (await (await fetch(url)).text()).replace("<svg ", '<svg width="640" height="480" ');
      flagCache.set(url, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    } catch {
      // Sin red, la imagen sale sin esa bandera.
    }
  }));
}

function inlineFlags(original, clone) {
  const flags = clone.querySelectorAll(".fi");
  original.querySelectorAll(".fi").forEach((el, index) => {
    const url = getComputedStyle(el).backgroundImage.match(/url\("?(.+?)"?\)/)?.[1];
    if (flagCache.has(url)) flags[index].style.backgroundImage = `url("${flagCache.get(url)}")`;
  });
}

// Fotografía el marco de la cancha. La clase .export-mode se aplica solo a la copia que
// html2canvas clona, así que la página no parpadea mientras se genera la imagen.
async function capture(ovr) {
  if (typeof html2canvas !== "function") throw new Error("html2canvas no está disponible");
  $("exportName").textContent = store.team.name.trim() || "Mi Dream Team";
  $("exportOvr").textContent = ovr ?? "—";
  const frame = $("exportFrame");
  await Promise.all([document.fonts.ready, flagImages(frame)]);
  const canvas = await html2canvas(frame, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
    onclone: (doc) => {
      const copy = doc.getElementById("exportFrame");
      copy.classList.add("export-mode");
      inlineFlags(frame, copy);
    },
  });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("La imagen quedó vacía"))), "image/png");
  });
}

export async function exportTeam(button) {
  const icon = button.querySelector("i");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  icon.className = "spinner-border spinner-border-sm";
  const name = fileName();
  const average = computeMetrics()[0].value;
  const ovr = average == null ? null : Math.round(average);
  const data = store.exportData(ovr);
  let image = null;
  try {
    image = await capture(ovr);
  } catch (error) {
    console.error(error);
  }
  if (image) download(image, `${name}.png`);
  // Pausa para que el navegador no bloquee la segunda descarga.
  await wait(350);
  download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), `${name}.json`);
  if (image) toast(`Se descargaron la imagen ${name}.png y el respaldo ${name}.json`, { tone: "success" });
  else toast(`No se pudo crear la imagen. Se descargó el respaldo ${name}.json`, { tone: "error" });
  button.disabled = false;
  button.removeAttribute("aria-busy");
  icon.className = "bi bi-download";
}

export async function importTeam(event) {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return;
  try {
    const count = store.importTeam(await file.text());
    const total = store.SLOTS.length;
    toast(`Equipo «${store.team.name.trim() || "Mi Dream Team"}» importado: ${count} de ${total} titulares`, { canUndo: true, tone: "success" });
  } catch (error) {
    toast(error instanceof store.ImportError ? `No se pudo importar: ${error.message}` : "No se pudo leer el archivo", { tone: "error" });
  }
}
