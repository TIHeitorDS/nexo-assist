import { getCurrentAnalyst } from "@/lib/auth";
import { listAnalystConversations } from "@/lib/conversations-service";
import { listAllTickets } from "@/lib/tickets-service";
import { NextResponse } from "next/server";

export async function GET() {
  const analyst = await getCurrentAnalyst();

  if (!analyst) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const [conversations, tickets] = await Promise.all([
    listAnalystConversations(),
    listAllTickets(),
  ]);

  return NextResponse.json({ conversations, tickets });
}
