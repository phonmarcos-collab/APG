"use strict";

/**
 * APG (ALEDEPOV Gestión) para Windows (Electron): el programa de gestión de ALEDEPOV, con sus tres
 * áreas: Gestión, Contabilidad (APC) y Laboral (APL). Abre Gestión del panel
 * (`https://<panel>/gestion`) en su propia ventana. No guarda datos de negocio en el equipo: todo
 * sigue en el servidor (PostgreSQL), igual que APTPV. Gestión da de alta y cambia; el TPV solo vende.
 *
 * Lo que añade frente al navegador: ventana propia con pantalla de inicio, actualización automática,
 * impresión con el diálogo de Windows y solo el panel dentro (los enlaces externos se abren en el
 * navegador del sistema).
 *
 * Atajos: F5 recarga, F11 pantalla completa, Ctrl+Mayús+S configuración de este equipo.
 */
const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require("electron");
const config = require("./config");

app.setPath("userData", path.join(app.getPath("appData"), "APG"));

const ICON = path.join(__dirname, "..", "build", "icon.png");
const PRELOAD = path.join(__dirname, "preload.js");
const updater = require("./updater");
let main = null;
let settings = null;

const sameOrigin = (url) => {
  try {
    return new URL(url).origin === config.get().url;
  } catch {
    return false;
  }
};

const startUrl = () => new URL("/gestion", config.get().url).toString();
/** Áreas de APG (decisión del titular, 2026-12-11): Gestión, Contabilidad (APC) y Laboral (APL). */
const areaUrl = (area) => new URL(`/gestion?area=${area}`, config.get().url).toString();

function openExternal(url) {
  try {
    if (new URL(url).protocol === "https:") void shell.openExternal(url);
  } catch {
    // Dirección no válida: se ignora.
  }
}

/** Remitente válido para el IPC: la ventana principal y con el panel cargado. */
const fromPanel = (event) => !!main && event.sender === main.webContents && sameOrigin(event.senderFrame?.url ?? "");

/** Solo el panel: cualquier otra dirección se abre fuera (o se bloquea). */
function guard(wc) {
  const keepInPanel = (event, url) => {
    if (sameOrigin(url)) return;
    event.preventDefault();
    openExternal(url);
  };
  wc.on("will-navigate", keepInPanel);
  wc.on("will-redirect", keepInPanel);
  wc.setWindowOpenHandler(({ url }) => {
    if (!sameOrigin(url)) {
      openExternal(url);
      return { action: "deny" };
    }
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        autoHideMenuBar: true,
        backgroundColor: "#ffffff",
        icon: ICON,
        webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
      },
    };
  });
  wc.on("did-create-window", (child) => guard(child.webContents));
}

ipcMain.on("aledepov:window", (event, action) => {
  if (!fromPanel(event)) return;
  if (action === "minimize") main.minimize();
  else if (action === "maximize") {
    if (main.isFullScreen()) main.setFullScreen(false);
    else if (main.isMaximized()) main.unmaximize();
    else main.maximize();
  }
});

ipcMain.handle("aledepov:update:check", (event) => (fromPanel(event) ? updater.checkInBackground(config.get().url) : null));
ipcMain.handle("aledepov:update:install", (event) => (fromPanel(event) ? updater.installNow() : false));

// Impresión con el diálogo de Windows (Gestión imprime facturas y listados A4: se elige impresora).
ipcMain.handle("aledepov:print", (event) => {
  if (!sameOrigin(event.sender.getURL())) return { ok: false, reason: "origen no permitido" };
  return new Promise((resolve) =>
    event.sender.print({ silent: false, printBackground: true }, (ok, reason) =>
      resolve({ ok, reason: ok ? null : reason }),
    ),
  );
});

function showOffline(reason) {
  void main?.loadFile(path.join(__dirname, "offline.html"), {
    query: { url: config.get().url, error: String(reason ?? "") },
  });
}

/* ------------------------------------------------------------- pantalla de inicio */

const SPLASH_MIN_MS = 1500;
const SPLASH_MAX_MS = 15000;
const SPLASH_ERROR_MS = 5000;
let splash = null;
let splashSince = 0;

