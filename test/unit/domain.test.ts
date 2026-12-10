import { describe, expect, it } from 'vitest';
import { matchAnswer, type AnswerItem } from '../../src/domain/answer-match';
import { amountsIn, invents } from '../../src/domain/guardrail';
import { detectLanguage } from '../../src/domain/languages';
import { formatBrl } from '../../src/domain/money';
import { splitPayment } from '../../src/domain/payment-plan';
import { freeStarts } from '../../src/domain/schedule';

const rules = { opensHour: 9, closesHour: 18, closedWeekday: 1 };
const base = { minutes: 120, booked: [], rules, today: '2026-12-10', nowTime: '14:30' };

describe('free times', () => {
  it('offers only whole hours that still fit before closing', () => {
    expect(freeStarts({ ...base, date: '2026-12-11' })).toEqual([
      '09:00',
      '10:00',
      '11:00',
      '12:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
    ]);
  });

  it('hides the past of today', () => {
    expect(freeStarts({ ...base, date: '2026-12-10' })).toEqual(['15:00', '16:00']);
  });

  it('returns nothing on the closed weekday and on past days', () => {
    expect(freeStarts({ ...base, date: '2026-12-14' })).toEqual([]);
    expect(freeStarts({ ...base, date: '2026-12-09' })).toEqual([]);
  });

  it('blocks every start that overlaps a booking of the same person', () => {
    const booked = [{ id: 'x', start: '10:00', minutes: 120 }];
    expect(freeStarts({ ...base, date: '2026-12-11', booked })).toEqual([
      '12:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
    ]);
  });

  it('frees the slot of the booking being moved', () => {
    const booked = [{ id: 'x', start: '10:00', minutes: 120 }];
    expect(freeStarts({ ...base, date: '2026-12-11', booked, ignoreId: 'x' })).toContain('10:00');
  });
});

describe('payment split', () => {
  it('always sums to the total, giving the remainder to the first parts', () => {
    const parts = splitPayment(89_001, 'installments', { installments: 7 });
    expect(Array.isArray(parts) && parts.reduce((a, b) => a + b, 0)).toBe(89_001);
    expect(Array.isArray(parts) && parts.length).toBe(7);
  });

  it('accepts 2 to 12 installments and nothing else', () => {
    expect(splitPayment(1000_00, 'installments', { installments: 1 })).toEqual({
      error: 'invalid_installments',
    });
    expect(splitPayment(1000_00, 'installments', { installments: 13 })).toEqual({
      error: 'invalid_installments',
    });
    expect(splitPayment(1000_00, 'installments', { installments: 2.5 })).toEqual({
      error: 'invalid_installments',
    });
    expect(splitPayment(1000_00, 'installments', { installments: 12 })).toHaveLength(12);
  });

  it('splits in half and pays a part now with the rest later', () => {
    expect(splitPayment(89_000, 'half')).toEqual([44_500, 44_500]);
    expect(splitPayment(89_000, 'partial', { partialCents: 30_000 })).toEqual([30_000, 59_000]);
  });

  it('rejects a partial amount below the minimum or not below the total', () => {
    expect(splitPayment(89_000, 'partial', { partialCents: 4_999 })).toEqual({
      error: 'invalid_partial',
    });
    expect(splitPayment(89_000, 'partial', { partialCents: 89_000 })).toEqual({
      error: 'invalid_partial',
    });
  });
});

describe('guardrail against invented prices', () => {
  it('reads money in several notations', () => {
    expect(amountsIn('R$ 180, R$ 1.200,50 and 90 reais')).toEqual([18_000, 120_050, 9_000]);
  });

  it('accepts prices that are in the approved texts or services', () => {
    expect(
      invents('A class costs R$ 180 per person.', ['Per person: Wheel R$ 180.'], [14_000]),
    ).toBe(false);
    expect(invents('The class is R$ 140.', [], [14_000])).toBe(false);
  });

  it('flags a value nobody approved', () => {
    expect(invents('It costs R$ 250.', ['Per person: Wheel R$ 180.'], [14_000])).toBe(true);
  });
});

describe('language detection', () => {
  it('recognizes the three languages', () => {
    expect(detectLanguage('Hi! Is there a class tomorrow for two?', 'pt')).toBe('en');
    expect(detectLanguage('Oi! Tem aula de torno amanhã para duas pessoas?', 'en')).toBe('pt');
    expect(detectLanguage('¿Hay clase de torno mañana para dos?', 'en')).toBe('es');
  });

  it('keeps the fallback when there is no signal', () => {
    expect(detectLanguage('14:00', 'es')).toBe('es');
  });
});

describe('answer matching', () => {
  const item = (id: string, topic: string, keywords: string, q: string): AnswerItem => ({
    id,
    topic,
    keywords,
    q: { en: q, pt: '', es: '' },
    a: { en: `answer ${id}`, pt: `resposta ${id}`, es: '' },
  });
  const items = [
    item('price', 'price', '', 'How much are the classes?'),
    item('kiln', '', 'kiln, queima', 'Can I fire my pieces?'),
  ];

  it('matches a built-in topic across languages', () => {
    expect(matchAnswer('Quanto custa uma aula?', items, 'pt')?.id).toBe('price');
  });

  it('matches user keywords and ignores accents', () => {
    expect(matchAnswer('Vocês fazem QUEIMA de peças?', items, 'pt')?.id).toBe('kiln');
  });

  it('returns nothing when there is no approved answer in that language', () => {
    expect(matchAnswer('How much?', items, 'es')).toBeNull();
    expect(matchAnswer('Do you have a parking lot?', items, 'en')).toBeNull();
  });
});

describe('money format', () => {
  it('drops cents only when they are zero', () => {
    expect(formatBrl(18_000, 'en')).toBe('R$ 180');
    expect(formatBrl(18_050, 'pt')).toBe('R$ 180,50');
  });
});
