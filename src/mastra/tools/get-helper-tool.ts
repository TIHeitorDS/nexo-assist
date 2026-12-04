import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { searchHelpCenter } from "../../../lib/help-center-service";

const HELP_CENTER_CATEGORIES = [
  "Acesso",
  "Rede e VPN",
  "Hardware",
  "Software",
  "E-mail",
  "Outros",
] as const;

const helpCenterCategorySchema = z.enum(HELP_CENTER_CATEGORIES);

const helpCenterArticleMatchSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  category: helpCenterCategorySchema,
  content: z.string(),
  tags: z.array(z.string()),
  updatedAt: z.string(),
  relevanceScore: z.number(),
  matchedTerms: z.array(z.string()),
});

export const getHelperTool = createTool({
  id: "search-help-center",
  title: "Consultar Central de Ajuda",
  description:
    "Busca artigos na central de ajuda de TI da Nexo para responder dúvidas, erros conhecidos (como VPN erro 809, notebook lento, Outlook no celular, troca de senha, Wi-Fi corporativo), horários do service desk, políticas de solicitação (SAP, periféricos) e redirecionamento de assuntos fora de escopo de TI (RH, financeiro, facilities). Use ANTES de abrir um chamado para verificar se o caso pode ser resolvido no chat ou possui condições específicas (por exemplo, restrições por sistema operacional). Não use para consultar o status de chamados específicos do funcionário.",
  inputSchema: z.object({
    query: z
      .string()
      .trim()
      .min(1)
      .describe(
        "Pergunta, sintoma, código de erro ou palavras-chave em português para buscar na central de ajuda (ex.: 'VPN erro 809', 'horário do service desk', 'acesso ao SAP').",
      ),
    category: helpCenterCategorySchema
      .optional()
      .describe(
        "Categoria oficial do service desk para refinar a busca. Omita quando não tiver certeza da categoria.",
      ),
    limit: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .describe(
        "Número máximo de artigos mais relevantes a retornar (padrão: 3, máximo: 5).",
      ),
  }),
  outputSchema: z.object({
    found: z.boolean(),
    query: z.string(),
    appliedCategory: helpCenterCategorySchema.nullable(),
    confidence: z.enum(["high", "medium", "low", "none"]),
    totalMatches: z.number().int().nonnegative(),
    articles: z.array(helpCenterArticleMatchSchema),
    guidance: z.string(),
  }),
  mcp: {
    annotations: {
      title: "Consultar Central de Ajuda",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  execute: async ({ query, category, limit }, context) => {
    const result = await searchHelpCenter({
      query,
      category,
      limit: limit ?? 3,
    });

    context?.observe?.log?.("info", "help_center_search_executed", {
      query: result.query,
      appliedCategory: result.appliedCategory,
      confidence: result.confidence,
      totalMatches: result.totalMatches,
      articleIds: result.articles.map((article) => article.id),
    });

    return result;
  },
});
