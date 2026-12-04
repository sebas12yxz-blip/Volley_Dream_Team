// Panel de configuración: cuenta y preferencias.
import { prefs, setPref } from "./prefs.js";
import { catalog, lineup, loadTeam, subscribe, team } from "./store.js";
import { $, esc, toast } from "./ui.js";

const SAVE_DELAY = 600;

let user = null;
let registering = true;
let savedTeam = "";
let timer;

async function api(method, path, body = {}, options = {}) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body),
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error ?? "El servidor no responde. Inténtalo de nuevo."), { status: response.status });
  }
  return data;
}

// Guarda en la cuenta los cambios pendientes del equipo.
async function saveTeam(options) {
  clearTimeout(timer);
  const current = JSON.stringify(team);
  if (!user || current === savedTeam) return;
  await api("PUT", "/api/team", team, options);
  savedTeam = current;
}

function saveFailed(error) {
  if (error.status === 401) {
    user = null;
    renderAccount();
  }
  toast(error.status ? error.message : "No se pudo guardar el equipo en tu cuenta");
}

// Al entrar manda el equipo de la cuenta. Si está vacío, se conserva el de este navegador.
function enter(account) {
  const before = JSON.stringify(team);
  user = account;
  savedTeam = JSON.stringify(account.team);
  const hasPlayers = Object.values(account.team?.slots ?? {}).some(Boolean);
  if (hasPlayers || (account.team && !lineup().length)) loadTeam(account.team);
  saveTeam().catch(saveFailed);
  renderAccount();
  return before !== JSON.stringify(team);
}

function renderAccount() {
  $("account").innerHTML = user ? `
    <p class="account-user"><i class="bi bi-person-circle" aria-hidden="true"></i><span><b>${esc(user.username)}</b>Tu equipo se guarda solo en tu cuenta.</span></p>
    <button class="btn btn-quiet" type="button" data-account="logout">Cerrar sesión</button>
    <details>
      <summary>Borrar mi cuenta</summary>
      <form data-form="delete">
        <p>Se borran tu usuario y el equipo guardado. No se puede deshacer.</p>
        <label for="deletePassword">Escribe tu contraseña</label>
        <input class="form-control" id="deletePassword" name="password" type="password" autocomplete="current-password" required>
        <p class="form-error" role="alert"></p>
        <button class="btn btn-danger" type="submit">Borrar cuenta</button>
      </form>
    </details>` : `
    <p>${registering ? "Regístrate para guardar tu equipo y recuperarlo al volver a entrar." : "Entra para recuperar tu equipo."}</p>
    <form data-form="enter">
      <label for="username">Usuario</label>
      <input class="form-control" id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required>
      <label for="password">Contraseña${registering ? " (mínimo 8 caracteres)" : ""}</label>
      <input class="form-control" id="password" name="password" type="password" autocomplete="${registering ? "new-password" : "current-password"}" ${registering ? 'minlength="8"' : ""} required>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-accent" type="submit">${registering ? "Crear cuenta" : "Iniciar sesión"}</button>
      <button class="btn btn-link" type="button" data-account="switch">${registering ? "Ya tengo cuenta" : "Crear una cuenta nueva"}</button>
    </form>`;
}

async function submitAccount(event) {
  event.preventDefault();
  const form = event.target;
  const fields = Object.fromEntries(new FormData(form));
  const button = form.querySelector("[type=submit]");
  button.disabled = true;
  form.querySelector(".form-error").textContent = "";
  try {
    if (form.dataset.form === "delete") {
      await api("DELETE", "/api/account", fields);
      user = null;
      renderAccount();
      toast("Cuenta borrada");
    } else {
      const account = (await api("POST", registering ? "/api/account" : "/api/session", fields)).user;
      const replaced = enter(account);
      toast(`Hola, ${account.username}`, { canUndo: replaced });
    }
  } catch (error) {
    form.querySelector(".form-error").textContent = error.status ? error.message : "El servidor no responde. Inténtalo de nuevo.";
    button.disabled = false;
  }
}

async function clickAccount(event) {
  const action = event.target.closest("[data-account]")?.dataset.account;
  if (action === "switch") {
    registering = !registering;
    renderAccount();
    $("username").focus();
  }
  if (action === "logout") {
    try {
      await saveTeam();
      await api("DELETE", "/api/session");
    } catch (error) {
      saveFailed(error);
      return;
    }
    user = null;
    registering = false;
    loadTeam({});
    renderAccount();
    toast("Sesión cerrada");
  }
}

// onChange vuelve a pintar la página con las preferencias nuevas.
export async function setupSettings(onChange) {
  $("favorite").insertAdjacentHTML("beforeend", catalog.teams
    .map((item) => `<option value="${esc(item.code)}">${esc(item.name)}</option>`).join(""));
  $("favorite").value = prefs.favorite;
  document.querySelectorAll("#preferences [type=radio]").forEach((input) => { input.checked = prefs[input.name] === input.value; });
  $("preferences").addEventListener("change", (event) => {
    setPref(event.target.name, event.target.value);
    onChange();
  });

  renderAccount();
  $("account").addEventListener("submit", submitAccount);
  $("account").addEventListener("click", clickAccount);
  subscribe(() => {
    clearTimeout(timer);
    if (user) timer = setTimeout(() => saveTeam().catch(saveFailed), SAVE_DELAY);
  });
  addEventListener("pagehide", () => saveTeam({ keepalive: true }).catch(() => {}));

  const account = (await api("GET", "/api/account")).user;
  if (account) enter(account);
}
