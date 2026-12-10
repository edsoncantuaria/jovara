import type { Business } from '../data/businesses';
import { saveTranslation, translationsFor, type Message } from '../data/messages';
import { recordUsage } from '../data/usage';
import type { Lang } from '../domain/languages';
import type { Deps } from '../deps';

const MAX_PER_REQUEST = 40;

export type Translations = Map<string, Partial<Record<Lang, string>>>;

/** Traduz (e guarda) o que falta para a equipe ler em `viewLang`; sem modelo configurado devolve só o que já existe. */
export async function ensureTranslations(
  deps: Deps,
  business: Business,
  messages: Message[],
  viewLang: Lang,
): Promise<Translations> {
  const stored = translationsFor(
    deps.db,
    messages.map((m) => m.id),
  );
  const missing = messages
    .filter(
      (m) =>
        m.author !== 'note' &&
        m.author !== 'system' &&
        m.lang !== viewLang &&
        !stored.get(m.id)?.[viewLang],
    )
    .slice(-MAX_PER_REQUEST);
  if (!missing.length || !deps.ai.available) return stored;
  const result = await deps.ai.translate(
    missing.map((m) => m.body),
    viewLang,
  );
  if (!result) return stored;
  recordUsage(deps.db, business.id, 'translate', result.usage, deps.clock.now());
  missing.forEach((m, i) => {
    const text = result.value[i];
    if (!text) return;
    saveTranslation(deps.db, m.id, viewLang, text);
    stored.set(m.id, { ...stored.get(m.id), [viewLang]: text });
  });
  return stored;
}

export interface DraftTranslation {
  available: boolean;
  text: string;
}

/** Tradução da resposta da equipe antes do envio; a pessoa confere e pode editar o resultado. */
export async function translateDraft(
  deps: Deps,
  business: Business,
  text: string,
  to: Lang,
): Promise<DraftTranslation> {
  if (!deps.ai.available) return { available: false, text: '' };
  const result = await deps.ai.translate([text], to);
  const translated = result?.value[0];
  if (!result || !translated) return { available: false, text: '' };
  recordUsage(deps.db, business.id, 'translate', result.usage, deps.clock.now());
  return { available: true, text: translated };
}
