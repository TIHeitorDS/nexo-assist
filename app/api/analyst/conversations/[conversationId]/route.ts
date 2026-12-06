import { getCurrentAnalyst } from "@/src/lib/auth";
import {
  assumeConversation,
  finishConversation,
  resolveEmployeeIdFromConversationId,
  returnConversationToAgent,
  sendAnalystMessage,
} from "@/src/lib/conversations-service";
import { listAllTickets } from "@/src/lib/tickets-service";
import { NextResponse } from "next/server";
import { z } from "zod";

const analystActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assume"),
  }),
  z.object({
    action: z.literal("return_to_agent"),
  }),
  z.object({
    action: z.literal("finish"),
  }),
  z.object({
    action: z.literal("send_message"),
    text: z
      .string()
      .trim()
      .min(1, "Informe uma mensagem para enviar.")
      .max(2000, "A mensagem deve ter no máximo 2000 caracteres."),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  const analyst = await getCurrentAnalyst();

  if (!analyst) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { conversationId } = await context.params;
  const employeeId = resolveEmployeeIdFromConversationId(conversationId);

  if (!employeeId) {
    return NextResponse.json(
      { error: "Conversa não encontrada." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  const parsed = analystActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Ação inválida para a conversa.",
      },
      { status: 400 },
    );
  }

  try {
    if (parsed.data.action === "assume") {
      const [conversation, tickets] = await Promise.all([
        assumeConversation({ employeeId, analyst }),
        listAllTickets(),
      ]);
      return NextResponse.json({ conversation, tickets });
    }

    if (parsed.data.action === "return_to_agent") {
      const [conversation, tickets] = await Promise.all([
        returnConversationToAgent({ employeeId, analyst }),
        listAllTickets(),
      ]);
      return NextResponse.json({ conversation, tickets });
    }

    if (parsed.data.action === "finish") {
      const [conversation, tickets] = await Promise.all([
        finishConversation({ employeeId, analyst }),
        listAllTickets(),
      ]);
      return NextResponse.json({ conversation, tickets });
    }

    const sent = await sendAnalystMessage({
      employeeId,
      analyst,
      text: parsed.data.text,
    });

    if (!sent.ok) {
      return NextResponse.json({ error: sent.error }, { status: 409 });
    }

    const tickets = await listAllTickets();
    return NextResponse.json({ conversation: sent.conversation, tickets });
  } catch (error) {
    console.error(
      "[api/analyst/conversations/[conversationId] POST] Erro na ação:",
      error,
    );
    return NextResponse.json(
      { error: "Não foi possível concluir a ação na conversa. Tente novamente." },
      { status: 500 },
    );
  }
}
