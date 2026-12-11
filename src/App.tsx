import { useState } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Header } from "./components/Layout";
import type { PracticeConfig, PracticeResult } from "./domain/types";
import { HomePage } from "./pages/HomePage";
import { PracticePage } from "./pages/PracticePage";
import { QuizPage } from "./pages/QuizPage";
import { ResultsPage } from "./pages/ResultsPage";
import { StudyPage } from "./pages/StudyPage";
import type { Page } from "./types";

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [config, setConfig] = useState<PracticeConfig | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [exitOpen, setExitOpen] = useState(false);

  const goHome = () => {
    if (page === "quiz") {
      setExitOpen(true);
      return;
    }
    setPage("home");
  };

  const startPractice = (nextConfig: PracticeConfig) => {
    setConfig(nextConfig);
    setPage("quiz");
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <Header onHome={goHome} />
      {page === "home" && <HomePage navigate={setPage} />}
      {page === "study" && <StudyPage onHome={goHome} />}
      {page === "practice" && <PracticePage onHome={goHome} onStart={startPractice} initialConfig={config} />}
      {page === "quiz" && config && (
        <QuizPage
          config={config}
          onRequestExit={() => setExitOpen(true)}
          onComplete={(nextResult) => {
            setResult(nextResult);
            setPage("results");
          }}
        />
      )}
      {page === "results" && config && result && (
        <ResultsPage
          result={result}
          onRestart={() => setPage("quiz")}
          onReconfigure={() => setPage("practice")}
          onHome={() => setPage("home")}
        />
      )}
      <ConfirmDialog
        open={exitOpen}
        title="Sair da prática?"
        description="O progresso será perdido."
        confirmLabel="Sair da prática"
        onCancel={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          setPage("home");
        }}
      />
    </div>
  );
}
