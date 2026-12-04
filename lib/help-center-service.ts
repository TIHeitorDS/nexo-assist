import { HELP_CENTER_ARTICLES } from "../data/help-center-data";
import type {
  HelpCenterArticle,
  ServiceTicketCategory,
} from "../types/definitions";

export type HelpCenterSearchConfidence = "high" | "medium" | "low" | "none";

export interface HelpCenterArticleMatch
  extends Omit<HelpCenterArticle, "tags"> {
  tags: string[];
  relevanceScore: number;
  matchedTerms: string[];
}

export interface HelpCenterSearchParams {
  query: string;
  category?: ServiceTicketCategory;
  limit?: number;
}

export interface HelpCenterSearchResult {
  found: boolean;
  query: string;
  appliedCategory: ServiceTicketCategory | null;
  confidence: HelpCenterSearchConfidence;
  totalMatches: number;
  articles: HelpCenterArticleMatch[];
  guidance: string;
}

const DEFAULT_LIMIT = 3;
const MAX_LIMIT = 5;
const MIN_RELEVANCE_SCORE = 4;

const STOP_WORDS = new Set([
  "a",
  "ao",
  "aos",
  "as",
  "com",
  "como",
  "da",
  "das",
  "de",
  "do",
  "dos",
  "e",
  "em",
  "esta",
  "estao",
  "estou",
  "eu",
  "faz",
  "fazer",
  "foi",
  "fui",
  "ja",
  "me",
  "meu",
  "meus",
  "minha",
  "minhas",
  "na",
  "nao",
  "nas",
  "no",
  "nos",
  "o",
  "os",
  "ou",
  "para",
  "pelo",
  "pela",
  "por",
  "preciso",
  "qual",
  "quais",
  "que",
  "quero",
  "se",
  "sem",
  "sobre",
  "ta",
  "tem",
  "tenho",
  "to",
  "um",
  "uma",
  "uns",
  "umas",
]);

const IT_SYNONYM_MAP: Readonly<Record<string, readonly string[]>> = {
  wifi: ["wi-fi", "nexo-corp", "rede"],
  "wi-fi": ["wifi", "nexo-corp", "rede"],
  wireless: ["wi-fi", "rede"],
  email: ["e-mail", "outlook"],
  "e-mail": ["email", "outlook"],
  correio: ["e-mail", "outlook"],
  laptop: ["notebook"],
  computador: ["notebook"],
  pc: ["notebook"],
  maquina: ["notebook"],
  travando: ["lento", "notebook"],
  lentidao: ["lento", "notebook"],
  devagar: ["lento", "notebook"],
  resetar: ["senha", "acesso"],
  redefinir: ["senha", "acesso"],
  esqueci: ["senha", "login"],
  desbloquear: ["senha", "acesso"],
  alterar: ["senha"],
  trocar: ["senha"],
  expediente: ["horario", "atendimento"],
  funciona: ["horario", "atendimento"],
  funcionamento: ["horario", "atendimento"],
  aberto: ["horario", "atendimento"],
  suporte: ["service", "desk", "atendimento"],
  plantao: ["horario", "critico"],
  teclado: ["perifericos", "monitor", "equipamento"],
  headset: ["perifericos", "equipamento"],
  mouse: ["perifericos", "equipamento"],
  fone: ["perifericos", "equipamento"],
  tela: ["monitor", "perifericos"],
  smartphone: ["celular", "outlook"],
  iphone: ["celular", "outlook"],
  android: ["celular", "outlook"],
  mfa: ["authenticator", "outlook"],
  ferias: ["rh", "escopo"],
  holerite: ["rh", "escopo"],
  folha: ["rh", "escopo"],
  beneficio: ["rh", "escopo"],
  beneficios: ["rh", "escopo"],
  salario: ["rh", "financeiro", "escopo"],
  reembolso: ["financeiro", "escopo"],
  reembolsos: ["financeiro", "escopo"],
  pagamento: ["financeiro", "escopo"],
  predial: ["facilities", "escopo"],
  limpeza: ["facilities", "escopo"],
  ar: ["facilities"],
  convidado: ["visitante", "voucher", "wi-fi"],
  visitantes: ["visitante", "voucher", "wi-fi"],
};

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitWords(normalizedText: string): string[] {
  if (!normalizedText) return [];
  return normalizedText
    .split(/[\s]+/)
    .map((word) => word.replace(/^-+|-+$/g, ""))
    .filter((word) => word.length > 0);
}

