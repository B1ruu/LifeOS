const ZERO_DECIMAL_CURRENCIES = new Set(["BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "UYI", "VND", "VUV", "XAF", "XOF", "XPF"]);
const THREE_DECIMAL_CURRENCIES = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);

export function currencyExponent(currency: string): number {
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Currency must be an uppercase ISO 4217 code.");
  if (ZERO_DECIMAL_CURRENCIES.has(currency)) return 0;
  if (THREE_DECIMAL_CURRENCIES.has(currency)) return 3;
  return 2;
}

export function assertSafeMinorUnits(amountMinor: number): number {
  if (!Number.isSafeInteger(amountMinor)) throw new Error("Amount must be a safe integer in minor units.");
  return amountMinor;
}

export function addMinorUnits(...amounts: readonly number[]): number {
  let total = 0;
  for (const amount of amounts) {
    assertSafeMinorUnits(amount); total += amount;
    if (!Number.isSafeInteger(total)) throw new Error("Minor-unit total exceeds the safe integer range.");
  }
  return total;
}

export function parseMajorToMinor(value: string, currency: string): number {
  const exponent = currencyExponent(currency);
  const text = value.trim();
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new Error("Enter a valid decimal amount.");
  const sign = match[1] === "-" ? -1n : 1n;
  const whole = match[2] ?? "0";
  const fraction = match[3] ?? "";
  if (fraction.length > exponent && /[^0]/.test(fraction.slice(exponent))) throw new Error(`This currency supports at most ${exponent} decimal places.`);
  const normalizedFraction = fraction.slice(0, exponent).padEnd(exponent, "0");
  const scale = 10n ** BigInt(exponent);
  const minor = sign * (BigInt(whole) * scale + BigInt(normalizedFraction || "0"));
  if (minor > BigInt(Number.MAX_SAFE_INTEGER) || minor < BigInt(Number.MIN_SAFE_INTEGER)) throw new Error("Amount exceeds the safe integer range.");
  return Number(minor);
}

export function formatMinor(amountMinor: number, currency: string, locale = "en-US"): string {
  assertSafeMinorUnits(amountMinor);
  const exponent = currencyExponent(currency); const scale = 10n ** BigInt(exponent);
  const absolute = BigInt(Math.abs(amountMinor)); const whole = absolute / scale; const remainder = absolute % scale;
  const groupedWhole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(whole);
  const fraction = exponent ? remainder.toString().padStart(exponent, "0") : "";
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: exponent, maximumFractionDigits: exponent });
  let insertedNumber = false;
  return formatter.formatToParts(amountMinor < 0 ? -1 : 1).map((part) => {
    if (part.type === "integer") {
      if (insertedNumber) return "";
      insertedNumber = true;
      return groupedWhole;
    }
    if (part.type === "group") return "";
    if (part.type === "fraction") return fraction;
    return part.value;
  }).join("");
}
