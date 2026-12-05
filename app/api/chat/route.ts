import { getCurrentEmployee } from "@/lib/auth";
import { mastra } from "@/src/mastra";
import type { NexoAssistRequestContext } from "@/src/mastra/request-context";
import { handleChatStream } from "@mastra/ai-sdk";
import { toAISdkMessages } from "@mastra/ai-sdk/ui";
import { RequestContext } from "@mastra/core/request-context";
import { createUIMessageStreamResponse } from "ai";
import { NextResponse } from "next/server";

function getEmployeeMemoryScope(employeeId: string) {
  return {
    threadId: `nexo-assist-chat-${employeeId}`,
    resourceId: employeeId,
  };
}

export async function POST(req: Request) {
  const employee = await getCurrentEmployee();

  if (!employee) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = await req.json();
  const { requestContext: _clientRequestContext, ...params } = body ?? {};
  void _clientRequestContext;

  const { threadId, resourceId } = getEmployeeMemoryScope(employee.id);
  const requestContext = new RequestContext<NexoAssistRequestContext>();
  requestContext.set("employeeId", employee.id);
  requestContext.set("employeeName", employee.name);
  requestContext.set("employeeEmail", employee.email);
  requestContext.set("employeeDepartment", employee.department);
  requestContext.set("employeeOs", employee.os);

  const stream = await handleChatStream({
    mastra,
    agentId: "nexo-assist",
    version: "v7",
    params: {
      ...params,
      requestContext,
      memory: {
        ...params.memory,
        thread: threadId,
        resource: resourceId,
      },
    },
  });

  return createUIMessageStreamResponse({ stream });
}

export async function GET() {
  const employee = await getCurrentEmployee();

  if (!employee) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { threadId, resourceId } = getEmployeeMemoryScope(employee.id);
  const memory = await mastra.getAgentById("nexo-assist").getMemory();
  let response = null;

  try {
    response = await memory?.recall({
      threadId,
      resourceId,
    });
  } catch {
    console.log("No previous messages found.");
  }

  const uiMessages = toAISdkMessages(response?.messages || [], {
    version: "v7",
  });

  return NextResponse.json(uiMessages);
}
