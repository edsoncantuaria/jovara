<a id="readme-top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" alt="Logo do Jovara: um canhoto de bilhete com uma bússola" width="160">
</p>

<h1 align="center">Jovara</h1>

<p align="center">
  <strong>O atendente de WhatsApp com IA trilíngue (inglês, português, espanhol) que responde no idioma de quem visita e marca o horário na sua agenda.</strong><br>
  Para turismo, hotelaria e negócios que atendem estrangeiro — com FAQ, agendamento simples e uma pessoa assumindo quando importa.
</p>

<p align="center">
  <a href="#in%C3%ADcio-r%C3%A1pido">Início rápido</a> ·
  <a href="#o-que-%C3%A9">O que é</a> ·
  <a href="#funcionalidades">Funcionalidades</a> ·
  <a href="#o-que-valida">O que valida</a> ·
  <a href="#como-testar">Como testar</a> ·
  <a href="#licen%C3%A7a">Licença</a>
</p>

<p align="center">
  <a href="README.md">English</a> · Português · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="https://github.com/edsoncantuaria/jovara/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-informational"></a>
  <img alt="Testes: 218 (94 Vitest + 124 Playwright)" src="https://img.shields.io/badge/testes-218-informational">
  <img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-informational">
</p>

> [!IMPORTANT]
> Uma instalação nova vem vazia e envia mensagens e cobranças reais pelos provedores que
> você configurar. Nada é simulado: o que não estiver configurado falha de forma visível.
> O estúdio "Ateliê Horizonte" das capturas é um exemplo fictício, carregado só a pedido.

<p align="center">
  <img src="docs/assets/preview.gif" alt="Landing do Jovara: o itinerário de exemplo se desdobra linha a linha, o canhoto desliza e o carimbo CONFIRMADO assenta" width="760">
</p>

## O que é

O Jovara é um atendente de WhatsApp para turismo, hotelaria e outros negócios que atendem
estrangeiro e perdem reserva por idioma e por
horário: a cliente escreve em espanhol à meia-noite, o dono responde horas depois no
idioma errado, e o horário já foi. O Jovara lê a mensagem, responde pela lista aprovada
no idioma da cliente, oferece os horários livres da agenda real, marca o que ela
escolher e passa a conversa para uma pessoa sempre que a pergunta não estiver na lista
aprovada — reembolso, reclamação, qualquer coisa com dinheiro ou sentimento.

A equipe lê cada mensagem traduzida, com o original a um toque, responde no próprio
idioma, confere a prévia traduzida antes de enviar (ou edita a tradução direto) e assume
o chat com um botão. Enquanto uma pessoa está no controle, o Jovara fica quieto e volta
quando a conversa for devolvida.

É uma aplicação Node.js completa: contas próprias com recuperação de senha, acesso
restrito ao dono dos dados, interface trilíngue e pagamento parcelado no cartão ou em partes,
com recibos.

### O que não é

- Não é um bot simples de menu de bairro, nem um vendedor multicanal com funil: um canal
  (WhatsApp), três idiomas, FAQ, agendamento simples e passagem para humano.
- Não é um construtor de bot sem código: as respostas aprovadas e o fluxo do menu são
  editados no produto, mas não há canvas arrastar-e-soltar.
- Não é ferramenta de marketing em massa: sem campanhas nem disparos.
- Não é ponte não oficial do WhatsApp: os provedores são WAHA (auto-hospedado) e a Meta
  Cloud API, ambos com webhooks verificados por assinatura.
- Não é processador de pagamento: o Mercado Pago cobra e confirma. Reembolsos de
  reservas de clientes são lembretes para a equipe; o dinheiro volta por fora do Jovara.

## Início rápido

```bash
npm ci
cp .env.example .env   # preencha o que for usar
npm run dev            # http://127.0.0.1:8788
```

Crie sua conta em `/entrar.html?modo=criar`. Ao subir, o servidor lista o que ainda falta
configurar.

### Dados de exemplo (opcional)

Para conhecer as telas com um estúdio fictício, escolha suas próprias credenciais e rode,
numa instância **sem** credenciais de WhatsApp:

```bash
DEMO_EMAIL=voce@seudominio.com DEMO_PASSWORD='uma-senha-longa' npm run seed:demo
```

A página pública só oferece a caixa "pergunte você" quando essa conta de exemplo existe.

## Funcionalidades

