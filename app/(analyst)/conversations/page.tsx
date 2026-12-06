import { EMPLOYEES } from "@/src/data/employees-data";
import { requireCurrentAnalyst } from "@/src/lib/auth";
import { listAnalystConversations } from "@/src/lib/conversations-service";
import { listAllTickets } from "@/src/lib/tickets-service";
import AnalystConversationsWorkspace from "@/src/ui/analyst-conversations-workspace";
import { Suspense } from "react";

function AnalystConversationsFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-paper">
      <div className="h-5 w-44 animate-pulse rounded bg-desk" />
    </div>
  );
}

async function AnalystConversationsSection() {
  const analyst = await requireCurrentAnalyst();
  const [conversations, tickets] = await Promise.all([
    listAnalystConversations(),
    listAllTickets(),
  ]);

  return (
    <AnalystConversationsWorkspace
      analyst={analyst}
      employees={EMPLOYEES}
      tickets={tickets}
      initialConversations={conversations}
    />
  );
}

export default function AnalystConversationsPage() {
  return (
    <Suspense fallback={<AnalystConversationsFallback />}>
      <AnalystConversationsSection />
    </Suspense>
  );
}
