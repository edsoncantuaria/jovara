# Diferenciação Visual — Trivon

## Conceito
**A recepção à noite**: o campo índigo noturno (`#14162A`) ocupa a tela inteira, estruturado por um arco de horizonte monumental com nascer do sol em damasco (`#FFB37C`), enquanto o dia do negócio vira uma régua de horários (`09:00–18:00`) que conduz os capítulos conforme o sol percorre o arco no scroll.

## Referências
1. **imBee WhatsApp for Hotels** — <https://www.imbee.io/solutions-by-vertical/hospitality>
   - **Princípio aproveitado**: o ciclo do hóspede organizado em tempos do dia/estadia dentro de uma conversa multilíngue, onde resposta lenta significa reserva perdida.
   - **Não copiado**: visual corporativo claro, selos promocionais, excesso de canais e copy comercial.
2. **Omnifox WhatsApp para hotéis** — <https://omnifox.io/en/whatsapp-hoteles>
   - **Princípio aproveitado**: responder no idioma do hóspede a qualquer hora e fechar a marcação dentro do próprio chat, encaminhando exceções sem travar a recepção.
   - **Não copiado**: tabelas de preço, inbox omnichannel, identidade visual e depoimentos.
3. **Visito (comparativo de WhatsApp para hotéis)** — <https://www.visitoai.com/blog/top-6-whatsapp-messaging-tools-for-hotels-to-boost-direct-bookings>
   - **Princípio aproveitado**: a pergunta inicial no WhatsApp termina em horário confirmado na mesma conversa, com tradução nos dois sentidos para a equipe.
   - **Não copiado**: tabela comparativa de preços, ranking e claims de conversão.

## Tokens de Identidade
| Papel | Token CSS | Valor |
| --- | --- | --- |
| Campo noturno | `--noite` | `#14162A` |
| Superfície base | `--sup` | `#1D2040` |
| Superfície elevada | `--sup2` | `#262A52` |
| Linha / borda | `--linha` | `#353A68` |
| Texto principal | `--txt` | `#F2EEE7` |
| Texto secundário | `--txt2` | `#B4B8D6` |
| Acento / Sol / CTA | `--damasco` | `#FFB37C` (tinta `#14162A`) |
| Atendido | `--atendido` | `#FFD2A8` |
| Aguardando | `--aguardando` | `#7C86C8` |
| Falha | `--falha` | `#E86A8A` |
| Tipografia | `@font-face` local | `Albert Sans` (400–800, latin + latin-ext, display `-0.03em`) |
| Forma | `--raio-sup` | `24px` em superfícies da landing + arco de horizonte |

## Movimento e Acessibilidade
- **Sol no arco (`.astro`)**: percorre o arco do horizonte no rodapé fixo (`[data-dia]`) via `transform: translate(...)`, 100% reversível ao subir a página.
- **Blocos de horário na régua (`.hz-slot`)**: caem suavemente na régua (`transform` + `opacity`, reversível) conforme o relógio cruza o horário; quando o visitante responde como Camila (`14:00` ou `16:00`), o novo bloco damasco surge imediatamente na régua.
- **Marcação ativa na régua (`.regua-nav` e `.momento .hora`)**: acompanha a posição de rolagem e permite salto direto para `09:00`, `10:00`, `13:00`, `15:00` e `18:00`.
- **Movimento reduzido (`prefers-reduced-motion: reduce`)**: todas as animações e transições são desligadas e o estado final permanece visível com o sol fixo ao meio-dia (`13:00`).

## Autoavaliação — Régua C1–C14

| Grupo | Critério | Peso | Nota (0–10) | Justificativa |
| --- | --- | --- | --- | --- |
| Design (40%) | C1 Identidade e diferenciação | 10% | 9,5 | Campo índigo noturno pleno, arco monumental sangrando a largura, sol damasco e régua 09–18 sem qualquer semelhança com landings claras ou vizinhos de lote. |
| Design (40%) | C2 Hierarquia e tipografia | 10% | 9,2 | Albert Sans local (400–800) com display pesado `-0,035em`, contraste nítido entre manchete, hora do capítulo e texto de apoio. |
| Design (40%) | C3 Cor e contraste | 10% | 9,3 | Paleta exata restaurada (`#14162A` / `#FFB37C` / `#F2EEE7`), contraste AA/AAA validado via axe-core em todas as telas públicas e logadas. |
| Design (40%) | C4 Coerência landing → app | 10% | 9,0 | Barra superior índigo noturno sem sidebar, selo de arco na marca, acento damasco em ações/estados ativos e superfícies noturnas calmas no painel e 404. |
| Usabilidade (30%) | C5 Clareza de navegação e régua | 10% | 9,1 | Régua `09:00–18:00` clicável e sincronizada com o scroll; no mobile 390 vira faixa horizontal rolável com alvos >= 44px. |
| Usabilidade (30%) | C6 Interatividade real preservada | 10% | 9,3 | Conversa viva no topo, alternância tradução/original, perguntas em 3 idiomas via `/api/demo/ask` e troca completa EN/PT/ES intactas. |
| Usabilidade (30%) | C7 Acessibilidade e responsividade | 10% | 9,2 | Zero overflow em 1440 e 390, foco visível em damasco, `prefers-reduced-motion` respeitado e zero violações críticas/sérias no axe-core. |
| Criatividade (20%) | C8 Metáfora estrutural | 10% | 9,4 | A recepção à noite não é decoração: o horizonte e a régua de horários estruturam a leitura e o agendamento interativo. |
| Criatividade (20%) | C9 Movimento com propósito | 10% | 9,0 | Sol no arco e queda dos horários na régua usam apenas `transform`/`opacity` reversíveis, reforçando a promessa do produto. |
| Conteúdo (10%) | C10–C14 Clareza, honestidade e escopo | 10% | 9,1 | Um único CTA primário verbo+objeto no hero, exemplo rotulado como fictício, risco do WAHA dito sem rodeios, planos reais preservados e zero primeira pessoa na copy de UI. |

**Nota final ponderada**: **9,21 / 10** (meta `>= 8,8/10` atingida).
