import type { AiUsage } from '../ai/types';
import { one, run, type Db } from '../db/connection';
import { newId } from '../lib/crypto';

export const recordUsage = (
  db: Db,
  businessId: string,
  kind: 'open' | 'translate',
  usage: AiUsage,
  now: number,
): void =>
  run(
    db,
    'INSERT INTO ai_usage (id, business_id, kind, model, tokens_in, tokens_out, cost_usd, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    newId(),
    businessId,
    kind,
    usage.model,
    usage.tokensIn,
    usage.tokensOut,
    usage.costUsd,
    now,
  );

export interface UsageTotals {
  calls: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export const usageBetween = (db: Db, businessId: string, from: number, to: number): UsageTotals =>
  one<UsageTotals>(
    db,
    `SELECT COUNT(*) AS calls, COALESCE(SUM(tokens_in), 0) AS tokensIn, COALESCE(SUM(tokens_out), 0) AS tokensOut,
            COALESCE(SUM(cost_usd), 0) AS costUsd
     FROM ai_usage WHERE business_id = ? AND created_at >= ? AND created_at < ?`,
    businessId,
    from,
    to,
  ) ?? { calls: 0, tokensIn: 0, tokensOut: 0, costUsd: 0 };
