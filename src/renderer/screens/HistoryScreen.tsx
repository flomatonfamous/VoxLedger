import { useEffect, useMemo, useState } from "react";
import type {
  HistoryFilter,
  TranscriptHistoryListItem,
  TranscriptRecord
} from "../../shared/types/transcription";

export function HistoryScreen(): JSX.Element {
  const [items, setItems] = useState<TranscriptHistoryListItem[]>([]);
  const [selected, setSelected] = useState<TranscriptRecord | null>(null);
  const [search, setSearch] = useState<string>("");
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function loadHistory(): Promise<void> {
    setLoading(true);
    setError("");
    try {
      const result = await window.voxledger.transcription.listHistory({
        search,
        filter
      });
      setItems(result);
      if (selected && !result.some((item) => item.id === selected.id)) {
        setSelected(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load history.");
    } finally {
      setLoading(false);
    }
  }

  async function openTranscript(transcriptId: number): Promise<void> {
    setError("");
    setMessage("");
    try {
      const transcript = await window.voxledger.transcription.getTranscript(transcriptId);
      setSelected(transcript);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to open transcript.");
    }
  }

  async function saveSelectedTranscript(): Promise<void> {
    if (!selected) {
      return;
    }
    setError("");
    setMessage("");
    try {
      const updated = await window.voxledger.transcription.updateTranscript({
        transcriptId: selected.id,
        title: selected.title,
        notes: selected.notes,
        editedText: selected.editedText
      });
      setSelected(updated);
      setMessage("Transcript saved.");
      await loadHistory();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save transcript.");
    }
  }

  async function copySelectedTranscript(): Promise<void> {
    if (!selected) {
      return;
    }
    const text = selected.editedText?.trim() ? selected.editedText : selected.rawText;
    if (!text) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Transcript copied to clipboard.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to copy transcript.");
    }
  }

  async function deleteSelectedTranscript(): Promise<void> {
    if (!selected) {
      return;
    }
    const confirmed = window.confirm("Delete this transcript? This cannot be undone.");
    if (!confirmed) {
      return;
    }
    setError("");
    setMessage("");
    try {
      await window.voxledger.transcription.deleteTranscript(selected.id);
      setSelected(null);
      setMessage("Transcript deleted.");
      await loadHistory();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete transcript.");
    }
  }

  const filteredCountLabel = useMemo(() => `${items.length} transcript${items.length === 1 ? "" : "s"}`, [items.length]);

  return (
    <section className="history-screen">
      <h2>History</h2>
      <p className="muted">Browse, search, edit, copy, and delete locally saved transcripts.</p>

      <div className="history-controls">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by title or text"
        />
        <select value={filter} onChange={(event) => setFilter(event.target.value as HistoryFilter)}>
          <option value="today">Today</option>
          <option value="last7days">Last 7 days</option>
          <option value="all">All</option>
        </select>
        <button onClick={() => void loadHistory()}>Search</button>
      </div>

      {loading ? <p className="muted">Loading history...</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {message ? <p className="success">{message}</p> : null}
      <p className="muted">{filteredCountLabel}</p>

      <div className="history-layout">
        <div className="history-list">
          {items.map((item) => (
            <button
              key={item.id}
              className={selected?.id === item.id ? "history-item selected" : "history-item"}
              onClick={() => void openTranscript(item.id)}
            >
              <div className="history-item-title">{item.title}</div>
              <div className="history-item-meta">
                {new Date(item.createdAt).toLocaleString()} | {item.engine}
                {item.durationSeconds != null ? ` | ${item.durationSeconds.toFixed(1)}s` : ""}
              </div>
              <div className="history-item-preview">{item.previewText}</div>
            </button>
          ))}
        </div>

        <div className="history-editor">
          {selected ? (
            <>
              <label className="field-label">
                Title
                <input
                  type="text"
                  value={selected.title}
                  onChange={(event) => setSelected({ ...selected, title: event.target.value })}
                />
              </label>

              <label className="field-label">
                Notes
                <textarea
                  rows={3}
                  value={selected.notes}
                  onChange={(event) => setSelected({ ...selected, notes: event.target.value })}
                />
              </label>

              <label className="field-label">
                Transcript
                <textarea
                  rows={10}
                  value={selected.editedText}
                  onChange={(event) => setSelected({ ...selected, editedText: event.target.value })}
                />
              </label>

              <div className="editor-actions">
                <button className="action-btn" onClick={() => void saveSelectedTranscript()}>
                  Save
                </button>
                <button className="action-btn" onClick={() => void copySelectedTranscript()}>
                  Copy
                </button>
                <button className="action-btn secondary" onClick={() => void deleteSelectedTranscript()}>
                  Delete
                </button>
              </div>
            </>
          ) : (
            <p className="muted">Select a transcript to view and edit details.</p>
          )}
        </div>
      </div>
    </section>
  );
}
