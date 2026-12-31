"use strict";

const { app, BrowserWindow, Menu, dialog, ipcMain, session } = require("electron");
const fs = require("fs/promises");
const path = require("path");

const MAX_BYTES = 1000000;
const FILTERS = [{ name: "chartie diyagramı", extensions: ["chartie"] }];
let win = null;
let currentPath = null; // yalnızca ana süreç dosya yolunu bilir

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    show: false, backgroundColor: "#FCFCF7", title: "chartie",
    icon: path.join(__dirname, "..", "app", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  win.once("ready-to-show", () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.loadFile(path.join(__dirname, "..", "app", "index.html"));
}

ipcMain.handle("chartie:open", async () => {
  const r = await dialog.showOpenDialog(win, { filters: FILTERS, properties: ["openFile"] });
  if (r.canceled || !r.filePaths.length) return null;
  const file = r.filePaths[0];
  if ((await fs.stat(file)).size > MAX_BYTES) throw new Error("Dosya çok büyük.");
  const text = await fs.readFile(file, "utf8");
  currentPath = file;
  return text;
});

ipcMain.handle("chartie:save", async (e, text, name) => {
  if (typeof text !== "string" || text.length > MAX_BYTES) throw new Error("Geçersiz içerik.");
  let file = currentPath;
  if (!file) {
    const base = path.basename(String(name)).slice(0, 100);
    const r = await dialog.showSaveDialog(win, { filters: FILTERS, defaultPath: path.join(app.getPath("documents"), base) });
    if (r.canceled || !r.filePath) return false;
    file = r.filePath;
  }
  await fs.writeFile(file, text, "utf8");
  currentPath = file;
  return true;
});

ipcMain.on("chartie:forget", () => { currentPath = null; });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setSpellCheckerEnabled(false); // sözlük indirmeye çalışmasın; uygulama internetsiz çalışır
  createWindow();
});
app.on("window-all-closed", () => app.quit());
