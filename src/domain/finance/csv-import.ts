import { dateOnlySchema } from "@/domain/schemas";
import type { Transaction, FinanceTransactionType } from "@/domain/finance/schemas";
import { parseMajorToMinor } from "@/domain/finance/money";

export interface CsvColumnMapping { date: string; amount: string; type: string; description?: string; category?: string }
export interface CsvTransactionDraft { date: string; amountMinor: number; type: FinanceTransactionType; description?: string; categoryName?: string }
export interface CsvImportRow { rowNumber: number; values: string[]; transaction?: CsvTransactionDraft; errors: string[]; duplicateOfRow?: number; duplicateExistingId?: string }
export interface CsvImportResult { headers: string[]; rows: CsvImportRow[]; mappingErrors: string[]; fileErrors: string[] }
interface RawRecord { rowNumber: number; values: string[]; error?: string }

function readRecords(csv: string): RawRecord[] {
  const input = csv.replace(/\r\n?/g, "\n"); const records: RawRecord[] = [];
  let fields: string[] = []; let field = ""; let quoted = false; let afterQuote = false; let malformed = false; let rowNumber = 1; let physicalLine = 1; let sawContent = false;
  const push = () => { fields.push(field.trim()); if (sawContent || fields.some(Boolean)) records.push({ rowNumber, values: fields, ...(malformed || quoted ? { error: quoted ? "Unclosed quoted field." : "Unexpected character after quoted field." } : {}) }); fields = []; field = ""; quoted = false; afterQuote = false; malformed = false; sawContent = false; rowNumber = physicalLine + 1; };
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index] ?? "";
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') { field += '"'; index += 1; }
        else { quoted = false; afterQuote = true; }
      } else { field += char; if (char === "\n") physicalLine += 1; }
      sawContent = true; continue;
    }
    if (char === "\n") { push(); physicalLine += 1; continue; }
    if (afterQuote) {
      if (char === ",") { fields.push(field.trim()); field = ""; afterQuote = false; sawContent = true; continue; }
      if (char === " " || char === "\t") continue;
      malformed = true; field += char; afterQuote = false; sawContent = true; continue;
    }
    if (char === ",") { fields.push(field.trim()); field = ""; sawContent = true; continue; }
    if (char === '"' && field.length === 0) { quoted = true; sawContent = true; continue; }
    field += char; sawContent = true;
  }
  if (quoted) records.push({ rowNumber, values: [...fields, field.trim()], error: "Unclosed quoted field at end of file." });
  else if (sawContent || field || fields.length) push();
  return records;
}

export function validateCsvColumnMapping(headers: readonly string[], mapping: CsvColumnMapping): string[] {
  const errors: string[] = [];
  for (const key of ["date", "amount", "type"] as const) if (!mapping[key] || !headers.includes(mapping[key])) errors.push(`Map a valid ${key} column.`);
  for (const key of ["description", "category"] as const) if (mapping[key] && !headers.includes(mapping[key])) errors.push(`Mapped ${key} column was not found.`);
  const required = [mapping.date, mapping.amount, mapping.type].filter(Boolean);
  if (new Set(required).size !== required.length) errors.push("Date, amount, and type must use separate columns.");
  return errors;
}

function duplicateKey(transaction: Pick<CsvTransactionDraft, "date" | "type" | "amountMinor" | "description">): string {
  return `${transaction.date}|${transaction.type}|${transaction.amountMinor}|${(transaction.description ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase()}`;
}

export function parseCsvTransactions(csv: string, mapping: CsvColumnMapping, currency: string, existing: readonly Transaction[] = []): CsvImportResult {
  const raw = readRecords(csv); const headerRecord = raw.shift();
  if (!headerRecord) return { headers: [], rows: [], mappingErrors: [], fileErrors: ["CSV file is empty."] };
  const headers = headerRecord.values.map((header) => header.replace(/^\uFEFF/, "").trim());
  const mappingErrors = validateCsvColumnMapping(headers, mapping); const fileErrors = headerRecord.error ? [`Row ${headerRecord.rowNumber}: ${headerRecord.error}`] : [];
  const indexes = { date: headers.indexOf(mapping.date), amount: headers.indexOf(mapping.amount), type: headers.indexOf(mapping.type), description: mapping.description ? headers.indexOf(mapping.description) : -1, category: mapping.category ? headers.indexOf(mapping.category) : -1 };
  const knownDuplicates = new Map<string, string>();
  for (const transaction of existing) if (!transaction.archivedAt) knownDuplicates.set(duplicateKey(transaction), transaction.id);
  const importedKeys = new Map<string, number>();
  const rows: CsvImportRow[] = raw.map((record) => {
    const errors: string[] = []; if (record.error) errors.push(record.error);
    if (record.values.length !== headers.length) errors.push(`Expected ${headers.length} columns but found ${record.values.length}.`);
    if (mappingErrors.length) errors.push(...mappingErrors);
    if (errors.length) return { rowNumber: record.rowNumber, values: record.values, errors };
    const valueAt = (index: number) => record.values[index] ?? "";
    let date = ""; let amountMinor = 0; let type: FinanceTransactionType = "expense";
    try { date = dateOnlySchema.parse(valueAt(indexes.date)); } catch { errors.push("Date must be a valid YYYY-MM-DD calendar date."); }
    try { amountMinor = parseMajorToMinor(valueAt(indexes.amount), currency); if (amountMinor < 0) errors.push("Amount must be zero or greater; select income or expense in the type column."); } catch (cause) { errors.push(cause instanceof Error ? cause.message : "Invalid amount."); }
    const rawType = valueAt(indexes.type).trim().toLocaleLowerCase();
    if (rawType !== "income" && rawType !== "expense") errors.push("Type must be income or expense."); else type = rawType;
    const description = indexes.description < 0 ? "" : valueAt(indexes.description);
    const categoryName = indexes.category < 0 ? "" : valueAt(indexes.category);
    if (errors.length) return { rowNumber: record.rowNumber, values: record.values, errors };
    const draft: CsvTransactionDraft = { date, amountMinor, type, ...(description ? { description } : {}), ...(categoryName ? { categoryName } : {}) };
    const key = duplicateKey(draft); const duplicateExistingId = knownDuplicates.get(key); const duplicateOfRow = importedKeys.get(key);
    if (duplicateExistingId || duplicateOfRow !== undefined) return { rowNumber: record.rowNumber, values: record.values, errors: [], ...(duplicateExistingId ? { duplicateExistingId } : { duplicateOfRow }) };
    importedKeys.set(key, record.rowNumber);
    return { rowNumber: record.rowNumber, values: record.values, transaction: draft, errors: [] };
  });
  return { headers, rows, mappingErrors, fileErrors };
}
