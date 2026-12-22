import { describe, expect, it } from "vitest";
import { addMinorUnits, assertSafeMinorUnits, currencyExponent, formatMinor, parseMajorToMinor } from "@/domain/finance/money";
import { calculateBudget } from "@/domain/finance/budget-calculations";
import { calculateSavingsProgress } from "@/domain/finance/savings-progress";
import { summarizeTransactions } from "@/domain/finance/transaction-summary";
import { calculateDueOccurrences, recurringIdempotencyKey } from "@/domain/finance/recurring-transactions";
import { parseCsvTransactions, validateCsvColumnMapping } from "@/domain/finance/csv-import";
import type { RecurringTransactionTemplate, Transaction } from "@/domain/finance/schemas";
import { createId } from "@/domain/shared/ids";

const now = "2026-12-22T12:00:00.000Z";
function transaction(overrides: Partial<Transaction> = {}): Transaction {
  return { id: createId(), type: "expense", amountMinor: 1000, date: "2026-12-10", createdAt: now, updatedAt: now, ...overrides };
}
function recurring(frequency: RecurringTransactionTemplate["frequency"], startDate: string, nextOccurrenceDate = startDate): RecurringTransactionTemplate {
  return { id: createId(), type: "expense", amountMinor: 1250, frequency, interval: 1, startDate, nextOccurrenceDate, isActive: true, createdAt: now, updatedAt: now };
}

describe("integer minor-unit money", () => {
  it("parses and formats 0-, 2-, and 3-decimal currencies", () => {
    expect(currencyExponent("JPY")).toBe(0); expect(currencyExponent("USD")).toBe(2); expect(currencyExponent("BHD")).toBe(3); expect(currencyExponent("KWD")).toBe(3);
    expect(parseMajorToMinor("123", "JPY")).toBe(123); expect(parseMajorToMinor("12.34", "USD")).toBe(1234); expect(parseMajorToMinor("1.234", "BHD")).toBe(1234);
    expect(formatMinor(12345, "USD")).toBe("$123.45"); expect(formatMinor(12345, "JPY")).toContain("12,345"); expect(formatMinor(1234, "KWD")).toContain("1.234");
  });
  it("rejects fractional precision and unsafe integers and detects addition overflow", () => {
    expect(() => parseMajorToMinor("1.001", "USD")).toThrow(); expect(() => parseMajorToMinor("90071992547409.92", "USD")).toThrow();
    expect(() => assertSafeMinorUnits(Number.MAX_SAFE_INTEGER + 1)).toThrow(); expect(() => addMinorUnits(Number.MAX_SAFE_INTEGER, 1)).toThrow();
    expect(addMinorUnits(100, -25, 5)).toBe(80);
  });
});

describe("finance summaries and progress", () => {
  it("summarizes month income, expenses, categories, and optional project filtering", () => {
    const projectId = createId(); const categoryId = createId(); const rows = [transaction({ type: "income", amountMinor: 5000, projectId }), transaction({ amountMinor: 1500, categoryId, projectId }), transaction({ amountMinor: 2000, categoryId }), transaction({ date: "2027-01-01", type: "income", amountMinor: 9999 })];
    expect(summarizeTransactions(rows, "2026-12")).toMatchObject({ incomeMinor: 5000, expenseMinor: 3500, netCashFlowMinor: 1500 });
    expect(summarizeTransactions(rows, "2026-12", projectId)).toMatchObject({ incomeMinor: 5000, expenseMinor: 1500, netCashFlowMinor: 3500, projectId });
  });
  it("handles zero budgets, over-budget spending, and zero-target savings goals", () => {
    const spent = [transaction({ amountMinor: 2500 })];
    expect(calculateBudget({ amountMinor: 0, month: "2026-12" }, []).utilizationPercent).toBe(0);
    expect(calculateBudget({ amountMinor: 0, month: "2026-12" }, spent)).toMatchObject({ usedMinor: 2500, remainingMinor: -2500, utilizationPercent: null });
    expect(calculateBudget({ amountMinor: 2000, month: "2026-12" }, spent)).toMatchObject({ remainingMinor: -500, utilizationPercent: 125 });
    expect(calculateSavingsProgress({ targetMinor: 0, savedMinor: 0 })).toEqual({ savedMinor: 0, remainingMinor: 0, savedPercent: null });
    expect(calculateSavingsProgress({ targetMinor: 1000, savedMinor: 1250 })).toEqual({ savedMinor: 1250, remainingMinor: 0, savedPercent: 125 });
  });
});

