import { getCurrentEmployee } from "@/src/lib/auth";
import {
  MAX_SESSION_MESSAGES,
  appendEmployeeMessageWhilePaused,
  countEmployeeSessionMessages,
  getConversationState,
  getEmployeeChatHistory,
  getEmployeeThreadScope,
  isAgentPaused,
  resumeConversationForAgent,
} from "@/src/lib/conversations-service";
import {
  notifyConversationUpdated,
  setEmployeeTyping,
} from "@/src/lib/typing-store";
import { mastra } from "@/src/mastra";
import type { NexoAssistRequestContext } from "@/src/mastra/request-context";
import { handleChatStream } from "@mastra/ai-sdk";
import { RequestContext } from "@mastra/core/request-context";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { NextResponse } from "next/server";

type ChatStreamParams = Parameters<typeof handleChatStream>[0]["params"];

function extractLatestUserText(messages: unknown): string {
  if (!Array.isArray(messages)) return "";

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const candidate = messages[i];
    if (!candidate || typeof candidate !== "object") continue;

    const record = candidate as Record<string, unknown>;
    if (record.role !== "user") continue;

    if (Array.isArray(record.parts)) {
      const texts: string[] = [];
      for (const part of record.parts) {
        if (
          part &&
          typeof part === "object" &&
          "type" in part &&
          (part as Record<string, unknown>).type === "text" &&
          typeof (part as Record<string, unknown>).text === "string"
        ) {
          const trimmed = (
            (part as Record<string, unknown>).text as string
          ).trim();
          if (trimmed) texts.push(trimmed);
        }
      }
      if (texts.length > 0) return texts.join("\n");
    }

    if (typeof record.content === "string" && record.content.trim()) {
      return record.content.trim();
    }
  }

  return "";
}

export async function POST(req: Request) {
  const employee = await getCurrentEmployee();

  if (!employee) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  let body: ChatStreamParams;
  try {
    const raw: unknown = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json(
        { error: "Corpo da requisição inválido." },
        { status: 400 },
      );
    }
    body = raw as ChatStreamParams;
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  try {
    const { requestContext: _clientRequestContext, ...params } = body;
    void _clientRequestContext;

    setEmployeeTyping(employee.id, false);

    const conversationState = await getConversationState(employee.id);
    if (isAgentPaused(conversationState.mode)) {
      const latestUserText = extractLatestUserText(params.messages);
      if (latestUserText) {
        await appendEmployeeMessageWhilePaused({
          employeeId: employee.id,
          text: latestUserText,
        });
        notifyConversationUpdated(employee.id);
      }

      const emptyStream = createUIMessageStream({
        execute: () => {},
      });

      return createUIMessageStreamResponse({
        stream: emptyStream,
        headers: {
          "X-Conversation-Mode": conversationState.mode,
        },
      });
    }

    if (conversationState.mode === "resolved_by_agent") {
      await resumeConversationForAgent(employee.id);
    }

    const isToolResume =
      typeof params.runId === "string" &&
      params.runId.trim().length > 0 &&
      params.resumeData !== undefined;

    if (!isToolResume) {
      const userMessageCount = await countEmployeeSessionMessages(employee.id);

      if (userMessageCount >= MAX_SESSION_MESSAGES) {
        return NextResponse.json(
          {
            error: `Limite de ${MAX_SESSION_MESSAGES} mensagens nesta sessão atingido.`,
            messageCount: userMessageCount,
            maxMessages: MAX_SESSION_MESSAGES,
          },
          { status: 429 },
        );
      }
    }

    const { threadId, resourceId } = getEmployeeThreadScope(employee.id);
    const requestContext = new RequestContext<NexoAssistRequestContext>();
    requestContext.set("employeeId", employee.id);
    requestContext.set("employeeName", employee.name);
    requestContext.set("employeeEmail", employee.email);
    requestContext.set("employeeDepartment", employee.department);
    requestContext.set("employeeOs", employee.os);

    const existingMemory =
      params.memory && typeof params.memory === "object"
        ? (params.memory as Record<string, unknown>)
        : {};

    const stream = await handleChatStream({
      mastra,
      agentId: "nexo-assist",
      version: "v7",
      params: {
        ...params,
        requestContext,
        memory: {
          ...existingMemory,
          thread: threadId,
          resource: resourceId,
        },
      },
    });

    return createUIMessageStreamResponse({ stream });
  } catch (error) {
    console.error("[api/chat POST] Erro ao processar mensagem:", error);
    return NextResponse.json(
      {
        error:
          "Não foi possível processar sua mensagem agora. Tente novamente em instantes.",
      },
      { status: 500 },
    );
  }
}

export async function GET() {
  const employee = await getCurrentEmployee();

  if (!employee) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const history = await getEmployeeChatHistory(employee.id);
    return NextResponse.json(history);
  } catch (error) {
    console.error("[api/chat GET] Erro ao carregar histórico:", error);
    return NextResponse.json(
      {
        error:
          "Não foi possível carregar o histórico da conversa. Tente novamente.",
      },
      { status: 500 },
    );
  }
}
