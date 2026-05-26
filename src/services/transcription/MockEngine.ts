import type {
  TranscriptionEngineConfig,
  TranscriptionOptions,
  TranscriptionResult
} from "../../shared/types/transcription";
import type { TranscriptionService } from "./TranscriptionService";

export class MockEngine implements TranscriptionService {
  public readonly engineName = "mock";

  async isAvailable(_config: TranscriptionEngineConfig): Promise<boolean> {
    return true;
  }

  async transcribeAudio(_filePath: string, _options?: TranscriptionOptions): Promise<TranscriptionResult> {
    const startedAt = Date.now();
    await sleep(450);

    return {
      text: "This is a test transcript from VoxLedger.",
      engineName: this.engineName,
      processingTimeMs: Date.now() - startedAt,
      confidence: 0.98,
      segments: [
        {
          startMs: 0,
          endMs: 1800,
          text: "This is a test transcript from VoxLedger.",
          confidence: 0.98
        }
      ],
      rawOutput: "mock-engine: completed"
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
