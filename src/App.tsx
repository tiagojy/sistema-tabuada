import { useCallback, useState } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Header } from "./components/Layout";
import { TopBanner } from "./components/Notices";
import { Toast } from "./components/Toast";
import type { PracticeConfig, PracticeResult } from "./domain/types";
import { buildPracticeSession } from "./domain/v2/sessions";
import { DEFAULT_CHALLENGE_DURATION, type AvatarColorId } from "./domain/v2/types";
import { ChallengePage } from "./pages/ChallengePage";
import type { ChallengeConfigValue } from "./pages/challenge/ChallengeConfig";
import { CreateProfilePage } from "./pages/CreateProfilePage";
import { HomePage } from "./pages/HomePage";
import { PracticePage } from "./pages/PracticePage";
import { ProgressPage, type ProgressTab } from "./pages/ProgressPage";
import { QuizPage, type PracticeFinish } from "./pages/QuizPage";
import { ResultsPage } from "./pages/ResultsPage";
import { StudyPage } from "./pages/StudyPage";
import { useAppStore, type RegisteredSession } from "./state/useAppStore";
import type { Page } from "./types";

/** Páginas que exigem perfil (RF01): o Estudo continua livre. */
const NEEDS_PROFILE: Page[] = ["practice", "challenge", "progress"];

export default function App() {
  const { data, status, actions } = useAppStore();

  const [page, setPage] = useState<Page>("home");
  const [afterProfile, setAfterProfile] = useState<Page>("home");
  const [config, setConfig] = useState<PracticeConfig | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [outcome, setOutcome] = useState<RegisteredSession | null>(null);
  const [challengeConfig, setChallengeConfig] = useState<ChallengeConfigValue>({
    tables: [],
    duration: DEFAULT_CHALLENGE_DURATION,
  });
  const [immersive, setImmersive] = useState(false);
  const [progressTab, setProgressTab] = useState<ProgressTab>("summary");
  const [exitOpen, setExitOpen] = useState(false);
  const [exitTarget, setExitTarget] = useState<Page>("home");
  const [toast, setToast] = useState<string | null>(null);
  const [storageBannerDismissed, setStorageBannerDismissed] = useState(false);

  const notify = useCallback((message: string) => setToast(message), []);
  const closeToast = useCallback(() => setToast(null), []);

  /** RF01: sem perfil, Prática, Desafio e Meu progresso levam a "Criar perfil". */
  const go = (target: Page) => {
    if (NEEDS_PROFILE.includes(target) && !data) {
      setAfterProfile(target);
      setPage("createProfile");
      return;
    }
    setPage(target);
  };

  /** RF08: sair de uma prática em andamento pede confirmação. */
  const requestNavigate = (target: Page) => {
    if (page === "quiz") {
      setExitTarget(target);
      setExitOpen(true);
      return;
    }
    go(target);
  };

  const openProgress = (tab: ProgressTab = "summary") => {
    setProgressTab(tab);
    requestNavigate("progress");
  };

  const startPractice = (nextConfig: PracticeConfig) => {
    setConfig(nextConfig);
    setPage("quiz");
  };

  /** RF10/RF11: ao terminar a prática, registra a sessão se houve ao menos uma resposta. */
  const finishPractice = ({ result: nextResult, tally, startedAt }: PracticeFinish) => {
    const completed = config ? buildPracticeSession({ startedAt, tally, config }) : null;
    setOutcome(completed ? actions.registerSession(completed) : null);
    setResult(nextResult);
    setPage("results");
  };

  const hideHeader = page === "challenge" && immersive;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      {!status.canSave && !storageBannerDismissed && (
        <TopBanner onDismiss={() => setStorageBannerDismissed(true)}>
          <strong className="font-bold">Seu progresso não está sendo salvo.</strong> O navegador não
          permite guardar dados agora e tudo será perdido ao fechar ou atualizar a página. Você ainda
          pode usar o app e exportar um backup em Meu progresso › Dados.
        </TopBanner>
      )}
      {status.recoveredFromCorruption && (
        <TopBanner onDismiss={actions.dismissRecoveryNotice}>
          <strong className="font-bold">Os dados salvos estavam corrompidos.</strong> Guardamos uma cópia
          de segurança do conteúdo e o app começou do zero.
        </TopBanner>
      )}

      {!hideHeader && (
        <Header
          onHome={() => requestNavigate("home")}
          profile={data?.profile}
          onProgress={() => openProgress()}
        />
      )}

      {page === "home" && <HomePage navigate={go} profile={data?.profile ?? null} />}
      {page === "study" && <StudyPage onHome={() => requestNavigate("home")} />}
      {page === "createProfile" && (
        <CreateProfilePage
          canSave={status.canSave}
          onBack={() => setPage("home")}
          onCreate={(nickname: string, color: AvatarColorId) => {
            actions.createProfile(nickname, color);
            setPage(afterProfile);
          }}
        />
      )}
      {page === "practice" && (
        <PracticePage
          onHome={() => requestNavigate("home")}
          onStart={startPractice}
          initialConfig={config}
          canSave={status.canSave}
        />
      )}
      {page === "quiz" && config && (
        <QuizPage config={config} onRequestExit={() => requestNavigate("home")} onComplete={finishPractice} />
      )}
      {page === "results" && config && result && (
        <ResultsPage
          result={result}
          outcome={outcome}
          canSave={status.canSave}
          onBackup={() => openProgress("data")}
          onRestart={() => setPage("quiz")}
          onReconfigure={() => setPage("practice")}
          onHome={() => setPage("home")}
        />
      )}
      {page === "challenge" && data && (
        <ChallengePage
          data={data}
          canSave={status.canSave}
          config={challengeConfig}
          onConfigChange={setChallengeConfig}
          registerSession={actions.registerSession}
          onHome={() => setPage("home")}
          onProgress={() => openProgress()}
          onBackup={() => openProgress("data")}
          onImmersiveChange={setImmersive}
        />
      )}
      {page === "progress" && data && (
        <ProgressPage
          key={progressTab}
          data={data}
          status={status}
          actions={actions}
          initialTab={progressTab}
          notify={notify}
          onHome={() => setPage("home")}
          onDeleted={() => {
            setConfig(null);
            setResult(null);
            setOutcome(null);
            setChallengeConfig({ tables: [], duration: DEFAULT_CHALLENGE_DURATION });
            setPage("home");
          }}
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
          go(exitTarget);
        }}
      />

      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  );
}
