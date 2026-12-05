import React, { useRef, useState } from 'react';
import { FileUp, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import type { Language, SensitivityPreset } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface FileUploaderProps {
  language: Language;
  sensitivityPreset: SensitivityPreset;
  ignoreMarginLogos: boolean;
  disabled?: boolean;
  onChangePreset: (preset: SensitivityPreset) => void;
  onToggleIgnoreLogos: (val: boolean) => void;
  onSelectFile: (file: File) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  language,
  sensitivityPreset,
  ignoreMarginLogos,
  disabled,
  onChangePreset,
  onToggleIgnoreLogos,
  onSelectFile,
}) => {
  const t = getTranslation(language);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please select a valid .pdf file.');
      return;
    }
    setErrorMsg(null);
    onSelectFile(file);
  };

  return (
    <div className="animate-fade-slide mx-auto max-w-3xl space-y-5">
      {/* Brand Logo Showcase */}
      <div className="flex flex-col items-center pt-1 text-center">
        <img
          src="/logo.png"
          alt="PrintSmart — Smart Printing. Less Cost. Zero Hassle."
          className="h-28 w-auto object-contain drop-shadow-xs sm:h-32"
        />
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (disabled) return;
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`relative rounded-2xl border-2 border-dashed p-8 text-center shadow-xs transition-all duration-200 sm:p-10 ${
          isDragging
            ? 'scale-[1.01] border-[#083b6e] bg-sky-50/70 shadow-md'
            : 'border-slate-300 bg-white hover:border-[#083b6e] hover:bg-slate-50/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          disabled={disabled}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-[#083b6e]">
          <FileUp className="h-7 w-7" />
        </div>

        <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
          {t.uploadTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
          {t.uploadSubtitle}
        </p>

        <div className="mt-6">
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#083b6e] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#062d55] focus:outline-none focus:ring-2 focus:ring-[#083b6e] focus:ring-offset-2 disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" />
            {t.selectPdf}
          </button>
        </div>

        <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#15732a]" />
          <span>{t.sampleHint}</span>
        </div>

        {errorMsg && (
          <p className="mt-3 text-sm font-medium text-rose-600">{errorMsg}</p>
        )}
      </div>

      {/* Detection Settings Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <SlidersHorizontal className="h-4 w-4 text-[#083b6e]" />
          <span>{t.sensitivityLabel}</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {(['strict', 'balanced', 'conservative'] as SensitivityPreset[]).map(
            (preset) => {
              const active = sensitivityPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangePreset(preset)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                    active
                      ? 'border-[#083b6e] bg-sky-50 text-[#083b6e] ring-1 ring-[#083b6e]'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {t.presets[preset]}
                </button>
              );
            }
          )}
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={ignoreMarginLogos}
            onChange={(e) => onToggleIgnoreLogos(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#15732a] focus:ring-[#15732a]"
          />
          <span>{t.ignoreLogos}</span>
        </label>
      </div>
    </div>
  );
};
