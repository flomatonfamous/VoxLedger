import path from "node:path";
import { app, BrowserWindow } from "electron";
import { initDatabase } from "../db/database";
import { initLogger, logInfo } from "../services/log-service";
import { setRecordingAppContext } from "../services/recording-service";
import { registerIpcHandlers } from "./ipc";

const isDev = !app.isPackaged;

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 900,
    height: 650,
    minWidth: 840,
    minHeight: 560,
    title: "VoxLedger",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (isDev && devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(path.join(__dirname, "../../renderer/index.html"));
  }

  return win;
}

app.whenReady().then(() => {
  initLogger(app);
  initDatabase(app);
  setRecordingAppContext(app);
  registerIpcHandlers();
  createWindow();
  logInfo("VoxLedger main process ready.");

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
