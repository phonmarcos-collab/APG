"use strict";

/**
 * Puente mínimo entre el panel y APG (contextIsolation + sandbox):
 * - window.print() del panel se sustituye por la impresión de la aplicación, siempre con el diálogo
 *   de Windows para elegir impresora (facturas, listados, etiquetas). Al terminar se emite
 *   «afterprint», como hace el navegador.
 * - windowControl("minimize"|"maximize"): botones de ventana del panel.
 * - checkUpdates() / installUpdate(): actualización automática (ver updater.js).
 * - openSettings() / retry(): configuración de este equipo y reintento sin conexión.
 * No se expone nada más al panel: ni impresión en crudo, ni puertos, ni ficheros.
 */
const { contextBridge, ipcRenderer, webFrame } = require("electron");

contextBridge.exposeInMainWorld("aledepovDesktop", {
  app: "apg",
  print: () => ipcRenderer.invoke("aledepov:print"),
  openSettings: () => ipcRenderer.send("aledepov:settings"),
  retry: () => ipcRenderer.send("aledepov:retry"),
  windowControl: (action) => ipcRenderer.send("aledepov:window", action === "minimize" ? "minimize" : "maximize"),
  checkUpdates: () => ipcRenderer.invoke("aledepov:update:check"),
  installUpdate: () => ipcRenderer.invoke("aledepov:update:install"),
});

void webFrame.executeJavaScript(`(() => {
  const desktop = window.aledepovDesktop;
  if (!desktop || window.__aledepovPrint) return;
  window.__aledepovPrint = true;
  window.print = () => {
    desktop.print().finally(() => window.dispatchEvent(new Event("afterprint")));
  };
})();`);
