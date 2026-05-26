import fs from "node:fs";
import path from "node:path";
import type { App } from "electron";
import { getDatabase } from "../db/database";
import { logInfo } from "./log-service";
import type { RecordingRecord, SaveRecordingInput, SaveRecordingResult } from "../shared/types/recording";

let appRef: App | null = null;

interface RecordingRow {
  id: number;
  created_at: string;
  audio_file_path: string;
  duration_seconds: number;
  status: RecordingRecord["status"];
}

export function setRecordingAppContext(app: App): void {
  appRef = app;
}

export function saveRecording(input: SaveRecordingInput): SaveRecordingResult {
  if (!appRef) {
    throw new Error("Recording service is not initialized.");
  }

  const recordingsDir = path.join(appRef.getPath("userData"), "recordings");
  fs.mkdirSync(recordingsDir, { recursive: true });

  const extension = inferFileExtension(input.mimeType);
  const fileName = `recording-${Date.now()}.${extension}`;
  const filePath = path.join(recordingsDir, fileName);

  const buffer = Buffer.from(input.audioBytes);
  fs.writeFileSync(filePath, buffer);

  const db = getDatabase();
  const statement = db.prepare(`
    INSERT INTO recordings (audio_file_path, duration_seconds, status)
    VALUES (@audioFilePath, @durationSeconds, @status)
    RETURNING id, created_at, audio_file_path, duration_seconds, status
  `);

  const row = statement.get({
    audioFilePath: filePath,
    durationSeconds: input.durationSeconds,
    status: "complete"
  }) as RecordingRow;

  logInfo("Recording saved.", { recordingId: row.id, durationSeconds: input.durationSeconds });

  return {
    id: row.id,
    createdAt: row.created_at,
    audioFilePath: row.audio_file_path,
    durationSeconds: row.duration_seconds,
    status: row.status
  };
}

export function deleteRecordingAudioFile(recordingId: number): void {
  const db = getDatabase();
  const row = db
    .prepare("SELECT audio_file_path FROM recordings WHERE id = ?")
    .get(recordingId) as { audio_file_path: string } | undefined;

  if (row?.audio_file_path && fs.existsSync(row.audio_file_path)) {
    fs.unlinkSync(row.audio_file_path);
  }

  db.prepare("UPDATE recordings SET audio_file_path = '' WHERE id = ?").run(recordingId);
  logInfo("Recording audio file removed.", { recordingId });
}

export function getRecordingById(recordingId: number): RecordingRecord {
  const db = getDatabase();
  const row = db
    .prepare(
      `SELECT id, created_at, audio_file_path, duration_seconds, status
       FROM recordings
       WHERE id = ?`
    )
    .get(recordingId) as RecordingRow | undefined;

  if (!row) {
    throw new Error("Recording not found.");
  }

  return {
    id: row.id,
    createdAt: row.created_at,
    audioFilePath: row.audio_file_path,
    durationSeconds: row.duration_seconds,
    status: row.status
  };
}

function inferFileExtension(mimeType: string): string {
  if (mimeType.includes("wav")) {
    return "wav";
  }
  if (mimeType.includes("ogg")) {
    return "ogg";
  }
  return "webm";
}
