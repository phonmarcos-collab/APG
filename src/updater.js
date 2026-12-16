"use strict";

/**
 * Actualización automática de Aledepov (decisión del titular, 2026-12-05): sin descargar ni instalar
 * versiones a mano.
 *
 * - Al abrir la aplicación, la pantalla de inicio busca una versión nueva en el servidor del panel
 *   (`https://<panel>/descargas/apg/latest.yml`). Si la hay, la descarga, la instala en silencio y
 *   vuelve a abrir Aledepov. Al arrancar no hay ningún trabajo en curso.
 * - Mientras está abierta, comprueba cada 4 horas y la deja descargada: se instala al cerrar Aledepov.
 * - Sin conexión, sin servidor de actualizaciones o ante cualquier error: sigue con la versión actual,
 *   pero ya no en silencio (decisión del titular, 2026-12-16): la pantalla de inicio dice el motivo,
 *   «Configuración de este equipo → Actualizaciones» muestra el estado y permite buscar e instalar, y
 *   todo queda en el registro `%APPDATA%\APG\logs\actualizaciones.log`.
 *
 * El origen es siempre el panel configurado en este equipo (https obligatorio, ver config.js); el
 * manifiesto lleva la huella SHA-512 del instalador, que electron-updater comprueba antes de instalar.
 * Mientras el instalador no esté firmado con certificado de código, la confianza recae en ese servidor
 * HTTPS (ver docs/APG-ACTUALIZACIONES.md).
 */
const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");

const STARTUP_CHECK_MS = 20_000;
const STARTUP_DOWNLOAD_MS = 10 * 60_000;
const BACKGROUND_EVERY_MS = 4 * 60 * 60_000;
const LOG_MAX_BYTES = 256 * 1024;

let updater = null;
let currentFeed = null;
/**
 * status: idle | dev | checking | current | downloading | ready | error
 * version: la versión nueva (o la instalada si está al día); percent: avance de la descarga;
 * error: motivo en español; checkedAt: última comprobación (ISO); file: instalador en el servidor.
 */
let state = { status: "idle", version: null, percent: null, error: null, checkedAt: null, file: null };
const listeners = new Set();

function setState(next) {
  state = { ...state, ...next };
  for (const fn of listeners) {
    try {
      fn(getState());
    } catch {
      /* una ventana cerrada no debe romper la actualización */
    }
  }
}

/* ------------------------------------------------------------------------ registro */

function logFile() {
  return path.join(app.getPath("userData"), "logs", "actualizaciones.log");
}

/** Registro local (sin datos de negocio ni secretos: versiones, direcciones y errores). */
function log(level, message) {
  try {
    const file = logFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try {
      if (fs.statSync(file).size > LOG_MAX_BYTES) fs.renameSync(file, `${file}.1`);
    } catch {
      /* aún no existe */
    }
    const text = typeof message === "string" ? message : String(message?.stack ?? message);
    fs.appendFileSync(file, `${new Date().toISOString()} [${level}] ${text}\n`);
  } catch {
    /* sin disco o sin permisos: no se bloquea la aplicación */
  }
}

const fileLogger = {
  info: (m) => log("info", m),
  warn: (m) => log("aviso", m),
  error: (m) => log("error", m),
  debug: () => {},
};

/** Motivo comprensible a partir del error técnico (el detalle queda en el registro). */
function reason(err) {
  const raw = String(err?.message ?? err ?? "");
  const t = `${String(err?.code ?? "")} ${raw}`;
  if (/app-update\.yml/.test(t)) return "esta copia no es la instalada (versión portátil .zip): no se actualiza sola";
  if (/Tiempo de espera agotado/.test(t)) return "el servidor tarda demasiado en responder (conexión lenta o sin conexión)";
  if (/ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED/.test(t))
    return "no se encuentra el servidor (sin Internet o dirección del panel incorrecta)";
  if (/ECONNREFUSED|ECONNRESET|ETIMEDOUT|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|ERR_NETWORK/.test(t))
    return "no hay conexión con el servidor";
  if (/CERT|SSL|self.signed|unable to verify/i.test(t)) return "el certificado HTTPS del servidor no es válido";
  if (/\b404\b/.test(t)) return "el servidor no tiene publicada la actualización (falta latest.yml o el instalador)";
  if (/sha512|checksum/i.test(t)) return "el instalador descargado no coincide con su huella: se ha descartado por seguridad";
  if (/EPERM|EACCES|EBUSY/.test(t)) return "Windows no deja escribir el instalador (permisos o antivirus)";
  if (/ENOSPC/.test(t)) return "no queda espacio en el disco";
  return raw.split("\n")[0].slice(0, 200) || "error desconocido";
}

/* ---------------------------------------------------------------------- actualizador */

