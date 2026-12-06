import type { NexoUIMessage } from "@/src/types/chat";

export default function ChatUserMessage({
  message,
}: {
  message: NexoUIMessage;
}) {
  return (
    <div className="flex w-full justify-end">
      {message.parts.map((part, index) => {
        if (part.type !== "text") return null;

        return (
          <div
            key={`${message.id}-${index}`}
            className="w-fit max-w-130 whitespace-pre-wrap rounded-xl rounded-br-sm bg-ink px-4 py-2.75 text-[14.5px] leading-[1.45] text-white"
          >
            {part.text}
          </div>
        );
      })}
    </div>
  );
}
