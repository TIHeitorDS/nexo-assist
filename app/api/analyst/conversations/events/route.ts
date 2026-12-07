import { getCurrentAnalyst } from "@/src/lib/auth";
import {
  getTypingSnapshot,
  subscribeAnalystEvents,
  type AnalystRealtimeEvent,
} from "@/src/lib/typing-store";
import { NextResponse } from "next/server";

const HEARTBEAT_INTERVAL_MS = 20_000;
const encoder = new TextEncoder();

function formatSseEvent(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(req: Request) {
  const analyst = await getCurrentAnalyst();

  if (!analyst) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let unsubscribe: (() => void) | null = null;
      let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

      const closeStream = () => {
        if (closed) return;
        closed = true;

        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }

        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }

        req.signal.removeEventListener("abort", closeStream);

        try {
          controller.close();
        } catch {
          // Stream já foi fechado pelo cliente.
        }
      };

      cleanup = closeStream;

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closeStream();
        }
      };

      safeEnqueue(formatSseEvent("snapshot", getTypingSnapshot()));

      unsubscribe = subscribeAnalystEvents((event: AnalystRealtimeEvent) => {
        if (event.type === "typing") {
          safeEnqueue(formatSseEvent("typing", event.state));
          return;
        }

        safeEnqueue(
          formatSseEvent("conversation_updated", {
            conversationId: event.conversationId,
            employeeId: event.employeeId,
            updatedAt: event.updatedAt,
          }),
        );
      });

      heartbeatTimer = setInterval(() => {
        safeEnqueue(encoder.encode(": ping\n\n"));
      }, HEARTBEAT_INTERVAL_MS);

      if (
        typeof heartbeatTimer === "object" &&
        heartbeatTimer !== null &&
        "unref" in heartbeatTimer
      ) {
        heartbeatTimer.unref();
      }

      if (req.signal.aborted) {
        closeStream();
        return;
      }

      req.signal.addEventListener("abort", closeStream);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
