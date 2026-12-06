import { TICKETS_TABLE, getDb } from "@/lib/db";
import type { ServiceTicket, ServiceTicketType } from "@/types/definitions";

interface TicketPayloadRow {
  payload: string | ServiceTicket;
}

interface CodeRow {
  code: string;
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

export async function findTicketsByEmployeeId(
  employeeId: string,
): Promise<ServiceTicket[]> {
  const db = await getDb();
  const { rows } = await db.query<TicketPayloadRow>(
    `SELECT payload FROM ${TICKETS_TABLE} WHERE employee_id = $1 ORDER BY created_at DESC`,
    [employeeId],
  );
  return rows.map((row) => parseTicketPayload(row.payload));
}

export async function findTicketByEmployeeAndCode(
  employeeId: string,
  code: string,
): Promise<ServiceTicket | null> {
  const db = await getDb();
  const { rows } = await db.query<TicketPayloadRow>(
    `SELECT payload FROM ${TICKETS_TABLE} WHERE employee_id = $1 AND UPPER(code) = $2 LIMIT 1`,
    [employeeId, code.toUpperCase()],
  );
  return rows[0] ? parseTicketPayload(rows[0].payload) : null;
}

export async function findAllStoredTickets(): Promise<ServiceTicket[]> {
  const db = await getDb();
  const { rows } = await db.query<TicketPayloadRow>(
    `SELECT payload FROM ${TICKETS_TABLE} ORDER BY updated_at DESC`,
  );
  return rows.map((row) => parseTicketPayload(row.payload));
}

export async function getNextStoredTicketCode(
  type: ServiceTicketType,
): Promise<`${ServiceTicketType}-${number}`> {
  const db = await getDb();
  const fallbackBase = type === "INC" ? 20000 : 10000;
  const prefix = `${type}-`;

  const { rows } = await db.query<CodeRow>(
    `SELECT code FROM ${TICKETS_TABLE} WHERE code LIKE $1`,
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
  const db = await getDb();
  await db.query(
    `INSERT INTO ${TICKETS_TABLE} (code, employee_id, payload, created_at, updated_at)
     VALUES ($1, $2, $3::jsonb, $4::timestamptz, $5::timestamptz)`,
    [
      ticket.code,
      ticket.employeeId,
      JSON.stringify(ticket),
      ticket.createdAt,
      ticket.updatedAt,
    ],
  );
}

export async function updateStoredTicket(ticket: ServiceTicket): Promise<void> {
  const db = await getDb();
  await db.query(
    `UPDATE ${TICKETS_TABLE}
     SET payload = $1::jsonb, updated_at = $2::timestamptz
     WHERE code = $3 AND employee_id = $4`,
    [
      JSON.stringify(ticket),
      ticket.updatedAt,
      ticket.code,
      ticket.employeeId,
    ],
  );
}
