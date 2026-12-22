import { useLiveQuery } from "dexie-react-hooks";
import { Download, ShieldCheck, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { exportBackup, importBackup } from "@/db/backup";
import { db } from "@/db/database";
import { getOrCreateSettings, updateSettings } from "@/db/queries/settings";
import type { BackupEnvelope } from "@/domain/backup/backup-schema";
import { parseBackupJson, type BackupValidationResult } from "@/domain/backup/backup-validation";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import {
  formatBytes,
  getStorageStatus,
  type StorageStatus,
} from "@/lib/storage";

const COMMON_CURRENCIES = ["USD", "INR", "EUR", "GBP", "JPY", "CAD", "AUD"] as const;
const MAX_BACKUP_FILE_BYTES = 25 * 1024 * 1024;
const BACKUP_COUNT_LABELS = [
  ["projects", "Projects"],
  ["tasks", "Tasks"],
  ["habits", "Habits"],
  ["habitEntries", "Habit check-ins"],
  ["settings", "Settings"],
  ["transactions", "Transactions"],
  ["categories", "Categories"],
  ["budgets", "Budgets"],
  ["savingsGoals", "Savings goals"],
  ["recurringTemplates", "Recurring templates"],
  ["recurringInstances", "Recurring instances"],
  ["notes", "Notes"],
  ["bookmarks", "Bookmarks"],
] as const;

export function SettingsPage() {
  const settings = useLiveQuery(() => db.settings.get("local"));
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BackupValidationResult | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupEnvelope | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const lastBackupAgeDays = settings?.lastBackupAt
    ? Math.floor((Date.now() - new Date(settings.lastBackupAt).getTime()) / 86_400_000)
    : null;

  useEffect(() => {
    void getOrCreateSettings();
    void getStorageStatus(false).then(setStorageStatus);
  }, []);

  async function handleRequestPersistence() {
    const updated = await getStorageStatus(true);
    setStorageStatus(updated);
  }

  async function handleCurrencyChange(currency: string) {
    setStatusMessage(null);
    try {
      await updateSettings({ currency });
      setStatusMessage("Preferences saved.");
    } catch {
      setStatusMessage("Save error.");
    }
  }

  async function handleWeekStartChange(weekStartsOn: number) {
    setStatusMessage(null);
    try {
      await updateSettings({ weekStartsOn });
      setStatusMessage("Preferences saved.");
    } catch {
      setStatusMessage("Save error.");
    }
  }

  async function handleExportBackup() {
    setBackupBusy(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const backup = await exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `lifeos-backup-${formatDateOnlyInTimezone(
        new Date(),
        settings?.timezone ?? "UTC",
      )}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setBackupMessage("Backup exported.");
    } catch (cause) {
      setBackupError(
        cause instanceof Error ? cause.message : "Export error.",
      );
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleBackupFile(file: File | undefined) {
    setPreview(null);
    setPendingBackup(null);
    setBackupError(null);
    setBackupMessage(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json")) {
      setBackupError("Choose a LifeOS backup file with a .json extension.");
      return;
    }
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setBackupError("This backup is larger than 25 MB. Choose a smaller JSON backup.");
      return;
    }
    try {
      const [
        projects,
        tasks,
        habits,
        habitEntries,
        existingSettings,
        transactions,
        categories,
        budgets,
        savingsGoals,
        recurringTemplates,
        recurringInstances,
        notes,
        bookmarks,
      ] = await Promise.all([
        db.projects.toArray(),
        db.tasks.toArray(),
        db.habits.toArray(),
        db.habitEntries.toArray(),
        db.settings.toArray(),
        db.transactions.toArray(),
        db.categories.toArray(),
        db.budgets.toArray(),
        db.savingsGoals.toArray(),
        db.recurringTemplates.toArray(),
        db.recurringInstances.toArray(),
        db.notes.toArray(),
        db.bookmarks.toArray(),
      ]);
      const result = parseBackupJson(await file.text(), {
        projects,
        tasks,
        habits,
        habitEntries,
        settings: existingSettings,
        transactions,
        categories,
        budgets,
        savingsGoals,
        recurringTemplates,
        recurringInstances,
        notes,
        bookmarks,
      });
      setPreview(result);
      if (result.valid) setPendingBackup(result.data);
      else setBackupError(result.errors.join(" "));
    } catch (cause) {
      setBackupError(cause instanceof Error ? `Could not read backup: ${cause.message}` : "Could not read the selected backup file.");
    }
  }

  async function applyBackup(strategy: "merge" | "replace") {
    if (!pendingBackup) return;
    const confirmation = strategy === "replace"
      ? "Replace all current workspace records with the selected backup? This cannot be undone unless you have another backup."
      : "Merge the selected records into this workspace? Matching IDs will be overwritten.";
    if (!window.confirm(confirmation)) return;
    setBackupBusy(true);
    try {
      await importBackup(pendingBackup, strategy);
      setBackupMessage(`Backup ${strategy} successful.`);
      setPendingBackup(null);
      setPreview(null);
    } catch (cause) {
      setBackupError(cause instanceof Error ? `Import failed: ${cause.message}` : "Import failed. Check the backup and available browser storage, then try again.");
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header - Ruled */}
      <header className="flex h-20 items-center border-b border-border px-10 bg-background shrink-0">
        <h1 className="font-display text-4xl tracking-tighter">Settings</h1>
      </header>

      <div className="flex-1 divide-y divide-border">
        {/* Workspace Config Section */}
        <section className="p-10 space-y-8">
           <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-[0.2em]">Environment Protocol</h2>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-4">
                 <label htmlFor="base-currency" className="block font-grotesk text-[10px] text-text-off uppercase tracking-widest">Base Currency</label>
                 <select
                   id="base-currency"
                   value={settings?.currency ?? "USD"}
                   onChange={(e) => void handleCurrencyChange(e.target.value)}
                   className="h-12 w-full bg-surface border border-border px-4 text-sm text-text-primary outline-none focus:border-primary"
                 >
                   {COMMON_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                 </select>
              </div>
              <div className="space-y-4">
                 <label htmlFor="week-start" className="block font-grotesk text-[10px] text-text-off uppercase tracking-widest">Temporal Boundary (Week Start)</label>
                 <select
                   id="week-start"
                   value={settings?.weekStartsOn ?? 1}
                   onChange={(e) => void handleWeekStartChange(Number(e.target.value))}
                   className="h-12 w-full bg-surface border border-border px-4 text-sm text-text-primary outline-none focus:border-primary"
                 >
                   <option value={1}>Monday</option>
                   <option value={7}>Sunday</option>
                 </select>
              </div>
           </div>
           {statusMessage && <p className="font-grotesk text-[10px] text-primary uppercase">{statusMessage}</p>}
        </section>

        {/* Storage Persistence */}
        <section className="p-6 md:p-10 space-y-6">
           <div className="space-y-2">
              <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-[0.2em]">Data Integrity &amp; Persistence</h2>
              <p className="max-w-2xl text-xs leading-relaxed text-text-secondary">
                All LifeOS records stay strictly on this device in browser IndexedDB with no account or cloud sync. Clearing browser site data or switching devices removes local records unless you export a JSON backup below.
              </p>
           </div>
           <div className="grid grid-cols-1 divide-y divide-border border border-border bg-surface/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-6 space-y-1">
                 <span className="font-grotesk text-[9px] text-text-off uppercase tracking-widest">System Usage</span>
                 <p className="font-mono-num text-xl">{storageStatus ? formatBytes(storageStatus.usageBytes) : "…"}</p>
              </div>
              <div className="p-6 space-y-1">
                 <span className="font-grotesk text-[9px] text-text-off uppercase tracking-widest">Device Quota</span>
                 <p className="font-mono-num text-xl">{storageStatus ? formatBytes(storageStatus.quotaBytes) : "…"}</p>
              </div>
              <div className="p-6 space-y-1">
                 <span className="font-grotesk text-[9px] text-text-off uppercase tracking-widest">State</span>
                 <p className="font-grotesk text-xs text-accent uppercase tracking-widest mt-2">{storageStatus?.persistence ?? "Unknown"}</p>
              </div>
           </div>
           <Button onClick={() => void handleRequestPersistence()} variant="outline" className="rounded-none">Verify Persistence</Button>
        </section>

        {/* Backup & Recovery */}
        <section className="p-6 md:p-10 space-y-6">
           <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                 <div className="flex items-center gap-3">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-[0.2em]">Disaster Recovery Protocols</h2>
                 </div>
                 <span className="font-mono-num text-xs text-text-muted">
                    Last backup: {settings?.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString() : "Never"}
                 </span>
              </div>
              <p className="max-w-2xl text-xs leading-relaxed text-text-secondary">
                <strong>Merge backup</strong> adds or updates records by ID while keeping existing items. <strong>Replace workspace</strong> clears current local data and restores the backup verbatim in one transaction.
              </p>
           </div>

           <div className="flex flex-wrap gap-4">
              <Button onClick={() => void handleExportBackup()} disabled={backupBusy} variant="bone" className="rounded-none">
                 <Download className="h-4 w-4 mr-2" />
                 Export Workspace State
              </Button>

              <label className="inline-flex h-10 items-center px-6 border border-border-strong hover:bg-surface-raised cursor-pointer transition-colors font-grotesk text-[11px] uppercase tracking-widest text-text-secondary">
                 <Upload className="h-4 w-4 mr-2" />
                 Import JSON Backup
                 <input type="file" accept=".json,application/json" aria-label="Choose JSON backup file" disabled={backupBusy} className="sr-only" onChange={(e) => void handleBackupFile(e.target.files?.[0])} />
              </label>
           </div>

           {lastBackupAgeDays === null || lastBackupAgeDays > 14 ? (
              <p role="status" className="border border-warning/40 bg-warning/5 p-4 font-grotesk text-xs text-warning">
                 {lastBackupAgeDays === null ? "No backup has been exported yet." : `The last backup is ${lastBackupAgeDays} days old.`} Export a JSON backup to keep a recoverable copy of your workspace.
              </p>
           ) : null}

           {preview && (
              <div aria-live="polite" className="space-y-6 border border-border-strong bg-surface/10 p-4 md:p-8">
                 <h3 className="font-grotesk text-xs uppercase tracking-widest text-text-primary">Backup preview</h3>
                 {preview.valid && (
                   <>
                     <ul aria-label="Backup record counts" className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 md:grid-cols-4">
                       {BACKUP_COUNT_LABELS.map(([key, label]) => (
                         <li key={key} className="border border-border p-2 text-text-secondary">{label}: {preview.preview.counts[key]}</li>
                       ))}
                     </ul>
                     {preview.preview.conflicts.length > 0 && (
                       <section aria-labelledby="backup-conflicts-heading" className="space-y-2">
                         <h4 id="backup-conflicts-heading" className="text-xs font-semibold text-warning">Conflicts ({preview.preview.conflicts.length})</h4>
                         <ul className="list-inside list-disc space-y-1 text-xs text-text-secondary">
                           {preview.preview.conflicts.map((conflict) => <li key={conflict}>{conflict}</li>)}
                         </ul>
                       </section>
                     )}
                     {preview.preview.warnings.length > 0 && (
                       <section aria-labelledby="backup-warnings-heading" className="space-y-2">
                         <h4 id="backup-warnings-heading" className="text-xs font-semibold text-warning">Warnings</h4>
                         <ul className="list-inside list-disc space-y-1 text-xs text-text-secondary">
                           {preview.preview.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                         </ul>
                       </section>
                     )}
                   </>
                 )}
                 <div className="flex gap-4">
                    <Button onClick={() => void applyBackup('merge')} disabled={backupBusy || !preview.valid} size="sm" variant="bone" className="rounded-none">Merge backup</Button>
                    <Button onClick={() => void applyBackup('replace')} disabled={backupBusy || !preview.valid} size="sm" variant="outline" className="rounded-none border-danger text-danger hover:bg-danger/10">Replace workspace</Button>
                 </div>
              </div>
           )}

           {backupError && <p role="alert" className="font-grotesk text-xs text-danger">{backupError}</p>}
           {backupMessage && <p role="status" className="font-grotesk text-xs text-primary">{backupMessage}</p>}
        </section>
      </div>
    </div>
  );
}
