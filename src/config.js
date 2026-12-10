"use strict";

/**
 * Configuración de este equipo (no secreta): dirección del servidor y preferencia de pantalla. Se
 * guarda en %APPDATA%\APG\config.json. Nunca contiene contraseñas ni datos de negocio: la sesión la
 * gestiona el panel con sus cookies, como en el navegador, y los datos viven en el servidor.
 */
const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");

const DEFAULTS = Object.freeze({
  url: "https://panel.aledepov.es",
  fullscreen: false,
});

const file = () => path.join(app.getPath("userData"), "config.json");

/** Solo HTTPS (o http://localhost para pruebas). Devuelve el origen normalizado o null. */
function validUrl(value) {
  try {
    const u = new URL(String(value).trim());
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

function clean(raw) {
  const c = { ...DEFAULTS };
  if (raw && typeof raw === "object") {
    c.url = validUrl(raw.url) ?? DEFAULTS.url;
    c.fullscreen = raw.fullscreen === true;
  }
  return c;
}

/** Lo guardado en el archivo (sin la anulación de --url). */
let stored = null;

function readStored() {
  if (stored) return stored;
  try {
    stored = clean(JSON.parse(fs.readFileSync(file(), "utf8")));
  } catch {
    stored = clean({});
  }
  return stored;
}

/** --url=https://… (instalación de pruebas): solo para esta ejecución, nunca se guarda. */
function urlOverride() {
  const arg = process.argv.find((a) => a.startsWith("--url="));
  return arg ? validUrl(arg.slice(6)) : null;
}

function get() {
  const c = readStored();
  const override = urlOverride();
  return override ? { ...c, url: override } : c;
}

function save(next) {
  const patch = { ...next };
  const override = urlOverride();
  if (override && patch.url !== undefined && validUrl(patch.url) === override) delete patch.url;
  const c = clean({ ...readStored(), ...patch });
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(c, null, 2));
  stored = c;
  return get();
}

module.exports = { DEFAULTS, get, save, validUrl };
