export interface ValidationIssueLike {
  path: readonly (string | number)[];
  message: string;
}

/**
 * Converts Zod validation issues into a flat field-error dictionary keyed by the
 * first path segment (falling back to `'form'` for root-level issues), keeping the
 * first error message recorded for each field.
 */
export function fieldErrorsFromZod(
  issues: readonly ValidationIssueLike[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
