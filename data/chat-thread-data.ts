import type { TicketCardProps } from "@/ui/ticket-card";
import type { TicketSelectorItem } from "@/ui/ticket-selector-card";

export interface AgentOption {
  label: string;
  selected?: boolean;
}

export type AgentBlock =
  | {
      type: "bubble";
      text: string;
      question?: string;
      options?: readonly AgentOption[];
    }
  | {
      type: "ticket-card";
      card: TicketCardProps;
    }
  | {
      type: "ticket-selector";
      items: readonly TicketSelectorItem[];
    };

export type ChatMessage =
  | {
      id: string;
      role: "user";
      text: string;
    }
  | {
      id: string;
      role: "assistant";
      steps: readonly string[];
      blocks: readonly AgentBlock[];
    };

export const CHAT_MESSAGES: readonly ChatMessage[] = [
  {
    id: "new-ticket-user-1",
    role: "user",
    text: "Meu notebook não conecta na VPN desde ontem. Aparece o erro 809.",
  },
  {
    id: "new-ticket-assistant-1",
    role: "assistant",
    steps: ["consultou seus chamados", "buscou na central de ajuda"],
    blocks: [
      {
        type: "bubble",
        text: "Não há chamado aberto sobre VPN, e o artigo do erro 809 vale só para Windows 10 — o seu é Windows 11. Vou abrir um chamado.",
        question: "Quem está sendo afetado?",
        options: [
          { label: "Só eu", selected: true },
          { label: "Minha equipe" },
          { label: "Toda a empresa" },
          { label: "Não sei" },
        ],
      },
    ],
  },
  {
    id: "new-ticket-user-2",
    role: "user",
    text: "Só eu. Tenho reunião com um cliente às 14h e preciso da VPN funcionando.",
  },
  {
    id: "new-ticket-assistant-2",
    role: "assistant",
    steps: [
      "classificou a prioridade",
      "consultou o SLA",
      "montou o rascunho",
    ],
    blocks: [
      {
        type: "bubble",
        text: "Coloquei prioridade alta por causa da reunião — a resposta chega antes das 14h. Confira antes de eu criar:",
      },
      {
        type: "ticket-card",
        card: {
          kind: "Novo chamado",
          code: "Rascunho D-381",
          statusLabel: "Aguardando confirmação",
          statusTone: "warning",
          title: "VPN não conecta no notebook — erro 809",
          description:
            "Desde 20/10 o notebook (Windows 11) não conecta na VPN e mostra o erro 809. Precisa dela para a reunião das 14h.",
          fields: [
            { label: "Categoria", value: "Rede e VPN" },
            {
              label: "Prioridade",
              value: "Alta",
              dotTone: "warning",
              note: "· resposta até 13:43",
            },
            { label: "Afetados", value: "Somente você" },
          ],
          showConfirmationActions: true,
        },
      },
    ],
  },
  {
    id: "lookup-user-1",
    role: "user",
    text: "Qual o status do meu chamado?",
  },
  {
    id: "lookup-assistant-1",
    role: "assistant",
    steps: ["consultou seus chamados"],
    blocks: [
      {
        type: "bubble",
        text: "Você tem 3 chamados abertos. Sobre qual deles quer saber?",
      },
      {
        type: "ticket-selector",
        items: [
          {
            code: "INC-20311",
            title: "Notebook lento após atualização",
            statusLabel: "Aguardando analista",
            statusTone: "warning",
            date: "16 out",
            selected: true,
          },
          {
            code: "INC-20298",
            title: "Acesso à pasta Financeiro no SharePoint",
            statusLabel: "Em andamento",
            statusTone: "primary",
            date: "14 out",
          },
          {
            code: "REQ-10442",
            title: "Segundo monitor para home office",
            statusLabel: "Aprovado",
            statusTone: "success",
            date: "09 out",
          },
        ],
      },
    ],
  },
  {
    id: "lookup-user-2",
    role: "user",
    text: "INC-20311 · Notebook lento após atualização",
  },
  {
    id: "lookup-assistant-2",
    role: "assistant",
    steps: ["consultou o INC-20311", "calculou o prazo"],
    blocks: [
      {
        type: "ticket-card",
        card: {
          kind: "Chamado",
          code: "INC-20311",
          statusLabel: "Aguardando analista",
          statusTone: "warning",
          title: "Notebook lento após atualização do Windows",
          description:
            "Lentidão geral desde a atualização de 15/10. Reiniciar e rodar o diagnóstico da central não resolveu.",
          fields: [
            { label: "Categoria", value: "Hardware › Notebook" },
            { label: "Prioridade", value: "Média", dotTone: "neutral" },
            { label: "Aberto em", value: "16 out, 14:20" },
            {
              label: "Última atualização",
              value: "há 5 dias",
              valueTone: "warning",
              note: "· prazo vencido",
            },
          ],
        },
      },
      {
        type: "bubble",
        text: "Está sem atualização há 5 dias, acima do prazo de 3 dias úteis para prioridade média. Quer que eu chame um analista?",
        options: [
          { label: "Falar com um analista" },
          { label: "Adicionar informação" },
          { label: "Não, obrigado" },
        ],
      },
    ],
  },
];
