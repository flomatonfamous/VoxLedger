import { useEffect, useMemo, useState } from "react";
import type { CorrectionRule } from "../../shared/types/correction";
import type { VocabularyCategory, VocabularyEntry } from "../../shared/types/vocabulary";
import { VOCABULARY_CATEGORIES } from "../../shared/types/vocabulary";

interface FormState {
  phrase: string;
  pronunciationHint: string;
  category: VocabularyCategory;
  notes: string;
}

const DEFAULT_FORM: FormState = {
  phrase: "",
  pronunciationHint: "",
  category: "Other",
  notes: ""
};

export function VocabularyScreen(): JSX.Element {
  const [activeTab, setActiveTab] = useState<"vocabulary" | "corrections">("vocabulary");

  const [entries, setEntries] = useState<VocabularyEntry[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [search, setSearch] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [contextPreview, setContextPreview] = useState<string>("");
  const [corrections, setCorrections] = useState<CorrectionRule[]>([]);
  const [selectedCorrectionId, setSelectedCorrectionId] = useState<number | null>(null);
  const [correctionForm, setCorrectionForm] = useState({
    misheardText: "",
    correctedText: "",
    enabled: true,
    caseInsensitive: true,
    wholeWord: true,
    notes: ""
  });

  useEffect(() => {
    void loadVocabulary();
    void loadCorrections();
  }, []);

  async function loadVocabulary(): Promise<void> {
    setError("");
    const list = await window.voxledger.vocabulary.list();
    setEntries(list);
    const context = await window.voxledger.vocabulary.buildContext();
    setContextPreview(context);
  }

  async function loadCorrections(): Promise<void> {
    const list = await window.voxledger.corrections.list();
    setCorrections(list);
  }

  const filteredEntries = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) {
      return entries;
    }
    return entries.filter((entry) => {
      return (
        entry.phrase.toLowerCase().includes(needle) ||
        entry.category.toLowerCase().includes(needle) ||
        entry.notes.toLowerCase().includes(needle)
      );
    });
  }, [entries, search]);

  function selectEntry(entry: VocabularyEntry): void {
    setSelectedId(entry.id);
    setForm({
      phrase: entry.phrase,
      pronunciationHint: entry.pronunciationHint,
      category: entry.category,
      notes: entry.notes
    });
    setMessage("");
    setError("");
  }

  function resetForm(): void {
    setSelectedId(null);
    setForm(DEFAULT_FORM);
  }

  async function handleSave(): Promise<void> {
    setMessage("");
    setError("");
    try {
      if (selectedId) {
        await window.voxledger.vocabulary.update({
          id: selectedId,
          phrase: form.phrase,
          pronunciationHint: form.pronunciationHint,
          category: form.category,
          notes: form.notes
        });
        setMessage("Vocabulary entry updated.");
      } else {
        await window.voxledger.vocabulary.create({
          phrase: form.phrase,
          pronunciationHint: form.pronunciationHint,
          category: form.category,
          notes: form.notes
        });
        setMessage("Vocabulary entry added.");
      }

      await loadVocabulary();
      resetForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save vocabulary entry.");
    }
  }

  async function handleDelete(): Promise<void> {
    if (!selectedId) {
      return;
    }
    const confirmed = window.confirm("Delete this vocabulary entry?");
    if (!confirmed) {
      return;
    }
    try {
      await window.voxledger.vocabulary.delete(selectedId);
      setMessage("Vocabulary entry deleted.");
      await loadVocabulary();
      resetForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete vocabulary entry.");
    }
  }

  async function handleImport(): Promise<void> {
    setMessage("");
    setError("");
    try {
      const result = await window.voxledger.vocabulary.importJson();
      if (result.canceled) {
        return;
      }
      setMessage(`Import complete. Imported: ${result.imported}, Skipped: ${result.skipped}.`);
      await loadVocabulary();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to import JSON.");
    }
  }

  async function handleExport(): Promise<void> {
    setMessage("");
    setError("");
    try {
      const result = await window.voxledger.vocabulary.exportJson();
      if (result.canceled) {
        return;
      }
      setMessage(`Vocabulary exported to ${result.filePath ?? "selected file"}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to export JSON.");
    }
  }

  function selectCorrection(rule: CorrectionRule): void {
    setSelectedCorrectionId(rule.id);
    setCorrectionForm({
      misheardText: rule.misheardText,
      correctedText: rule.correctedText,
      enabled: rule.enabled,
      caseInsensitive: rule.caseInsensitive,
      wholeWord: rule.wholeWord,
      notes: rule.notes
    });
  }

  function resetCorrectionForm(): void {
    setSelectedCorrectionId(null);
    setCorrectionForm({
      misheardText: "",
      correctedText: "",
      enabled: true,
      caseInsensitive: true,
      wholeWord: true,
      notes: ""
    });
  }

  async function handleSaveCorrection(): Promise<void> {
    setMessage("");
    setError("");
    try {
      if (selectedCorrectionId) {
        await window.voxledger.corrections.update({
          id: selectedCorrectionId,
          misheardText: correctionForm.misheardText,
          correctedText: correctionForm.correctedText,
          enabled: correctionForm.enabled,
          caseInsensitive: correctionForm.caseInsensitive,
          wholeWord: correctionForm.wholeWord,
          notes: correctionForm.notes
        });
        setMessage("Correction rule updated.");
      } else {
        await window.voxledger.corrections.create({
          misheardText: correctionForm.misheardText,
          correctedText: correctionForm.correctedText,
          enabled: correctionForm.enabled,
          caseInsensitive: correctionForm.caseInsensitive,
          wholeWord: correctionForm.wholeWord,
          notes: correctionForm.notes
        });
        setMessage("Correction rule added.");
      }
      await loadCorrections();
      resetCorrectionForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save correction rule.");
    }
  }

  async function handleDeleteCorrection(): Promise<void> {
    if (!selectedCorrectionId) {
      return;
    }
    const confirmed = window.confirm("Delete this correction rule?");
    if (!confirmed) {
      return;
    }
    try {
      await window.voxledger.corrections.delete(selectedCorrectionId);
      setMessage("Correction rule deleted.");
      await loadCorrections();
      resetCorrectionForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete correction rule.");
    }
  }

  return (
    <section className="vocabulary-screen">
      <h2>Vocabulary</h2>
      <p className="muted">Vocabulary context may improve recognition depending on the selected transcription engine.</p>

      <div className="tab-row">
        <button
          className={activeTab === "vocabulary" ? "tab-btn active" : "tab-btn"}
          onClick={() => setActiveTab("vocabulary")}
        >
          Vocabulary
        </button>
        <button
          className={activeTab === "corrections" ? "tab-btn active" : "tab-btn"}
          onClick={() => setActiveTab("corrections")}
        >
          Corrections
        </button>
      </div>

      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {activeTab === "vocabulary" ? (
        <>
          <div className="vocabulary-actions">
            <button onClick={() => void handleImport()}>Import JSON</button>
            <button onClick={() => void handleExport()}>Export JSON</button>
          </div>

          <div className="vocabulary-layout">
            <div className="vocabulary-list-panel">
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search vocabulary"
              />
              <div className="vocabulary-list">
                {filteredEntries.map((entry) => (
                  <button
                    key={entry.id}
                    className={selectedId === entry.id ? "vocabulary-item selected" : "vocabulary-item"}
                    onClick={() => selectEntry(entry)}
                  >
                    <div className="history-item-title">{entry.phrase}</div>
                    <div className="history-item-meta">{entry.category}</div>
                    {entry.pronunciationHint ? <div className="history-item-preview">{entry.pronunciationHint}</div> : null}
                  </button>
                ))}
              </div>
            </div>

            <div className="vocabulary-editor">
              <label className="field-label">
                Phrase
                <input
                  type="text"
                  value={form.phrase}
                  onChange={(event) => setForm({ ...form, phrase: event.target.value })}
                  placeholder="Enter custom phrase"
                />
              </label>

              <label className="field-label">
                Pronunciation hint (optional)
                <input
                  type="text"
                  value={form.pronunciationHint}
                  onChange={(event) => setForm({ ...form, pronunciationHint: event.target.value })}
                  placeholder="Example: ruhn-d duh bor-DOH"
                />
              </label>

              <label className="field-label">
                Category
                <select
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value as VocabularyCategory })}
                >
                  {VOCABULARY_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                Notes (optional)
                <textarea
                  rows={4}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  placeholder="Any helpful context"
                />
              </label>

              <div className="editor-actions">
                <button className="action-btn" onClick={() => void handleSave()}>
                  {selectedId ? "Update Entry" : "Add Entry"}
                </button>
                <button className="action-btn secondary" onClick={resetForm}>
                  Clear Form
                </button>
                <button className="action-btn secondary" onClick={() => void handleDelete()} disabled={!selectedId}>
                  Delete Entry
                </button>
              </div>
            </div>
          </div>

          <div className="context-preview">
            <p className="muted">Vocabulary context preview</p>
            <textarea readOnly rows={5} value={contextPreview} />
          </div>
        </>
      ) : (
        <div className="vocabulary-layout">
          <div className="vocabulary-list-panel">
            <div className="vocabulary-list">
              {corrections.map((rule) => (
                <button
                  key={rule.id}
                  className={selectedCorrectionId === rule.id ? "vocabulary-item selected" : "vocabulary-item"}
                  onClick={() => selectCorrection(rule)}
                >
                  <div className="history-item-title">{rule.misheardText}</div>
                  <div className="history-item-meta">{"=>"} {rule.correctedText}</div>
                  <div className="history-item-preview">
                    {rule.enabled ? "Enabled" : "Disabled"} | {rule.caseInsensitive ? "Case-insensitive" : "Case-sensitive"} |{" "}
                    {rule.wholeWord ? "Whole-word" : "Partial"}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="vocabulary-editor">
            <label className="field-label">
              Misheard text
              <input
                type="text"
                value={correctionForm.misheardText}
                onChange={(event) => setCorrectionForm({ ...correctionForm, misheardText: event.target.value })}
              />
            </label>

            <label className="field-label">
              Corrected text
              <input
                type="text"
                value={correctionForm.correctedText}
                onChange={(event) => setCorrectionForm({ ...correctionForm, correctedText: event.target.value })}
              />
            </label>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={correctionForm.enabled}
                onChange={(event) => setCorrectionForm({ ...correctionForm, enabled: event.target.checked })}
              />
              Enabled
            </label>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={correctionForm.caseInsensitive}
                onChange={(event) => setCorrectionForm({ ...correctionForm, caseInsensitive: event.target.checked })}
              />
              Case-insensitive
            </label>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={correctionForm.wholeWord}
                onChange={(event) => setCorrectionForm({ ...correctionForm, wholeWord: event.target.checked })}
              />
              Whole-word match
            </label>

            <label className="field-label">
              Notes
              <textarea
                rows={3}
                value={correctionForm.notes}
                onChange={(event) => setCorrectionForm({ ...correctionForm, notes: event.target.value })}
              />
            </label>

            <div className="editor-actions">
              <button className="action-btn" onClick={() => void handleSaveCorrection()}>
                {selectedCorrectionId ? "Update Rule" : "Add Rule"}
              </button>
              <button className="action-btn secondary" onClick={resetCorrectionForm}>
                Clear Form
              </button>
              <button className="action-btn secondary" onClick={() => void handleDeleteCorrection()} disabled={!selectedCorrectionId}>
                Delete Rule
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
