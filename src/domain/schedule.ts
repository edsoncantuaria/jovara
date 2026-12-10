import { fromMinutes, toMinutes, weekdayOf } from '../lib/time';

export interface OpeningRules {
  opensHour: number;
  closesHour: number;
  closedWeekday: number | null;
}

export interface BookedSlot {
  id: string;
  start: string;
  minutes: number;
}

export interface FreeTimesQuery {
  date: string;
  minutes: number;
  /** Reservas ativas da mesma pessoa da equipe nesse dia. */
  booked: BookedSlot[];
  rules: OpeningRules;
  today: string;
  nowTime: string;
  ignoreId?: string;
}

export const isClosedDay = (date: string, rules: OpeningRules): boolean =>
  weekdayOf(date) === rules.closedWeekday;

export const endTime = (start: string, minutes: number): string =>
  fromMinutes(toMinutes(start) + minutes);

/** Horários cheios em que o serviço cabe, sem sobrepor outra reserva de quem atende e sem estar no passado. */
export function freeStarts(query: FreeTimesQuery): string[] {
  const { date, minutes, booked, rules, today, nowTime, ignoreId } = query;
  if (isClosedDay(date, rules) || date < today) return [];
  const busy = booked
    .filter((b) => b.id !== ignoreId)
    .map((b) => [toMinutes(b.start), toMinutes(b.start) + b.minutes] as const);
  const free: string[] = [];
  for (let start = rules.opensHour * 60; start + minutes <= rules.closesHour * 60; start += 60) {
    const past = date === today && start <= toMinutes(nowTime);
    const overlaps = busy.some(([from, to]) => start < to && start + minutes > from);
    if (!past && !overlaps) free.push(fromMinutes(start));
  }
  return free;
}
