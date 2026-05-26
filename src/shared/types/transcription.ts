export interface TranscriptSegment {
  startMs: number;
  endMs: number;
  text: string;
  confidence?: number;
}

export interface TranscriptionOptions {
  language?: string;
  accuracyMode?: "high" | "fast";
  vocabularyContext?: string;
}

export interface TranscriptionResult {
  text: string;
  confidence?: number;
  segments?: TranscriptSegment[];
  engineName: string;
  processingTimeMs: number;
  rawOutput?: string;
}

export interface TranscriptionEngineConfig {
  engineType: "mock" | "whisper_cpp";
  enginePath?: string;
  modelPath?: string;
  language?: string;
  accuracyMode?: "high" | "fast";
  promptContext?: string;
}

export interface TranscribeAudioInput {
  recordingId: number;
  options?: TranscriptionOptions;
}

export interface TranscriptRecord {
  id: number;
  recordingId: number | null;
  createdAt: string;
  title: string;
  notes: string;
  rawText: string;
  editedText: string;
  engine: string;
  processingTimeMs: number;
}

export interface UpdateTranscriptInput {
  transcriptId: number;
  title?: string;
  notes?: string;
  editedText?: string;
}

export type HistoryFilter = "today" | "last7days" | "all";

export interface TranscriptHistoryListItem {
  id: number;
  title: string;
  createdAt: string;
  previewText: string;
  durationSeconds: number | null;
  engine: string;
}

export interface TranscriptHistoryQuery {
  search?: string;
  filter: HistoryFilter;
}
