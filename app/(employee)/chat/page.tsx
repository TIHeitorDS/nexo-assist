import { requireCurrentEmployee } from "@/src/lib/auth";
import EmployeeChatWorkspace from "@/src/ui/employee-chat-workspace";
import EmployeeTopBar from "@/src/ui/employee-top-bar";
import { Suspense } from "react";

function EmployeeChatFallback() {
  return (
    <>
      <EmployeeTopBar currentLabel="Atendimento" />
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <div className="h-5 w-40 animate-pulse rounded bg-desk" />
      </main>
    </>
  );
}

async function EmployeeChatSection() {
  const employee = await requireCurrentEmployee();
  return <EmployeeChatWorkspace key={employee.id} />;
}

export default function EmployeeChatPage() {
  return (
    <Suspense fallback={<EmployeeChatFallback />}>
      <EmployeeChatSection />
    </Suspense>
  );
}
