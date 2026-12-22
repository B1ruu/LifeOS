import { useLiveQuery } from "dexie-react-hooks";
import { Archive, Download, Plus, RefreshCw, RotateCcw, Trash2, Upload } from "lucide-react";
import { useMemo, useState, useEffect, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { db } from "@/db/database";
import {
  archiveBudget,
  archiveFinanceCategory,
  archiveRecurringTemplate,
  archiveSavingsGoal,
  archiveTransaction,
  createBudget,
  createFinanceCategory,
  createRecurringTemplate,
  createSavingsGoal,
  createTransaction,
  deleteBudget,
  deleteFinanceCategory,
  deleteRecurringTemplate,
  deleteSavingsGoal,
  deleteTransaction,
  importTransactionsFromCsv,
  materializeDueRecurringTransactions,
  restoreBudget,
  restoreFinanceCategory,
  restoreRecurringTemplate,
  restoreSavingsGoal,
  restoreTransaction,
  updateSavingsGoal,
} from "@/db/queries/finance";
import { calculateBudget } from "@/domain/finance/budget-calculations";
import {
  parseCsvTransactions,
  type CsvColumnMapping,
  type CsvImportResult,
} from "@/domain/finance/csv-import";
import { formatMinor, parseMajorToMinor } from "@/domain/finance/money";
import { calculateSavingsProgress } from "@/domain/finance/savings-progress";
import type {
  FinanceTransactionType,
  RecurrenceFrequency,
} from "@/domain/finance/schemas";
import { summarizeTransactions } from "@/domain/finance/transaction-summary";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { cn } from "@/lib/utils";

type FinanceTab =
  | "ledger"
  | "budgets"
  | "savings"
  | "recurring"
  | "categories"
  | "csv";

const TABS: ReadonlyArray<{ id: FinanceTab; label: string }> = [
  { id: "ledger", label: "Ledger" },
  { id: "budgets", label: "Budgets" },
  { id: "savings", label: "Savings" },
  { id: "recurring", label: "Recurring" },
  { id: "categories", label: "Categories" },
  { id: "csv", label: "CSV Import" },
];

export function FinancePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<FinanceTab>("ledger");
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [projectFilter, setProjectFilter] = useState(() => searchParams.get("project") ?? "");

  useEffect(() => {
    if (projectFilter) {
      setSearchParams({ project: projectFilter });
    } else {
      setSearchParams({});
    }
  }, [projectFilter, setSearchParams]);

  const data = useLiveQuery(async () => {
    const [
      settings,
      transactions,
      categories,
      budgets,
      savingsGoals,
      recurringTemplates,
      projects,
    ] = await Promise.all([
      db.settings.get("local"),
      db.transactions.toArray(),
      db.categories.toArray(),
      db.budgets.toArray(),
      db.savingsGoals.toArray(),
      db.recurringTemplates.toArray(),
      db.projects.toArray(),
    ]);
    return {
      settings,
      transactions,
      categories,
      budgets,
      savingsGoals,
      recurringTemplates,
      projects: projects.filter((project) => !project.archivedAt),
    };
  });

  const timeZone =
    data?.settings?.timezone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    "UTC";
  const currency = data?.settings?.currency ?? "USD";
  const today = formatDateOnlyInTimezone(new Date(), timeZone);
  const [selectedMonth, setSelectedMonth] = useState(() => today.slice(0, 7));

  // Transaction form state
  const [txType, setTxType] = useState<FinanceTransactionType>("expense");
  const [txAmount, setTxAmount] = useState("");
  const [txDate, setTxDate] = useState(() => today);
  const [txDescription, setTxDescription] = useState("");
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txProjectId, setTxProjectId] = useState("");

  // Category form state
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<"income" | "expense" | "both">("expense");

  // Budget form state
  const [budgetAmount, setBudgetAmount] = useState("");
  const [budgetCategoryId, setBudgetCategoryId] = useState("");

  // Savings goal form state
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDueDate, setGoalDueDate] = useState("");
  const [goalAdjustments, setGoalAdjustments] = useState<Record<string, string>>({});

  // Recurring template form state
  const [recType, setRecType] = useState<FinanceTransactionType>("expense");
  const [recAmount, setRecAmount] = useState("");
  const [recDesc, setRecDesc] = useState("");
  const [recCategoryId, setRecCategoryId] = useState("");
  const [recProjectId, setRecProjectId] = useState("");
  const [recFrequency, setRecFrequency] = useState<RecurrenceFrequency>("monthly");
  const [recInterval, setRecInterval] = useState("1");
  const [recStartDate, setRecStartDate] = useState(() => today);

  // CSV Import state
  const [csvText, setCsvText] = useState("");
  const [csvMapping, setCsvMapping] = useState<CsvColumnMapping>({
    date: "date",
    amount: "amount",
    type: "type",
    description: "description",
    category: "category",
  });
  const [csvPreview, setCsvPreview] = useState<CsvImportResult | null>(null);

  const activeCategories = useMemo(
    () =>
      (data?.categories ?? [])
        .filter((cat) => !cat.archivedAt)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data?.categories],
  );

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of data?.categories ?? []) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [data?.categories]);

  const projectNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const project of data?.projects ?? []) {
      map.set(project.id, project.name);
    }
    return map;
  }, [data?.projects]);

  const monthSummary = useMemo(() => {
    if (!data) return null;
    try {
      return summarizeTransactions(
        data.transactions,
        selectedMonth,
        projectFilter || undefined,
      );
    } catch {
      return null;
    }
  }, [data, selectedMonth, projectFilter]);

  const visibleTransactions = useMemo(
    () =>
      (data?.transactions ?? [])
        .filter(
          (tx) =>
            (showArchived || !tx.archivedAt) &&
            tx.date.startsWith(selectedMonth) &&
            (!projectFilter || tx.projectId === projectFilter),
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [data?.transactions, showArchived, selectedMonth, projectFilter],
  );

  const visibleBudgets = useMemo(
    () =>
      (data?.budgets ?? [])
        .filter((budget) => (showArchived || !budget.archivedAt) && budget.month === selectedMonth)
        .sort((a, b) => (a.categoryId ?? "").localeCompare(b.categoryId ?? "")),
    [data?.budgets, showArchived, selectedMonth],
  );

  const visibleGoals = useMemo(
    () =>
      (data?.savingsGoals ?? [])
        .filter((goal) => showArchived || !goal.archivedAt)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data?.savingsGoals, showArchived],
  );

  const visibleTemplates = useMemo(
    () =>
      (data?.recurringTemplates ?? []).filter(
        (tpl) =>
          (showArchived || !tpl.archivedAt) &&
          (!projectFilter || tpl.projectId === projectFilter),
      ),
    [data?.recurringTemplates, showArchived, projectFilter],
  );

  const visibleCategories = useMemo(
    () =>
      (data?.categories ?? [])
        .filter((cat) => showArchived || !cat.archivedAt)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data?.categories, showArchived],
  );

  function clearFeedback() {
    setError("");
    setNotice("");
  }

  async function handleAddTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();
    try {
      const amountMinor = parseMajorToMinor(txAmount, currency);
      if (amountMinor < 0) throw new Error("Amount must be zero or greater.");
      const now = nowIsoUtc();
      await createTransaction({
        id: createId(),
        type: txType,
        amountMinor,
        date: txDate,
        ...(activeCategories.some((cat) => cat.id === txCategoryId) ? { categoryId: txCategoryId } : {}),
        ...(projectNameById.has(txProjectId) ? { projectId: txProjectId } : {}),
        ...(txDescription.trim() ? { description: txDescription.trim() } : {}),
        createdAt: now,
        updatedAt: now,
      });
      setTxAmount("");
      setTxDescription("");
      setNotice("Transaction recorded.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add transaction.");
    }
  }

  async function handleAddCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();
    try {
      const now = nowIsoUtc();
      await createFinanceCategory({
        id: createId(),
        name: catName.trim(),
        type: catType,
        createdAt: now,
        updatedAt: now,
      });
      setCatName("");
      setNotice("Category created.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create category.");
    }
  }

  async function handleAddBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();
    try {
      const amountMinor = parseMajorToMinor(budgetAmount, currency);
      if (amountMinor < 0) throw new Error("Budget amount must be zero or greater.");
      const now = nowIsoUtc();
      await createBudget({
        id: createId(),
        month: selectedMonth,
        amountMinor,
        ...(activeCategories.some((cat) => cat.id === budgetCategoryId) ? { categoryId: budgetCategoryId } : {}),
        createdAt: now,
        updatedAt: now,
      });
      setBudgetAmount("");
      setBudgetCategoryId("");
      setNotice("Budget saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create budget.");
    }
  }

  async function handleAddGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();
    try {
      const targetMinor = parseMajorToMinor(goalTarget, currency);
      if (targetMinor < 0) throw new Error("Target must be zero or greater.");
      const now = nowIsoUtc();
      await createSavingsGoal({
        id: createId(),
        name: goalName.trim(),
        targetMinor,
        savedMinor: 0,
        ...(goalDueDate ? { dueDate: goalDueDate } : {}),
        createdAt: now,
        updatedAt: now,
      });
      setGoalName("");
      setGoalTarget("");
      setGoalDueDate("");
      setNotice("Savings goal created.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create savings goal.");
    }
  }

  async function handleAdjustGoal(goalId: string, currentSavedMinor: number, sign: 1 | -1) {
    clearFeedback();
    try {
      const raw = goalAdjustments[goalId] ?? "";
      const deltaMinor = parseMajorToMinor(raw, currency);
      if (deltaMinor <= 0) throw new Error("Enter a positive amount.");
      const nextSaved = Math.max(0, currentSavedMinor + sign * deltaMinor);
      await updateSavingsGoal(goalId, { savedMinor: nextSaved });
      setGoalAdjustments((prev) => ({ ...prev, [goalId]: "" }));
      setNotice("Savings goal updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update goal.");
    }
  }

  async function handleAddRecurring(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();
    try {
      const amountMinor = parseMajorToMinor(recAmount, currency);
      if (amountMinor < 0) throw new Error("Amount must be zero or greater.");
      const interval = Math.max(1, Number.parseInt(recInterval, 10) || 1);
      const now = nowIsoUtc();
      await createRecurringTemplate({
        id: createId(),
        type: recType,
        amountMinor,
        ...(activeCategories.some((cat) => cat.id === recCategoryId) ? { categoryId: recCategoryId } : {}),
        ...(projectNameById.has(recProjectId) ? { projectId: recProjectId } : {}),
        ...(recDesc.trim() ? { description: recDesc.trim() } : {}),
        frequency: recFrequency,
        interval,
        startDate: recStartDate,
        nextOccurrenceDate: recStartDate,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      setRecAmount("");
      setRecDesc("");
      setNotice("Recurring template saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create template.");
    }
  }

  async function handleMaterializeDue() {
    clearFeedback();
    try {
      const result = await materializeDueRecurringTransactions(today);
      setNotice(
        result.createdTransactions > 0
          ? `Materialized ${result.createdTransactions} due transaction${result.createdTransactions === 1 ? "" : "s"}.`
          : "No due recurring transactions to post.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not materialize recurring items.");
    }
  }

  function handlePreviewCsv() {
    clearFeedback();
    if (!csvText.trim()) {
      setError("Paste CSV content first.");
      return;
    }
    const result = parseCsvTransactions(
      csvText,
      csvMapping,
      currency,
      data?.transactions ?? [],
    );
    setCsvPreview(result);
  }

  async function handleImportCsv() {
    if (!csvPreview) return;
    clearFeedback();
    try {
      const validRows = csvPreview.rows.filter(
        (row) =>
          row.errors.length === 0 &&
          !row.duplicateExistingId &&
          row.duplicateOfRow === undefined &&
          row.transaction !== undefined,
      );
      const created = await importTransactionsFromCsv(validRows);
      setNotice(`Imported ${created.length} transaction${created.length === 1 ? "" : "s"}.`);
      setCsvPreview(null);
      setCsvText("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "CSV import failed.");
    }
  }

  async function handleCsvFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setCsvPreview(null);
  }

  function handleDownloadSampleCsv() {
    const sample = [
      "date,amount,type,description,category",
      `${today},250.00,expense,Groceries,`,
      `${today},1500.00,income,Freelance Invoice,`,
    ].join("\n");
    const url = URL.createObjectURL(new Blob([sample], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "lifeos-sample-transactions.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background pb-20 md:pb-0">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-border px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
        <div className="space-y-1">
          <p className="font-grotesk text-[11px] tracking-[0.2em] text-accent">
            {currency} Workspace
          </p>
          <h1 className="font-display text-4xl tracking-tighter text-primary md:text-5xl">
            Finance
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            aria-label="Select month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
            className="h-10 border border-border-strong bg-surface px-3 font-mono-num text-xs text-text-primary outline-none focus:border-primary"
          />
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            className="h-10 border border-border-strong bg-surface px-3 text-xs text-text-primary outline-none focus:border-primary"
          >
            <option value="">All Projects</option>
            {(data?.projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className={cn(
              "h-10 border px-3 font-grotesk text-[11px] transition-colors cursor-pointer",
              showArchived
                ? "border-primary bg-primary/10 text-primary"
                : "border-border-strong text-text-muted hover:text-text-primary",
            )}
          >
            {showArchived ? "Hide Archived" : "Show Archived"}
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 rounded-none border-border-strong font-grotesk text-[11px]"
            onClick={() => void handleMaterializeDue()}
          >
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            Post Due
          </Button>
        </div>
      </header>

      {/* Pulse Strip */}
      <section
        aria-label="Monthly cash flow summary"
        className="grid grid-cols-2 border-b border-border md:grid-cols-4"
      >
        <div className="flex flex-col gap-1 border-r border-b border-border p-6 md:border-b-0">
          <span className="font-grotesk text-[11px] text-text-muted">Income</span>
          <span className="font-mono-num text-2xl text-success">
            {monthSummary ? formatMinor(monthSummary.incomeMinor, currency) : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 border-b border-border p-6 md:border-r md:border-b-0">
          <span className="font-grotesk text-[11px] text-text-muted">Expenses</span>
          <span className="font-mono-num text-2xl text-danger">
            {monthSummary ? formatMinor(monthSummary.expenseMinor, currency) : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 border-r border-border p-6">
          <span className="font-grotesk text-[11px] text-text-muted">Net Cash Flow</span>
          <span
            className={cn(
              "font-mono-num text-2xl",
              (monthSummary?.netCashFlowMinor ?? 0) >= 0 ? "text-primary" : "text-danger",
            )}
          >
            {monthSummary ? formatMinor(monthSummary.netCashFlowMinor, currency) : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-6">
          <span className="font-grotesk text-[11px] text-text-muted">Entries</span>
          <span className="font-mono-num text-2xl text-primary">
            {data ? visibleTransactions.length : "—"}
          </span>
        </div>
      </section>

      {/* Tabs */}
      <nav
        aria-label="Finance sections"
        className="flex overflow-x-auto border-b border-border bg-surface/40"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              clearFeedback();
            }}
            className={cn(
              "h-12 shrink-0 border-r border-border px-6 font-grotesk text-[11px] transition-colors cursor-pointer",
              activeTab === tab.id
                ? "bg-surface-raised text-primary"
                : "text-text-muted hover:bg-surface-raised/50 hover:text-text-primary",
            )}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Feedback Banner */}
      {(error || notice) && (
        <div
          role={error ? "alert" : "status"}
          className={cn(
            "border-b border-border px-6 py-3 text-xs md:px-10",
            error ? "bg-danger/10 text-danger" : "bg-success/10 text-success",
          )}
        >
          {error || notice}
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1">
        {activeTab === "ledger" && (
          <div>
            <form
              onSubmit={(event) => void handleAddTransaction(event)}
              className="grid grid-cols-1 gap-3 border-b border-border bg-surface/20 p-6 md:grid-cols-12 md:px-10"
            >
              <select
                aria-label="Transaction type"
                value={txType}
                onChange={(event) => setTxType(event.target.value as FinanceTransactionType)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-2"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder={`Amount (${currency})`}
                value={txAmount}
                onChange={(event) => setTxAmount(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none focus:border-primary md:col-span-2"
              />
              <input
                type="date"
                required
                value={txDate}
                onChange={(event) => setTxDate(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none focus:border-primary md:col-span-2"
              />
              <input
                type="text"
                maxLength={1000}
                placeholder="Description"
                value={txDescription}
                onChange={(event) => setTxDescription(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-2"
              />
              <select
                aria-label="Category"
                value={txCategoryId}
                onChange={(event) => setTxCategoryId(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-2"
              >
                <option value="">No Category</option>
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Project"
                value={txProjectId}
                onChange={(event) => setTxProjectId(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-1"
              >
                <option value="">Project</option>
                {(data?.projects ?? []).map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="bone" className="h-11 rounded-none md:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
            </form>

            {visibleTransactions.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No transactions for {selectedMonth}
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className={cn(
                      "flex flex-col gap-2 px-6 py-4 transition-colors hover:bg-surface-raised/30 md:flex-row md:items-center md:px-10",
                      tx.archivedAt && "opacity-50",
                    )}
                  >
                    <span className="w-28 shrink-0 font-mono-num text-xs text-text-off">
                      {tx.date}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-text-primary">
                        {tx.description || (tx.type === "income" ? "Income" : "Expense")}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-2 font-grotesk text-[10px] text-text-muted">
                        {tx.categoryId && (
                          <span>{categoryNameById.get(tx.categoryId) ?? "Unknown"}</span>
                        )}
                        {tx.projectId && (
                          <span className="text-accent">
                            {projectNameById.get(tx.projectId) ?? "Project"}
                          </span>
                        )}
                        {tx.archivedAt && <span className="text-warning">Archived</span>}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-mono-num text-sm md:mr-4",
                        tx.type === "income" ? "text-success" : "text-danger",
                      )}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatMinor(tx.amountMinor, currency)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                        aria-label={tx.archivedAt ? "Restore transaction" : "Archive transaction"}
                        onClick={() =>
                          void (tx.archivedAt
                            ? restoreTransaction(tx.id)
                            : archiveTransaction(tx.id))
                        }
                      >
                        {tx.archivedAt ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                        aria-label="Delete transaction"
                        onClick={() => {
                          if (window.confirm("Permanently delete this transaction?")) {
                            void deleteTransaction(tx.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "budgets" && (
          <div>
            <form
              onSubmit={(event) => void handleAddBudget(event)}
              className="grid grid-cols-1 gap-3 border-b border-border bg-surface/20 p-6 md:grid-cols-12 md:px-10"
            >
              <select
                aria-label="Budget category"
                value={budgetCategoryId}
                onChange={(event) => setBudgetCategoryId(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-5"
              >
                <option value="">All Expenses (Overall Monthly Budget)</option>
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder={`Monthly Limit (${currency})`}
                value={budgetAmount}
                onChange={(event) => setBudgetAmount(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none focus:border-primary md:col-span-5"
              />
              <Button type="submit" variant="bone" className="h-11 rounded-none md:col-span-2">
                <Plus className="mr-2 h-4 w-4" />
                Save Budget
              </Button>
            </form>

            {visibleBudgets.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No budgets set for {selectedMonth}
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleBudgets.map((budget) => {
                  const calc = calculateBudget(budget, data?.transactions ?? []);
                  const pct = Math.min(100, Math.round(calc.utilizationPercent ?? 100));
                  const over = calc.remainingMinor < 0;
                  return (
                    <div
                      key={budget.id}
                      className={cn(
                        "space-y-3 px-6 py-5 md:px-10",
                        budget.archivedAt && "opacity-50",
                      )}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm text-text-primary">
                            {budget.categoryId
                              ? categoryNameById.get(budget.categoryId) ?? "Unknown Category"
                              : "Overall Monthly Budget"}
                          </p>
                          <p className="font-mono-num text-xs text-text-muted">
                            {formatMinor(calc.usedMinor, currency)} /{" "}
                            {formatMinor(budget.amountMinor, currency)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "font-mono-num text-xs",
                              over ? "text-danger" : "text-text-secondary",
                            )}
                          >
                            {over
                              ? `Over ${formatMinor(Math.abs(calc.remainingMinor), currency)}`
                              : `${formatMinor(calc.remainingMinor, currency)} left`}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                            aria-label={budget.archivedAt ? "Restore budget" : "Archive budget"}
                            onClick={() =>
                              void (budget.archivedAt
                                ? restoreBudget(budget.id)
                                : archiveBudget(budget.id))
                            }
                          >
                            {budget.archivedAt ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                            aria-label="Delete budget"
                            onClick={() => {
                              if (window.confirm("Are you sure you want to permanently delete this budget?")) {
                                void deleteBudget(budget.id);
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="h-[3px] w-full bg-border-strong">
                        <div
                          className={cn("h-full transition-all", over ? "bg-danger" : "bg-primary")}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "savings" && (
          <div>
            <form
              onSubmit={(event) => void handleAddGoal(event)}
              className="grid grid-cols-1 gap-3 border-b border-border bg-surface/20 p-6 md:grid-cols-12 md:px-10"
            >
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Goal name"
                value={goalName}
                onChange={(event) => setGoalName(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-4"
              />
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder={`Target (${currency})`}
                value={goalTarget}
                onChange={(event) => setGoalTarget(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none focus:border-primary md:col-span-3"
              />
              <input
                type="date"
                aria-label="Goal due date"
                value={goalDueDate}
                onChange={(event) => setGoalDueDate(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none focus:border-primary md:col-span-3"
              />
              <Button type="submit" variant="bone" className="h-11 rounded-none md:col-span-2">
                <Plus className="mr-2 h-4 w-4" />
                Add Goal
              </Button>
            </form>

            {visibleGoals.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No savings goals yet
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleGoals.map((goal) => {
                  const progress = calculateSavingsProgress(goal);
                  const pct = Math.min(100, Math.round(progress.savedPercent ?? 0));
                  return (
                    <div
                      key={goal.id}
                      className={cn(
                        "space-y-3 px-6 py-5 md:px-10",
                        goal.archivedAt && "opacity-50",
                      )}
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="text-sm text-text-primary">{goal.name}</p>
                          <p className="font-mono-num text-xs text-text-muted">
                            {formatMinor(progress.savedMinor, currency)} /{" "}
                            {formatMinor(goal.targetMinor, currency)} ({pct}%)
                            {goal.dueDate ? ` · Due ${goal.dueDate}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="Amount"
                            value={goalAdjustments[goal.id] ?? ""}
                            onChange={(event) =>
                              setGoalAdjustments((prev) => ({
                                ...prev,
                                [goal.id]: event.target.value,
                              }))
                            }
                            className="h-9 w-28 border border-border-strong bg-background px-2 font-mono-num text-xs text-text-primary outline-none focus:border-primary"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 rounded-none border-border-strong text-xs"
                            onClick={() => void handleAdjustGoal(goal.id, goal.savedMinor, 1)}
                          >
                            + Add
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 rounded-none border-border-strong text-xs"
                            onClick={() => void handleAdjustGoal(goal.id, goal.savedMinor, -1)}
                          >
                            − Take
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                            aria-label={goal.archivedAt ? "Restore savings goal" : "Archive savings goal"}
                            onClick={() =>
                              void (goal.archivedAt
                                ? restoreSavingsGoal(goal.id)
                                : archiveSavingsGoal(goal.id))
                            }
                          >
                            {goal.archivedAt ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                            aria-label="Delete savings goal"
                            onClick={() => {
                              if (window.confirm("Are you sure you want to permanently delete this savings goal?")) {
                                void deleteSavingsGoal(goal.id);
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="h-[3px] w-full bg-border-strong">
                        <div className="h-full bg-success transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === "recurring" && (
          <div>
            <form
              onSubmit={(event) => void handleAddRecurring(event)}
              className="grid grid-cols-1 gap-3 border-b border-border bg-surface/20 p-6 md:grid-cols-12 md:px-10"
            >
              <select
                value={recType}
                onChange={(event) => setRecType(event.target.value as FinanceTransactionType)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-2"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder={`Amount (${currency})`}
                value={recAmount}
                onChange={(event) => setRecAmount(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none md:col-span-2"
              />
              <input
                type="text"
                placeholder="Description"
                value={recDesc}
                onChange={(event) => setRecDesc(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-2"
              />
              <select
                value={recFrequency}
                onChange={(event) => setRecFrequency(event.target.value as RecurrenceFrequency)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-1"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <input
                type="number"
                min={1}
                max={365}
                value={recInterval}
                onChange={(event) => setRecInterval(event.target.value)}
                aria-label="Interval"
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none md:col-span-1"
              />
              <input
                type="date"
                required
                value={recStartDate}
                onChange={(event) => setRecStartDate(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 font-mono-num text-sm text-text-primary outline-none md:col-span-2"
              />
              <select
                value={recCategoryId}
                onChange={(event) => setRecCategoryId(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-1"
              >
                <option value="">Cat.</option>
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="bone" className="h-11 rounded-none md:col-span-1">
                <Plus className="h-4 w-4" />
              </Button>
              <select
                value={recProjectId}
                onChange={(event) => setRecProjectId(event.target.value)}
                className="h-10 border border-border-strong bg-background px-3 text-xs text-text-muted outline-none md:col-span-3"
              >
                <option value="">Optional: Link to project</option>
                {(data?.projects ?? []).map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </form>

            {visibleTemplates.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No recurring templates configured
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={cn(
                      "flex flex-col gap-2 px-6 py-4 md:flex-row md:items-center md:px-10",
                      tpl.archivedAt && "opacity-50",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-text-primary">
                        {tpl.description || `${tpl.type} template`}
                      </p>
                      <p className="font-mono-num text-[11px] text-text-muted">
                        Every {tpl.interval} {tpl.frequency} · Next: {tpl.nextOccurrenceDate}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "font-mono-num text-sm md:mr-4",
                        tpl.type === "income" ? "text-success" : "text-danger",
                      )}
                    >
                      {tpl.type === "income" ? "+" : "-"}
                      {formatMinor(tpl.amountMinor, currency)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                        aria-label={tpl.archivedAt ? "Restore recurring template" : "Archive recurring template"}
                        onClick={() =>
                          void (tpl.archivedAt
                            ? restoreRecurringTemplate(tpl.id)
                            : archiveRecurringTemplate(tpl.id))
                        }
                      >
                        {tpl.archivedAt ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                        aria-label="Delete recurring template"
                        onClick={() => {
                          if (window.confirm("Permanently delete this recurring template?")) {
                            void deleteRecurringTemplate(tpl.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "categories" && (
          <div>
            <form
              onSubmit={(event) => void handleAddCategory(event)}
              className="grid grid-cols-1 gap-3 border-b border-border bg-surface/20 p-6 md:grid-cols-12 md:px-10"
            >
              <input
                type="text"
                required
                maxLength={100}
                placeholder="Category name"
                value={catName}
                onChange={(event) => setCatName(event.target.value)}
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none focus:border-primary md:col-span-6"
              />
              <select
                value={catType}
                onChange={(event) =>
                  setCatType(event.target.value as "income" | "expense" | "both")
                }
                className="h-11 border border-border-strong bg-background px-3 text-sm text-text-primary outline-none md:col-span-4"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="both">Both</option>
              </select>
              <Button type="submit" variant="bone" className="h-11 rounded-none md:col-span-2">
                <Plus className="mr-2 h-4 w-4" />
                Add
              </Button>
            </form>

            {visibleCategories.length === 0 ? (
              <div className="p-16 text-center font-grotesk text-text-off">
                No categories defined
              </div>
            ) : (
              <div className="divide-y divide-border border-b border-border">
                {visibleCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className={cn(
                      "flex items-center justify-between px-6 py-4 md:px-10",
                      cat.archivedAt && "opacity-50",
                    )}
                  >
                    <div>
                      <p className="text-sm text-text-primary">{cat.name}</p>
                      <p className="font-grotesk text-[10px] text-text-muted">{cat.type}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-text-primary"
                        aria-label={cat.archivedAt ? "Restore category" : "Archive category"}
                        onClick={() =>
                          void (cat.archivedAt
                            ? restoreFinanceCategory(cat.id)
                            : archiveFinanceCategory(cat.id))
                        }
                      >
                        {cat.archivedAt ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-none text-text-muted hover:text-danger"
                        aria-label="Delete category"
                        onClick={() => {
                          if (window.confirm("Permanently delete this category? Linked transactions, budgets and recurring payments will keep their amounts with no category.")) {
                            void deleteFinanceCategory(cat.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "csv" && (
          <div className="space-y-6 p-6 md:px-10">
            <div className="border border-border bg-surface/40 p-4 text-xs text-text-secondary">
              Required columns: <code className="font-mono-num text-primary">date</code> (YYYY-MM-DD),{" "}
              <code className="font-mono-num text-primary">amount</code> (non-negative decimal), and{" "}
              <code className="font-mono-num text-primary">type</code> (<code className="font-mono-num">income</code> or <code className="font-mono-num">expense</code>). Optional:{" "}
              <code className="font-mono-num text-primary">description</code> and <code className="font-mono-num text-primary">category</code> (must match an existing category name). Duplicates are skipped automatically.
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              {(["date", "amount", "type", "description", "category"] as const).map((field) => (
                <label key={field} className="space-y-1">
                  <span className="font-grotesk text-[10px] text-text-muted">{field} column</span>
                  <input
                    type="text"
                    value={csvMapping[field] ?? ""}
                    onChange={(event) =>
                      setCsvMapping((prev) => ({ ...prev, [field]: event.target.value }))
                    }
                    className="h-10 w-full border border-border-strong bg-background px-3 font-mono-num text-xs text-text-primary outline-none focus:border-primary"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-grotesk text-[10px] text-text-muted">
                  CSV Input (header row required)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="inline-flex h-9 cursor-pointer items-center border border-border-strong px-3 font-grotesk text-[10px] text-text-secondary hover:text-text-primary"
                  >
                    <Download className="mr-2 h-3.5 w-3.5" />
                    Sample CSV
                  </button>
                  <label className="inline-flex h-9 cursor-pointer items-center border border-border-strong px-3 font-grotesk text-[10px] text-text-secondary hover:text-text-primary">
                    <Upload className="mr-2 h-3.5 w-3.5" />
                    Load CSV File
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={(event) => void handleCsvFile(event.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <textarea
                rows={7}
                value={csvText}
                onChange={(event) => setCsvText(event.target.value)}
                placeholder={"date,amount,type,description,category\n2026-12-01,250.00,expense,Groceries,Food"}
                className="w-full border border-border-strong bg-surface p-3 font-mono-num text-xs text-text-primary outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="outline" className="rounded-none border-border-strong" onClick={handlePreviewCsv}>
                Preview Import
              </Button>
              {csvPreview && (
                <Button type="button" variant="bone" className="rounded-none" onClick={() => void handleImportCsv()}>
                  Import Valid Rows
                </Button>
              )}
            </div>

            {csvPreview && (
              <div className="space-y-3 border border-border p-4">
                {csvPreview.fileErrors.length > 0 && (
                  <p className="text-xs text-danger">{csvPreview.fileErrors.join(" ")}</p>
                )}
                {csvPreview.mappingErrors.length > 0 && (
                  <p className="text-xs text-danger">{csvPreview.mappingErrors.join(" ")}</p>
                )}
                <p className="font-mono-num text-xs text-text-secondary">
                  {csvPreview.rows.filter((r) => r.errors.length === 0 && !r.duplicateExistingId && r.duplicateOfRow === undefined).length}{" "}
                  ready ·{" "}
                  {csvPreview.rows.filter((r) => r.duplicateExistingId || r.duplicateOfRow !== undefined).length}{" "}
                  duplicates skipped ·{" "}
                  {csvPreview.rows.filter((r) => r.errors.length > 0).length} errors
                </p>
                <div className="max-h-64 divide-y divide-border overflow-y-auto border border-border">
                  {csvPreview.rows.map((row) => (
                    <div key={row.rowNumber} className="flex items-center justify-between gap-4 px-3 py-2 font-mono-num text-xs">
                      <span className="text-text-off">#{row.rowNumber}</span>
                      <span className="min-w-0 flex-1 truncate text-text-secondary">
                        {row.values.join(" | ")}
                      </span>
                      {row.errors.length > 0 ? (
                        <span className="text-danger">{row.errors[0]}</span>
                      ) : row.duplicateExistingId || row.duplicateOfRow !== undefined ? (
                        <span className="text-warning">Duplicate</span>
                      ) : (
                        <span className="text-success">Valid</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
