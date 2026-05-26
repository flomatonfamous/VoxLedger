export type RecordingStatus = "idle" | "recording" | "processing" | "complete" | "error";

export interface RecordingRecord {
  id: number;
  createdAt: string;
  audioFilePath: string;
  durationSeconds: number;
  status: RecordingStatus;
}

export interface SaveRecordingInput {
  audioBytes: ArrayBuffer;
  mimeType: string;
  durationSeconds: number;
}

export interface SaveRecordingResult {
  id: number;
  createdAt: string;
  audioFilePath: string;
  durationSeconds: number;
  status: RecordingStatus;
}