function createSplash() {
  splashSince = Date.now();
  splash = new BrowserWindow({
    width: 840,
    height: 600,
    frame: false,
    resizable: false,
    center: true,
    alwaysOnTop: true,
    backgroundColor: "#061326",
    title: "Aledepov",
    icon: ICON,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  guard(splash.webContents);
  splash.once("ready-to-show", () => splash?.show());
  splash.on("closed", () => {
    splash = null;
  });
  void splash.loadFile(path.join(__dirname, "splash.html"), { query: { v: app.getVersion() } });
  setTimeout(() => revealMain(true), SPLASH_MAX_MS);
}

function splashStatus(text) {
  if (!splash || splash.isDestroyed()) return;
  void splash.webContents
    .executeJavaScript(`document.getElementById("estado").textContent = ${JSON.stringify(text)};`)
    .catch(() => {});
}

function revealMain(force = false) {
  if (!main || main.isDestroyed()) return;
  const wait = force ? 0 : Math.max(0, SPLASH_MIN_MS - (Date.now() - splashSince));
  setTimeout(() => {
    if (!main || main.isDestroyed()) return;
    if (!main.isVisible()) {
      if (!main.isFullScreen()) main.maximize();
      main.show();
    }
    if (splash && !splash.isDestroyed()) splash.close();
  }, wait);
}

function createMain() {
  const c = config.get();
  main = new BrowserWindow({
    width: 1366,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    fullscreen: c.fullscreen,
    autoHideMenuBar: true,
    backgroundColor: "#061326",
    title: "Aledepov",
    icon: ICON,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  guard(main.webContents);
  main.once("ready-to-show", () => revealMain());
  main.webContents.once("did-start-loading", () => splashStatus("Conectando con el panel"));
  main.webContents.once("dom-ready", () => splashStatus("Abriendo Gestión"));
  main.webContents.on("did-fail-load", (_e, code, description, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) showOffline(description);
  });
  main.webContents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync(main, {
      type: "question",
      buttons: ["Cerrar", "Cancelar"],
      defaultId: 1,
      cancelId: 1,
      title: "Aledepov",
      message: "Hay cambios sin guardar. ¿Quieres cerrar Aledepov?",
    });
    if (choice === 0) event.preventDefault();
  });
  main.on("closed", () => {
    main = null;
  });
  void main.loadURL(startUrl());
}

/* ------------------------------------------------------------------- permisos */

function setupSession() {
  const ses = session.defaultSession;
  // Gestión no usa puertos serie, USB, cámara ni micrófono: solo portapapeles y pantalla completa.
  const allowed = new Set(["clipboard-sanitized-write", "fullscreen"]);
  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    callback(sameOrigin(details.requestingUrl ?? wc.getURL()) && allowed.has(permission));
  });
  ses.setPermissionCheckHandler((_wc, permission, origin) => sameOrigin(origin) && allowed.has(permission));
  ses.setDevicePermissionHandler(() => false);
}

/* ------------------------------------------------------------------- configuración */

