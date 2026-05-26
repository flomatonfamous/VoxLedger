import { registerCorrectionIpcHandlers } from "./correction";
import { registerHealthIpcHandlers } from "./health";
import { registerRecordingIpcHandlers } from "./recording";
import { registerSettingsIpcHandlers } from "./settings";
import { registerSystemIpcHandlers } from "./system";
import { registerTranscriptionIpcHandlers } from "./transcription";
import { registerVocabularyIpcHandlers } from "./vocabulary";

export function registerIpcHandlers(): void {
  registerHealthIpcHandlers();
  registerCorrectionIpcHandlers();
  registerRecordingIpcHandlers();
  registerSettingsIpcHandlers();
  registerSystemIpcHandlers();
  registerTranscriptionIpcHandlers();
  registerVocabularyIpcHandlers();
}
