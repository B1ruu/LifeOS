import type { Budget, Transaction } from "@/domain/finance/schemas";
import { addMinorUnits } from "@/domain/finance/money";

export interface BudgetCalculation { usedMinor: number; remainingMinor: number; utilizationPercent: number | null }

export function calculateBudget(budget: Pick<Budget, "amountMinor" | "month" | "categoryId">, transactions: readonly Transaction[]): BudgetCalculation {
  const usedMinor = addMinorUnits(...transactions.filter((transaction) => !transaction.archivedAt && transaction.type === "expense" && transaction.date.startsWith(budget.month) && (budget.categoryId === undefined || transaction.categoryId === budget.categoryId)).map((transaction) => transaction.amountMinor));
  return {
    usedMinor,
    remainingMinor: addMinorUnits(budget.amountMinor, -usedMinor),
    utilizationPercent: budget.amountMinor === 0 ? (usedMinor === 0 ? 0 : null) : (usedMinor / budget.amountMinor) * 100,
  };
}