| Você pode verificar                                                                  | Onde                                                                               |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Responder uma cliente em espanhol pela lista aprovada e passar um reembolso à equipe | caixa → conversa; `test/integration/conversations.test.ts`                         |
| Marcar, remarcar, cancelar com nota de reembolso; horário duplicado é recusado       | agenda; `test/integration/bookings.test.ts`                                        |
| Responder traduzido, editar a prévia ou escrever direto no idioma da cliente         | conversa → Resposta; `test/integration/conversations.test.ts`, `e2e/flows.spec.ts` |
| Pagar um plano em 2–12 parcelas, metade agora ou parte agora e o resto depois        | tela Plano; `test/integration/billing.test.ts`                                     |
| Ver recibos com histórico de parcelas e saldo                                        | tela Plano → recibos                                                               |
| Comparar períodos e exportar relatórios em CSV                                       | relatórios; `e2e/behavior.spec.ts`                                                 |
| Trocar toda a interface entre inglês, português e espanhol                           | seletor no topo; `public/js/i18n.js`                                               |
| Recuperar a senha com link de uso único por e-mail                                   | entrada → Recuperar senha; `e2e/flows.spec.ts`                                     |
| Conferir que a IA nunca cita um preço não aprovado                                   | Automação → Testar; `test/unit/domain.test.ts`                                     |

## O que faz

- **Caixa de entrada**: três colunas (lista, conversa, ficha da cliente), filtros de não
  lidas, aguardando equipe, com o Jovara, atribuídas e resolvidas, busca por nome, telefone e
  idioma, notas internas, respostas rápidas, anexos por nome de arquivo.
- **Agenda**: uma visão do dia por pessoa, só horários inteiros livres, reserva manual no balcão e, passado o horário, marcar como concluída ou falta (remarcar e cancelar ficam bloqueados depois).
- **Automação**: respostas aprovadas com palavras-chave por idioma, serviços com
  duração, preço aprovado, capacidade e responsável, um fluxo de menu que a cliente
  navega por número e uma tela de ensaio que roda o motor de verdade.
- **Relatórios**: agendamentos feitos pelo Jovara, valor reservado a preço de tabela, taxa
  de resolução, motivos de passagem que abrem a caixa filtrada, mensagens por idioma
  com comparativo de período e exportação CSV. Backup da conta: JSON completo (negócio, serviços,
  respostas, clientes, conversas com mensagens, reservas, recibos; sem segredos) e CSV de reservas
  e conversas, com fórmulas de planilha neutralizadas.
- **Pagamentos**: dois planos anuais (Studio, Team), à vista / 2–12 parcelas / metade
  agora / parte agora, Mercado Pago Checkout Pro por parcela, recibos com saldo, plano
  ativo só quando quitado. Fatura aberta pode ser cancelada: partes pagas e recibos ficam, partes
  abertas deixam de aceitar checkout.
- **Contas**: cadastro, entrada, recuperação de senha por link de uso único por e-mail,
  cookies de sessão, limite de taxa nas rotas sensíveis, acesso restrito ao dono.

## O que valida

| Validação                                                                                                           | Teste                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Horários livres são inteiros, dentro do expediente e por responsável; dia fechado e dias passados não oferecem nada | [`test/unit/domain.test.ts`](test/unit/domain.test.ts)                                                                                     |
| Início sobreposto é recusado para a mesma pessoa; remarcar libera o horário antigo                                  | [`test/unit/domain.test.ts`](test/unit/domain.test.ts), [`test/integration/bookings.test.ts`](test/integration/bookings.test.ts)           |
| O parcelamento aceita só 2–12x e valores parciais válidos; as partes sempre somam o total                           | [`test/unit/domain.test.ts`](test/unit/domain.test.ts)                                                                                     |
| Assinatura errada e valor divergente de webhook são recusados; reenvio continua idempotente                         | [`test/integration/billing.test.ts`](test/integration/billing.test.ts)                                                                     |
| Um negócio nunca lê nem altera conversas, agendamentos ou parcelas de outro                                         | [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts), [`e2e/access.spec.ts`](e2e/access.spec.ts)             |
| Entrada limitada por IP; cinco erros travam a conta até a janela passar                                             | [`test/integration/auth.test.ts`](test/integration/auth.test.ts)                                                                           |
| Recuperação de senha envia link de uso único, recusa token curto/expirado e encerra sessões antigas                 | [`test/integration/auth.test.ts`](test/integration/auth.test.ts), [`e2e/flows.spec.ts`](e2e/flows.spec.ts)                                 |
| Escritas de outra origem sem JSON são recusadas; cabeçalhos de segurança são enviados                               | [`test/integration/auth.test.ts`](test/integration/auth.test.ts)                                                                           |
| O rascunho do modelo que cita preço não aprovado nunca chega à cliente                                              | [`test/unit/domain.test.ts`](test/unit/domain.test.ts), [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts) |
| Segunda entrega do mesmo webhook é ignorada; chave errada é recusada                                                | [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts)                                                         |
| Sem rolagem horizontal em 390/768/1366/1440; sem violações sérias do axe; movimento reduzido desliga toda animação  | [`e2e/screens.spec.ts`](e2e/screens.spec.ts), [`e2e/behavior.spec.ts`](e2e/behavior.spec.ts)                                               |
| Webhooks do WAHA e da Meta recusam requisição sem assinatura; recibos atualizam a mensagem                          | [`test/integration/webhooks.test.ts`](test/integration/webhooks.test.ts)                                                                   |

