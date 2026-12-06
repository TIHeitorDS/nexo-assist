import { ANALYST_CONVERSATIONS } from "@/src/data/analyst-conversations-data";
import { findAnalystById } from "@/src/data/employees-data";
import { SERVICE_TICKETS } from "@/src/data/tickets-data";
import type {
  ConversationHandoffState,
  HistoricalConversation,
} from "@/src/types/definitions";
import { Pool } from "pg";

const POOL_SYMBOL = Symbol.for("nexo-assist.pg-pool");
const INIT_SYMBOL = Symbol.for("nexo-assist.pg-init");

export const TICKETS_TABLE = "nexo_tickets";
export const CONVERSATION_STATES_TABLE = "nexo_conversation_states";

type GlobalPgStore = typeof globalThis & {
  [POOL_SYMBOL]?: Pool;
  [INIT_SYMBOL]?: Promise<void>;
};

function buildInitialConversationState(
  record: HistoricalConversation,
): ConversationHandoffState {
  const analyst = record.assignedAnalystId
    ? findAnalystById(record.assignedAnalystId)
    : undefined;

  return {
    employeeId: record.employeeId,
    threadId: `nexo-assist-chat-${record.employeeId}`,
    mode: record.mode,
    ticketCode: record.ticketCode ?? null,
    assignedAnalystId: analyst?.id ?? record.assignedAnalystId ?? null,
    assignedAnalystName: analyst?.name ?? null,
    assignedTeam: analyst?.team ?? null,
    handoffReason: record.handoffReason ?? null,
    handoffSummary: record.handoffSummary ?? null,
    agentConfidence:
      typeof record.agentConfidence === "number"
        ? record.agentConfidence
        : null,
    slaDeadlineLabel: record.slaDeadlineLabel ?? null,
    expectedResponseLabel: record.expectedResponseLabel ?? null,
    handoffAt: record.handoffAt ?? null,
    assumedAt: record.assumedAt ?? null,
    unreadCount: record.unreadCount,
    updatedAt: record.updatedAt,
  };
}

/**
 * Retorna o único pg.Pool da aplicação, compartilhado entre o Mastra
 * (PostgresStore) e as tabelas de domínio (chamados e estado das conversas).
 */
export function getPgPool(): Pool {
  const store = globalThis as GlobalPgStore;
  if (store[POOL_SYMBOL]) return store[POOL_SYMBOL];

  store[POOL_SYMBOL] = new Pool({
    connectionString: process.env.DATABASE_URL?.trim() || undefined,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

  return store[POOL_SYMBOL];
}

async function initializeTablesAndSeed(pool: Pool): Promise<void> {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error(
      "Configuração PostgreSQL obrigatória ausente: defina DATABASE_URL no arquivo .env.",
    );
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${TICKETS_TABLE} (
      code TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      payload JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_nexo_tickets_employee_id
      ON ${TICKETS_TABLE} (employee_id);

    CREATE TABLE IF NOT EXISTS ${CONVERSATION_STATES_TABLE} (
      employee_id TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );
  `);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ticketsCount = await client.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM ${TICKETS_TABLE}`,
    );
    if (Number(ticketsCount.rows[0]?.total ?? 0) === 0) {
      for (const ticket of SERVICE_TICKETS) {
        await client.query(
          `INSERT INTO ${TICKETS_TABLE} (code, employee_id, payload, created_at, updated_at)
           VALUES ($1, $2, $3::jsonb, $4::timestamptz, $5::timestamptz)
           ON CONFLICT (code) DO NOTHING`,
          [
            ticket.code,
            ticket.employeeId,
            JSON.stringify(ticket),
            ticket.createdAt,
            ticket.updatedAt,
          ],
        );
      }
    }

    const statesCount = await client.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM ${CONVERSATION_STATES_TABLE}`,
    );
    if (Number(statesCount.rows[0]?.total ?? 0) === 0) {
      for (const conversation of ANALYST_CONVERSATIONS) {
        const state = buildInitialConversationState(conversation);
        await client.query(
          `INSERT INTO ${CONVERSATION_STATES_TABLE} (employee_id, payload, updated_at)
           VALUES ($1, $2::jsonb, $3::timestamptz)
           ON CONFLICT (employee_id) DO NOTHING`,
          [state.employeeId, JSON.stringify(state), state.updatedAt],
        );
      }
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Garante que as tabelas e o seed inicial existam e retorna o Pool pronto para uso.
 */
export async function getDb(): Promise<Pool> {
  const pool = getPgPool();
  const store = globalThis as GlobalPgStore;

  if (!store[INIT_SYMBOL]) {
    store[INIT_SYMBOL] = initializeTablesAndSeed(pool).catch((error) => {
      delete store[INIT_SYMBOL];
      throw error;
    });
  }

  await store[INIT_SYMBOL];
  return pool;
}
