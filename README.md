# VoxLedger

VoxLedger is a private, local-first desktop app for recording voice, transcribing it into editable text, and copying that text into another application.

## What It Does

- Records voice locally.
- Saves recordings and transcript history in a local SQLite database.
- Transcribes recordings through a swappable transcription service.
- Supports a mock engine for testing and a local `whisper.cpp` command-line backend.
- Lets you edit transcripts, add titles/notes, copy text to the clipboard, and search history.
- Maintains custom vocabulary and conservative correction rules.

## What It Does Not Do

- No hosted backend.
- No login or user accounts.
- No cloud database or cloud sync.
- No telemetry or analytics.
- No subscription or payment logic.
- No OpenAI API dependency.
- No auto-paste, global hotkey, system tray, or mobile app in this MVP.

## Install Dependencies

```bash
npm install
```

## Run In Development

```bash
npm run dev
```

## Build

```bash
npm run build
```

## Build Desktop Installer

```bash
npm run dist
```

Windows installer output is written to `release/`.

## Configure Transcription Backend

1. Install or build `whisper.cpp` locally.
2. Download a compatible local model file.
3. Open VoxLedger Settings.
4. Set Engine to `whisper.cpp`.
5. Choose the local engine executable path.
6. Choose the local model path.
7. Click `Validate paths`.
8. Click `Save settings`.

VoxLedger records browser audio, converts it locally to 16 kHz mono WAV, and passes that WAV file to the configured transcription engine.

## Vocabulary

The Vocabulary screen stores custom phrases such as plant varieties, people, business names, and technical terms. VoxLedger builds a vocabulary context string and passes it to engines that support prompt/context biasing. This may improve recognition depending on the selected transcription engine.

## Correction Learning

Correction rules are exact phrase replacement rules. They can be enabled/disabled, case-insensitive, and whole-word only. VoxLedger stores raw transcript text separately from edited text so you can view the original.

## Local Data

Data is stored under Electron's local `userData` folder:

- SQLite database: transcripts, recordings metadata, vocabulary, corrections, settings
- Recordings: local WAV files when audio retention is enabled
- Logs: local troubleshooting log file

## Known Limitations

- `whisper.cpp` command-line flags can vary by build.
- The correction suggestion workflow is conservative and simple.
- If audio retention is disabled, audio is removed after successful transcription, not immediately after recording.
- Dependency audit currently reports upstream Electron/Vite advisories that require breaking upgrades to fully resolve.
