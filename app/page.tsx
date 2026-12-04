import SignInForm from "@/ui/signin-form";
import type { ReactNode } from "react";

type StatusTone = "warning" | "success";
type BubbleRole = "user" | "assistant";

interface StatItem {
  value: string;
  label: string;
  statusTone?: StatusTone;
}

const STATS: StatItem[] = [
  { value: "8 s", label: "primeira resposta, em média" },
  { value: "72 %", label: "resolvidos sem fila" },
  { value: "6", label: "primeira resposta, em média", statusTone: "success" },
];

const STATUS_TONE_CLASSES: Record<StatusTone, string> = {
  warning: "bg-warning",
  success: "bg-success",
};

const BUBBLE_ROLE_CLASSES: Record<BubbleRole, string> = {
  user: "bg-paper text-black w-fit max-w-[90%] sm:max-w-[85%] rounded-br-sm py-2 px-3 sm:py-2.25 sm:px-3.5 ml-auto",
  assistant:
    "bg-white/8 text-white w-full max-w-95 rounded-tl-sm px-3 py-3 sm:px-3.5 sm:py-3.5",
};

function StatusDot({
  tone,
  size = "md",
}: {
  tone: StatusTone;
  size?: "sm" | "md";
}) {
  const sizeClass = size === "sm" ? "size-1.75" : "size-2";
  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} shrink-0 rounded-full ${STATUS_TONE_CLASSES[tone]}`}
    />
  );
}

function ChatBubble({
  role,
  children,
}: {
  role: BubbleRole;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-xl text-sm sm:text-base leading-[150%] ${BUBBLE_ROLE_CLASSES[role]}`}
    >
      {children}
    </div>
  );
}

function NexoBrand() {
  return (
    <header className="flex items-center gap-2.5">
      <svg
        viewBox="0 0 24.388 20.639"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-[24.388px] h-[20.639px] shrink-0 overflow-visible"
      >
        <path
          d="M21.763 .245l-3.374 1.687c-.623 .308-.973 .903-.973 1.631v6.293l-11.193-9.429c-.623-.469-1.372-.553-2.03-.245l-3.185 1.631c-.651 .322-1.008 .924-1.008 1.673v15.218c0 1.477 1.526 2.289 2.716 1.785l3.073-1.617c.693-.322 1.057-.952 1.057-1.722v-7.7l11.732 10.591c.602 .546 1.421 .679 2.086 .364l2.786-1.505c.602-.315 .938-.931 .938-1.68v-15.288c0-1.463-1.505-2.275-2.625-1.687z"
          fill="currentColor"
        />
      </svg>

      <span className="font-bold text-base sm:text-[17px]">Nexo Assist</span>
    </header>
  );
}

export default function Home() {
  return (
    <main className="min-h-dvh grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
      <section className="bg-ink text-white px-5 py-7 sm:px-10 sm:py-10 lg:px-10 xl:px-16 xl:pt-10 xl:pb-12 flex flex-col justify-between gap-10 sm:gap-12 *:w-full *:max-w-2xl *:mx-auto">
        <NexoBrand />

        <div className="flex flex-col gap-6 sm:gap-8 lg:gap-9">
          <div className="space-y-3.5 sm:space-y-4 lg:space-y-5">
            <p className="font-medium text-white/55 text-xs sm:text-[13.5px]">
              Service desk de TI da Nexo
            </p>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] xl:text-[54px] leading-[1.06] xl:leading-[104%]">
              Seu Problema de TI, resolvido em uma conversa
            </h1>

            <p className="text-white/65 text-sm sm:text-base leading-[155%] max-w-prose">
              Descreva o que está acontecendo. O assistente consulta seus
              chamados, busca na central de ajuda e chama um analista quando
              precisa.
            </p>
          </div>

          <div className="bg-white/4 border border-white/8 rounded-xl p-3.5 sm:p-4.5 space-y-3">
            <ChatBubble role="user">
              Meu notebook não conecta na VPN. Erro 809.
            </ChatBubble>

            <div className="flex flex-col gap-2">
              <div className="text-xs sm:text-sm text-white/45 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="font-semibold text-white">Nexo Assist</span>
                <span>consultou seus chamados · criou um chamado</span>
              </div>

              <ChatBubble role="assistant">
                <p>
                  Pronto: abri o chamado com prioridade alta. Um analista fala
                  com você em até 4 h úteis.
                </p>
              </ChatBubble>

              <div className="bg-paper rounded-xl inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-[12.5px] w-fit max-w-full py-1.75 px-3">
                <StatusDot tone="warning" size="sm" />
                <span className="text-ink font-semibold">INC-20517</span>
                <span className="text-ink-3">
                  Rede e VPN · Alta · em até 4 h
                </span>
              </div>
            </div>
          </div>
        </div>

        <dl className="border-t border-white/10 pt-5 sm:pt-6 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          {STATS.map(({ value, label, statusTone }) => (
            <div
              key={`${value}-${label}`}
              className="flex flex-col gap-1 sm:gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:py-0 sm:px-5 lg:px-4 xl:px-6 sm:first:pl-0 sm:last:pr-0"
            >
              <dd className="font-serif text-2xl sm:text-3xl lg:text-[34px] leading-none flex items-center gap-2">
                {value}
                {statusTone && <StatusDot tone={statusTone} />}
              </dd>
              <dt className="text-xs sm:text-[13.5px] text-white/55 leading-snug">
                {label}
              </dt>
            </div>
          ))}
        </dl>
      </section>

      <section className="px-5 py-8 sm:px-10 sm:py-10 lg:px-8 xl:px-14 flex flex-col justify-between gap-8 sm:gap-10">
        <div className="w-full text-end">
          <p className="text-ink-3 text-[13.5px]">
            Problema para entrar?{" "}
            <span className="text-primary-text font-semibold">
              Ligue no ramal 4000
            </span>
          </p>
        </div>

        <div className="w-full max-w-95 mx-auto space-y-6 sm:space-y-7">
          <div className="space-y-2">
            <h2 className="text-ink font-serif text-3xl sm:text-4xl xl:text-[40px] leading-[110%]">
              Entrar
            </h2>

            <p className="text-ink-3 text-sm sm:text-[15.5px]">
              Use seu e-mail corporativo e a senha da rede Nexo.
            </p>
          </div>

          <SignInForm />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-ink-3 text-[12.5px]">
          <span>© 2026 Nexo · Service desk de TI</span>

          <span>Privacidade e uso de dados</span>
        </div>
      </section>
    </main>
  );
}
