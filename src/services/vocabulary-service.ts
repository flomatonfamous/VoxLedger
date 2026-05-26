import { getDatabase } from "../db/database";
import type {
  CreateVocabularyEntryInput,
  UpdateVocabularyEntryInput,
  VocabularyEntry
} from "../shared/types/vocabulary";

interface VocabularyRow {
  id: number;
  phrase: string;
  pronunciation_hint: string;
  category: VocabularyEntry["category"];
  notes: string;
  created_at: string;
  updated_at: string;
}

export function listVocabulary(): VocabularyEntry[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, phrase, pronunciation_hint, category, notes, created_at, updated_at
       FROM vocabulary
       ORDER BY phrase COLLATE NOCASE ASC`
    )
    .all() as VocabularyRow[];
  return rows.map(mapVocabularyRow);
}

export function createVocabulary(input: CreateVocabularyEntryInput): VocabularyEntry {
  const phrase = (input.phrase ?? "").trim();
  if (!phrase) {
    throw new Error("Phrase is required.");
  }

  const db = getDatabase();
  const row = db
    .prepare(
      `INSERT INTO vocabulary (phrase, pronunciation_hint, category, notes, updated_at)
       VALUES (@phrase, @pronunciationHint, @category, @notes, datetime('now'))
       RETURNING id, phrase, pronunciation_hint, category, notes, created_at, updated_at`
    )
    .get({
      phrase,
      pronunciationHint: input.pronunciationHint?.trim() ?? "",
      category: input.category ?? "Other",
      notes: input.notes?.trim() ?? ""
    }) as VocabularyRow;

  return mapVocabularyRow(row);
}

export function updateVocabulary(input: UpdateVocabularyEntryInput): VocabularyEntry {
  const db = getDatabase();
  const existing = db
    .prepare(
      `SELECT id, phrase, pronunciation_hint, category, notes, created_at, updated_at
       FROM vocabulary
       WHERE id = ?`
    )
    .get(input.id) as VocabularyRow | undefined;

  if (!existing) {
    throw new Error("Vocabulary entry not found.");
  }

  const nextPhrase = input.phrase?.trim() ?? existing.phrase;
  if (!nextPhrase) {
    throw new Error("Phrase is required.");
  }

  db.prepare(
    `UPDATE vocabulary
     SET phrase = @phrase,
         pronunciation_hint = @pronunciationHint,
         category = @category,
         notes = @notes,
         updated_at = datetime('now')
     WHERE id = @id`
  ).run({
    id: input.id,
    phrase: nextPhrase,
    pronunciationHint: input.pronunciationHint?.trim() ?? existing.pronunciation_hint,
    category: input.category ?? existing.category,
    notes: input.notes?.trim() ?? existing.notes
  });

  const updated = db
    .prepare(
      `SELECT id, phrase, pronunciation_hint, category, notes, created_at, updated_at
       FROM vocabulary
       WHERE id = ?`
    )
    .get(input.id) as VocabularyRow;
  return mapVocabularyRow(updated);
}

export function deleteVocabulary(id: number): void {
  const db = getDatabase();
  db.prepare("DELETE FROM vocabulary WHERE id = ?").run(id);
}

export function importVocabularyFromJson(rawJson: string): { imported: number; skipped: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    throw new Error("Invalid JSON file.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Vocabulary import must be a JSON array.");
  }

  const db = getDatabase();
  const insert = db.prepare(`
    INSERT INTO vocabulary (phrase, pronunciation_hint, category, notes, updated_at)
    VALUES (@phrase, @pronunciationHint, @category, @notes, datetime('now'))
    ON CONFLICT(phrase) DO NOTHING
  `);

  let imported = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    for (const item of parsed) {
      if (!item || typeof item !== "object") {
        skipped += 1;
        continue;
      }
      const candidate = item as Partial<VocabularyEntry>;
      const phrase = (candidate.phrase ?? "").trim();
      if (!phrase) {
        skipped += 1;
        continue;
      }

      const info = insert.run({
        phrase,
        pronunciationHint: (candidate.pronunciationHint ?? "").trim(),
        category: candidate.category ?? "Other",
        notes: (candidate.notes ?? "").trim()
      });

      if (info.changes > 0) {
        imported += 1;
      } else {
        skipped += 1;
      }
    }
  });

  tx();
  return { imported, skipped };
}

export function exportVocabularyToJson(): string {
  const list = listVocabulary();
  return JSON.stringify(list, null, 2);
}

export function buildVocabularyContextString(): string {
  const list = listVocabulary();
  return list
    .map((entry) => entry.phrase.trim())
    .filter(Boolean)
    .join(", ");
}

function mapVocabularyRow(row: VocabularyRow): VocabularyEntry {
  return {
    id: row.id,
    phrase: row.phrase,
    pronunciationHint: row.pronunciation_hint,
    category: row.category,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
