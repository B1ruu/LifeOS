import type { SavingsGoal } from "@/domain/finance/schemas";
import { addMinorUnits } from "@/domain/finance/money";

export interface SavingsProgress { savedMinor: number; remainingMinor: number; savedPercent: number | null }

export function calculateSavingsProgress(goal: Pick<SavingsGoal, "targetMinor" | "savedMinor">): SavingsProgress {
  return {
    savedMinor: goal.savedMinor,
    remainingMinor: Math.max(0, addMinorUnits(goal.targetMinor, -goal.savedMinor)),
    savedPercent: goal.targetMinor === 0 ? null : (goal.savedMinor / goal.targetMinor) * 100,
  };
}