describe("local-date recurrence", () => {
  it("clamps monthly dates deterministically and supports leap-year annual dates", () => {
    expect(calculateDueOccurrences(recurring("monthly", "2023-01-31"), "2023-03-31")).toEqual(["2023-01-31", "2023-02-28", "2023-03-31"]);
    expect(calculateDueOccurrences(recurring("monthly", "2024-01-31"), "2024-02-29")).toEqual(["2024-01-31", "2024-02-29"]);
    expect(calculateDueOccurrences(recurring("yearly", "2024-02-29"), "2028-02-29", { maxCatchUpDays: 2000 })).toEqual(["2024-02-29", "2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
  });
  it("calculates daily and weekly dates with bounded catch-up and stable idempotency keys", () => {
    expect(calculateDueOccurrences(recurring("daily", "2026-12-20"), "2026-12-22")).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(calculateDueOccurrences(recurring("weekly", "2026-12-21"), "2027-01-12")).toEqual(["2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]);
    expect(calculateDueOccurrences(recurring("daily", "2020-01-01"), "2026-12-22", { maxOccurrences: 3, maxCatchUpDays: 30 })).toHaveLength(3);
    const templateId = createId(); expect(recurringIdempotencyKey(templateId, "2026-12-22")).toBe(`${templateId}:2026-12-22`);
  });
});

describe("offline CSV import", () => {
  it("parses quoted values, reports row errors, and identifies row/existing duplicates", () => {
    const csv = "date,amount,type,description\n2026-12-01,12.50,expense,\"Coffee, beans\"\n2026-12-01,12.50,expense,\"Coffee, beans\"\nno-date,bad,other,Invalid";
    const existing = [transaction({ date: "2026-12-02", amountMinor: 500, description: "Already here" })];
    const result = parseCsvTransactions(csv, { date: "date", amount: "amount", type: "type", description: "description" }, "USD", existing);
    expect(result.rows[0]?.transaction).toMatchObject({ amountMinor: 1250, description: "Coffee, beans" });
    expect(result.rows[1]?.duplicateOfRow).toBe(2); expect(result.rows[2]?.errors.length).toBeGreaterThan(0);
    const duplicate = parseCsvTransactions("date,amount,type,description\n2026-12-02,5.00,expense,Already here", { date: "date", amount: "amount", type: "type", description: "description" }, "USD", existing);
    expect(duplicate.rows[0]?.duplicateExistingId).toBe(existing[0]?.id);
  });
  it("keeps duplicate-in-file and duplicate-existing matches distinct", () => {
    const existing = [transaction({ id: "existing-transaction", date: "2026-12-01", amountMinor: 1250, description: "Coffee, beans" })];
    const result = parseCsvTransactions(
      'date,amount,type,description\n2026-12-01,12.50,expense,"Coffee, beans"\n2026-12-01,12.50,expense,"Coffee, beans"\n2026-12-02,12.50,expense,"Coffee, beans"\n2026-12-02,12.50,expense,"Coffee, beans"',
      { date: "date", amount: "amount", type: "type", description: "description" },
      "USD",
      existing,
    );
    expect(result.rows.map((row) => ({ duplicateExistingId: row.duplicateExistingId, duplicateOfRow: row.duplicateOfRow }))).toEqual([
      { duplicateExistingId: "existing-transaction", duplicateOfRow: undefined },
      { duplicateExistingId: "existing-transaction", duplicateOfRow: undefined },
      { duplicateExistingId: undefined, duplicateOfRow: undefined },
      { duplicateExistingId: undefined, duplicateOfRow: 4 },
    ]);
    expect(result.rows[2]?.transaction?.description).toBe("Coffee, beans");
  });
  it("uses JPY and KWD precision in CSV amounts and rejects negative amounts", () => {
    const mapping = { date: "date", amount: "amount", type: "type" };
    const jpy = parseCsvTransactions("date,amount,type\n2026-12-01,1234,expense", mapping, "JPY");
    const kwd = parseCsvTransactions("date,amount,type\n2026-12-01,1.234,expense", mapping, "KWD");
    const negative = parseCsvTransactions("date,amount,type\n2026-12-01,-1.00,expense", mapping, "KWD");
    expect(jpy.rows[0]?.transaction?.amountMinor).toBe(1234);
    expect(formatMinor(jpy.rows[0]?.transaction?.amountMinor ?? 0, "JPY")).toContain("1,234");
    expect(kwd.rows[0]?.transaction?.amountMinor).toBe(1234);
    expect(formatMinor(kwd.rows[0]?.transaction?.amountMinor ?? 0, "KWD")).toContain("1.234");
    expect(negative.rows[0]?.errors).toContain("Amount must be zero or greater; select income or expense in the type column.");
  });
  it("validates manual mappings and malformed quoted CSV", () => {
    expect(validateCsvColumnMapping(["date", "amount"], { date: "date", amount: "amount", type: "type" })).toContain("Map a valid type column.");
    const malformed = parseCsvTransactions('date,amount,type\n2026-12-01,2.00,expense\n2026-12-02,3.00,expense,"open', { date: "date", amount: "amount", type: "type" }, "USD");
    expect(malformed.rows[1]?.errors.join(" ")).toContain("Unclosed quoted field");
  });
});
