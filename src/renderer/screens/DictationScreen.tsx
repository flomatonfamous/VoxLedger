import { useEffect, useMemo, useRef, useState } from "react";
import type { CorrectionSuggestion } from "../../shared/types/correction";
import type { RecordingStatus } from "../../shared/types/recording";
import type { TranscriptRecord } from "../../shared/types/transcription";

export function DictationScreen(): JSX.Element {
  const [status, setStatus] = useState<RecordingStatus>("idle");
  const [error, setError] = useState<string>("");
  const [durationMs, setDurationMs] = useState<number>(0);
  const [audioUrl, setAudioUrl] = useState<string>("");
  const [savedAudioPath, setSavedAudioPath] = useState<string>("");
  const [saveMessage, setSaveMessage] = useState<string>("");
  const [savedRecordingId, setSavedRecordingId] = useState<number | null>(null);
  const [transcript, setTranscript] = useState<TranscriptRecord | null>(null);
  const [title, setTitle] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [editedText, setEditedText] = useState<string>("");
  const [showOriginal, setShowOriginal] = useState<boolean>(false);
  const [correctionSuggestions, setCorrectionSuggestions] = useState<CorrectionSuggestion[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const isProcessing = status === "processing";

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      stopTracks();
    };
  }, [audioUrl]);

  const formattedDuration = useMemo(() => {
    const totalSeconds = Math.floor(durationMs / 1000);
    const mins = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, "0");
    const secs = (totalSeconds % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  }, [durationMs]);

  async function handleStartRecording(): Promise<void> {
    if (isProcessing) {
      return;
    }

    if (!window.voxledger?.recordings) {
      setStatus("error");
      setError("VoxLedger's desktop bridge is unavailable. Restart the app or reinstall the latest build.");
      return;
    }

    setError("");
    setSaveMessage("");
    setSavedAudioPath("");
    setSavedRecordingId(null);
    setTranscript(null);
    setTitle("");
    setNotes("");
    setEditedText("");
    setShowOriginal(false);
    setCorrectionSuggestions([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        void finalizeRecording();
      };

      startedAtRef.current = Date.now();
      setDurationMs(0);
      setStatus("recording");

      timerRef.current = window.setInterval(() => {
        setDurationMs(Date.now() - startedAtRef.current);
      }, 200);

      mediaRecorder.start();
    } catch (err: unknown) {
      setStatus("error");
      setError(getMicrophoneErrorMessage(err));
      stopTracks();
    }
  }

  function handleStopRecording(): void {
    if (!mediaRecorderRef.current) {
      return;
    }
    setStatus("processing");
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current.stop();
  }

  async function finalizeRecording(): Promise<void> {
    try {
      const mimeType = mediaRecorderRef.current?.mimeType || "audio/webm";
      const audioBlob = new Blob(chunksRef.current, { type: mimeType });

      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      setAudioUrl(URL.createObjectURL(audioBlob));

      const elapsedMs = Date.now() - startedAtRef.current;
      setDurationMs(elapsedMs);

      const wavBuffer = await convertBlobToWav(audioBlob);

      const result = await window.voxledger.recordings.save({
        audioBytes: wavBuffer,
        mimeType: "audio/wav",
        durationSeconds: elapsedMs / 1000
      });

      setSavedRecordingId(result.id);
      setSavedAudioPath(result.audioFilePath);
      setSaveMessage("Recording saved locally.");
      setStatus("complete");
      stopTracks();
    } catch (err: unknown) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to save recording.");
      stopTracks();
    } finally {
      mediaRecorderRef.current = null;
      chunksRef.current = [];
    }
  }

  function stopTracks(): void {
    if (!streamRef.current) {
      return;
    }
    for (const track of streamRef.current.getTracks()) {
      track.stop();
    }
    streamRef.current = null;
  }

  async function handleTranscribe(): Promise<void> {
    if (!savedRecordingId || !savedAudioPath || isProcessing) {
      return;
    }

    if (!window.voxledger?.transcription) {
      setStatus("error");
      setError("VoxLedger's transcription bridge is unavailable. Restart the app or reinstall the latest build.");
      return;
    }

    setError("");
    setSaveMessage("");
    setStatus("processing");

    try {
      const transcriptRecord = await window.voxledger.transcription.transcribe({
        recordingId: savedRecordingId,
        options: {
          language: undefined,
          accuracyMode: undefined,
          vocabularyContext: undefined
        }
      });

      setTranscript(transcriptRecord);
      setTitle(transcriptRecord.title);
      setNotes(transcriptRecord.notes);
      setEditedText(transcriptRecord.editedText || transcriptRecord.rawText);
      setShowOriginal(false);
      setCorrectionSuggestions([]);
      setSaveMessage(`Transcript saved using ${transcriptRecord.engine}.`);
      setStatus("complete");
    } catch (err: unknown) {
      setStatus("error");
      setError(getTranscriptionErrorMessage(err));
    }
  }

  async function handleSaveTranscript(): Promise<void> {
    if (!transcript) {
      return;
    }

    setError("");
    setSaveMessage("");

    try {
      const updated = await window.voxledger.transcription.updateTranscript({
        transcriptId: transcript.id,
        title,
        notes,
        editedText
      });
      setTranscript(updated);
      setTitle(updated.title);
      setNotes(updated.notes);
      setEditedText(updated.editedText || updated.rawText);
      setSaveMessage("Edited transcript saved.");

      const suggestions = await window.voxledger.corrections.suggestFromEdit({
        rawText: updated.rawText,
        editedText: updated.editedText
      });
      setCorrectionSuggestions(suggestions);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save edited transcript.");
    }
  }

  async function handleLearnSuggestion(suggestion: CorrectionSuggestion): Promise<void> {
    try {
      await window.voxledger.corrections.create({
        misheardText: suggestion.misheardText,
        correctedText: suggestion.correctedText,
        enabled: true,
        caseInsensitive: true,
        wholeWord: true,
        notes: "Learned from transcript edit"
      });
      setSaveMessage(`Learned correction: "${suggestion.misheardText}" -> "${suggestion.correctedText}"`);
      setCorrectionSuggestions((current) =>
        current.filter((item) => item.misheardText !== suggestion.misheardText || item.correctedText !== suggestion.correctedText)
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to learn correction.");
    }
  }

  async function handleCopyTranscript(): Promise<void> {
    const textToCopy = editedText.trim() ? editedText : transcript?.rawText ?? "";
    if (!textToCopy) {
      return;
    }
    try {
      await navigator.clipboard.writeText(textToCopy);
      setSaveMessage("Transcript copied to clipboard.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to copy transcript.");
    }
  }

  function handleClearTranscript(): void {
    setTranscript(null);
    setTitle("");
    setNotes("");
    setEditedText("");
    setShowOriginal(false);
    setCorrectionSuggestions([]);
    setSaveMessage("Transcript cleared from editor.");
  }

  function handleNewRecording(): void {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setStatus("idle");
    setError("");
    setSaveMessage("");
    setDurationMs(0);
    setAudioUrl("");
    setSavedAudioPath("");
    setSavedRecordingId(null);
    setTranscript(null);
    setTitle("");
    setNotes("");
    setEditedText("");
    setShowOriginal(false);
    setCorrectionSuggestions([]);
  }

  const transcriptTextForStats = editedText.trim() ? editedText : transcript?.rawText ?? "";
  const wordCount = transcriptTextForStats.trim() ? transcriptTextForStats.trim().split(/\s+/).length : 0;
  const characterCount = transcriptTextForStats.length;

  return (
    <section className="dictation-screen">
      <h2>Dictation</h2>
      <p className="muted">Record your voice locally and review the audio before transcription.</p>

      <div className="recording-panel">
        <div className="status-row">
          <span className={`status-pill status-${status}`}>Status: {status.toUpperCase()}</span>
          <span className="timer">Duration: {formattedDuration}</span>
        </div>

        {status !== "recording" ? (
          <button className="record-btn" onClick={() => void handleStartRecording()} disabled={isProcessing}>
            {isProcessing ? "Processing..." : "Record"}
          </button>
        ) : (
          <button className="stop-btn" onClick={handleStopRecording}>
            Stop
          </button>
        )}

        {isProcessing ? <p className="muted">Working locally. Please wait...</p> : null}

        {error ? <p className="error">{error}</p> : null}
        {saveMessage ? <p className="success">{saveMessage}</p> : null}

        {audioUrl ? (
          <div className="playback-panel">
            <p className="muted">Playback</p>
            <audio controls src={audioUrl} />
          </div>
        ) : null}

        {savedAudioPath ? (
          <p className="muted">
            Saved file: <code>{savedAudioPath}</code>
          </p>
        ) : null}

        {savedRecordingId ? (
          <button className="transcribe-btn" onClick={() => void handleTranscribe()} disabled={isProcessing}>
            {isProcessing ? "Transcribing..." : "Transcribe"}
          </button>
        ) : null}

        {transcript ? (
          <div className="transcript-panel">
            <p className="muted">
              Transcript (engine: <code>{transcript.engine}</code>, time: {transcript.processingTimeMs} ms)
            </p>

            <label className="field-label">
              Title
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Optional transcript title"
              />
            </label>

            <label className="field-label">
              Notes
              <textarea
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional notes"
              />
            </label>

            <label className="field-label">
              Transcript text
              {showOriginal ? (
                <textarea readOnly value={transcript.rawText} rows={8} />
              ) : (
                <textarea
                  value={editedText}
                  onChange={(event) => setEditedText(event.target.value)}
                  rows={8}
                  placeholder="Transcript text"
                />
              )}
            </label>

            <div className="stats-row">
              <span className="muted">Words: {wordCount}</span>
              <span className="muted">Characters: {characterCount}</span>
            </div>

            <div className="editor-actions">
              <button className="action-btn" onClick={() => void handleCopyTranscript()}>
                Copy to Clipboard
              </button>
              <button className="action-btn" onClick={() => void handleSaveTranscript()}>
                Save Edited Transcript
              </button>
              <button className="action-btn secondary" onClick={handleClearTranscript}>
                Clear
              </button>
              <button className="action-btn secondary" onClick={handleNewRecording}>
                New Recording
              </button>
              <button className="action-btn secondary" onClick={() => setShowOriginal((current) => !current)}>
                {showOriginal ? "Back to Edited" : "View Original"}
              </button>
            </div>

            {correctionSuggestions.length > 0 ? (
              <div className="suggestion-panel">
                <p className="muted">Learn Correction suggestions</p>
                {correctionSuggestions.map((suggestion) => (
                  <div
                    key={`${suggestion.misheardText}-${suggestion.correctedText}`}
                    className="suggestion-row"
                  >
                    <span>
                      <code>{suggestion.misheardText}</code> {"->"} <code>{suggestion.correctedText}</code>
                    </span>
                    <button className="action-btn" onClick={() => void handleLearnSuggestion(suggestion)}>
                      Learn
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function getMicrophoneErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "Microphone access was blocked. Allow microphone access and try again.";
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return "No microphone was found. Connect or enable a microphone and try again.";
    }
  }
  return error instanceof Error ? error.message : "Microphone unavailable.";
}

function getTranscriptionErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "Transcription failed.";
  const lower = message.toLowerCase();
  if (lower.includes("engine") && lower.includes("path")) {
    return "Transcription engine missing or invalid. Check the engine path in Settings.";
  }
  if (lower.includes("model")) {
    return "Model file missing or invalid. Check the model path in Settings.";
  }
  if (lower.includes("not available")) {
    return message;
  }
  return `Transcription failed. ${message}`;
}

async function convertBlobToWav(audioBlob: Blob): Promise<ArrayBuffer> {
  const sourceBuffer = await audioBlob.arrayBuffer();
  const audioContext = new AudioContext();
  try {
    const decodedAudio = await audioContext.decodeAudioData(sourceBuffer.slice(0));
    const monoSamples = mixToMono(decodedAudio);
    const resampled = resampleLinear(monoSamples, decodedAudio.sampleRate, 16000);
    return encodeWavPcm16(resampled, 16000);
  } finally {
    await audioContext.close();
  }
}

function mixToMono(audioBuffer: AudioBuffer): Float32Array {
  const output = new Float32Array(audioBuffer.length);
  for (let channelIndex = 0; channelIndex < audioBuffer.numberOfChannels; channelIndex += 1) {
    const channel = audioBuffer.getChannelData(channelIndex);
    for (let sampleIndex = 0; sampleIndex < channel.length; sampleIndex += 1) {
      output[sampleIndex] += channel[sampleIndex] / audioBuffer.numberOfChannels;
    }
  }
  return output;
}

function resampleLinear(samples: Float32Array, sourceRate: number, targetRate: number): Float32Array {
  if (sourceRate === targetRate) {
    return samples;
  }

  const ratio = sourceRate / targetRate;
  const outputLength = Math.round(samples.length / ratio);
  const output = new Float32Array(outputLength);

  for (let index = 0; index < outputLength; index += 1) {
    const sourceIndex = index * ratio;
    const lowerIndex = Math.floor(sourceIndex);
    const upperIndex = Math.min(lowerIndex + 1, samples.length - 1);
    const weight = sourceIndex - lowerIndex;
    output[index] = samples[lowerIndex] * (1 - weight) + samples[upperIndex] * weight;
  }

  return output;
}

function encodeWavPcm16(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytesPerSample = 2;
  const headerBytes = 44;
  const dataBytes = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(headerBytes + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = headerBytes;
  for (const sample of samples) {
    const clamped = Math.max(-1, Math.min(1, sample));
    const pcm = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, pcm, true);
    offset += bytesPerSample;
  }

  return buffer;
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index));
  }
}