function openSettings() {
  if (settings) {
    settings.focus();
    return;
  }
  settings = new BrowserWindow({
    width: 560,
    height: 620,
    parent: main ?? undefined,
    modal: !!main,
    resizable: false,
    minimizable: false,
    autoHideMenuBar: true,
    title: "Configuración de este equipo",
    backgroundColor: "#0b1d38",
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, "settings-preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  void settings.loadFile(path.join(__dirname, "settings.html"));
  settings.on("closed", () => {
    settings = null;
  });
}

const fromSettings = (event) => !!settings && event.sender === settings.webContents;

ipcMain.handle("aledepov:settings:get", (event) =>
  fromSettings(event) ? { config: config.get(), version: app.getVersion() } : null,
);

// Actualizaciones desde la ventana de configuración: estado, buscar ahora, instalar y registro.
ipcMain.handle("aledepov:settings:update:get", (event) => (fromSettings(event) ? updater.getState() : null));
ipcMain.handle("aledepov:settings:update:check", (event) =>
  fromSettings(event) ? updater.checkInBackground(config.get().url) : null,
);
ipcMain.handle("aledepov:settings:update:install", (event) => (fromSettings(event) ? updater.installNow() : false));
ipcMain.on("aledepov:settings:update:log", (event) => {
  if (!fromSettings(event)) return;
  const file = updater.logFile();
  if (fs.existsSync(file)) shell.showItemInFolder(file);
  else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    void shell.openPath(path.dirname(file));
  }
});
ipcMain.on("aledepov:settings:update:download", (event) => {
  if (!fromSettings(event)) return;
  // Solo el instalador publicado en el servidor del panel de este equipo (https).
  const { file } = updater.getState();
  if (file && file.startsWith(updater.feedUrl(config.get().url))) openExternal(file);
});
updater.onChange((s) => {
  if (settings && !settings.isDestroyed()) settings.webContents.send("aledepov:settings:update:state", s);
});

ipcMain.handle("aledepov:settings:save", (event, next) => {
  if (!fromSettings(event)) return { ok: false, error: "Origen no permitido." };
  if (next && typeof next === "object" && next.url !== undefined && !config.validUrl(next.url)) {
    return { ok: false, error: "La dirección debe empezar por https:// (por ejemplo https://panel.aledepov.es)." };
  }
  const before = config.get().url;
  const saved = config.save(next ?? {});
  if (main) {
    main.setFullScreen(saved.fullscreen);
    if (saved.url !== before) void main.loadURL(startUrl());
  }
  return { ok: true, config: saved };
});

ipcMain.on("aledepov:settings", (event) => {
  if (fromPanel(event) || event.sender.getURL().startsWith("file:")) openSettings();
});
ipcMain.on("aledepov:retry", () => void main?.loadURL(startUrl()));
ipcMain.on("aledepov:settings:close", (event) => {
  if (fromSettings(event)) settings.close();
});

/* -------------------------------------------------------------------------- menú */

function setupMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Aledepov",
        submenu: [
          { label: "Ir a Gestión", accelerator: "Ctrl+Home", click: () => void main?.loadURL(startUrl()) },
          { label: "Ir a Contabilidad (APC)", accelerator: "Ctrl+Shift+C", click: () => void main?.loadURL(areaUrl("contabilidad")) },
          { label: "Ir a Laboral (APL)", accelerator: "Ctrl+Shift+L", click: () => void main?.loadURL(areaUrl("laboral")) },
          { label: "Recargar", accelerator: "F5", click: () => main?.webContents.reload() },
          { label: "Pantalla completa", accelerator: "F11", click: () => main?.setFullScreen(!main.isFullScreen()) },
          { type: "separator" },
          { label: "Configuración de este equipo…", accelerator: "Ctrl+Shift+S", click: openSettings },
          { label: "Buscar actualizaciones…", click: openSettings },
          { type: "separator" },
          { label: "Salir", accelerator: "Alt+F4", role: "quit" },
        ],
      },
      {
        label: "Edición",
        submenu: [
          { role: "undo" },
          { role: "redo" },
          { type: "separator" },
          { role: "cut" },
          { role: "copy" },
          { role: "paste" },
          { role: "selectAll" },
        ],
      },
    ]),
  );
}

/* ------------------------------------------------------------------------- arranque */

// El panel puede reconocer APG por este sufijo del agente de usuario. No es una credencial: la API
// autoriza por sesión y permisos. Distinto del de APTPV (ALEDEPOV-TPV), para que el panel no lo
// trate como un equipo del TPV.
app.userAgentFallback = `${app.userAgentFallback} ALEDEPOV-APG/${app.getVersion()}`;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!main) return;
    if (main.isMinimized()) main.restore();
    main.focus();
  });
  app.on("web-contents-created", (_e, wc) => {
    wc.on("will-attach-webview", (event) => event.preventDefault());
  });
  app.whenReady().then(() => {
    app.setAppUserModelId("es.aledepov.apg");
    setupSession();
    setupMenu();
    createSplash();
    void updater.updateAtStartup(config.get().url, splashStatus).then(({ installing, error }) => {
      if (installing) return;
      const open = () => {
        createMain();
        updater.startBackgroundChecks(() => config.get().url);
      };
      if (!error) return open();
      // Ya no en silencio: el motivo se ve unos segundos y queda en Configuración → Actualizaciones.
      splashStatus(`No se ha podido actualizar: ${error}. Se abre la versión instalada.`);
      setTimeout(open, SPLASH_ERROR_MS);
    });
  });
  app.on("window-all-closed", () => app.quit());
}
