<a id="readme-top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" alt="Logo da Alba: um sol apoiado na linha do horizonte" width="160">
</p>

<h1 align="center">Alba</h1>

<p align="center">
  <strong>A assistente de WhatsApp que responde no idioma da cliente e marca o horário na sua agenda.</strong><br>
  Para estúdios, guias e oficinas pequenos que atendem turista e cliente local — com FAQ, agendamento simples e uma pessoa assumindo quando importa.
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
  <a href="https://github.com/edsoncantuaria/alba/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-informational"></a>
  <img alt="Testes: 200 (76 Vitest + 124 Playwright)" src="https://img.shields.io/badge/testes-200-informational">
  <img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-informational">
</p>

> [!IMPORTANT]
> Tudo aqui roda com **dados fictícios** do estúdio de demonstração "Ateliê Horizonte"
> (cerâmica em Paraty). Nada é enviado ao WhatsApp, nenhum modelo é cobrado sem chave de
> API, e os preços dos planos são valores de demonstração, a confirmar. A Alba é um
> produto funcionando de verdade, não um serviço de consultoria.

<p align="center">
  <img src="docs/assets/preview.gif" alt="Landing da Alba: conforme você rola, a faixa do horizonte funciona como o relógio do dia de demonstração, movendo o sol das 9h às 18h" width="760">
</p>

## O que é

A Alba é uma assistente de WhatsApp para negócios que perdem reserva por idioma e por
horário: a cliente escreve em espanhol à meia-noite, o dono responde horas depois no
idioma errado, e o horário já foi. A Alba lê a mensagem, responde pela lista aprovada
no idioma da cliente, oferece os horários livres da agenda real, marca o que ela
escolher e passa a conversa para uma pessoa sempre que a pergunta não estiver na lista
aprovada — reembolso, reclamação, qualquer coisa com dinheiro ou sentimento.

A equipe lê cada mensagem traduzida, com o original a um toque, responde no próprio
idioma, confere a prévia traduzida antes de enviar (ou edita a tradução direto) e assume
o chat com um botão. Enquanto uma pessoa está no controle, a Alba fica quieta e volta
quando a conversa for devolvida.

É uma aplicação Node.js completa: contas próprias com recuperação de senha, acesso
restrito ao dono dos dados, interface trilíngue, pagamento em parcelas com recibos e
uma demonstração determinística que roda offline a partir de um clone limpo.

### O que não é

- Não é um construtor de bot sem código: as respostas aprovadas e o fluxo do menu são
  editados no produto, mas não há canvas arrastar-e-soltar.
- Não é ferramenta de marketing em massa: sem campanhas nem disparos.
- Não é ponte não oficial do WhatsApp: os provedores são WAHA (auto-hospedado) e a Meta
  Cloud API, ambos com webhooks verificados por assinatura.
- Não é software de movimentação de dinheiro: os links de checkout do Mercado Pago são
  gerados e confirmados por webhook, mas reembolsos são registrados como lembrete para a
  equipe — o dinheiro volta por fora da Alba.

## Início rápido

```bash
npm ci
npm run seed:demo
npm run dev
```

Abra `http://127.0.0.1:8788`. A conta de demonstração é criada pelo script de seed:

```
demo account created: demo@alba.test (password in the README)
```

Entre com **demo@alba.test / demo-alba-2026** (credenciais de demonstração só aqui e em
`scripts/seed-demo.ts` — nunca exibidas em tela). A caixa de entrada abre com 37
conversas, um dia agendado e a tela de plano, tudo fictício e derivado da mesma seed,
com o relógio fixado em quinta-feira, 10 de dezembro de 2026, 14:30. Sem chaves de API,
a assistente responde só pela lista aprovada e a tela de recuperação avisa que o
servidor não consegue enviar e-mail — dois comportamentos honestos, ambos com teste.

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
| Recuperar a senha com link de uso único por e-mail                                   | entrada → Esqueci minha senha; `e2e/flows.spec.ts`                                 |
| Conferir que a IA nunca cita um preço não aprovado                                   | Automação → Testar; `test/unit/domain.test.ts`                                     |