## Capturas

| Tela                      | English                                        | Português                                            | Español                                              |
| ------------------------- | ---------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| Landing                   | ![Landing](docs/screenshots/landing.png)       | ![Landing pt](docs/screenshots/landing-pt.png)       | ![Landing es](docs/screenshots/landing-es.png)       |
| Caixa de entrada          | ![Caixa](docs/screenshots/inbox.png)           | ![Caixa pt](docs/screenshots/inbox-pt.png)           | ![Caixa es](docs/screenshots/inbox-es.png)           |
| Conversa                  | ![Conversa](docs/screenshots/conversation.png) | ![Conversa pt](docs/screenshots/conversation-pt.png) | ![Conversa es](docs/screenshots/conversation-es.png) |
| Agenda                    | ![Agenda](docs/screenshots/schedule.png)       | ![Agenda pt](docs/screenshots/schedule-pt.png)       | ![Agenda es](docs/screenshots/schedule-es.png)       |
| Relatórios                | ![Relatórios](docs/screenshots/reports.png)    | ![Relatórios pt](docs/screenshots/reports-pt.png)    | ![Relatórios es](docs/screenshots/reports-es.png)    |
| Plano e pagamentos        | ![Plano](docs/screenshots/plan.png)            | ![Plano pt](docs/screenshots/plan-pt.png)            | ![Plano es](docs/screenshots/plan-es.png)            |
| Caixa no celular (390 px) | ![Celular](docs/screenshots/mobile-inbox.png)  | —                                                    | —                                                    |

## Requisitos

- Node.js **22.13+** (usa o `node:sqlite` embutido) e npm, ou Docker com Compose
- Um domínio com HTTPS em produção (os provedores só chamam webhooks `https`)
- Chromium do Playwright (`npx playwright install chromium`) e, opcionalmente, ffmpeg

## Configuração

Copie `.env.example` para `.env`. Valor vazio significa padrão ou desligado.

| Variável                                                                                                                                            | O que é                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `APP_URL`                                                                                                                                           | Endereço público, ex.: `https://jovara.seudominio.com`. Usado nos links de e-mail, webhooks e retornos de pagamento. Com `https`, o cookie de sessão sai `Secure`. |
| `HOST`, `PORT`                                                                                                                                      | Onde o servidor escuta (padrão `127.0.0.1:8788`).                                                                                                                  |
| `DATABASE_FILE`                                                                                                                                     | Arquivo SQLite (padrão `data/alba.sqlite`).                                                                                                                        |
| `COOKIE_SECURE`                                                                                                                                     | `1`/`0` para contrariar a escolha automática.                                                                                                                      |
| `TRUST_PROXY`                                                                                                                                       | `1` atrás de proxy reverso, para o limite de taxa enxergar o IP do cliente. Vazio se o app é exposto direto.                                                       |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM`                                                                      | E-mail de recuperação de senha. Host e remetente são obrigatórios; porta 587 por padrão; `SMTP_SECURE=1` na porta 465.                                             |
| `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`                                                                                         | Meta Cloud API.                                                                                                                                                    |
| `META_TEMPLATE_NAME`, `META_GRAPH_VERSION`, `META_API_BASE`                                                                                         | Modelo aprovado (padrão `resume_conversation`) e ajustes da API.                                                                                                   |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION`, `WAHA_HMAC_KEY`                                                                                         | WAHA. A chave HMAC é obrigatória para aceitar mensagens recebidas.                                                                                                 |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_API_BASE`                                                                    | Pagamentos. As duas credenciais são obrigatórias.                                                                                                                  |
| `PLAN_STUDIO_CENTS`, `PLAN_TEAM_CENTS`                                                                                                              | Preço anual dos planos em centavos de real (padrão `89000`, `169000`; mínimo `10000`).                                                                             |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL`, `OPENROUTER_BASE_URL`, `OPENROUTER_USD_PER_M_IN`, `OPENROUTER_USD_PER_M_OUT` | Respostas e tradução por IA; os dois preços só alimentam a estimativa de custo.                                                                                    |
| `DEMO_EMAIL`, `DEMO_PASSWORD`                                                                                                                       | Lidas apenas pelo `npm run seed:demo`.                                                                                                                             |

