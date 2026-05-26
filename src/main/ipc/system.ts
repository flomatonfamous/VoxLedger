import { BrowserWindow, dialog, ipcMain } from "electron";
import { IPC_CHANNELS } from "../../shared/ipc-channels";
import type { FileDialogOptions, FileDialogResult } from "../../shared/types/system";

export function registerSystemIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.SYSTEM_PICK_PATH, async (_event, options: FileDialogOptions): Promise<FileDialogResult> => {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (!window) {
      return { canceled: true };
    }

    const properties: Array<"openDirectory" | "openFile"> =
      options.openType === "directory" ? ["openDirectory"] : ["openFile"];
    const result = await dialog.showOpenDialog(window, {
      title: options.title,
      properties,
      filters: options.filters
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    return {
      canceled: false,
      filePath: result.filePaths[0]
    };
  });
}
