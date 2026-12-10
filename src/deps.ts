import type { AiClient } from './ai/types';
import type { Clock } from './clock';
import type { Config } from './config';
import type { Db } from './db/connection';
import type { Mailer } from './mail/mailer';

/** Tudo que um serviço precisa de fora do domínio; nos testes cada peça é trocada por um dublê. */
export interface Deps {
  config: Config;
  db: Db;
  clock: Clock;
  ai: AiClient;
  mailer: Mailer;
}
