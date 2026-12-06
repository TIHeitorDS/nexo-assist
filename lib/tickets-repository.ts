import { SERVICE_TICKETS } from "@/data/tickets-data";
import type { ServiceTicket, ServiceTicketType } from "@/types/definitions";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";

const POOL_SYMBOL = Symbol.for("nexo-assist.tickets-mysql-pool");
const INIT_SYMBOL = Symbol.for("nexo-assist.tickets-mysql-init");
const TABLE_NAME = "nexo_service_tickets";

interface TicketPayloadRow extends RowDataPacket {
  payload: string | ServiceTicket;
}

interface CountRow extends RowDataPacket {
  total: number;
}

interface CodeRow extends RowDataPacket {
  code: string;
}

type GlobalMysqlStore = typeof globalThis & {
  [POOL_SYMBOL]?: Pool;
  [INIT_SYMBOL]?: Promise<void>;
};

function requireEnv(name: "MYSQL_HOST" | "MYSQL_USER" | "MYSQL_DATABASE"): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Configuração MySQL obrigatória ausente: defina ${name} no arquivo .env.`,
    );
  }
  return value;
}

function getPool(): Pool {
  const store = globalThis as GlobalMysqlStore;
  if (store[POOL_SYMBOL]) return store[POOL_SYMBOL];

  const host = requireEnv("MYSQL_HOST");
  const user = requireEnv("MYSQL_USER");
  const database = requireEnv("MYSQL_DATABASE");
  const port = Number(process.env.MYSQL_PORT ?? 3306);

  store[POOL_SYMBOL] = mysql.createPool({
    host,
    port: Number.isFinite(port) ? port : 3306,
    user,
    password: process.env.MYSQL_PASSWORD,
    database,
    ssl: {
      rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === "true",
    },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  return store[POOL_SYMBOL];
}

function toMysqlDate(iso: string): Date {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function parseTicketPayload(raw: string | ServiceTicket): ServiceTicket {
  const parsed =
    typeof raw === "string" ? (JSON.parse(raw) as ServiceTicket) : raw;

  return {
    ...parsed,
    updates: Array.isArray(parsed.updates)
      ? parsed.updates.map((update) => ({ ...update }))
      : [],
  };
}

async function initializeTableAndSeed(): Promise<void> {
  const pool = getPool();

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS ${TABLE_NAME} (
      code VARCHAR(32) PRIMARY KEY,
      employee_id VARCHAR(64) NOT NULL,
      payload JSON NOT NULL,
      created_at DATETIME(3) NOT NULL,
      updated_at DATETIME(3) NOT NULL,
      INDEX idx_nexo_tickets_employee_id (employee_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  const [countRows] = await pool.query<CountRow[]>(
    `SELECT COUNT(*) AS total FROM ${TABLE_NAME}`,
  );
  if (Number(countRows[0]?.total ?? 0) > 0) return;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const ticket of SERVICE_TICKETS) {
      await conn.execute(
        `INSERT IGNORE INTO ${TABLE_NAME} (code, employee_id, payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          ticket.code,
          ticket.employeeId,
          JSON.stringify(ticket),
          toMysqlDate(ticket.createdAt),
          toMysqlDate(ticket.updatedAt),
        ],
      );
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function ensureReady(): Promise<Pool> {
  const pool = getPool();
  const store = globalThis as GlobalMysqlStore;

  if (!store[INIT_SYMBOL]) {
    store[INIT_SYMBOL] = initializeTableAndSeed().catch((error) => {
      delete store[INIT_SYMBOL];
      throw error;
    });
  }

  await store[INIT_SYMBOL];
  return pool;
}

export async function findTicketsByEmployeeId(
  employeeId: string,
): Promise<ServiceTicket[]> {
  const pool = await ensureReady();
  const [rows] = await pool.query<TicketPayloadRow[]>(
    `SELECT payload FROM ${TABLE_NAME} WHERE employee_id = ? ORDER BY created_at DESC`,
    [employeeId],
  );
  return rows.map((row) => parseTicketPayload(row.payload));
}

export async function findTicketByEmployeeAndCode(
  employeeId: string,
  code: string,
): Promise<ServiceTicket | null> {
  const pool = await ensureReady();
  const [rows] = await pool.query<TicketPayloadRow[]>(
    `SELECT payload FROM ${TABLE_NAME} WHERE employee_id = ? AND UPPER(code) = ? LIMIT 1`,
    [employeeId, code.toUpperCase()],
  );
  return rows[0] ? parseTicketPayload(rows[0].payload) : null;
}

export async function findAllStoredTickets(): Promise<ServiceTicket[]> {
  const pool = await ensureReady();
  const [rows] = await pool.query<TicketPayloadRow[]>(
    `SELECT payload FROM ${TABLE_NAME} ORDER BY updated_at DESC`,
  );
  return rows.map((row) => parseTicketPayload(row.payload));
}

export async function getNextStoredTicketCode(
  type: ServiceTicketType,
): Promise<`${ServiceTicketType}-${number}`> {
  const pool = await ensureReady();
  const fallbackBase = type === "INC" ? 20000 : 10000;
  const prefix = `${type}-`;

  const [rows] = await pool.query<CodeRow[]>(
    `SELECT code FROM ${TABLE_NAME} WHERE code LIKE ?`,
    [`${prefix}%`],
  );

  let maxNumber = fallbackBase;
  for (const row of rows) {
    const parsed = Number.parseInt(row.code.slice(prefix.length), 10);
    if (!Number.isNaN(parsed) && parsed > maxNumber) {
      maxNumber = parsed;
    }
  }

  return `${type}-${maxNumber + 1}`;
}

export async function insertStoredTicket(ticket: ServiceTicket): Promise<void> {
  const pool = await ensureReady();
  await pool.execute(
    `INSERT INTO ${TABLE_NAME} (code, employee_id, payload, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [
      ticket.code,
      ticket.employeeId,
      JSON.stringify(ticket),
      toMysqlDate(ticket.createdAt),
      toMysqlDate(ticket.updatedAt),
    ],
  );
}

export async function updateStoredTicket(ticket: ServiceTicket): Promise<void> {
  const pool = await ensureReady();
  await pool.execute(
    `UPDATE ${TABLE_NAME}
     SET payload = ?, updated_at = ?
     WHERE code = ? AND employee_id = ?`,
    [
      JSON.stringify(ticket),
      toMysqlDate(ticket.updatedAt),
      ticket.code,
      ticket.employeeId,
    ],
  );
}
