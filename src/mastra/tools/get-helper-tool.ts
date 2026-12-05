import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { getHelpCenterArticles } from "../../../lib/help-center-service";

const HELP_CENTER_CATEGORIES = [
  "Acesso",
  "Rede e VPN",
  "Hardware",
  "Software",
  "E-mail",
  "Outros",
] as const;

const helpCenterCategorySchema = z.enum(HELP_CENTER_CATEGORIES);

const helpCenterArticleSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  category: helpCenterCategorySchema,
  content: z.string(),
  tags: z.array(z.string()),
  updatedAt: z.string(),
});

export const getHelperTool = createTool({
  id: "get-help-center",
  title: "Consultar Central de Ajuda",
  description:
    "Retorna os artigos da central de ajuda de TI da Nexo (todos por padrão, ou filtrados por categoria) para que você leia e identifique diretamente o conteúdo aplicável a dúvidas, erros conhecidos (como VPN erro 809, notebook lento, Outlook no celular, troca de senha, Wi-Fi corporativo), horários do service desk, políticas de solicitação (SAP, periféricos) e redirecionamento de assuntos fora de escopo de TI (RH, financeiro, facilities). Use ANTES de abrir um chamado para verificar se o caso pode ser resolvido no chat ou possui condições específicas (por exemplo, restrições por sistema operacional). Não use para consultar o status de chamados específicos do funcionário.",
  inputSchema: z.object({
    category: helpCenterCategorySchema
      .optional()
      .describe(
        "Categoria oficial do service desk para filtrar os artigos. Omita quando não tiver certeza da categoria para receber todos os artigos da central de ajuda.",
      ),
  }),
  outputSchema: z.object({
    appliedCategory: helpCenterCategorySchema.nullable(),
    totalArticles: z.number().int().nonnegative(),
    articles: z.array(helpCenterArticleSchema),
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
  execute: async ({ category }, context) => {
    const articles = await getHelpCenterArticles(category);
    const serializedArticles = articles.map((article) => ({
      ...article,
      tags: [...article.tags],
    }));

    context?.observe?.log?.("info", "help_center_articles_loaded", {
      appliedCategory: category ?? null,
      totalArticles: serializedArticles.length,
      articleIds: serializedArticles.map((article) => article.id),
    });

    return {
      appliedCategory: category ?? null,
      totalArticles: serializedArticles.length,
      articles: serializedArticles,
    };
  },
});
