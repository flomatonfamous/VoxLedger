import { getDatabase } from "../db/database";
import type {
  CorrectionRule,
  CorrectionSuggestion,
  CreateCorrectionRuleInput,
  UpdateCorrectionRuleInput
} from "../shared/types/correction";

interface CorrectionRow {
  id: number;
  misheard_text: string;
  corrected_text: string;
  enabled: number;
  case_insensitive: number;
  whole_word: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export function listCorrections(): CorrectionRule[] {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, misheard_text, corrected_text, enabled, case_insensitive, whole_word, notes, created_at, updated_at
       FROM corrections
       ORDER BY updated_at DESC`
    )
    .all() as CorrectionRow[];
  return rows.map(mapCorrectionRow);
}

export function createCorrectionRule(input: CreateCorrectionRuleInput): CorrectionRule {
  const misheardText = (input.misheardText ?? "").trim();
  const correctedText = (input.correctedText ?? "").trim();
  if (!misheardText || !correctedText) {
    throw new Error("Both misheard text and corrected text are required.");
  }

  const db = getDatabase();
  const row = db
    .prepare(
      `INSERT INTO corrections
         (misheard_text, corrected_text, enabled, case_insensitive, whole_word, notes, updated_at)
       VALUES
         (@misheardText, @correctedText, @enabled, @caseInsensitive, @wholeWord, @notes, datetime('now'))
       RETURNING id, misheard_text, corrected_text, enabled, case_insensitive, whole_word, notes, created_at, updated_at`
    )
    .get({
      misheardText,
      correctedText,
      enabled: input.enabled === false ? 0 : 1,
      caseInsensitive: input.caseInsensitive === false ? 0 : 1,
      wholeWord: input.wholeWord === false ? 0 : 1,
      notes: input.notes?.trim() ?? ""
    }) as CorrectionRow;
  return mapCorrectionRow(row);
}

export function updateCorrectionRule(input: UpdateCorrectionRuleInput): CorrectionRule {
  const db = getDatabase();
  const existing = db
    .prepare(
      `SELECT id, misheard_text, corrected_text, enabled, case_insensitive, whole_word, notes, created_at, updated_at
       FROM corrections
       WHERE id = ?`
    )
    .get(input.id) as CorrectionRow | undefined;
  if (!existing) {
    throw new Error("Correction rule not found.");
  }

  const misheardText = input.misheardText?.trim() ?? existing.misheard_text;
  const correctedText = input.correctedText?.trim() ?? existing.corrected_text;
  if (!misheardText || !correctedText) {
    throw new Error("Both misheard text and corrected text are required.");
  }

  db.prepare(
    `UPDATE corrections
     SET misheard_text = @misheardText,
         corrected_text = @correctedText,
         enabled = @enabled,
         case_insensitive = @caseInsensitive,
         whole_word = @wholeWord,
         notes = @notes,
         updated_at = datetime('now')
     WHERE id = @id`
  ).run({
    id: input.id,
    misheardText,
    correctedText,
    enabled: input.enabled === undefined ? existing.enabled : input.enabled ? 1 : 0,
    caseInsensitive: input.caseInsensitive === undefined ? existing.case_insensitive : input.caseInsensitive ? 1 : 0,
    wholeWord: input.wholeWord === undefined ? existing.whole_word : input.wholeWord ? 1 : 0,
    notes: input.notes?.trim() ?? existing.notes
  });

  const row = db
    .prepare(
      `SELECT id, misheard_text, corrected_text, enabled, case_insensitive, whole_word, notes, created_at, updated_at
       FROM corrections
       WHERE id = ?`
    )
    .get(input.id) as CorrectionRow;
  return mapCorrectionRow(row);
}

export function deleteCorrectionRule(id: number): void {
  const db = getDatabase();
  db.prepare("DELETE FROM corrections WHERE id = ?").run(id);
}

export function applyCorrectionsToText(sourceText: string): { text: string; appliedCount: number } {
  const rules = listCorrections().filter((rule) => rule.enabled);
  let text = sourceText;
  let appliedCount = 0;

  for (const rule of rules) {
    const pattern = buildRulePattern(rule.misheardText, rule.wholeWord, rule.caseInsensitive);
    const before = text;
    text = text.replace(pattern, rule.correctedText);
    if (text !== before) {
      appliedCount += 1;
    }
  }

  return { text, appliedCount };
}

export function suggestCorrectionsFromEdit(rawText: string, editedText: string): CorrectionSuggestion[] {
  const rawTokens = tokenize(rawText);
  const editedTokens = tokenize(editedText);
  const maxLength = Math.max(rawTokens.length, editedTokens.length);

  const seen = new Set<string>();
  const suggestions: CorrectionSuggestion[] = [];

  for (let index = 0; index < maxLength; index += 1) {
    const rawToken = rawTokens[index] ?? "";
    const editedToken = editedTokens[index] ?? "";
    if (!rawToken || !editedToken || rawToken.toLowerCase() === editedToken.toLowerCase()) {
      continue;
    }
    const key = `${rawToken.toLowerCase()}=>${editedToken.toLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    suggestions.push({
      misheardText: rawToken,
      correctedText: editedToken
    });
  }

  return suggestions.slice(0, 20);
}

function buildRulePattern(phrase: string, wholeWord: boolean, caseInsensitive: boolean): RegExp {
  const escaped = escapeForRegex(phrase);
  const source = wholeWord ? `\\b${escaped}\\b` : escaped;
  const flags = caseInsensitive ? "gi" : "g";
  return new RegExp(source, flags);
}

function escapeForRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokenize(text: string): string[] {
  return text.split(/\s+/).map((token) => token.trim()).filter(Boolean);
}

function mapCorrectionRow(row: CorrectionRow): CorrectionRule {
  return {
    id: row.id,
    misheardText: row.misheard_text,
    correctedText: row.corrected_text,
    enabled: Boolean(row.enabled),
    caseInsensitive: Boolean(row.case_insensitive),
    wholeWord: Boolean(row.whole_word),
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
