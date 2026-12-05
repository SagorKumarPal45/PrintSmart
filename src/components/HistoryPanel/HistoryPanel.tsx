import React from 'react';
import { Database, ShieldAlert, Trash2 } from 'lucide-react';
import type { Language, PrintJobRecord } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface HistoryPanelProps {
  language: Language;
  dbOnline: boolean;
  dbConsentEnabled: boolean;
  jobs: PrintJobRecord[];
  totals: {
    totalJobs: number;
    totalPagesSavedFromColor: number;
    totalSavingsBdt: number;
  };
  onToggleConsent: (enabled: boolean) => void;
  onDeleteJob: (id: number) => void;
  onClearAll: () => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  language,
  dbOnline,
  dbConsentEnabled,
  jobs,
  totals,
  onToggleConsent,
  onDeleteJob,
  onClearAll,
}) => {
  const t = getTranslation(language);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">{t.historyTitle}</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              dbOnline
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {dbOnline ? 'Connected (printsmart_db)' : 'Offline'}
          </span>
        </div>

        {dbOnline && jobs.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t.clearHistory}
          </button>
        )}
      </div>

      {!dbOnline ? (
        <p className="mt-2 text-xs text-slate-500">{t.historyOffline}</p>
      ) : (
        <div className="mt-3 space-y-4">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={dbConsentEnabled}
              onChange={(e) => onToggleConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <div>
              <span className="font-medium text-slate-900">
                {t.historyConsentLabel}
              </span>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                <ShieldAlert className="h-3 w-3 text-teal-700" />
                <span>
                  PDF bytes, page thumbnails, and text are strictly excluded.
                </span>
              </div>
            </div>
          </label>

          {totals.totalJobs > 0 && (
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-teal-50/70 p-3 text-center text-xs">
              <div>
                <div className="text-slate-600">Documents</div>
                <div className="text-base font-bold text-slate-900">
                  {totals.totalJobs}
                </div>
              </div>
              <div>
                <div className="text-slate-600">Pages Kept B&amp;W</div>
                <div className="text-base font-bold text-slate-900">
                  {totals.totalPagesSavedFromColor}
                </div>
              </div>
              <div>
                <div className="text-slate-600">Cumulative Savings</div>
                <div className="text-base font-bold text-emerald-700">
                  ৳{totals.totalSavingsBdt.toFixed(0)}
                </div>
              </div>
            </div>
          )}

          {jobs.length > 0 && (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Document</th>
                    <th className="px-3 py-2 font-semibold">Pages (B&amp;W / Color)</th>
                    <th className="px-3 py-2 font-semibold">Est. Savings</th>
                    <th className="px-3 py-2 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/60">
                      <td className="max-w-[200px] truncate px-3 py-2 font-medium text-slate-800">
                        {job.document_label}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {job.total_pages} ({job.bw_pages} / {job.color_pages})
                      </td>
                      <td className="px-3 py-2 font-semibold text-emerald-700">
                        ৳{Number(job.savings_bdt).toFixed(0)} (
                        {Number(job.savings_percent).toFixed(0)}%)
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteJob(job.id)}
                          aria-label={`Delete record ${job.id}`}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
