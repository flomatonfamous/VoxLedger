import { ipcMain } from "electron";
import { IPC_CHANNELS } from "../../shared/ipc-channels";

export function registerHealthIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.APP_HEALTH, () => {
    return {
      app: "VoxLedger",
      status: "ok"
    };
  });
}
