import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config';
import { seedRefusal } from '../../src/seed/guard';

describe('seed guard', () => {
  it('allows a plain development environment', () => {
    expect(seedRefusal(loadConfig({}), {})).toBeNull();
  });
  it('refuses with NODE_ENV=production', () => {
    expect(seedRefusal(loadConfig({}), { NODE_ENV: 'production' })).toMatch(/NODE_ENV=production/);
  });
  it('refuses when a WhatsApp provider is configured', () => {
    expect(seedRefusal(loadConfig({ WAHA_URL: 'http://waha.local' }), {})).toMatch(/WhatsApp/);
    expect(seedRefusal(loadConfig({ META_ACCESS_TOKEN: 'x' }), {})).toMatch(/WhatsApp/);
  });
});
