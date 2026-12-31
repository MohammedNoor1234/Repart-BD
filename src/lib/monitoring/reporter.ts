/**
 * Lightweight structured error-reporting boundary.
 * Emits sanitized JSON logs to stdout/stderr without leaking secrets or PII.
 * External APM integration (e.g. Sentry) stays explicitly disabled until configured.
 */
export interface ErrorReportContext {
  scope: string;
  digest?: string;
  userId?: string | null;
  extra?: Record<string, string | number | boolean | null>;
}

export function reportServerError(error: unknown, context: ErrorReportContext): void {
  const errObj = error instanceof Error ? error : null;
  const payload = {
    level: 'error',
    ts: new Date().toISOString(),
    scope: context.scope,
    digest: context.digest ?? null,
    name: errObj?.name ?? 'UnknownError',
    message: (errObj?.message ?? String(error)).slice(0, 300),
    hasUser: Boolean(context.userId),
    extra: context.extra ?? {},
    externalSinkConfigured: Boolean(process.env.ERROR_MONITORING_WEBHOOK_URL),
  };
  console.error(JSON.stringify(payload));
}
