import { getEmployeeThreadScope } from "@/src/lib/conversation-scope";
import type {
  AnalystTypingMap,
  ConversationTypingState,
} from "@/src/types/definitions";

export const EMPLOYEE_TYPING_TTL_MS = 5_000;

export type AnalystRealtimeEvent =
  | {
      type: "typing";
      state: ConversationTypingState;
    }
  | {
      type: "conversation_updated";
      conversationId: string;
      employeeId: string;
      updatedAt: string;
    };

type AnalystEventListener = (event: AnalystRealtimeEvent) => void;

interface ActiveTypingEntry {
  conversationId: string;
  employeeId: string;
  updatedAt: string;
  timer: ReturnType<typeof setTimeout>;
}

const TYPING_STORE_SYMBOL = Symbol.for("nexo-assist.typing-store");

export class TypingStore {
  private readonly entries = new Map<string, ActiveTypingEntry>();
  private readonly listeners = new Set<AnalystEventListener>();

  private publish(event: AnalystRealtimeEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Ignora falhas isoladas de um assinante SSE já encerrado.
      }
    }
  }

  setEmployeeTyping(
    employeeId: string,
    isTyping: boolean,
    options?: { ttlMs?: number },
  ): ConversationTypingState {
    const { conversationId } = getEmployeeThreadScope(employeeId);
    const nowIso = new Date().toISOString();
    const existing = this.entries.get(employeeId);

    if (!isTyping) {
      if (existing) {
        clearTimeout(existing.timer);
        this.entries.delete(employeeId);
      }

      const state: ConversationTypingState = {
        conversationId,
        employeeId,
        isTyping: false,
        updatedAt: nowIso,
      };

      if (existing) {
        this.publish({ type: "typing", state });
      }

      return state;
    }

    if (existing) {
      clearTimeout(existing.timer);
    }

    const ttlMs = options?.ttlMs ?? EMPLOYEE_TYPING_TTL_MS;
    const timer = setTimeout(() => {
      const current = this.entries.get(employeeId);
      if (!current || current.timer !== timer) return;

      this.entries.delete(employeeId);
      this.publish({
        type: "typing",
        state: {
          conversationId,
          employeeId,
          isTyping: false,
          updatedAt: new Date().toISOString(),
        },
      });
    }, ttlMs);

    if (typeof timer === "object" && timer !== null && "unref" in timer) {
      timer.unref();
    }

    this.entries.set(employeeId, {
      conversationId,
      employeeId,
      updatedAt: nowIso,
      timer,
    });

    const state: ConversationTypingState = {
      conversationId,
      employeeId,
      isTyping: true,
      updatedAt: nowIso,
    };

    if (!existing) {
      this.publish({ type: "typing", state });
    }

    return state;
  }

  notifyConversationUpdated(employeeId: string): void {
    const { conversationId } = getEmployeeThreadScope(employeeId);
    this.publish({
      type: "conversation_updated",
      conversationId,
      employeeId,
      updatedAt: new Date().toISOString(),
    });
  }

  getTypingSnapshot(): AnalystTypingMap {
    const snapshot: AnalystTypingMap = {};

    for (const entry of this.entries.values()) {
      snapshot[entry.conversationId] = {
        conversationId: entry.conversationId,
        employeeId: entry.employeeId,
        isTyping: true,
        updatedAt: entry.updatedAt,
      };
    }

    return snapshot;
  }

  subscribe(listener: AnalystEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

type GlobalTypingStore = typeof globalThis & {
  [TYPING_STORE_SYMBOL]?: TypingStore;
};

export function createTypingStore(): TypingStore {
  return new TypingStore();
}

function getTypingStore(): TypingStore {
  const store = globalThis as GlobalTypingStore;
  if (!store[TYPING_STORE_SYMBOL]) {
    store[TYPING_STORE_SYMBOL] = new TypingStore();
  }
  return store[TYPING_STORE_SYMBOL];
}

export function setEmployeeTyping(
  employeeId: string,
  isTyping: boolean,
  options?: { ttlMs?: number },
): ConversationTypingState {
  return getTypingStore().setEmployeeTyping(employeeId, isTyping, options);
}

export function notifyConversationUpdated(employeeId: string): void {
  getTypingStore().notifyConversationUpdated(employeeId);
}

export function getTypingSnapshot(): AnalystTypingMap {
  return getTypingStore().getTypingSnapshot();
}

export function subscribeAnalystEvents(
  listener: AnalystEventListener,
): () => void {
  return getTypingStore().subscribe(listener);
}
