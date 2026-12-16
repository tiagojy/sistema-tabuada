import { useCallback, useState } from "react";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Header } from "./components/Layout";
import { TopBanner } from "./components/Notices";
import { Toast } from "./components/Toast";
import type { Operation, PracticeConfig, PracticeResult, QuestionFormat } from "./domain/types";
import { buildPracticeSession, buildReviewSession } from "./domain/v2/sessions";
import { DEFAULT_CHALLENGE_DURATION, type AvatarColorId } from "./domain/v2/types";
import { canHideFirstFactor, presentOperations, type Question } from "./domain/v3/questions";
import { buildListA, composeReview, getReviewAvailability, suggestReinforcement } from "./domain/v3/review";
import { ChallengeChoicePage } from "./pages/ChallengeChoicePage";
import { ChallengePage } from "./pages/ChallengePage";
import type { ChallengeConfigValue } from "./pages/challenge/ChallengeConfig";
import { CreateProfilePage } from "./pages/CreateProfilePage";
import { HomePage } from "./pages/HomePage";
import { PracticePage } from "./pages/PracticePage";
import { ProgressPage, type ProgressTab } from "./pages/ProgressPage";
import { QuizPage, type PracticeFinish } from "./pages/QuizPage";
import { ResultsPage } from "./pages/ResultsPage";
import { ReviewConfigPage } from "./pages/review/ReviewConfigPage";
import { ReviewResultsPage } from "./pages/review/ReviewResultsPage";
import { SpeedPage } from "./pages/SpeedPage";
import { StudyPage } from "./pages/StudyPage";
import { useAppStore, type RegisteredSession } from "./state/useAppStore";
import type { Page } from "./types";

type ReviewSession = {
  questions: Question[];
  config: PracticeConfig;
  format: QuestionFormat;
};

export default function App() {
  const { data, status, actions } = useAppStore();

  const [page, setPage] = useState<Page>("home");
  const [config, setConfig] = useState<PracticeConfig | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [outcome, setOutcome] = useState<RegisteredSession | null>(null);
  const [review, setReview] = useState<ReviewSession | null>(null);
  const [reviewMissed, setReviewMissed] = useState<Operation[]>([]);
  const [challengeConfig, setChallengeConfig] = useState<ChallengeConfigValue>({
    tables: [],
    duration: DEFAULT_CHALLENGE_DURATION,
  });
  const [speedTables, setSpeedTables] = useState<number[]>([]);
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

  /** v3 (RF01): o cartão "Desafio" abre a escolha entre Por tempo e Velocidade. */
  const go = (target: Page) => setPage(target === "challenge" ? "challengeChoice" : target);

  /** RF08: sair de uma prática ou revisão em andamento pede confirmação. */
  const inSession = current === "quiz" || current === "reviewQuiz";
  const requestNavigate = (target: Page) => {
    if (inSession) {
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

  /** v3 (RF32–RF34): compõe as 20 questões da Revisão e aplica o formato escolhido. */
  const startReview = (format: QuestionFormat) => {
    if (!data) return;
    const operations = composeReview(data);
    if (operations.length === 0) return;
    const questions = presentOperations(operations, format, canHideFirstFactor(operations));
    const tables = [...new Set(operations.map((operation) => operation.factor))].sort((a, b) => a - b);
    setReview({
      questions,
      format,
      config: { tables, order: "random", questionCount: "20", format },
    });
    setPage("reviewQuiz");
  };

  /** v3 (RF37): a Revisão é registrada como sessão do modo "review". */
  const finishReview = ({ result: nextResult, tally, startedAt, missed }: PracticeFinish) => {
    const completed = review
      ? buildReviewSession({ startedAt, tally, tables: review.config.tables, format: review.format })
      : null;
    setOutcome(completed ? actions.registerSession(completed) : null);
    setResult(nextResult);
    setReviewMissed(missed);
    setPage("reviewResults");
  };

  const hideHeader = (current === "challenge" || current === "speed") && immersive;
  const reviewAvailability = data ? getReviewAvailability(data) : undefined;
  const exitingReview = current === "reviewQuiz";

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      {status.migrationFailed && (
        <TopBanner onDismiss={() => setStorageBannerDismissed(true)}>
          <strong className="font-bold">Não foi possível atualizar seus dados para a nova versão.</strong>{" "}
          Seus dados antigos continuam guardados e intactos neste navegador, e nada será gravado por cima
          deles. Recarregue a página para tentar de novo.
        </TopBanner>
      )}
      {!status.canSave && !status.migrationFailed && !storageBannerDismissed && (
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
      {current === "practice" && data && (
        <PracticePage
          onHome={() => requestNavigate("home")}
          onStart={startPractice}
          initialConfig={config}
          canSave={status.canSave}
          review={reviewAvailability}
          suggestion={suggestReinforcement(data.tableStats)}
          onReview={() => setPage("reviewConfig")}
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
      {current === "reviewConfig" && data && (
        <ReviewConfigPage
          examples={buildListA(data.operationStats).slice(0, 3)}
          canSave={status.canSave}
          onBack={() => setPage("practice")}
          onStart={startReview}
        />
      )}
      {current === "reviewQuiz" && review && (
        <QuizPage
          key={review.questions.map((q) => `${q.factor}x${q.multiplier}${q.presentation}`).join("|")}
          config={review.config}
          reviewQuestions={review.questions}
          onRequestExit={() => requestNavigate("home")}
          onComplete={finishReview}
        />
      )}
      {current === "reviewResults" && result && (
        <ReviewResultsPage
          result={result}
          missed={reviewMissed}
          outcome={outcome}
          canSave={status.canSave}
          onNewReview={() => setPage("reviewConfig")}
          onHome={() => setPage("home")}
          onProgress={() => openProgress()}
          onBackup={() => openProgress("data")}
        />
      )}
      {current === "challengeChoice" && (
        <ChallengeChoicePage
          onBack={() => setPage("home")}
          onChoose={(mode) => setPage(mode === "timed" ? "challenge" : "speed")}
        />
      )}
      {current === "challenge" && data && (
        <ChallengePage
          data={data}
          canSave={status.canSave}
          config={challengeConfig}
          onConfigChange={setChallengeConfig}
          registerSession={actions.registerSession}
          onBack={() => setPage("challengeChoice")}
          onHome={() => setPage("home")}
          onProgress={() => openProgress()}
          onBackup={() => openProgress("data")}
          onImmersiveChange={setImmersive}
        />
      )}
      {current === "speed" && data && (
        <SpeedPage
          data={data}
          canSave={status.canSave}
          tables={speedTables}
          onTablesChange={setSpeedTables}
          registerSession={actions.registerSession}
          onBack={() => setPage("challengeChoice")}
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
            setReview(null);
            setChallengeConfig({ tables: [], duration: DEFAULT_CHALLENGE_DURATION });
            setSpeedTables([]);
            setPage("home"); // sem dados, a tela "Criar perfil" aparece primeiro (RF46 da v2)
          }}
        />
      )}

      <ConfirmDialog
        open={exitOpen}
        title={exitingReview ? "Sair da revisão?" : "Sair da prática?"}
        description="O progresso será perdido."
        confirmLabel={exitingReview ? "Sair da revisão" : "Sair da prática"}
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
