# Jovara: identidade e diferenciação

**Caderno de itinerário.** Papel branco (`#FFFFFF`) sobre campo neutro (`#F6F4F5`), tinta quase preta (`#21161D`) e uma única cor de ação, a framboesa profunda `#8E1F4F`. A prova do produto é um bilhete de itinerário: três mensagens chegam em espanhol, inglês e português com o horário do fuso de cada cliente, a resposta aprovada é citada, os horários livres aparecem e o canhoto destacável recebe o carimbo CONFIRMADO.

## Fingerprint (6 dimensões)

| Dimensão            | Jovara                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| Layout / composição | Partida assimétrica (texto à esquerda, bilhete à direita); casca com faixa de paradas, sem sidebar  |
| Tipografia          | Spectral (títulos, itálico numa palavra) + Figtree (interface) + DM Mono (rótulos, horas, códigos)  |
| Cor / campo         | Papel branco sobre campo neutro; framboesa só como ação e marca; ardósia só para link e informação  |
| Forma               | Raio 6 px em controle, 8 px em cartão, balão 12 px; canhoto de bilhete com entalhes semicirculares  |
| Navegação           | Faixa de itinerário numerada (01 Conversas · 02 Agenda · 03 Automação · 04 Relatórios · 05 Ajustes) |
| Movimento           | Bilhete que se desdobra, perfuração que desliza, carimbo que assenta com leve rotação               |

## Tokens

| Papel        | Token       | Valor     |
| ------------ | ----------- | --------- |
| Campo        | `--campo`   | `#F6F4F5` |
| Papel        | `--papel`   | `#FFFFFF` |
| Tinta        | `--tinta`   | `#21161D` |
| Ação / marca | `--acao`    | `#8E1F4F` |
| Link / info  | `--ardosia` | `#33566B` |
| Traço        | `--traco`   | `#E4D9DF` |

Estados sempre com cor, ícone e rótulo. Texto sobre framboesa é branco (contraste AA).

## Movimento

- Só `transform` e `opacity`: linhas do bilhete (420 ms, escalonadas), canhoto (520 ms), carimbo (360 ms), seções ao rolar (340 ms).
- `prefers-reduced-motion: reduce`: nada anima e tudo permanece visível e legível; testado em `e2e/behavior.spec.ts`.

## Ícones

Interface com paths do pacote `lucide-static` (ISC, `public/img/icons/LICENSE.txt`). A marca é o ícone Compass em branco dentro de um canhoto framboesa, o mesmo desenho em favicon, landing, login, sistema, README e `og.png`.

## Referências estudadas (sem cópia de código ou interface)

Refero (Raus: rótulos meta em maiúsculas e coluna assimétrica), React Bits (FoldText e AnimatedList: linhas que desdobram e assentam), Scrolltide (Fluxora: uma palavra serifada em itálico na manchete), Landingfolio (categoria travel/booking: prova do produto no centro), Navbar Gallery (Baukit: índice com contagens ao lado dos destinos) e CTA Gallery (ensaio em modal). Produtos da categoria: HiJiffy, Bookboost, Asksuite, Kelvia e Mews.