## O que faz

- **Caixa de entrada**: três colunas (lista, conversa, ficha da cliente), filtros de não
  lidas, aguardando equipe, com a Alba, comigo e resolvidas, busca por nome, telefone e
  idioma, notas internas, respostas rápidas, anexos por nome de arquivo.
- **Agenda**: um horizonte por pessoa por dia, só horários inteiros livres, o horário
  confirmado sobe para a linha, reserva manual pelo balcão.
- **Automação**: respostas aprovadas com palavras-chave por idioma, serviços com
  duração, preço aprovado, capacidade e responsável, um fluxo de menu que a cliente
  navega por número e uma tela de ensaio que roda o motor de verdade.
- **Relatórios**: agendamentos feitos pela Alba, valor reservado a preço de tabela, taxa
  de resolução, motivos de passagem que abrem a caixa filtrada, mensagens por idioma
  com comparativo de período e exportação CSV.
- **Pagamentos**: dois planos anuais (Studio, Team), à vista / 2–12 parcelas / metade
  agora / parte agora, Mercado Pago Checkout Pro por parcela, recibos com saldo, plano
  ativo só quando quitado.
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

- Node.js **22.13+** (usa o `node:sqlite` embutido)
- npm (vem com o Node)
- Chromium para o Playwright (instalado com `npx playwright install chromium`)
- ffmpeg, opcional, só para regenerar o `docs/assets/preview.gif`

## Instalação

```bash
git clone https://github.com/edsoncantuaria/alba.git
cd alba
npm ci
```

Nenhum `.env` é preciso para rodar a demonstração. Copie `.env.example` para `.env`
somente ao conectar provedores reais (OpenRouter, SMTP, WAHA/Meta, Mercado Pago); cada
variável está documentada por nome nesse arquivo.

## Rodar do código-fonte

```bash
npm run seed:demo   # cria data/alba.sqlite com o estúdio fictício
npm run dev         # http://127.0.0.1:8788 (modo watch)
npm start           # sem watch
```

Conecte um provedor de WhatsApp apontando `WAHA_URL` (ou as variáveis da Meta) para a
sua instância; os webhooks ficam em `/api/webhooks/waha` e `/api/webhooks/meta`. Defina
`OPENROUTER_API_KEY` para a assistente rascunhar respostas livres — sem ela, o motor
responde só pela lista aprovada, que é também o comportamento quando o modelo falha.

## Como testar

Os mesmos comandos do CI:

```bash
npm run check        # typecheck + lint
npm run format:check
npm test             # 76 testes de unidade e integração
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

**Precisa de conta WhatsApp Business para experimentar?** Não. Rode o seed de
demonstração: caixa, agenda e relatórios funcionam inteiramente offline. Provedor só é
necessário para entrega real de mensagens.

**Quanto custa a IA?** Sem `OPENROUTER_API_KEY`, nada — só a lista aprovada responde.
Com ela, a tela de ajustes mostra o custo estimado por 100 mensagens a partir das
variáveis de preço do `.env.example`; a estimativa é um cálculo, não uma medição, e o
preço dos modelos muda.

**Dá para usar num negócio real?** O código tem forma de produção (autenticação,
isolamento, limites, webhooks verificados por assinatura), mas sai com dados fictícios
e sem história de hospedagem: você roda no seu servidor e conecta seus provedores.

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

Sem telemetria, sem analytics, sem requisição a terceiros em execução. O banco da
demonstração é local (`data/alba.sqlite`, fora do git). Em produção, só os provedores
que você configurar são tocados: seu provedor de WhatsApp, seu SMTP, o OpenRouter quando
há chave e o Mercado Pago quando pagamentos estão ligados.

---

Feito por Edson Cantuaria · [edsondev.com.br](https://edsondev.com.br). O Ateliê
Horizonte, seus clientes e seus preços são fictícios.
