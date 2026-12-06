export interface LegacyResilienceMetadata {
  attempts: number;
  recoveredFromOutage: boolean;
  totalLatencyMs: number;
}

export interface LegacyGatewayOptions {
  maxAttempts?: number;
  backoffMs?: readonly number[];
  failureRate?: number;
  minDelayMs?: number;
  maxDelayMs?: number;
}

const TRANSIENT_DB_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "08001", // PostgreSQL sqlclient_unable_to_establish_sqlconnection
  "08003", // PostgreSQL connection_does_not_exist
  "08006", // PostgreSQL connection_failure
  "40P01", // PostgreSQL deadlock_detected
  "57P01", // PostgreSQL admin_shutdown
  "57P02", // PostgreSQL crash_shutdown
  "57P03", // PostgreSQL cannot_connect_now
]);

export class LegacyTicketServiceUnavailableError extends Error {
  readonly code = "LEGACY_TICKET_SERVICE_UNAVAILABLE" as const;
  readonly operation: string;
  readonly attempts: number;

  constructor(operation: string, attempts: number, cause?: unknown) {
    super(
      `O sistema legado de chamados ficou temporariamente indisponível ao executar "${operation}" após ${attempts} tentativas.`,
      cause ? { cause } : undefined,
    );
    this.name = "LegacyTicketServiceUnavailableError";
    this.operation = operation;
    this.attempts = attempts;
  }
}

export function isLegacyTicketServiceUnavailableError(
  error: unknown,
): error is LegacyTicketServiceUnavailableError {
  return error instanceof LegacyTicketServiceUnavailableError;
}

function parseNumberEnv(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw?.trim()) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function isTransientError(error: unknown): boolean {
  if (error instanceof LegacyTicketServiceUnavailableError) return true;
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && TRANSIENT_DB_CODES.has(code);
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeDelayMs(minMs: number, maxMs: number): number {
  if (maxMs <= minMs) return minMs;
  return Math.round(minMs + Math.random() * (maxMs - minMs));
}

/**
 * Simula a instabilidade intermitente do sistema legado de chamados e aplica
 * retry automático com backoff exponencial antes de devolver erro controlado.
 */
export async function executeWithLegacyResilience<T>(
  operation: string,
  fn: () => Promise<T>,
  options: LegacyGatewayOptions = {},
): Promise<{ data: T; resilience: LegacyResilienceMetadata }> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const backoffMs = options.backoffMs ?? [500, 1000];
  const failureRate =
    options.failureRate ??
    parseNumberEnv(process.env.LEGACY_TICKETS_FAILURE_RATE, 0.15, 0, 1);
  const minDelayMs =
    options.minDelayMs ??
    parseNumberEnv(process.env.LEGACY_TICKETS_MIN_DELAY_MS, 80, 0, 5000);
  const maxDelayMs =
    options.maxDelayMs ??
    parseNumberEnv(process.env.LEGACY_TICKETS_MAX_DELAY_MS, 240, minDelayMs, 5000);

  const startedAt = Date.now();
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await sleep(computeDelayMs(minDelayMs, maxDelayMs));

      if (failureRate > 0 && Math.random() < failureRate) {
        throw new LegacyTicketServiceUnavailableError(operation, attempt);
      }

      const data = await fn();
      return {
        data,
        resilience: {
          attempts: attempt,
          recoveredFromOutage: attempt > 1,
          totalLatencyMs: Date.now() - startedAt,
        },
      };
    } catch (error) {
      lastError = error;
      if (!isTransientError(error)) {
        throw error;
      }

      if (attempt < maxAttempts) {
        const waitMs = backoffMs[attempt - 1] ?? backoffMs[backoffMs.length - 1] ?? 1000;
        await sleep(waitMs);
      }
    }
  }

  throw new LegacyTicketServiceUnavailableError(operation, maxAttempts, lastError);
}