function feedUrl(panelUrl) {
  return new URL("/descargas/apg/", panelUrl).toString();
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Tiempo de espera agotado")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** El actualizador solo existe en la aplicación empaquetada (no en desarrollo). */
function getUpdater(panelUrl) {
  if (!app.isPackaged) return null;
  if (!updater) {
    ({ autoUpdater: updater } = require("electron-updater"));
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = true;
    updater.allowDowngrade = false;
    updater.allowPrerelease = false;
    updater.logger = fileLogger;
    updater.on("download-progress", (p) => setState({ status: "downloading", percent: Math.floor(p.percent) }));
    updater.on("update-downloaded", (info) => {
      log("info", `Versión ${info.version} descargada: se instalará al cerrar Aledepov.`);
      setState({ status: "ready", version: info.version, percent: 100, error: null });
    });
    updater.on("error", (err) => {
      log("error", err);
      setState({ status: "error", error: reason(err) });
    });
  }
  const feed = feedUrl(panelUrl);
  if (feed !== currentFeed) {
    updater.setFeedURL({ provider: "generic", url: feed });
    currentFeed = feed;
  }
  return updater;
}

function found(result) {
  const info = result.updateInfo;
  return { version: info.version, file: info.path ? new URL(info.path, currentFeed).toString() : null };
}

/** Busca una versión nueva; devuelve { version, file } o null si está al día. */
async function check(u, label) {
  setState({ status: "checking", error: null, percent: null });
  const result = await withTimeout(u.checkForUpdates(), STARTUP_CHECK_MS);
  setState({ checkedAt: new Date().toISOString() });
  if (!result?.isUpdateAvailable) {
    log("info", `${label}: al día (${app.getVersion()}).`);
    setState({ status: "current", version: app.getVersion(), file: null });
    return null;
  }
  const next = found(result);
  log("info", `${label}: versión nueva ${next.version}; descargando ${next.file ?? ""}`);
  setState({ status: "downloading", version: next.version, file: next.file, percent: 0 });
  return next;
}

function failed(err) {
  log("error", err);
  const why = reason(err);
  setState({ status: "error", error: why, checkedAt: state.checkedAt ?? new Date().toISOString() });
  return why;
}

/**
 * Al abrir: si hay versión nueva, la descarga (con el avance en la pantalla de inicio), la instala y
 * reinicia. Devuelve { installing: true } si se está instalando (la aplicación va a cerrarse); si no,
 * { installing: false, error } con el motivo cuando algo ha fallado.
 */
async function updateAtStartup(panelUrl, onStatus) {
  const u = getUpdater(panelUrl);
  if (!u) {
    setState({ status: "dev", version: app.getVersion() });
    return { installing: false, error: null };
  }
  log("info", `Inicio de Aledepov ${app.getVersion()}; servidor de actualizaciones ${currentFeed}`);
  try {
    onStatus("Buscando actualizaciones");
    const next = await check(u, "Inicio");
    if (!next) return { installing: false, error: null };
    onStatus(`Actualizando Aledepov a la versión ${next.version}`);
    const progress = (p) => onStatus(`Actualizando Aledepov a la versión ${next.version} · ${Math.floor(p.percent)} %`);
    u.on("download-progress", progress);
    try {
      await withTimeout(u.downloadUpdate(), STARTUP_DOWNLOAD_MS);
    } finally {
      u.off("download-progress", progress);
    }
    onStatus(`Instalando la versión ${next.version}`);
    log("info", `Instalando ${next.version} y reiniciando.`);
    // En silencio y volviendo a abrir Aledepov al terminar.
    setImmediate(() => u.quitAndInstall(true, true));
    return { installing: true, error: null };
  } catch (err) {
    // Sin conexión o sin servidor de actualizaciones: sigue con la versión instalada, diciendo por qué.
    return { installing: false, error: failed(err) };
  }
}

/** Buscar ahora (o cada 4 horas): descarga en segundo plano; se instala al cerrar Aledepov. */
async function checkInBackground(panelUrl) {
  const u = getUpdater(panelUrl);
  if (!u) {
    setState({ status: "dev", version: app.getVersion() });
    return getState();
  }
  if (["checking", "downloading", "ready"].includes(state.status)) return getState();
  try {
    if (await check(u, "Comprobación")) {
      void u.downloadUpdate().catch(failed);
    }
  } catch (err) {
    failed(err);
  }
  return getState();
}

function startBackgroundChecks(getPanelUrl) {
  if (!app.isPackaged) return;
  setInterval(() => void checkInBackground(getPanelUrl()), BACKGROUND_EVERY_MS).unref?.();
}

/** Instalar ya la versión descargada (lo pide el usuario desde el panel o la configuración). */
function installNow() {
  if (updater && state.status === "ready") {
    log("info", `Instalación pedida por el usuario: ${state.version}.`);
    setImmediate(() => updater.quitAndInstall(true, true));
    return true;
  }
  return false;
}

/** Estado actual, con la versión instalada (para la ventana de configuración). */
function getState() {
  return { ...state, installed: app.getVersion() };
}

/** Avisa de cada cambio de estado (la ventana de configuración muestra el avance). */
function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

module.exports = {
  feedUrl,
  updateAtStartup,
  checkInBackground,
  startBackgroundChecks,
  installNow,
  getState,
  onChange,
  logFile,
  reason,
};
