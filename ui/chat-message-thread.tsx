import {
  CHAT_MESSAGES,
  type AgentBlock,
  type ChatMessage,
} from "@/data/chat-thread-data";
import TicketCard from "@/ui/ticket-card";
import TicketSelectorCard from "@/ui/ticket-selector-card";
import { Check } from "lucide-react";

function AgentStatusLine({ steps }: { steps: readonly string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
      <span className="font-semibold text-ink">Nexo Assist</span>
      {steps.map((step) => (
        <span
          key={step}
          className="inline-flex items-center gap-1.25 text-ink-3"
        >
          <Check aria-hidden="true" className="size-3 shrink-0" />
          <span>{step}</span>
        </span>
      ))}
    </div>
  );
}

function renderAgentBlock(block: AgentBlock, key: string) {
  switch (block.type) {
    case "bubble":
      return (
        <div
          key={key}
          className="flex w-full max-w-150 flex-col gap-3 rounded-xl rounded-tl-sm border border-rule bg-paper px-4 py-3"
        >
          <p className="text-[14.5px] leading-normal text-ink">{block.text}</p>

          {block.question && (
            <p className="text-[14.5px] font-semibold text-ink">
              {block.question}
            </p>
          )}

          {block.options && block.options.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {block.options.map(({ label, selected = false }) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={selected}
                  className={`inline-flex cursor-pointer items-center rounded-lg border px-3 py-1.75 text-[13.5px] font-medium transition-colors ${
                    selected
                      ? "border-primary bg-primary-soft text-primary-text"
                      : "border-rule bg-paper text-ink hover:bg-desk"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      );

    case "ticket-card":
      return <TicketCard key={key} {...block.card} />;

    case "ticket-selector":
      return <TicketSelectorCard key={key} items={block.items} />;
  }
}

interface ChatMessageThreadProps {
  messages?: readonly ChatMessage[];
}

export default function ChatMessageThread({
  messages = CHAT_MESSAGES,
}: ChatMessageThreadProps) {
  return (
    <section
      aria-label="Histórico da conversa"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-7 pb-4 lg:px-10"
    >
      <div className="mx-auto mt-auto flex w-full max-w-202 flex-col gap-5">
        {messages.map((message) => {
          if (message.role === "user") {
            return (
              <div key={message.id} className="flex w-full justify-end">
                <div className="w-fit max-w-130 rounded-xl rounded-br-sm bg-ink px-4 py-2.75 text-[14.5px] leading-[1.45] text-white">
                  {message.text}
                </div>
              </div>
            );
          }

          return (
            <div key={message.id} className="flex w-full flex-col gap-1.5">
              <AgentStatusLine steps={message.steps} />
              {message.blocks.map((block, index) =>
                renderAgentBlock(block, `${message.id}-block-${index}`),
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