function tokenizeQuery(query: string): string[] {
  const normalized = normalizeText(query);
  const words = splitWords(normalized);
  const tokens: string[] = [];

  for (const word of words) {
    if (word.length < 2 || STOP_WORDS.has(word)) continue;
    tokens.push(word);
  }

  return Array.from(new Set(tokens));
}

function expandSynonyms(tokens: readonly string[]): string[] {
  const expanded = new Set<string>();

  for (const token of tokens) {
    const synonyms = IT_SYNONYM_MAP[token];
    if (!synonyms) continue;
    for (const synonym of synonyms) {
      if (!tokens.includes(synonym)) {
        expanded.add(synonym);
      }
    }
  }

  return Array.from(expanded);
}

function hasTermInWords(term: string, words: readonly string[]): boolean {
  if (term.length <= 3) {
    return words.some((word) => word === term);
  }

  const stem = term.length >= 6 ? term.slice(0, term.length - 1) : term;
  return words.some(
    (word) =>
      word === term ||
      word.startsWith(term) ||
      (term.length >= 5 && term.startsWith(word) && word.length >= 4) ||
      (stem.length >= 5 && word.startsWith(stem)),
  );
}

function hasPhrase(normalizedHaystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(^|[\\s-])${escaped}($|[\\s-])`, "i");
  return pattern.test(normalizedHaystack);
}

function resolveConfidence(topScore: number): HelpCenterSearchConfidence {
  if (topScore >= 12) return "high";
  if (topScore >= 7) return "medium";
  if (topScore >= MIN_RELEVANCE_SCORE) return "low";
  return "none";
}

function buildGuidance(
  found: boolean,
  confidence: HelpCenterSearchConfidence,
  appliedCategory: ServiceTicketCategory | null,
): string {
  if (!found) {
    if (appliedCategory) {
      return `Nenhum artigo encontrado na central de ajuda para a categoria "${appliedCategory}". Tente repetir a busca sem o filtro de categoria ou siga para consulta/abertura de chamado.`;
    }
    return "Nenhum artigo relevante encontrado na central de ajuda para esta consulta. Não invente procedimentos; verifique os chamados do funcionário, peça mais detalhes ou inicie a triagem para abertura de chamado ou transferência.";
  }

  if (confidence === "low") {
    return "Correspondência parcial encontrada na central de ajuda (confiança baixa). Confirme se o artigo realmente se aplica ao caso e às condições do funcionário antes de considerar a dúvida resolvida.";
  }

  return "Artigo(s) relevante(s) encontrado(s) na central de ajuda. Leia atentamente o conteúdo e eventuais exceções ou pré-requisitos (como sistema operacional ou aprovação do gestor) antes de responder.";
}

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

/**
 * Função pura de busca léxica ranqueada com normalização, pesos por campo
 * e expansão controlada de sinônimos de TI.
 */
export function rankHelpCenterArticles(
  params: HelpCenterSearchParams,
  articles: readonly HelpCenterArticle[],
): HelpCenterSearchResult {
  const cleanedQuery = params.query.trim();
  const appliedCategory = params.category ?? null;
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, Math.trunc(params.limit ?? DEFAULT_LIMIT)),
  );

  const normalizedQuery = normalizeText(cleanedQuery);
  const directTokens = tokenizeQuery(cleanedQuery);

  if (!normalizedQuery || directTokens.length === 0) {
    return {
      found: false,
      query: cleanedQuery,
      appliedCategory,
      confidence: "none",
      totalMatches: 0,
      articles: [],
      guidance: buildGuidance(false, "none", appliedCategory),
    };
  }

  const synonymTokens = expandSynonyms(directTokens);
  const scoredMatches: HelpCenterArticleMatch[] = [];

  for (const article of articles) {
    let score = 0;
    const matchedTerms = new Set<string>();

    const normalizedId = normalizeText(article.id);
    const normalizedSlug = normalizeText(article.slug);
    const normalizedTitle = normalizeText(article.title);
    const normalizedCategory = normalizeText(article.category);
    const normalizedContent = normalizeText(article.content);
    const normalizedTags = article.tags.map(normalizeText);

    const titleWords = splitWords(normalizedTitle);
    const categoryWords = splitWords(normalizedCategory);
    const contentWords = splitWords(normalizedContent);
    const tagWords = normalizedTags.flatMap(splitWords);

    if (
      normalizedQuery === normalizedId ||
      normalizedQuery === normalizedSlug
    ) {
      score += 20;
      matchedTerms.add(article.id);
    }

    if (
      normalizedTitle.length > 0 &&
      hasPhrase(normalizedQuery, normalizedTitle)
    ) {
      score += 10;
      matchedTerms.add(article.title);
    }

    for (const tag of normalizedTags) {
      if (tag.length >= 2 && hasPhrase(normalizedQuery, tag)) {
        score += tag.includes(" ") ? 8 : 5;
        matchedTerms.add(tag);
      }
    }

    for (const token of directTokens) {
      let tokenMatched = false;

      if (hasTermInWords(token, tagWords)) {
        score += 4;
        tokenMatched = true;
      }
      if (hasTermInWords(token, titleWords)) {
        score += 3;
        tokenMatched = true;
      }
      if (hasTermInWords(token, categoryWords)) {
        score += 2;
        tokenMatched = true;
      }
      if (hasTermInWords(token, contentWords)) {
        score += 1;
        tokenMatched = true;
      }

      if (tokenMatched) {
        matchedTerms.add(token);
      }
    }

    for (const synonym of synonymTokens) {
      let synonymMatched = false;

      if (hasTermInWords(synonym, tagWords)) {
        score += 3;
        synonymMatched = true;
      }
      if (hasTermInWords(synonym, titleWords)) {
        score += 2;
        synonymMatched = true;
      }
      if (hasTermInWords(synonym, contentWords)) {
        score += 1;
        synonymMatched = true;
      }

      if (synonymMatched) {
        matchedTerms.add(synonym);
      }
    }

    if (score >= MIN_RELEVANCE_SCORE) {
      scoredMatches.push({
        ...article,
        tags: [...article.tags],
        relevanceScore: score,
        matchedTerms: Array.from(matchedTerms),
      });
    }
  }

  scoredMatches.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) {
      return b.relevanceScore - a.relevanceScore;
    }
    return b.matchedTerms.length - a.matchedTerms.length;
  });

  const limitedArticles = scoredMatches.slice(0, limit);
  const topScore = limitedArticles[0]?.relevanceScore ?? 0;
  const confidence = resolveConfidence(topScore);
  const found = limitedArticles.length > 0;

  return {
    found,
    query: cleanedQuery,
    appliedCategory,
    confidence,
    totalMatches: scoredMatches.length,
    articles: limitedArticles,
    guidance: buildGuidance(found, confidence, appliedCategory),
  };
}

export async function searchHelpCenter(
  params: HelpCenterSearchParams,
  source: readonly HelpCenterArticle[] = HELP_CENTER_ARTICLES,
): Promise<HelpCenterSearchResult> {
  const articles = await getHelpCenterArticles(params.category, source);
  return rankHelpCenterArticles(params, articles);
}
