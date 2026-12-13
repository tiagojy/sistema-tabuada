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

export default function App() {
  const { data, status, actions } = useAppStore();

  const [page, setPage] = useState<Page>("home");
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

  /**
   * RF01: sem perfil salvo (primeira abertura, dados apagados ou corrompidos), a tela
   * "Criar perfil" é a primeira e única tela disponível. Quando o perfil existe, ela some.
   */
  const current: Page = data ? page : "createProfile";

  const go = (target: Page) => setPage(target);

  /** RF08: sair de uma prática em andamento pede confirmação. */
  const requestNavigate = (target: Page) => {
    if (current === "quiz") {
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

  const hideHeader = current === "challenge" && immersive;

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

      {current === "home" && <HomePage navigate={go} profile={data?.profile ?? null} />}
      {current === "study" && <StudyPage onHome={() => requestNavigate("home")} />}
      {current === "createProfile" && (
        <CreateProfilePage
          canSave={status.canSave}
          onCreate={(nickname: string, color: AvatarColorId) => {
            actions.createProfile(nickname, color);
            setPage("home");
          }}
        />
      )}
      {current === "practice" && (
        <PracticePage
          onHome={() => requestNavigate("home")}
          onStart={startPractice}
          initialConfig={config}
          canSave={status.canSave}
        />
      )}
      {current === "quiz" && config && (
        <QuizPage config={config} onRequestExit={() => requestNavigate("home")} onComplete={finishPractice} />
      )}
      {current === "results" && config && result && (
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
      {current === "challenge" && data && (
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
      {current === "progress" && data && (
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
            setPage("home"); // sem dados, a tela "Criar perfil" aparece primeiro (RF46)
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
