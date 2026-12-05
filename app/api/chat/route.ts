import { getCurrentEmployee } from "@/lib/auth";
import { mastra } from "@/src/mastra";
import { handleChatStream } from "@mastra/ai-sdk";
import { toAISdkMessages } from "@mastra/ai-sdk/ui";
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

  const params = await req.json();
  const { threadId, resourceId } = getEmployeeMemoryScope(employee.id);

  const stream = await handleChatStream({
    mastra,
    agentId: "nexo-assist",
    version: "v7",
    params: {
      ...params,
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
