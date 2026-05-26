import type { TranscriptionEngineConfig } from "../../shared/types/transcription";
import { MockEngine } from "./MockEngine";
import type { TranscriptionService } from "./TranscriptionService";
import { WhisperCppEngine } from "./WhisperCppEngine";

export function createTranscriptionEngine(config: TranscriptionEngineConfig): TranscriptionService {
  switch (config.engineType) {
    case "whisper_cpp":
      return new WhisperCppEngine(config);
    case "mock":
    default:
      return new MockEngine();
  }
}
