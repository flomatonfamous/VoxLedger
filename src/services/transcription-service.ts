import fs from "node:fs";
import { getDatabase } from "../db/database";
import { deleteRecordingAudioFile, getRecordingById } from "./recording-service";
import { getSettings } from "./settings-service";
import { validateTranscriptionPaths } from "./settings-service";
import { createTranscriptionEngine } from "./transcription/EngineFactory";
import { applyCorrectionsToText } from "./correction-service";
import { buildVocabularyContextString } from "./vocabulary-service";
import { logError, logInfo } from "./log-service";
import type {
  HistoryFilter,
  TranscriptHistoryListItem,
  TranscriptHistoryQuery,
  TranscribeAudioInput,
  TranscriptRecord,
  UpdateTranscriptInput,
  TranscriptionEngineConfig
} from "../shared/types/transcription";

interface TranscriptRow {
  id: number;
  recording_id: number | null;
  created_at: string;
  title: string;
  notes: string;
  raw_text: string;
  edited_text: string;
  engine: string;
  processing_time_ms: number;
}

interface TranscriptHistoryRow {
  id: number;
  title: string;
  created_at: string;
  raw_text: string;
  edited_text: string;
  engine: string;
  duration_seconds: number | null;
}

export async function transcribeAudio(input: TranscribeAudioInput): Promise<TranscriptRecord> {
  try {
    const recording = getRecordingById(input.recordingId);
    const settings = getSettings();
    const validation = validateTranscriptionPaths(settings);
    if (!validation.valid) {
      throw new Error(validation.errors.join(" "));
    }

    const engineConfig: TranscriptionEngineConfig = {
      engineType: settings.engineType,
      enginePath: settings.enginePath,
      modelPath: settings.modelPath,
      language: settings.language,
      accuracyMode: settings.accuracyMode,
      promptContext: settings.promptContext
    };

    const engine = createTranscriptionEngine(engineConfig);
    const isAvailable = await engine.isAvailable(engineConfig);
    if (!isAvailable) {
      throw new Error(`Transcription engine "${engine.engineName}" is not available.`);
    }

    const vocabularyContext = settings.vocabularyContextEnabled ? buildVocabularyContextString() : "";
    const combinedContext = [settings.promptContext, vocabularyContext].filter(Boolean).join("\n");

    const result = await engine.transcribeAudio(recording.audioFilePath, {
      ...input.options,
      language: input.options?.language ?? settings.language,
      accuracyMode: input.options?.accuracyMode ?? settings.accuracyMode,
      vocabularyContext: input.options?.vocabularyContext ?? combinedContext
    });

    const correctionApplied = settings.correctionRulesEnabled
      ? applyCorrectionsToText(result.text)
      : { text: result.text, appliedCount: 0 };
    const correctedText = correctionApplied.text;

    const transcript = saveTranscript({
      recordingId: input.recordingId,
      title: "",
      notes: "",
      rawText: result.text,
      editedText: correctedText,
      engine: result.engineName,
      processingTimeMs: result.processingTimeMs
    });

    if (!settings.saveAudioFiles) {
      deleteRecordingAudioFile(input.recordingId);
    }

    logInfo("Transcription completed.", {
      transcriptId: transcript.id,
      recordingId: input.recordingId,
      engine: result.engineName,
      correctionCount: correctionApplied.appliedCount
    });

    return transcript;
  } catch (error) {
    logError("Transcription failed.", error);
    throw error;
  }
}

interface SaveTranscriptArgs {
  recordingId: number;
  title: string;
  notes: string;
  rawText: string;
  editedText: string;
  engine: string;
  processingTimeMs: number;
}

function saveTranscript(args: SaveTranscriptArgs): TranscriptRecord {
  const db = getDatabase();
  const statement = db.prepare(`
    INSERT INTO transcripts (
      recording_id, title, notes, raw_text, edited_text, engine, processing_time_ms
    )
    VALUES (
      @recordingId, @title, @notes, @rawText, @editedText, @engine, @processingTimeMs
    )
    RETURNING
      id,
      recording_id,
      created_at,
      title,
      notes,
      raw_text,
      edited_text,
      engine,
      processing_time_ms
  `);

  const row = statement.get({
    recordingId: args.recordingId,
    title: args.title,
    notes: args.notes,
    rawText: args.rawText,
    editedText: args.editedText,
    engine: args.engine,
    processingTimeMs: args.processingTimeMs
  }) as TranscriptRow;

  return {
    id: row.id,
    recordingId: row.recording_id,
    createdAt: row.created_at,
    title: row.title,
    notes: row.notes,
    rawText: row.raw_text,
    editedText: row.edited_text,
    engine: row.engine,
    processingTimeMs: row.processing_time_ms
  };
}