### Como obter cada credencial

- **SMTP**: seu provedor de e-mail. No Gmail, ligue a verificação em duas etapas e crie uma
  _senha de app_; use `smtp.gmail.com`, porta `587`, seu endereço como usuário.
- **Meta Cloud API**: em [developers.facebook.com](https://developers.facebook.com) crie um
  app Business e adicione o _WhatsApp_. Token: um token permanente de _usuário do sistema_
  com `whatsapp_business_messaging`. `META_APP_SECRET`: _Configurações do app → Básico_.
  `META_VERIFY_TOKEN`: invente um (`openssl rand -hex 32`). Em _WhatsApp → Configuração_,
  use `APP_URL/api/webhooks/meta` como URL de retorno com esse token e assine `messages`.
  Cole o **ID do número de telefone** em Jovara → Ajustes. Crie um modelo sem variáveis
  chamado `resume_conversation` em `en`, `es` e `pt_BR` para respostas após 24 h.
- **WAHA** (não oficial; o número pode ser bloqueado): rode o
  [WAHA](https://waha.devlike.pro), use a chave de API dele em `WAHA_API_KEY`, gere
  `WAHA_HMAC_KEY` com `openssl rand -hex 32` e configure o webhook da sessão com a URL
  mostrada em Jovara → Ajustes, eventos `message` e `message.ack`, e o mesmo valor como chave
  HMAC. Uma sessão do WAHA atende um negócio.
- **Mercado Pago**: em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app)
  copie o _Access token_ de produção. Em _Webhooks_, cadastre
  `APP_URL/api/webhooks/mercadopago` para _Pagamentos_ e copie a _assinatura secreta_.
  Os juros do parcelamento no cartão são definidos na sua conta Mercado Pago.
- **OpenRouter**: crie uma chave com limite de gasto em
  [openrouter.ai/keys](https://openrouter.ai/keys).

## Deploy

Um servidor, um arquivo SQLite, um operador. O cadastro é aberto a quem acessar o site.

### Docker Compose

```bash
git clone https://github.com/edsoncantuaria/jovara.git && cd jovara
cp .env.example .env && chmod 600 .env   # defina APP_URL=https://seu-dominio e os provedores
docker compose up -d --build
curl http://127.0.0.1:8788/api/health
```

O app escuta só no loopback do host. Ponha HTTPS na frente com
[`deploy/Caddyfile`](deploy/Caddyfile) (`sudo cp deploy/Caddyfile /etc/caddy/Caddyfile`,
edite o domínio, `sudo systemctl reload caddy`) ou [`deploy/nginx.conf`](deploy/nginx.conf)
com `certbot --nginx`.

```bash
# backup (agende no cron) e cópia para fora do servidor
docker compose exec alba node --import tsx scripts/backup.ts /data/backups
docker compose cp alba:/data/backups ./backups

# restaurar
docker compose stop alba
docker compose run --rm alba sh -c 'cp /data/backups/ARQUIVO.sqlite /data/alba.sqlite && rm -f /data/alba.sqlite-wal /data/alba.sqlite-shm'
docker compose start alba

# atualizar
git pull && docker compose up -d --build
```

### systemd numa VPS

Com o Node.js 22 instalado em `/usr/bin/node`:

```bash
sudo useradd --system --home /var/lib/alba --shell /usr/sbin/nologin alba
sudo git clone https://github.com/edsoncantuaria/jovara.git /opt/alba
cd /opt/alba && sudo npm ci --omit=dev
sudo install -D -m 600 .env.example /etc/alba/alba.env
sudoedit /etc/alba/alba.env   # APP_URL, DATABASE_FILE=/var/lib/alba/alba.sqlite, TRUST_PROXY=1, provedores
sudo cp deploy/alba.service deploy/alba-backup.service deploy/alba-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now alba alba-backup.timer
journalctl -u alba -n 30
```

Depois configure o proxy reverso como acima. O backup roda todo dia em
`/var/lib/alba/backups` (14 dias guardados); copie para outra máquina. Para restaurar:
`sudo systemctl stop alba`, copie o backup sobre `alba.sqlite` (dono `alba`), apague
`alba.sqlite-wal` e `alba.sqlite-shm` e inicie de novo. Para atualizar: `sudo git pull &&
sudo npm ci --omit=dev && sudo systemctl restart alba`.

## Como testar

Os mesmos comandos do CI:

```bash
npm run check        # typecheck + lint
npm run format:check
npm test             # 94 testes de unidade e integração
npm run test:e2e     # 124 testes Playwright em 390, 768, 1366 e 1440
```

O `npm run test:e2e` sobe o próprio servidor com dublês locais de todos os provedores e
relógio fixo, então passa a partir de um clone limpo, sem rede e sem segredos. A mídia
deste README é regenerada com `npm run screenshots` (grava `capturas/` e, com ffmpeg,
`docs/assets/preview.gif`). `npm run measure` imprime o relatório de tamanho de código
acompanhado em [`docs/decisions.md`](docs/decisions.md).

## Decisões

| Pasta                                                    | Por quê                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/domain/`                                            | Regras puras (agenda, parcelamento, motor, guardrail) — sem I/O, toda testadas |
| `src/data/`                                              | Um arquivo por agregado; SQL mora aqui e em nenhum outro lugar                 |
| `src/services/`                                          | Casos de uso; as rotas ficam finas                                             |
| `src/routes/`                                            | Validam entrada, chamam serviços, respondem JSON                               |
| `src/ai/`, `src/providers/`, `src/billing/`, `src/mail/` | Adaptadores; cada provedor atrás de um dublê de teste                          |
| `public/`                                                | Um HTML por tela; módulos JS puros; sem etapa de build                         |
| `migrations/`                                            | SQL numerado, aplicado por `src/db/migrate.ts`                                 |
| `scripts/stack.ts`                                       | Uma pilha local: app + dublês, usada pelo e2e e pelas capturas                 |

Mais contexto em [`docs/decisions.md`](docs/decisions.md) (o n8n como repositório de
referência, por que `node:sqlite`, por que sem framework de frontend).

## i18n

A interface sai em inglês (padrão), português e espanhol; o seletor do topo guarda a
escolha no `localStorage` e `?lang=` sobrepõe para links. O idioma da cliente é
detectado por conversa (EN, pt-BR, ES com fallback) e a assistente responde no idioma
em que a cliente escreveu. Texto do bot fica em `src/data/catalog.ts` e
`src/seed/demo-data.ts`; strings de UI em `public/js/i18n.js` e nas chamadas `A.L(...)`
de cada tela.

## Perguntas frequentes

**Precisa de conta WhatsApp Business para experimentar?** Não. Carregue os dados de
exemplo: caixa, agenda e relatórios funcionam sem provedor. As mensagens aparecem como não entregues.

**Quanto custa a IA?** Sem `OPENROUTER_API_KEY`, nada — só a lista aprovada responde.
Com ela, a tela de ajustes mostra o custo estimado por 100 mensagens a partir das
variáveis de preço do `.env.example`; a estimativa é um cálculo, não uma medição, e o
preço dos modelos muda.

**Dá para usar num negócio real?** Sim: siga o [Deploy](#deploy) no seu servidor e
conecte seus provedores.

**Por que a assistente passa tanta conversa para a equipe?** Por regra: reembolso,
reclamação, qualquer coisa fora da lista aprovada. Passar quieta é recurso, não falha.

## Roteiro

- [x] Assistente trilíngue (EN, pt-BR, ES) com respostas aprovadas e fluxo de menu
- [x] Agendamento com horários inteiros livres, remarcar, cancelar e nota de reembolso
- [x] Caixa de equipe com prévia de tradução e assumir/devolver conversa
- [x] Pagamento em partes (2–12x, metade, parcial) com recibos e confirmação por webhook
- [x] Relatórios com comparativo de período e exportação CSV
- [x] Contas próprias, recuperação de senha, acesso por dono, limite de taxa
- [ ] Transcrição de áudio
- [ ] Negócios com vários números
- [ ] Mensagens de lembrete antes de cada horário

## Contribuir

Leia [`CONTRIBUTING.md`](CONTRIBUTING.md) para comandos, estrutura e expectativas de
teste. Relatos de bug seguem o modelo de issue. Assuntos de segurança vão
privadamente para o contato em [`SECURITY.md`](SECURITY.md).

## Licença

[MIT](LICENSE) © Edson Cantuaria A. Neto.

## Privacidade

Sem telemetria e sem analytics. O banco é um arquivo local sob seu controle. Só os
provedores que você configurar são tocados: seu provedor de WhatsApp, seu SMTP, o OpenRouter quando
há chave e o Mercado Pago quando pagamentos estão ligados.

---

Feito por Edson Cantuaria · [edsondev.com.br](https://edsondev.com.br). O Ateliê
Horizonte e seus clientes são fictícios.
