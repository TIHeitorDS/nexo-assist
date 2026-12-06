import { getCurrentAnalyst } from "@/src/lib/auth";
import { listAnalystConversations } from "@/src/lib/conversations-service";
import { listAllTickets } from "@/src/lib/tickets-service";
import { NextResponse } from "next/server";

export async function GET() {
  const analyst = await getCurrentAnalyst();

  if (!analyst) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const [conversations, tickets] = await Promise.all([
      listAnalystConversations(),
      listAllTickets(),
    ]);

    return NextResponse.json({ conversations, tickets });
  } catch (error) {
    console.error(
      "[api/analyst/conversations GET] Erro ao listar conversas:",
      error,
    );
    return NextResponse.json(
      { error: "Não foi possível carregar as conversas no momento." },
      { status: 500 },
    );
  }
}
