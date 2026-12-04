import { ANALYST_CONVERSATIONS } from "@/data/analyst-conversations-data";
import { CURRENT_ANALYST, EMPLOYEES } from "@/data/employees-data";
import { SERVICE_TICKETS } from "@/data/tickets-data";
import AnalystConversationsWorkspace from "@/ui/analyst-conversations-workspace";

export default function AnalystConversationsPage() {
  return (
    <AnalystConversationsWorkspace
      analyst={CURRENT_ANALYST}
      employees={EMPLOYEES}
      tickets={SERVICE_TICKETS}
      initialConversations={ANALYST_CONVERSATIONS}
    />
  );
}
