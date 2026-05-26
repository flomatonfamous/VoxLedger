import { ipcMain } from "electron";
import { IPC_CHANNELS } from "../../shared/ipc-channels";
import type { CreateCorrectionRuleInput, UpdateCorrectionRuleInput } from "../../shared/types/correction";
import {
  applyCorrectionsToText,
  createCorrectionRule,
  deleteCorrectionRule,
  listCorrections,
  suggestCorrectionsFromEdit,
  updateCorrectionRule
} from "../../services/correction-service";

export function registerCorrectionIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.CORRECTION_LIST, () => listCorrections());
  ipcMain.handle(IPC_CHANNELS.CORRECTION_CREATE, (_event, input: CreateCorrectionRuleInput) => createCorrectionRule(input));
  ipcMain.handle(IPC_CHANNELS.CORRECTION_UPDATE, (_event, input: UpdateCorrectionRuleInput) => updateCorrectionRule(input));
  ipcMain.handle(IPC_CHANNELS.CORRECTION_DELETE, (_event, id: number) => {
    deleteCorrectionRule(id);
    return { ok: true };
  });
  ipcMain.handle(IPC_CHANNELS.CORRECTION_SUGGEST_FROM_EDIT, (_event, payload: { rawText: string; editedText: string }) =>
    suggestCorrectionsFromEdit(payload.rawText, payload.editedText)
  );
  ipcMain.handle(IPC_CHANNELS.CORRECTION_APPLY_TO_TEXT, (_event, text: string) => applyCorrectionsToText(text));
}
