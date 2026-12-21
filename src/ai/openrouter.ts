import { z } from 'zod';
import type { Config } from '../config';
import { LANGUAGE_NAMES, type Lang } from '../domain/languages';
import { NO_ANSWER, type AiClient, type AiResult, type AiUsage, type OpenQuestion } from './types';

const TIMEOUT_MS = 20_000;
const RETRIES = 2;
const MAX_TOKENS_ANSWER = 220;

const completion = z.object({
  model: z.string().optional(),
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).optional(),
});

type Message = { role: 'system' | 'user'; content: string };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Cliente OpenRouter (API compatível com OpenAI): modelo configurável, fallback, timeout e retry em 429/5xx. */
export function createOpenRouterClient(config: Config): AiClient {
  const { apiKey, model, fallbackModel, baseUrl, usdPerMillionIn, usdPerMillionOut } = config.ai;

  async function call(messages: Message[], maxTokens: number): Promise<AiResult<string> | null> {
    for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
          'x-openrouter-title': 'Jovara',
        },
        body: JSON.stringify({
          model,
          models: [model, fallbackModel],
          messages,
          max_tokens: maxTokens,
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => null);
      if (response?.ok) return parse(await response.json().catch(() => null));
      const transient = !response || response.status === 429 || response.status >= 500;
      if (!transient) return null;
      await pause(300 * 2 ** attempt);
    }
    return null;
  }

  function parse(raw: unknown): AiResult<string> | null {
    const parsed = completion.safeParse(raw);
    const content = parsed.success ? parsed.data.choices[0]?.message.content?.trim() : undefined;
    if (!parsed.success || !content) return null;
    const tokensIn = parsed.data.usage?.prompt_tokens ?? 0;
    const tokensOut = parsed.data.usage?.completion_tokens ?? 0;
    const usage: AiUsage = {
      model: parsed.data.model ?? model,
      tokensIn,
      tokensOut,
      costUsd: (tokensIn * usdPerMillionIn + tokensOut * usdPerMillionOut) / 1e6,
    };
    return { value: content, usage };
  }

  return {
    available: Boolean(apiKey),
    async translate(texts, to) {
      if (!texts.length) return null;
      const system = `Translate each text in the JSON array into ${LANGUAGE_NAMES[to]}, keeping meaning, tone and any numbers. Reply with a JSON array of strings only, same order and length.`;
      const result = await call(
        [
          { role: 'system', content: system },
          { role: 'user', content: JSON.stringify(texts) },
        ],
        220 * texts.length,
      );
      const translated = result ? parseStringArray(result.value, texts.length) : null;
      return result && translated ? { value: translated, usage: result.usage } : null;
    },
    async answer(input) {
      const result = await call(answerPrompt(input), MAX_TOKENS_ANSWER);
      if (!result || result.value.includes(NO_ANSWER)) return null;
      return result;
    },
  };
}

function answerPrompt(input: OpenQuestion): Message[] {
  const sources = input.approvedAnswers.map((text, i) => `${i + 1}. ${text}`).join('\n');
  const system = [
    `You are ${input.assistantName}, the WhatsApp assistant of ${input.businessName}.`,
    `Answer the customer in ${LANGUAGE_NAMES[input.lang as Lang]}, in at most 3 short sentences.`,
    'Use ONLY the approved answers below. Never state a price, date or policy that is not written there.',
    `If they do not cover the question, reply exactly ${NO_ANSWER}.`,
    `Approved answers:\n${sources || '(none)'}`,
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: input.question },
  ];
}

function parseStringArray(text: string, length: number): string[] | null {
  const json = /\[[\s\S]*\]/.exec(text)?.[0];
  if (!json) return null;
  try {
    const value: unknown = JSON.parse(json);
    const valid =
      Array.isArray(value) && value.length === length && value.every((v) => typeof v === 'string');
    return valid ? (value as string[]) : null;
  } catch {
    return null;
  }
}
