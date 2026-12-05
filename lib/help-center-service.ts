import { HELP_CENTER_ARTICLES } from "../data/help-center-data";
import type {
  HelpCenterArticle,
  ServiceTicketCategory,
} from "../types/definitions";

/**
 * Camada de acesso aos artigos da central de ajuda.
 * Hoje lê os dados em memória (HELP_CENTER_ARTICLES); em uma futura migração
 * para banco de dados (ex.: LibSQL/Postgres), basta substituir esta função.
 */
export async function getHelpCenterArticles(
  category?: ServiceTicketCategory,
  source: readonly HelpCenterArticle[] = HELP_CENTER_ARTICLES,
): Promise<readonly HelpCenterArticle[]> {
  if (!category) return source;
  return source.filter((article) => article.category === category);
}
