import type { AppSettings, PrintJobRecord } from '../types';

export interface HealthResponse {
  ok: boolean;
  database: string;
  engine: string;
}

export interface JobsResponse {
  jobs: PrintJobRecord[];
  totals: {
    totalJobs: number;
    totalPagesSavedFromColor: number;
    totalSavingsBdt: number;
  };
}

export async function checkApiHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function fetchSettings(): Promise<AppSettings | null> {
  try {
    const res = await fetch('/api/settings', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      bw_price_bdt: Number(data.bw_price_bdt),
      color_price_bdt: Number(data.color_price_bdt),
      language: data.language === 'bn' ? 'bn' : 'en',
      sensitivity_preset: data.sensitivity_preset ?? 'balanced',
      ignore_margin_logos: Boolean(data.ignore_margin_logos),
      db_consent_enabled: Boolean(data.db_consent_enabled),
    };
  } catch {
    return null;
  }
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<boolean> {
  try {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchPrintJobs(): Promise<JobsResponse | null> {
  try {
    const res = await fetch('/api/jobs', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    return (await res.json()) as JobsResponse;
  } catch {
    return null;
  }
}

export async function savePrintJob(
  payload: Omit<PrintJobRecord, 'id' | 'created_at'>
): Promise<PrintJobRecord | null> {
  try {
    const res = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json()) as PrintJobRecord;
  } catch {
    return null;
  }
}

export async function deletePrintJob(id: number): Promise<boolean> {
  try {
    const res = await fetch(`/api/jobs/${id}`, { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function clearAllPrintJobs(): Promise<boolean> {
  try {
    const res = await fetch('/api/jobs', { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}
