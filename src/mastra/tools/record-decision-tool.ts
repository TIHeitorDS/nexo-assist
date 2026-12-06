import {
  AGENT_DECISION_INTENTS,
  normalizeDecisionRecord,
} from "@/src/lib/agent-decisions";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";

const decisionIntentSchema = z.enum(AGENT_DECISION_INTENTS);
const confidenceLevelSchema = z.enum(["high", "medium", "low"]);

export const recordDecisionTool = createTool({
  id: "record-decision",
  title: "Registrar Decisão do Agente",
  description:
    "Registra de forma estruturada e transparente a decisão tomada nesta resposta (o que entendeu do pedido do funcionário, que ação escolheu, grau de segurança entre 0 e 1, justificativa e regras do service desk / artigos considerados). Deve ser chamada em toda resposta após coletar o contexto necessário, sem mencionar esta ferramenta no texto ao funcionário.",
  inputSchema: z.object({
    intent: decisionIntentSchema.describe(
      "Intenção principal identificada para este turno do atendimento.",
    ),
    understood: z
      .string()
      .trim()
      .min(5, "Resuma o que entendeu do pedido do funcionário.")
      .max(400, "O resumo do entendimento deve ter no máximo 400 caracteres.")
      .describe(
        "Resumo curto e claro (1 a 2 frases) do que o agente entendeu da mensagem do funcionário.",
      ),
    actionTaken: z
      .string()
      .trim()
      .min(5, "Descreva a ação tomada ou proposta.")
      .max(400, "A descrição da ação deve ter no máximo 400 caracteres.")
      .describe(
        "O que o agente decidiu fazer nesta resposta (ex.: responder com artigo da central, pedir informação faltante, montar rascunho de chamado, transferir para analista).",
      ),
    confidence: z
      .number()
      .min(0, "A confiança deve estar entre 0 e 1.")
      .max(1, "A confiança deve estar entre 0 e 1.")
      .describe(
        "Grau de segurança do agente nesta decisão entre 0 e 1 (ex.: 0.94 para artigo exato ou regra clara; 0.72 quando ainda falta detalhe; abaixo de 0.60 para baixa confiança que exige transferência).",
      ),
    rationale: z
      .string()
      .trim()
      .min(10, "Explique o motivo da decisão.")
      .max(600, "A justificativa deve ter no máximo 600 caracteres.")
      .describe(
        "Por que essa decisão foi escolhida (regras do service desk aplicadas, impacto/urgência, exceções de SO na central de ajuda, checagem de duplicidade ou motivo da transferência).",
      ),
    rulesApplied: z
      .array(z.string().trim().min(2).max(140))
      .max(6)
      .optional()
      .describe(
        "Lista curta de regras do service desk ou artigos da central considerados (ex.: ['Política de SLA · Prioridade Alta (compromisso hoje)', 'Central de ajuda · kb-001 (Windows 11 exige chamado)']).",
      ),
  }),
  outputSchema: z.object({
    intent: decisionIntentSchema,
    intentLabel: z.string(),
    understood: z.string(),
    actionTaken: z.string(),
    confidence: z.number().min(0).max(1),
    confidencePercent: z.number().int().min(0).max(100),
    confidenceLevel: confidenceLevelSchema,
    rationale: z.string(),
    rulesApplied: z.array(z.string()),
    recordedAt: z.string(),
  }),
  mcp: {
    annotations: {
      title: "Registrar Decisão do Agente",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  execute: async (input, context) => {
    const record = normalizeDecisionRecord({
      ...input,
      recordedAt: new Date().toISOString(),
    });

    context?.observe?.log?.("info", "agent_decision_recorded", {
      intent: record.intent,
      confidence: record.confidence,
      confidenceLevel: record.confidenceLevel,
      rulesCount: record.rulesApplied.length,
    });

    return record;
  },
});
