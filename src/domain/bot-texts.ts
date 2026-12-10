import { formatBrl } from './money';
import type { Lang, Localized } from './languages';

export type Tone = 'warm' | 'direct' | 'formal';
export type TextKey =
  | 'ask'
  | 'person'
  | 'noPrice'
  | 'rule'
  | 'fallback'
  | 'noTimes'
  | 'chooseTime'
  | 'timeTaken'
  | 'closing';

const t = (en: string, pt: string, es: string): Localized => ({ en, pt, es });

const OPENERS: Record<Tone, Localized> = {
  warm: t(
    'Hi! So glad you wrote.',
    'Oi! Que bom que você escreveu.',
    '¡Hola! Qué bien que escribiste.',
  ),
  direct: t('Hi.', 'Oi.', 'Hola.'),
  formal: t('Good day.', 'Bom dia.', 'Buen día.'),
};

const GREETING_BODY = t(
  'I am {name}, the assistant of {business}. Reply 1 for questions, 2 for times, 3 to talk to a person.',
  'Sou {name}, assistente de {business}. Responda 1 para dúvidas, 2 para horários, 3 para falar com uma pessoa.',
  'Soy {name}, asistente de {business}. Responde 1 para dudas, 2 para horarios, 3 para hablar con una persona.',
);

export const BOT_TEXTS: Record<TextKey, Localized> = {
  ask: t('Sure. Write your question.', 'Claro. Escreva a sua dúvida.', 'Claro. Escribe tu duda.'),
  person: t(
    'I am passing you to a person from the team. They answer right here.',
    'Vou passar você para uma pessoa da equipe. A resposta chega por aqui.',
    'Te paso con una persona del equipo. Te responde por aquí.',
  ),
  noPrice: t(
    'I do not have an approved price for that, so I will not guess one. A person from the team will answer you.',
    'Não tenho preço aprovado para isso, então não vou chutar um. Uma pessoa da equipe vai responder.',
    'No tengo un precio aprobado para eso, así que no voy a inventarlo. Te responderá una persona del equipo.',
  ),
  rule: t(
    'That is decided by the team. I have called them and they answer right here.',
    'Isso quem decide é a equipe. Já chamei, e a resposta chega por aqui.',
    'Eso lo decide el equipo. Ya les avisé y te responden por aquí.',
  ),
  fallback: t(
    'I do not know that one yet. I am calling a person from the team.',
    'Essa eu ainda não sei. Estou chamando uma pessoa da equipe.',
    'Eso todavía no lo sé. Estoy llamando a una persona del equipo.',
  ),
  noTimes: t(
    'I have no free times in the next two weeks. A person from the team will check and answer you.',
    'Não tenho horários livres nas próximas duas semanas. Uma pessoa da equipe vai conferir e responder.',
    'No tengo horarios libres en las próximas dos semanas. Una persona del equipo lo revisará y te responderá.',
  ),
  chooseTime: t(
    '{service}, {date}. Free times: {hours}. Which one do you prefer?',
    '{service}, {date}. Horários livres: {hours}. Qual prefere?',
    '{service}, {date}. Horarios libres: {hours}. ¿Cuál prefieres?',
  ),
  timeTaken: t(
    'That time is no longer free. A person from the team will confirm another one with you.',
    'Esse horário não está mais livre. Uma pessoa da equipe vai combinar outro com você.',
    'Ese horario ya no está libre. Una persona del equipo acordará otro contigo.',
  ),
  closing: t(
    'Booked: {service}, {date}, {time}, for {people}. See you!',
    'Agendado: {service}, {date}, {time}, para {people}. Até lá!',
    'Reservado: {service}, {date}, {time}, para {people}. ¡Nos vemos!',
  ),
};

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
}

export function greeting(
  lang: Lang,
  tone: Tone,
  assistantName: string,
  businessName: string,
): string {
  return `${OPENERS[tone][lang]} ${fill(GREETING_BODY[lang], { name: assistantName, business: businessName })}`;
}

export const peopleLabel = (n: number, lang: Lang): string =>
  `${n} ${n === 1 ? { en: 'person', pt: 'pessoa', es: 'persona' }[lang] : { en: 'people', pt: 'pessoas', es: 'personas' }[lang]}`;

export interface ServicePrice {
  name: Localized;
  priceCents: number;
}

/** Texto do marcador `{prices}` nas respostas aprovadas: só preços salvos. */
export const pricesText = (services: ServicePrice[], lang: Lang): string =>
  services.map((s) => `${s.name[lang]} ${formatBrl(s.priceCents, lang)}`).join(', ');
