import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Dialog } from "../components/Dialog";
import { BackButton } from "../components/Layout";
import type { AppData } from "../domain/v2/types";
import type { AppStore } from "../state/useAppStore";
import { ProfileForm } from "./CreateProfilePage";
import { AchievementsTab } from "./progress/AchievementsTab";
import { DataTab } from "./progress/DataTab";
import { HistoryTab } from "./progress/HistoryTab";
import { SummaryTab } from "./progress/SummaryTab";

export type ProgressTab = "summary" | "achievements" | "history" | "data";

const TABS: [ProgressTab, string][] = [
  ["summary", "Resumo"],
  ["achievements", "Conquistas"],
  ["history", "Histórico"],
  ["data", "Dados"],
];

export function ProgressPage({
  data,
  status,
  actions,
  initialTab = "summary",
  notify,
  onHome,
  onDeleted,
}: {
  data: AppData;
  status: AppStore["status"];
  actions: AppStore["actions"];
  initialTab?: ProgressTab;
  notify: (message: string) => void;
  onHome: () => void;
  /** Depois de apagar tudo, o app volta ao estado de primeira abertura. */
  onDeleted: () => void;
}) {
  const [tab, setTab] = useState<ProgressTab>(initialTab);
  const [editing, setEditing] = useState(false);
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);
  const { profile } = data;

  const deleteAll = () => {
    actions.deleteAll();
    notify("Todos os dados foram apagados");
    onDeleted();
  };

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-4 sm:px-6 sm:pt-8">
      <BackButton onClick={onHome} />

      <section className="mt-3 flex flex-col items-center gap-5 rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-[0_8px_30px_rgba(30,41,59,0.05)] sm:flex-row sm:p-7 sm:text-left">
        <Avatar nickname={profile.nickname} color={profile.color} size="large" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-indigo-700">Meu progresso</p>
          <h1 className="mt-1 break-words text-3xl font-bold tracking-tight text-slate-950">{profile.nickname}</h1>
          <p className="mt-1 text-sm text-slate-600">Acompanhe sua evolução nas tabuadas.</p>
        </div>
        <button
          onClick={() => setEditing(true)}
          className="w-full rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 sm:w-auto"
        >
          Editar perfil
        </button>
      </section>

      <div className="mt-6 overflow-x-auto">
        <div className="flex min-w-max gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Seções de Meu progresso">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              role="tab"
              id={`tab-${value}`}
              aria-selected={tab === value}
              aria-controls="progress-panel"
              onClick={() => setTab(value)}
              className={`min-h-11 rounded-lg px-3 py-2.5 text-sm font-bold sm:px-5 ${tab === value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div id="progress-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-6">
        {tab === "summary" && <SummaryTab data={data} />}
        {tab === "achievements" && <AchievementsTab data={data} />}
        {tab === "history" && (
          <HistoryTab
            data={data}
            onClear={() => {
              actions.clearHistory();
              notify("Histórico limpo");
            }}
          />
        )}
        {tab === "data" && (
          <DataTab
            data={data}
            status={status}
            onImport={actions.importData}
            onDeleteAll={deleteAll}
            notify={notify}
          />
        )}
      </div>

      {editing && (
        <Dialog title="Editar perfil" onClose={() => setEditing(false)}>
          <ProfileForm
            initialNickname={profile.nickname}
            initialColor={profile.color}
            submitLabel="Salvar alterações"
            onCancel={() => setEditing(false)}
            onSubmit={(nickname, color) => {
              actions.updateProfile(nickname, color);
              setEditing(false);
              notify("Perfil atualizado");
            }}
          />
          <div className="mt-6 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setConfirmDeleteProfile(true);
              }}
              className="min-h-11 text-sm font-bold text-red-700 hover:text-red-800"
            >
              Apagar perfil e todos os dados
            </button>
          </div>
        </Dialog>
      )}

      <ConfirmDialog
        open={confirmDeleteProfile}
        title="Apagar perfil?"
        description="Apagar o perfil apaga também o histórico, os recordes, o domínio das tabuadas e as conquistas. Esta ação não pode ser desfeita. Recomendamos exportar um backup antes, na aba Dados."
        confirmLabel="Apagar tudo"
        cancelLabel="Cancelar"
        onCancel={() => setConfirmDeleteProfile(false)}
        onConfirm={() => {
          setConfirmDeleteProfile(false);
          deleteAll();
        }}
      />
    </main>
  );
}
