import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import type {
  TranscriptionEngineConfig,
  TranscriptionOptions,
  TranscriptionResult
} from "../../shared/types/transcription";
import type { TranscriptionService } from "./TranscriptionService";

interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export class WhisperCppEngine implements TranscriptionService {
  public readonly engineName = "whisper_cpp";
  private readonly config: TranscriptionEngineConfig;

  constructor(config: TranscriptionEngineConfig) {
    this.config = config;
  }

  async isAvailable(config: TranscriptionEngineConfig): Promise<boolean> {
    return Boolean(config.enginePath && config.modelPath && fs.existsSync(config.enginePath) && fs.existsSync(config.modelPath));
  }

  async transcribeAudio(filePath: string, options?: TranscriptionOptions): Promise<TranscriptionResult> {
    const startedAt = Date.now();
    const config = this.getConfig();

    const commandArgs = this.buildArguments({
      inputFilePath: filePath,
      modelPath: config.modelPath,
      language: options?.language ?? this.config.language,
      accuracyMode: options?.accuracyMode ?? this.config.accuracyMode,
      promptContext: options?.vocabularyContext || this.config.promptContext || ""
    });

    const result = await runLocalProcess(config.enginePath, commandArgs);
    const processingTimeMs = Date.now() - startedAt;

    if (result.exitCode !== 0) {
      throw new Error(
        `whisper.cpp failed with exit code ${result.exitCode}. stderr: ${result.stderr || "No stderr output"}`
      );
    }

    const transcriptText =
      extractTranscriptText(result.stdout, result.stderr) || readOutputTextFile(filePath) || "";
    if (!transcriptText) {
      throw new Error("whisper.cpp returned no transcript text.");
    }

    return {
      text: transcriptText,
      engineName: this.engineName,
      processingTimeMs,
      rawOutput: buildRawOutput(commandArgs, result.stdout, result.stderr)
    };
  }

  private getConfig(): Required<Pick<TranscriptionEngineConfig, "enginePath" | "modelPath">> {
    const enginePath = this.config.enginePath || "";
    const modelPath = this.config.modelPath || "";

    if (!enginePath || !modelPath) {
      throw new Error(
        "whisper.cpp requires configured engine path and model path. Set them in VoxLedger Settings."
      );
    }

    if (!fs.existsSync(enginePath)) {
      throw new Error(`whisper.cpp executable not found at: ${enginePath}`);
    }

    if (!fs.existsSync(modelPath)) {
      throw new Error(`whisper.cpp model not found at: ${modelPath}`);
    }

    return {
      enginePath,
      modelPath
    };
  }

  private buildArguments(args: {
    inputFilePath: string;
    modelPath: string;
    language?: string;
    accuracyMode?: "high" | "fast";
    promptContext: string;
  }): string[] {
    const commandArgs: string[] = ["-m", args.modelPath, "-f", args.inputFilePath];

    if (args.language && args.language.trim()) {
      commandArgs.push("-l", args.language.trim());
    }

    if (args.promptContext.trim()) {
      commandArgs.push("--prompt", args.promptContext.trim());
    }

    // Favor accuracy for V1 unless user explicitly chooses fast mode.
    if (args.accuracyMode !== "fast") {
      commandArgs.push("--best-of", "5");
      commandArgs.push("--beam-size", "5");
    } else {
      commandArgs.push("--best-of", "1");
      commandArgs.push("--beam-size", "1");
    }

    commandArgs.push("--no-timestamps");
    commandArgs.push("--output-txt");

    return commandArgs;
  }
}

function runLocalProcess(command: string, args: string[]): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      shell: false,
      windowsHide: true
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      reject(error);
    });

    child.on("close", (exitCode) => {
      resolve({
        exitCode: exitCode ?? 1,
        stdout,
        stderr
      });
    });
  });
}

function extractTranscriptText(stdout: string, stderr: string): string {
  const combined = [stdout, stderr].join("\n");
  const lines = combined
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const contentLines = lines.filter((line) => {
    const looksLikeLog =
      line.startsWith("[") ||
      line.toLowerCase().startsWith("whisper") ||
      line.toLowerCase().includes("loading model") ||
      line.toLowerCase().includes("main: processing") ||
      line.toLowerCase().includes("system_info");
    return !looksLikeLog;
  });

  return contentLines.join(" ").trim();
}

function buildRawOutput(args: string[], stdout: string, stderr: string): string {
  return [
    `args: ${args.join(" ")}`,
    "--- stdout ---",
    stdout,
    "--- stderr ---",
    stderr
  ].join("\n");
}

function readOutputTextFile(inputFilePath: string): string {
  const outputPath = `${inputFilePath}.txt`;
  if (fs.existsSync(outputPath)) {
    return fs.readFileSync(outputPath, "utf8").trim();
  }

  const parsed = path.parse(inputFilePath);
  const fallbackPath = path.join(parsed.dir, `${parsed.name}.txt`);
  if (fs.existsSync(fallbackPath)) {
    return fs.readFileSync(fallbackPath, "utf8").trim();
  }

  return "";
}
