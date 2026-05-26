import type {
  TranscriptionEngineConfig,
  TranscriptionOptions,
  TranscriptionResult
} from "../../shared/types/transcription";

export interface TranscriptionService {
  readonly engineName: string;
  isAvailable(config: TranscriptionEngineConfig): Promise<boolean>;
  transcribeAudio(filePath: string, options?: TranscriptionOptions): Promise<TranscriptionResult>;
}
