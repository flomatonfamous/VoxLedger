import fs from "node:fs";
import { BrowserWindow, dialog, ipcMain } from "electron";
import { IPC_CHANNELS } from "../../shared/ipc-channels";
import type { CreateVocabularyEntryInput, UpdateVocabularyEntryInput } from "../../shared/types/vocabulary";
import {
  buildVocabularyContextString,
  createVocabulary,
  deleteVocabulary,
  exportVocabularyToJson,
  importVocabularyFromJson,
  listVocabulary,
  updateVocabulary
} from "../../services/vocabulary-service";

export function registerVocabularyIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.VOCABULARY_LIST, () => listVocabulary());
  ipcMain.handle(IPC_CHANNELS.VOCABULARY_CREATE, (_event, input: CreateVocabularyEntryInput) => createVocabulary(input));
  ipcMain.handle(IPC_CHANNELS.VOCABULARY_UPDATE, (_event, input: UpdateVocabularyEntryInput) => updateVocabulary(input));
  ipcMain.handle(IPC_CHANNELS.VOCABULARY_DELETE, (_event, id: number) => {
    deleteVocabulary(id);
    return { ok: true };
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_IMPORT_JSON, async () => {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (!window) {
      throw new Error("No active window found.");
    }

    const selected = await dialog.showOpenDialog(window, {
      title: "Import Vocabulary JSON",
      properties: ["openFile"],
      filters: [{ name: "JSON", extensions: ["json"] }]
    });
    if (selected.canceled || selected.filePaths.length === 0) {
      return { imported: 0, skipped: 0, canceled: true };
    }

    const content = fs.readFileSync(selected.filePaths[0], "utf8");
    const result = importVocabularyFromJson(content);
    return { ...result, canceled: false };
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_EXPORT_JSON, async () => {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (!window) {
      throw new Error("No active window found.");
    }

    const saveResult = await dialog.showSaveDialog(window, {
      title: "Export Vocabulary JSON",
      defaultPath: "voxledger-vocabulary.json",
      filters: [{ name: "JSON", extensions: ["json"] }]
    });
    if (saveResult.canceled || !saveResult.filePath) {
      return { canceled: true };
    }

    const payload = exportVocabularyToJson();
    fs.writeFileSync(saveResult.filePath, payload, "utf8");
    return { canceled: false, filePath: saveResult.filePath };
  });

  ipcMain.handle(IPC_CHANNELS.VOCABULARY_BUILD_CONTEXT, () => {
    return buildVocabularyContextString();
  });
}
