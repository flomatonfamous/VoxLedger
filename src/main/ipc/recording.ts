import { ipcMain } from "electron";
import { saveRecording } from "../../services/recording-service";
import { IPC_CHANNELS } from "../../shared/ipc-channels";
import type { SaveRecordingInput } from "../../shared/types/recording";

export function registerRecordingIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.RECORDING_SAVE, (_event, input: SaveRecordingInput) => {
    return saveRecording(input);
  });
}
