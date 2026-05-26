export interface AppSettings {
  engineType: "mock" | "whisper_cpp";
  enginePath: string;
  modelPath: string;
  language: string;
  accuracyMode: "high" | "fast";
  promptContext: string;
  vocabularyContextEnabled: boolean;
  correctionRulesEnabled: boolean;
  saveAudioFiles: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  engineType: "mock",
  enginePath: "",
  modelPath: "",
  language: "en",
  accuracyMode: "high",
  promptContext: "",
  vocabularyContextEnabled: true,
  correctionRulesEnabled: true,
  saveAudioFiles: true
};

export interface TranscriptionPathValidationResult {
  valid: boolean;
  errors: string[];
}
