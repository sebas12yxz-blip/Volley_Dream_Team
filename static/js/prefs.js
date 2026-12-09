// Preferencias de este navegador: tema, medidas y selección favorita.
const STORAGE_KEY = "volley-dream-team-prefs";
const systemLight = matchMedia("(prefers-color-scheme: light)");

export const prefs = { theme: "dark", units: "metric", favorite: "", exportBench: true };

try {
  Object.assign(prefs, JSON.parse(localStorage.getItem(STORAGE_KEY)));
} catch {
  // Preferencias ilegibles: se usan las de fábrica.
}

// index.html hace lo mismo antes de pintar la página, para que no parpadee.
function applyTheme() {
  const light = prefs.theme === "light" || (prefs.theme === "auto" && systemLight.matches);
  document.documentElement.dataset.bsTheme = light ? "light" : "dark";
}

export function setPref(key, value) {
  prefs[key] = value;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Sin almacenamiento disponible, dura lo que dure la pestaña.
  }
  applyTheme();
}

systemLight.addEventListener("change", applyTheme);
applyTheme();

// Estatura o alcance en las medidas elegidas.
export function measure(cm) {
  if (cm == null) return "—";
  if (prefs.units === "metric") return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}