export function updateTranscript(input: UpdateTranscriptInput): TranscriptRecord {
  const db = getDatabase();
  const existing = db
    .prepare(
      `SELECT id, recording_id, created_at, title, notes, raw_text, edited_text, engine, processing_time_ms
       FROM transcripts WHERE id = ?`
    )
    .get(input.transcriptId) as TranscriptRow | undefined;

  if (!existing) {
    throw new Error("Transcript not found.");
  }

  const updatedTitle = input.title ?? existing.title;
  const updatedNotes = input.notes ?? existing.notes;
  const updatedEditedText = input.editedText ?? existing.edited_text;

  db.prepare(
    `UPDATE transcripts
     SET title = @title, notes = @notes, edited_text = @editedText
     WHERE id = @id`
  ).run({
    id: input.transcriptId,
    title: updatedTitle,
    notes: updatedNotes,
    editedText: updatedEditedText
  });

  return {
    id: existing.id,
    recordingId: existing.recording_id,
    createdAt: existing.created_at,
    title: updatedTitle,
    notes: updatedNotes,
    rawText: existing.raw_text,
    editedText: updatedEditedText,
    engine: existing.engine,
    processingTimeMs: existing.processing_time_ms
  };
}

export function listTranscriptHistory(query: TranscriptHistoryQuery): TranscriptHistoryListItem[] {
  const db = getDatabase();
  const whereParts: string[] = [];
  const params: Record<string, unknown> = {};

  const trimmedSearch = (query.search ?? "").trim();
  if (trimmedSearch) {
    whereParts.push("(t.title LIKE @search OR t.raw_text LIKE @search OR t.edited_text LIKE @search)");
    params.search = `%${trimmedSearch}%`;
  }

  if (query.filter === "today") {
    whereParts.push("date(t.created_at) = date('now', 'localtime')");
  } else if (query.filter === "last7days") {
    whereParts.push("date(t.created_at) >= date('now', 'localtime', '-6 days')");
  }

  const whereClause = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT
         t.id,
         t.title,
         t.created_at,
         t.raw_text,
         t.edited_text,
         t.engine,
         r.duration_seconds
       FROM transcripts t
       LEFT JOIN recordings r ON r.id = t.recording_id
       ${whereClause}
       ORDER BY t.created_at DESC`
    )
    .all(params) as TranscriptHistoryRow[];

  return rows.map((row) => {
    const effectiveText = row.edited_text || row.raw_text || "";
    return {
      id: row.id,
      title: row.title || "(Untitled)",
      createdAt: row.created_at,
      previewText: effectiveText.slice(0, 120),
      durationSeconds: row.duration_seconds,
      engine: row.engine
    };
  });
}

export function getTranscriptById(transcriptId: number): TranscriptRecord {
  const db = getDatabase();
  const row = db
    .prepare(
      `SELECT id, recording_id, created_at, title, notes, raw_text, edited_text, engine, processing_time_ms
       FROM transcripts
       WHERE id = ?`
    )
    .get(transcriptId) as TranscriptRow | undefined;

  if (!row) {
    throw new Error("Transcript not found.");
  }

  return {
    id: row.id,
    recordingId: row.recording_id,
    createdAt: row.created_at,
    title: row.title,
    notes: row.notes,
    rawText: row.raw_text,
    editedText: row.edited_text,
    engine: row.engine,
    processingTimeMs: row.processing_time_ms
  };
}

export function deleteTranscript(transcriptId: number): void {
  const db = getDatabase();
  const existing = db
    .prepare("SELECT recording_id FROM transcripts WHERE id = ?")
    .get(transcriptId) as { recording_id: number | null } | undefined;

  db.prepare("DELETE FROM transcripts WHERE id = ?").run(transcriptId);

  if (!existing?.recording_id) {
    return;
  }

  const remaining = db
    .prepare("SELECT COUNT(*) as count FROM transcripts WHERE recording_id = ?")
    .get(existing.recording_id) as { count: number };

  if (remaining.count > 0) {
    return;
  }

  const recording = db
    .prepare("SELECT audio_file_path FROM recordings WHERE id = ?")
    .get(existing.recording_id) as { audio_file_path: string } | undefined;

  if (recording?.audio_file_path && fs.existsSync(recording.audio_file_path)) {
    fs.unlinkSync(recording.audio_file_path);
  }

  db.prepare("DELETE FROM recordings WHERE id = ?").run(existing.recording_id);
}
