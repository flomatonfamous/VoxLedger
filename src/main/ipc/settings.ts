import { ipcMain } from "electron";
import { IPC_CHANNELS } from "../../shared/ipc-channels";
import type { AppSettings } from "../../shared/types/settings";
import { getSettings, setSettings, validateTranscriptionPaths } from "../../services/settings-service";

export function registerSettingsIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => getSettings());
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, (_event, updates: Partial<AppSettings>) => setSettings(updates));
  ipcMain.handle(IPC_CHANNELS.SETTINGS_VALIDATE_PATHS, (_event, updates: Partial<AppSettings>) =>
    validateTranscriptionPaths(updates)
  );
}
