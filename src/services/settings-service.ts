import { getDatabase } from "../db/database";
import fs from "node:fs";
import type { AppSettings } from "../shared/types/settings";
import type { TranscriptionPathValidationResult } from "../shared/types/settings";
import { DEFAULT_SETTINGS } from "../shared/types/settings";

interface SettingsRow {
  key: keyof AppSettings;
  value: string;
}

export function getSettings(): AppSettings {
  const db = getDatabase();
  const rows = db.prepare("SELECT key, value FROM settings").all() as SettingsRow[];

  const settings: AppSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    const key = row.key;
    if (key in settings) {
      (settings[key] as unknown) = parseSettingValue(key, row.value);
    }
  }
  return settings;
}

export function setSettings(nextSettings: Partial<AppSettings>): AppSettings {
  const db = getDatabase();

  const upsertStmt = db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (@key, @value, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `);

  const transaction = db.transaction((entries: [keyof AppSettings, unknown][]) => {
    for (const [key, value] of entries) {
      upsertStmt.run({
        key,
        value: String(value ?? "")
      });
    }
  });

  transaction(Object.entries(nextSettings) as [keyof AppSettings, unknown][]);

  return getSettings();
}

function parseSettingValue(key: keyof AppSettings, value: string): AppSettings[keyof AppSettings] {
  if (key === "vocabularyContextEnabled" || key === "correctionRulesEnabled" || key === "saveAudioFiles") {
    return value === "true";
  }
  if (key === "accuracyMode" && (value === "high" || value === "fast")) {
    return value;
  }
  if (key === "engineType" && (value === "mock" || value === "whisper_cpp")) {
    return value;
  }
  return value;
}

export function validateTranscriptionPaths(settings: Partial<AppSettings>): TranscriptionPathValidationResult {
  const errors: string[] = [];

  const engineType = settings.engineType ?? "mock";
  if (engineType === "mock") {
    return { valid: true, errors };
  }

  const enginePath = settings.enginePath?.trim() ?? "";
  const modelPath = settings.modelPath?.trim() ?? "";

  if (!enginePath) {
    errors.push("Transcription engine path is required.");
  } else if (!fs.existsSync(enginePath)) {
    errors.push("Transcription engine executable path does not exist.");
  }

  if (!modelPath) {
    errors.push("Model path is required.");
  } else if (!fs.existsSync(modelPath)) {
    errors.push("Model file path does not exist.");
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
