import { meta } from './meta';
import type { ProviderId, WhatsappProvider } from './types';
import { waha } from './waha';

const PROVIDERS: Record<ProviderId, WhatsappProvider> = { waha, meta };

export const providerFor = (id: ProviderId): WhatsappProvider => PROVIDERS[id];
export type { ProviderId, WhatsappProvider } from './types';
