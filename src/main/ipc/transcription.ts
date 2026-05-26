import { ipcMain } from "electron";
import { IPC_CHANNELS } from "../../shared/ipc-channels";
import type { TranscribeAudioInput, TranscriptHistoryQuery, UpdateTranscriptInput } from "../../shared/types/transcription";
import {
  deleteTranscript,
  getTranscriptById,
  listTranscriptHistory,
  transcribeAudio,
  updateTranscript
} from "../../services/transcription-service";

export function registerTranscriptionIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.TRANSCRIPTION_TRANSCRIBE, (_event, input: TranscribeAudioInput) => {
    return transcribeAudio(input);
  });
  ipcMain.handle(IPC_CHANNELS.TRANSCRIPTION_UPDATE_TRANSCRIPT, (_event, input: UpdateTranscriptInput) => {
    return updateTranscript(input);
  });
  ipcMain.handle(IPC_CHANNELS.TRANSCRIPTION_LIST_HISTORY, (_event, query: TranscriptHistoryQuery) => {
    return listTranscriptHistory(query);
  });
  ipcMain.handle(IPC_CHANNELS.TRANSCRIPTION_GET_TRANSCRIPT, (_event, transcriptId: number) => {
    return getTranscriptById(transcriptId);
  });
  ipcMain.handle(IPC_CHANNELS.TRANSCRIPTION_DELETE_TRANSCRIPT, (_event, transcriptId: number) => {
    deleteTranscript(transcriptId);
    return { ok: true };
  });
}
