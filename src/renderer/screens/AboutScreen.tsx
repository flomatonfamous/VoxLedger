export function AboutScreen(): JSX.Element {
  return (
    <section className="about-screen">
      <h2>About VoxLedger</h2>
      <div className="about-card">
        <h3>VoxLedger</h3>
        <p>
          VoxLedger is a private-use desktop app for recording your voice, transcribing it locally, editing the
          transcript, and copying the final text into another app.
        </p>
        <p className="muted">
          Privacy note: VoxLedger is local-first. It has no login, no hosted backend, no cloud database, no telemetry,
          and no analytics. Transcription uses the local engine configured in Settings.
        </p>
      </div>
    </section>
  );
}
