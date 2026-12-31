"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("chartieNative", {
  open: () => ipcRenderer.invoke("chartie:open"),
  save: (text, name) => ipcRenderer.invoke("chartie:save", text, name),
  forget: () => ipcRenderer.send("chartie:forget")
});
