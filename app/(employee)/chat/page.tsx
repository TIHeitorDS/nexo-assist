import ChatComposer from "@/ui/chat-composer";
import ChatMessageThread from "@/ui/chat-message-thread";
import EmployeeTopBar from "@/ui/employee-top-bar";

export default function EmployeeChatPage() {
  return (
    <>
      <EmployeeTopBar
        currentLabel="Atendimento"
        statusSlot={
          <div className="inline-flex items-center gap-1.75 rounded-full bg-success-soft px-2.5 py-1.25">
            <span
              aria-hidden="true"
              className="size-1.75 shrink-0 rounded-full bg-success"
            />
            <span className="text-[12.5px] font-semibold text-success-text">
              Assistente online
            </span>
          </div>
        }
      />

      <main className="flex min-h-0 flex-1 flex-col">
        <ChatMessageThread />
        <ChatComposer />
      </main>
    </>
  );
}
