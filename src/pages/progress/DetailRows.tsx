import type { ReactNode } from "react";

/** Lista de pares rótulo/valor usada nos diálogos de detalhes. */
export function DetailRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-slate-100 rounded-xl bg-slate-50 px-4">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
          <dt className="shrink-0 font-semibold text-slate-500">{label}</dt>
          <dd className="text-right font-bold text-slate-800">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
