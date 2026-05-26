import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { AboutScreen } from "./screens/AboutScreen";
import { DictationScreen } from "./screens/DictationScreen";
import { HistoryScreen } from "./screens/HistoryScreen";
import { VocabularyScreen } from "./screens/VocabularyScreen";
import { SettingsScreen } from "./screens/SettingsScreen";

export function App(): JSX.Element {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DictationScreen />} />
        <Route path="/history" element={<HistoryScreen />} />
        <Route path="/vocabulary" element={<VocabularyScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/about" element={<AboutScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
