const RETRYABLE_ERROR_PATTERN = /timeout|timed out|fetch|network|offline|ECONN|abort|not ready/i;

export function isRetryableError(error: unknown): boolean {
  return error instanceof Error && RETRYABLE_ERROR_PATTERN.test(error.message);
}

export async function withTimeout<T>(
  timeoutMs: number | false | undefined,
  run: () => Promise<T>,
): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) {
    return run();
  }

  return await Promise.race([
    run(),
    new Promise<T>((_, reject) => {
      globalThis.setTimeout(
        () => reject(new Error(`AI request timed out after ${timeoutMs}ms.`)),
        timeoutMs,
      );
    }),
  ]);
}
