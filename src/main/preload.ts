import { contextBridge, ipcRenderer } from "electron";
import type { AppSettings } from "../shared/types/settings";
import type { TranscriptionPathValidationResult } from "../shared/types/settings";
import type { SaveRecordingInput, SaveRecordingResult } from "../shared/types/recording";
import type {
  TranscribeAudioInput,
  TranscriptHistoryListItem,
  TranscriptHistoryQuery,
  TranscriptRecord,
  UpdateTranscriptInput
} from "../shared/types/transcription";
import type { FileDialogOptions, FileDialogResult } from "../shared/types/system";
import type {
  CorrectionRule,
  CorrectionSuggestion,
  CreateCorrectionRuleInput,
  UpdateCorrectionRuleInput
} from "../shared/types/correction";
import type { CreateVocabularyEntryInput, UpdateVocabularyEntryInput, VocabularyEntry } from "../shared/types/vocabulary";

const IPC_CHANNELS = {
  APP_HEALTH: "app:health",
  SETTINGS_GET: "settings:get",
  SETTINGS_SET: "settings:set",
  SETTINGS_VALIDATE_PATHS: "settings:validate-paths",
  SYSTEM_PICK_PATH: "system:pick-path",
  RECORDING_SAVE: "recording:save",
  TRANSCRIPTION_TRANSCRIBE: "transcription:transcribe",
  TRANSCRIPTION_UPDATE_TRANSCRIPT: "transcription:update-transcript",
  TRANSCRIPTION_LIST_HISTORY: "transcription:list-history",
  TRANSCRIPTION_GET_TRANSCRIPT: "transcription:get-transcript",
  TRANSCRIPTION_DELETE_TRANSCRIPT: "transcription:delete-transcript",
  VOCABULARY_LIST: "vocabulary:list",
  VOCABULARY_CREATE: "vocabulary:create",
  VOCABULARY_UPDATE: "vocabulary:update",
  VOCABULARY_DELETE: "vocabulary:delete",
  VOCABULARY_IMPORT_JSON: "vocabulary:import-json",
  VOCABULARY_EXPORT_JSON: "vocabulary:export-json",
  VOCABULARY_BUILD_CONTEXT: "vocabulary:build-context",
  CORRECTION_LIST: "correction:list",
  CORRECTION_CREATE: "correction:create",
  CORRECTION_UPDATE: "correction:update",
  CORRECTION_DELETE: "correction:delete",
  CORRECTION_SUGGEST_FROM_EDIT: "correction:suggest-from-edit",
  CORRECTION_APPLY_TO_TEXT: "correction:apply-to-text"
} as const;

export interface VoxLedgerApi {
  health: () => Promise<{ app: string; status: string }>;
  recordings: {
    save: (input: SaveRecordingInput) => Promise<SaveRecordingResult>;
  };
  transcription: {
    transcribe: (input: TranscribeAudioInput) => Promise<TranscriptRecord>;
    updateTranscript: (input: UpdateTranscriptInput) => Promise<TranscriptRecord>;
    listHistory: (query: TranscriptHistoryQuery) => Promise<TranscriptHistoryListItem[]>;
    getTranscript: (transcriptId: number) => Promise<TranscriptRecord>;
    deleteTranscript: (transcriptId: number) => Promise<{ ok: boolean }>;
  };
  settings: {
    get: () => Promise<AppSettings>;
    set: (updates: Partial<AppSettings>) => Promise<AppSettings>;
    validatePaths: (updates: Partial<AppSettings>) => Promise<TranscriptionPathValidationResult>;
  };
  system: {
    pickPath: (options: FileDialogOptions) => Promise<FileDialogResult>;
  };
  vocabulary: {
    list: () => Promise<VocabularyEntry[]>;
    create: (input: CreateVocabularyEntryInput) => Promise<VocabularyEntry>;
    update: (input: UpdateVocabularyEntryInput) => Promise<VocabularyEntry>;
    delete: (id: number) => Promise<{ ok: boolean }>;
    importJson: () => Promise<{ imported: number; skipped: number; canceled: boolean }>;
    exportJson: () => Promise<{ canceled: boolean; filePath?: string }>;
    buildContext: () => Promise<string>;
  };
  corrections: {
    list: () => Promise<CorrectionRule[]>;
    create: (input: CreateCorrectionRuleInput) => Promise<CorrectionRule>;
    update: (input: UpdateCorrectionRuleInput) => Promise<CorrectionRule>;
    delete: (id: number) => Promise<{ ok: boolean }>;
    suggestFromEdit: (payload: { rawText: string; editedText: string }) => Promise<CorrectionSuggestion[]>;
    applyToText: (text: string) => Promise<{ text: string; appliedCount: number }>;
  };
}

const api: VoxLedgerApi = {
  health: () => ipcRenderer.invoke(IPC_CHANNELS.APP_HEALTH),
  recordings: {
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.RECORDING_SAVE, input)
  },
  transcription: {
    transcribe: (input) => ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_TRANSCRIBE, input),
    updateTranscript: (input) => ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_UPDATE_TRANSCRIPT, input),
    listHistory: (query) => ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_LIST_HISTORY, query),
    getTranscript: (transcriptId) => ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_GET_TRANSCRIPT, transcriptId),
    deleteTranscript: (transcriptId) => ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIPTION_DELETE_TRANSCRIPT, transcriptId)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
    set: (updates) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, updates),
    validatePaths: (updates) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_VALIDATE_PATHS, updates)
  },
  system: {
    pickPath: (options) => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_PICK_PATH, options)
  },
  vocabulary: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_LIST),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_UPDATE, input),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_DELETE, id),
    importJson: () => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_IMPORT_JSON),
    exportJson: () => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_EXPORT_JSON),
    buildContext: () => ipcRenderer.invoke(IPC_CHANNELS.VOCABULARY_BUILD_CONTEXT)
  },
  corrections: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.CORRECTION_LIST),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.CORRECTION_CREATE, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.CORRECTION_UPDATE, input),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.CORRECTION_DELETE, id),
    suggestFromEdit: (payload) => ipcRenderer.invoke(IPC_CHANNELS.CORRECTION_SUGGEST_FROM_EDIT, payload),
    applyToText: (text) => ipcRenderer.invoke(IPC_CHANNELS.CORRECTION_APPLY_TO_TEXT, text)
  }
};

contextBridge.exposeInMainWorld("voxledger", api);
