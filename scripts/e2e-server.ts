import { startStack } from './stack';

/** Servidor dos testes de ponta a ponta: porta fixa para o Playwright, dublês na porta do stub. */
const port = Number(process.env.E2E_PORT ?? 4173);
const stack = await startStack({
  seed: true,
  port,
  stubPort: Number(process.env.E2E_STUB_PORT ?? 4174),
});
console.info(`e2e stack ready: app ${stack.baseUrl} stub ${stack.stubUrl}`);
process.on('SIGTERM', () => void stack.stop().then(() => process.exit(0)));
process.on('SIGINT', () => void stack.stop().then(() => process.exit(0)));
