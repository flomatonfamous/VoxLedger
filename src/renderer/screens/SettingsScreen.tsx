import { useEffect, useState } from "react";
import type { AppSettings, TranscriptionPathValidationResult } from "../../shared/types/settings";

export function SettingsScreen(): JSX.Element {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [error, setError] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [validation, setValidation] = useState<TranscriptionPathValidationResult | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    window.voxledger.settings
      .get()
      .then(setSettings)
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Failed to load settings.";
        setError(message);
      });
  }, []);

  function updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void {
    if (!settings) {
      return;
    }
    setSettings({
      ...settings,
      [key]: value
    });
    setMessage("");
    setValidation(null);
  }

  async function saveSettings(): Promise<void> {
    if (!settings) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const saved = await window.voxledger.settings.set(settings);
      setSettings(saved);
      setMessage("Settings saved.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function validatePaths(): Promise<void> {
    if (!settings) {
      return;
    }
    setError("");
    setMessage("");
    const result = await window.voxledger.settings.validatePaths(settings);
    setValidation(result);
    if (result.valid) {
      setMessage("Engine and model paths are valid.");
    }
  }

  async function browseForEnginePath(): Promise<void> {
    const result = await window.voxledger.system.pickPath({
      title: "Select Transcription Executable",
      openType: "file",
      filters: [
        { name: "Executable", extensions: ["exe", "bin", "*"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    if (!result.canceled && result.filePath) {
      updateSetting("enginePath", result.filePath);
    }
  }

  async function browseForModelPath(): Promise<void> {
    const result = await window.voxledger.system.pickPath({
      title: "Select Whisper Model File",
      openType: "file",
      filters: [
        { name: "Model Files", extensions: ["bin", "gguf"] },
        { name: "All Files", extensions: ["*"] }
      ]
    });
    if (!result.canceled && result.filePath) {
      updateSetting("modelPath", result.filePath);
    }
  }

  if (!settings) {
    return (
      <section>
        <h2>Settings</h2>
        {error ? <p className="error">{error}</p> : null}
        <p>Loading settings...</p>
      </section>
    );
  }

  return (
    <section className="settings-screen">
      <h2>Settings</h2>
      <p className="muted">Configure local transcription backend settings for offline dictation.</p>

      <div className="settings-form">
        <label>
          Engine
          <select
            value={settings.engineType}
            onChange={(event) => updateSetting("engineType", event.target.value as AppSettings["engineType"])}
          >
            <option value="mock">Mock (testing)</option>
            <option value="whisper_cpp">whisper.cpp</option>
          </select>
        </label>

        <label>
          Engine path
          <div className="path-row">
            <input
              type="text"
              value={settings.enginePath}
              onChange={(event) => updateSetting("enginePath", event.target.value)}
              placeholder="C:\\path\\to\\main.exe"
            />
            <button type="button" onClick={() => void browseForEnginePath()}>
              Browse
            </button>
          </div>
        </label>

        <label>
          Model path
          <div className="path-row">
            <input
              type="text"
              value={settings.modelPath}
              onChange={(event) => updateSetting("modelPath", event.target.value)}
              placeholder="C:\\path\\to\\ggml-model.bin"
            />
            <button type="button" onClick={() => void browseForModelPath()}>
              Browse
            </button>
          </div>
        </label>

        <label>
          Language
          <input
            type="text"
            value={settings.language}
            onChange={(event) => updateSetting("language", event.target.value)}
            placeholder="en"
          />
        </label>

        <label>
          Accuracy mode
          <select
            value={settings.accuracyMode}
            onChange={(event) => updateSetting("accuracyMode", event.target.value as AppSettings["accuracyMode"])}
          >
            <option value="high">High Accuracy</option>
            <option value="fast">Fast</option>
          </select>
        </label>

        <label>
          Prompt / vocabulary context (optional)
          <textarea
            rows={4}
            value={settings.promptContext}
            onChange={(event) => updateSetting("promptContext", event.target.value)}
            placeholder="WeatherGrow, FigGrow, LSU Purple..."
          />
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={settings.vocabularyContextEnabled}
            onChange={(event) => updateSetting("vocabularyContextEnabled", event.target.checked)}
          />
          Use custom vocabulary context during transcription
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={settings.correctionRulesEnabled}
            onChange={(event) => updateSetting("correctionRulesEnabled", event.target.checked)}
          />
          Apply enabled correction rules after transcription
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={settings.saveAudioFiles}
            onChange={(event) => updateSetting("saveAudioFiles", event.target.checked)}
          />
          Keep saved audio files after transcription
        </label>

        <div className="settings-actions">
          <button type="button" onClick={() => void validatePaths()}>
            Validate paths
          </button>
          <button type="button" onClick={() => void saveSettings()} disabled={saving}>
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </div>

      {validation && !validation.valid ? (
        <div className="error-block">
          <p className="error">Path validation failed:</p>
          {validation.errors.map((validationError) => (
            <p key={validationError} className="error">
              - {validationError}
            </p>
          ))}
        </div>
      ) : null}

      {message ? <p className="success">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </section>
  );
}
