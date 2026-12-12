import { useRef, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { AlertIcon } from "../../components/icons";
import { createBackup, parseBackup, type BackupSummary } from "../../domain/v2/backup";
import type { AppData } from "../../domain/v2/types";
import { formatDateTime, plural } from "../../lib/format";
import type { StorageStatus } from "../../state/useAppStore";
import type { AppData as ParsedData } from "../../domain/v2/types";

type Pending = { data: ParsedData; summary: BackupSummary };

export function DataTab({
  data,
  status,
  onImport,
  onDeleteAll,
  notify,
}: {
  data: AppData;
  status: StorageStatus;
  onImport: (data: ParsedData) => void;
  onDeleteAll: () => void;
  notify: (message: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  /** RF42: baixa tabuada-backup-AAAA-MM-DD.json e avisa "Backup exportado". */
  const exportBackup = () => {
    const { filename, content } = createBackup(data, new Date());
    const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Backup exportado");
  };

  /** RF43: valida o arquivo e mostra um resumo antes de substituir qualquer dado. */
  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError("");
    let text: string;
    try {
      // Arquivos grandes demais são recusados sem nem serem lidos (RNF05).
      text = file.size > 1024 * 1024 ? "" : await file.text();
    } catch {
      setImportError("Não foi possível ler o arquivo.");
      return;
    }
    const result = parseBackup(text, file.size);
    if (!result.ok) {
      setImportError(result.message);
      return;
    }
    setPending({ data: result.data, summary: result.summary });
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Backup dos dados</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Exporte uma cópia dos seus dados ou importe um arquivo de backup da Tabuada Clara.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            onClick={exportBackup}
            className="rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-indigo-700"
          >
            Exportar backup
          </button>
          <button
            onClick={() => fileInput.current?.click()}
            className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Importar backup
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            tabIndex={-1}
            aria-label="Escolher arquivo de backup"
            onChange={(event) => {
              void chooseFile(event.target.files?.[0]);
              event.target.value = ""; // permite escolher o mesmo arquivo de novo
            }}
          />
        </div>

        {importError && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">
            <span className="mt-0.5 shrink-0">
              <AlertIcon />
            </span>
            {importError} Nada foi alterado.
          </p>
        )}

        <p className="mt-5 text-xs font-semibold text-slate-600">
          {status.canSave
            ? data.lastSavedAt
              ? `Último salvamento: ${formatDateTime(data.lastSavedAt)}`
              : "Ainda sem salvamento"
            : "Seus dados não estão sendo salvos neste navegador."}
        </p>

        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          Os dados ficam armazenados só neste aparelho e podem ser perdidos ao limpar os dados do
          navegador ou ao trocar de aparelho. Exporte um backup de vez em quando.
        </div>
      </section>

      <section className="border-t border-slate-200 pt-8">
        <h2 className="flex items-center gap-2 font-bold text-red-700">
          <AlertIcon className="h-5 w-5" /> Zona de atenção
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Remove perfil, histórico, recordes, domínio das tabuadas e conquistas deste aparelho.
        </p>
        <button
          onClick={() => setConfirmDelete(true)}
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm font-bold text-red-700 hover:bg-red-100"
        >
          Apagar todos os dados
        </button>
      </section>

      <ConfirmDialog
        open={pending !== null}
        title="Importar este backup?"
        description={
          pending && (
            <>
              <p>Os dados atuais serão substituídos por:</p>
              <ul className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
                <li>Apelido: {pending.summary.nickname}</li>
                <li>{plural(pending.summary.sessions, "sessão no histórico", "sessões no histórico")}</li>
                <li>{plural(pending.summary.achievements, "conquista", "conquistas")}</li>
              </ul>
            </>
          )
        }
        confirmLabel="Importar backup"
        cancelLabel="Cancelar"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return;
          const { data: imported, summary } = pending;
          setPending(null);
          onImport(imported);
          notify(
            `Backup importado: ${summary.nickname}, ${plural(summary.sessions, "sessão", "sessões")} e ${plural(summary.achievements, "conquista", "conquistas")}.`,
          );
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Apagar todos os dados?"
        description="Perfil, histórico, recordes, domínio das tabuadas e conquistas serão removidos deste aparelho. Esta ação não pode ser desfeita. Recomendamos exportar um backup antes."
        confirmLabel="Apagar tudo"
        cancelLabel="Cancelar"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          onDeleteAll();
        }}
      />
    </div>
  );
}
