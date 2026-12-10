import type { Lang } from '../domain/languages';

export interface AiUsage {
  model: string;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export interface AiResult<T> {
  value: T;
  usage: AiUsage;
}

export interface OpenQuestion {
  question: string;
  lang: Lang;
  assistantName: string;
  businessName: string;
  /** Únicas fontes permitidas: respostas aprovadas já renderizadas no idioma do cliente. */
  approvedAnswers: string[];
}

export interface AiClient {
  readonly available: boolean;
  /** Traduz cada texto para `to`. Devolve `null` se o modelo não respondeu de forma utilizável. */
  translate(texts: string[], to: Lang): Promise<AiResult<string[]> | null>;
  /** Resposta curta só com base nas respostas aprovadas; `null` quando elas não cobrem a pergunta. */
  answer(input: OpenQuestion): Promise<AiResult<string> | null>;
}

export const NO_ANSWER = 'NO_ANSWER';
