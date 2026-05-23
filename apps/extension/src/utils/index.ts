export function noop(): void {
  return undefined;
}

export function dedupe<T>(items: readonly T[]): T[] {
  return Array.from(new Set(items));
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function uniqueBy<T, TValue>(items: T[], getValue: (item: T) => TValue): T[] {
  const seen = new Set<TValue>();
  return items.filter((item) => {
    const value = getValue(item);
    if (seen.has(value)) {
      return false;
    }

    seen.add(value);
    return true;
  });
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
}
