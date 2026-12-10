import type { Config } from './config';

export interface Clock {
  now(): number;
}

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

export function createClock(config: Pick<Config, 'fixedNow'>): Clock {
  const fixed = config.fixedNow ? Date.parse(config.fixedNow) : NaN;
  if (config.fixedNow && Number.isNaN(fixed))
    throw new Error('ALBA_FIXED_NOW is not a valid ISO date');
  return { now: () => (Number.isNaN(fixed) ? Date.now() : fixed) };
}

export const fixedClock = (iso: string): Clock => ({ now: () => Date.parse(iso) });
