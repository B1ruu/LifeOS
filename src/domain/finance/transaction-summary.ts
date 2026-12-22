import { dateOnlySchema } from "@/domain/schemas";
import type { Transaction } from "@/domain/finance/schemas";
import { addMinorUnits } from "@/domain/finance/money";

export interface TransactionSummary {
  month: string;
  projectId?: string;
  incomeMinor: number;
  expenseMinor: number;
  netCashFlowMinor: number;
  spendingByCategory: Array<{ categoryId: string | null; amountMinor: number }>;
}

export function summarizeTransactions(transactions: readonly Transaction[], month: string, projectId?: string): TransactionSummary {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Month must use YYYY-MM format.");
  dateOnlySchema.parse(`${month}-01`);
  const selected = transactions.filter((transaction) => !transaction.archivedAt && transaction.date.startsWith(month) && (projectId === undefined || transaction.projectId === projectId));
  const incomeMinor = addMinorUnits(...selected.filter((item) => item.type === "income").map((item) => item.amountMinor));
  const expenseMinor = addMinorUnits(...selected.filter((item) => item.type === "expense").map((item) => item.amountMinor));
  const categories = new Map<string | null, number>();
  for (const transaction of selected) {
    if (transaction.type !== "expense") continue;
    const key = transaction.categoryId ?? null;
    categories.set(key, addMinorUnits(categories.get(key) ?? 0, transaction.amountMinor));
  }
  return {
    month,
    ...(projectId === undefined ? {} : { projectId }),
    incomeMinor,
    expenseMinor,
    netCashFlowMinor: addMinorUnits(incomeMinor, -expenseMinor),
    spendingByCategory: [...categories.entries()].map(([categoryId, amountMinor]) => ({ categoryId, amountMinor })).sort((a, b) => b.amountMinor - a.amountMinor),
  };
}
