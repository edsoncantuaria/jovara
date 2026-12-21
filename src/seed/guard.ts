import type { Config } from '../config';

/** Motivo para não semear clientes fictícios neste ambiente, ou null quando pode semear. */
export function seedRefusal(config: Config, env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.NODE_ENV === 'production')
    return 'refusing to seed fictional clients with NODE_ENV=production';
  if (config.waha.url || config.meta.accessToken)
    return 'refusing to seed fictional clients on a server with WhatsApp credentials';
  return null;
}
