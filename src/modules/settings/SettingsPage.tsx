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

export function SettingsPage() {
  const settings = useLiveQuery(() => db.settings.get("local"));
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BackupValidationResult | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupEnvelope | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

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
      else setBackupError("Invalid backup format.");
    } catch {
      setBackupError("Read error.");
    }
  }

  async function applyBackup(strategy: "merge" | "replace") {
    if (!pendingBackup) return;
    if (!window.confirm("Confirm strategy. This action modifies local records.")) return;
    setBackupBusy(true);
    try {
      await importBackup(pendingBackup, strategy);
      setBackupMessage(`Backup ${strategy} successful.`);
      setPendingBackup(null);
      setPreview(null);
    } catch {
      setBackupError("Import failed.");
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

      <main className="flex-1 divide-y divide-border">
        {/* Workspace Config Section */}
        <section className="p-10 space-y-8">
           <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-[0.2em]">Environment Protocol</h2>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-4">
                 <label className="block font-grotesk text-[10px] text-text-off uppercase tracking-widest">Base Currency</label>
                 <select
                   value={settings?.currency ?? "USD"}
                   onChange={(e) => void handleCurrencyChange(e.target.value)}
                   className="h-12 w-full bg-surface border border-border px-4 text-sm text-text-primary outline-none focus:border-primary"
                 >
                   {COMMON_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                 </select>
              </div>
              <div className="space-y-4">
                 <label className="block font-grotesk text-[10px] text-text-off uppercase tracking-widest">Temporal Boundary (Week Start)</label>
                 <select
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
        <section className="p-10 space-y-8">
           <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-[0.2em]">Data Integrity & Persistence</h2>
           <div className="grid grid-cols-3 divide-x divide-border border border-border bg-surface/20">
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
        <section className="p-10 space-y-8">
           <div className="flex items-center gap-3">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="font-grotesk text-[11px] text-text-muted uppercase tracking-[0.2em]">Disaster Recovery Protocols</h2>
           </div>

           <div className="flex flex-wrap gap-4">
              <Button onClick={() => void handleExportBackup()} disabled={backupBusy} variant="bone" className="rounded-none">
                 <Download className="h-4 w-4 mr-2" />
                 Export Workspace State
              </Button>

              <label className="inline-flex h-10 items-center px-6 border border-border-strong hover:bg-surface-raised cursor-pointer transition-colors font-grotesk text-[11px] uppercase tracking-widest text-text-secondary">
                 <Upload className="h-4 w-4 mr-2" />
                 Import Artifact
                 <input type="file" accept=".json" className="sr-only" onChange={(e) => void handleBackupFile(e.target.files?.[0])} />
              </label>
           </div>

           {preview && (
              <div className="border border-border-strong p-8 bg-surface/10 space-y-6">
                 <p className="font-grotesk text-[10px] text-text-muted uppercase tracking-widest">Ready for integration</p>
                 <div className="flex gap-4">
                    <Button onClick={() => void applyBackup('merge')} size="sm" variant="bone" className="rounded-none">Commit: Merge</Button>
                    <Button onClick={() => void applyBackup('replace')} size="sm" variant="outline" className="rounded-none border-danger text-danger hover:bg-danger/10">Commit: Overwrite</Button>
                 </div>
              </div>
           )}

           {backupError && <p className="font-grotesk text-[10px] text-danger uppercase">{backupError}</p>}
           {backupMessage && <p className="font-grotesk text-[10px] text-primary uppercase">{backupMessage}</p>}
        </section>
      </main>
    </div>
  );
}
