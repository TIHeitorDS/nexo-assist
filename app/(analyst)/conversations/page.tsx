import { ANALYST_CONVERSATIONS } from "@/data/analyst-conversations-data";
import { EMPLOYEES } from "@/data/employees-data";
import { SERVICE_TICKETS } from "@/data/tickets-data";
import { requireCurrentAnalyst } from "@/lib/auth";
import AnalystConversationsWorkspace from "@/ui/analyst-conversations-workspace";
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

  return (
    <AnalystConversationsWorkspace
      analyst={analyst}
      employees={EMPLOYEES}
      tickets={SERVICE_TICKETS}
      initialConversations={ANALYST_CONVERSATIONS}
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
