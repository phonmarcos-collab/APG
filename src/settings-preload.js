"use strict";

const { contextBridge, ipcRenderer } = require("electron");

/** Solo para la ventana local de configuración (settings.html). */
contextBridge.exposeInMainWorld("apgSettings", {
  load: () => ipcRenderer.invoke("aledepov:settings:get"),
  save: (next) => ipcRenderer.invoke("aledepov:settings:save", next),
  close: () => ipcRenderer.send("aledepov:settings:close"),
  update: {
    get: () => ipcRenderer.invoke("aledepov:settings:update:get"),
    check: () => ipcRenderer.invoke("aledepov:settings:update:check"),
    install: () => ipcRenderer.invoke("aledepov:settings:update:install"),
    openLog: () => ipcRenderer.send("aledepov:settings:update:log"),
    download: () => ipcRenderer.send("aledepov:settings:update:download"),
    onState: (fn) => ipcRenderer.on("aledepov:settings:update:state", (_e, s) => fn(s)),
  },
});
