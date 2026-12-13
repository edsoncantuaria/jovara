'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  const PERIODOS = [7, 10, 30];
  let dias = Number(new URLSearchParams(location.search).get('days'));
  if (!PERIODOS.includes(dias)) dias = 10;
  let dados = null;

  const MOTIVOS = () => ({
    'no-answer': L('No approved answer', 'Sem resposta aprovada', 'Sin respuesta aprobada'),
    price: L('Price not on the list', 'Preço fora da lista', 'Precio fuera de la lista'),
    refund: L('Refund request', 'Pedido de reembolso', 'Pedido de reembolso'),
  });
  const intervalo = (r) => `${A.dataCurta(r.from)} – ${A.dataCurta(r.to)}`;

  /* Comparação com o período anterior, em texto: nunca só por cor. */
  function variacao(atual, anterior, unidade = '') {
    const d = atual - anterior;
    const sinal = d > 0 ? '▲ +' : d < 0 ? '▼ −' : '= ';
    const valor = Math.abs(d);
    const quanto = unidade === '%' ? `${valor} pp` : unidade === 'money' ? A.brl(valor).replace(/[.,]00$/, '') : A.num(valor);
    return `${sinal}${d === 0 ? '' : quanto} ${L('vs previous period', 'vs período anterior', 'vs periodo anterior')}${d === 0 ? ` (${unidade === 'money' ? A.brl(anterior) : A.num(anterior)})` : ''}`;
  }

  function grafico(r) {
    const max = Math.max(1, ...r.byDay.map((d) => d.total));
    const passo = max > 20 ? 10 : 5;
    const linhas = Array.from({ length: Math.floor(max / passo) }, (_, i) => (i + 1) * passo);
    const grade = linhas.map((v) => `<span class="grade" style="--f:${(v / max) * 0.85}"><small>${v}</small></span>`).join('');
    const colunas = r.byDay.map((d) => `<div class="col-g"><b>${d.total || ''}</b>${['pt', 'es', 'en'].map((l) => (d[l] ? `<i class="c-${l}" style="height:${(d[l] / max) * 85}%"></i>` : '')).join('')}</div>`).join('');
    const passoEixo = Math.ceil(r.byDay.length / 10);
    const eixo = r.byDay.map((d, i) => `<span>${i % passoEixo === 0 ? d.date.slice(-2) : ''}</span>`).join('');
    return `<div class="grafico" role="img" aria-label="${L('Client messages per day, by language.', 'Mensagens de clientes por dia e idioma.', 'Mensajes de clientes por día e idioma.')} ${intervalo(r)}">${grade}${colunas}</div><div class="eixo-g">${eixo}</div><p class="eixo-mes">${intervalo(r)}</p>`;
  }

  function motivos(r) {
    const nomes = MOTIVOS();
    const lista = Object.entries(r.reasons).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...lista.map(([, n]) => n));
    return `<ul class="motivos">${lista.map(([k, n]) => `<li><a href="conversas.html?motivo=${k}" class="motivo-link" aria-label="${U.esc(`${nomes[k]}: ${n}. ${L('Open these conversations', 'Abrir estas conversas', 'Abrir estas conversaciones')}`)}"><span>${nomes[k]}</span><b>${n}</b><i style="transform:scaleX(${n / max})" aria-hidden="true"></i></a></li>`).join('')}</ul>`;
  }

  /* Só para leitor de tela: o gráfico visível já mostra os totais. */
  const tabela = (r) => `<table class="so-leitor"><caption>${L('Client messages per day', 'Mensagens de clientes por dia', 'Mensajes de clientes por día')}</caption><thead><tr><th scope="col">${L('Day', 'Dia', 'Día')}</th><th scope="col">EN</th><th scope="col">ES</th><th scope="col">PT</th><th scope="col">Total</th></tr></thead><tbody>${r.byDay.map((d) => `<tr><th scope="row">${A.dataCurta(d.date)}</th><td>${d.en}</td><td>${d.es}</td><td>${d.pt}</td><td>${d.total}</td></tr>`).join('')}</tbody></table>`;

  const taxa = (r) => (r.conversations ? Math.round((r.resolvedByAlba / r.conversations) * 100) : 0);

  function custo(r, premissa) {
    const por100 = A.usd(premissa.usdPer100);
    const medido = r.aiCalls ? `${A.usd(r.aiCostUsd)} · ${r.aiCalls} ${L('model calls', 'chamadas ao modelo', 'llamadas al modelo')}` : L('No model calls in this period.', 'Nenhuma chamada ao modelo neste período.', 'Ninguna llamada al modelo en este periodo.');
    const nota = L(`Assumption, not measured: about ${premissa.openPer100} open questions and ${premissa.translationsPer100} translations per 100 messages, at US$ ${premissa.usdPerMillion[0]} / ${premissa.usdPerMillion[1]} per million tokens in / out.`, `Suposição, não medida: cerca de ${premissa.openPer100} perguntas abertas e ${premissa.translationsPer100} traduções a cada 100 mensagens, a US$ ${premissa.usdPerMillion[0]} / ${premissa.usdPerMillion[1]} por milhão de tokens de entrada / saída.`, `Suposición, no medida: unas ${premissa.openPer100} preguntas abiertas y ${premissa.translationsPer100} traducciones por cada 100 mensajes, a US$ ${premissa.usdPerMillion[0]} / ${premissa.usdPerMillion[1]} por millón de tokens de entrada / salida.`);
    return `<section class="cartao pilha"><h2 class="titulo-i">${L('Language model cost', 'Custo do modelo de linguagem', 'Costo del modelo de lenguaje')}${U.info(nota)}</h2>
      <p><b>${medido}</b><br><span class="mudo peq">${L('measured in this period', 'medido neste período', 'medido en este periodo')}</span></p>
      <p><b>≈ ${por100}</b> ${L('per 100 messages', 'a cada 100 mensagens', 'por cada 100 mensajes')}<br><span class="mudo peq">${L('estimate, see the ⓘ for the assumption', 'estimativa, veja o ⓘ para a premissa', 'estimación, mira el ⓘ para la suposición')}</span></p></section>`;
  }

  function pintar() {
    const { current: r, previous: p, assumption } = dados;
    const numero = (v, t, delta, href, ...notas) => {
      const miolo = `<span class="num-linha"><b>${v}</b><span>${t}</span></span><small class="delta">${delta}</small>${notas.map((n) => `<small>${n}</small>`).join('')}`;
      return href ? `<a class="num-item" href="${href}">${miolo}</a>` : `<div class="num-item">${miolo}</div>`;
    };
    const depois = r.bookedAfter ? [`${r.bookedAfter} ${L('more booked after the period', 'já marcadas depois do período', 'más ya reservadas tras el periodo')}`] : [];
    main.querySelector('[data-rel]').innerHTML = `
      <div class="numeros">${numero(r.bookingsViaAlba, L('bookings made by Trivon', 'reservas feitas pelo Trivon', 'reservas hechas por Trivon'), variacao(r.bookingsViaAlba, p.bookingsViaAlba), 'agenda.html', `${L('of', 'de', 'de')} ${r.bookings} ${L('on the schedule', 'na agenda', 'en la agenda')}`, ...depois)}${numero(A.brl(r.valueViaAlbaCents).replace(/[.,]00$/, ''), L('booked through Trivon', 'reservado pela Trivon', 'reservado con Trivon'), variacao(r.valueViaAlbaCents, p.valueViaAlbaCents, 'money'), 'agenda.html', L('at list price, not money received', 'a preço de tabela, não é valor recebido', 'a precio de lista, no es dinero recibido'))}${numero(`${taxa(r)}%`, L('resolved without the team', 'resolvidas sem a equipe', 'resueltas sin el equipo'), variacao(taxa(r), taxa(p), '%'), 'conversas.html?status=resolvida', `${r.resolvedByAlba} ${L('of', 'de', 'de')} ${r.conversations} ${L('conversations', 'conversas', 'conversaciones')}`)}${numero(r.handedOff, L('handed to the team', 'passadas para a equipe', 'pasadas al equipo'), variacao(r.handedOff, p.handedOff), 'conversas.html?status=waiting', `${r.openWithAlba} ${L('still open with Trivon', 'ainda abertas com a Trivon', 'aún abiertas con Trivon')}`)}</div>
      <div class="rel"><section class="cartao pilha"><h2>${L('Messages by language', 'Mensagens por idioma', 'Mensajes por idioma')}</h2><p class="mudo peq"><b>${r.messages}</b> ${L('client messages in the period', 'mensagens de clientes no período', 'mensajes de clientes en el periodo')} · ${variacao(r.messages, p.messages)}</p><div class="legenda">${['en', 'es', 'pt'].map((l) => `<span><i class="c-${l}"></i>${A.nomeLingua(l)}: <b>${r.byLanguage[l]}</b></span>`).join('')}</div>${grafico(r)}${tabela(r)}</section>
      <div class="pilha"><aside class="cartao pilha"><h2 class="titulo-i">${L('Why Trivon handed off', 'Por que o Trivon passou adiante', 'Por qué Trivon derivó')}${U.info(L('Select a reason to open those conversations.', 'Toque num motivo para abrir essas conversas.', 'Toca un motivo para abrir esas conversaciones.'))}</h2>${motivos(r)}
        <a class="lnk" href="faq.html">${L('Add the missing answers', 'Cadastrar as respostas que faltam', 'Añadir las respuestas que faltan')}</a></aside>${custo(r, assumption)}</div></div>`;
  }

  function csv() {
    const r = dados.current;
    const linhas = [['date', 'messages_en', 'messages_es', 'messages_pt', 'total'], ...r.byDay.map((d) => [d.date, d.en, d.es, d.pt, d.total]), ['total', r.byLanguage.en, r.byLanguage.es, r.byLanguage.pt, r.messages]];
    return linhas.map((l) => l.join(',')).join('\r\n');
  }

  async function carregar() {
    dados = await A.api.get(`/reports?days=${dias}`);
    pintar();
  }

  (async () => {
    const boot = await A.boot();
    A.shell('relatorios.html', L('Reports', 'Relatórios', 'Informes'), { boot });
    const rotulo = { 7: L('Last 7 days', 'Últimos 7 dias', 'Últimos 7 días'), 10: L('Last 10 days', 'Últimos 10 dias', 'Últimos 10 días'), 30: L('Last 30 days', 'Últimos 30 dias', 'Últimos 30 días') };
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1>${L('Reports', 'Relatórios', 'Informes')}</h1><p>${boot.business.demo ? L('Demonstration data', 'Dados de demonstração', 'Datos de demostración') : boot.business.name}</p></div><div class="linha-f"><label><span class="so-leitor">${L('Period', 'Período', 'Periodo')}</span><select class="sel" data-periodo>${PERIODOS.map((d) => `<option value="${d}"${d === dias ? ' selected' : ''}>${rotulo[d]}</option>`).join('')}</select></label><button type="button" class="btn" data-acao="csv">${L('Export CSV', 'Exportar CSV', 'Exportar CSV')}</button></div></div><div data-rel></div></div>`;
    main.querySelector('[data-periodo]').addEventListener('change', (ev) => { dias = Number(ev.target.value); carregar(); });
    U.acoes({
      csv: () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }));
        a.download = `trivon-${dados.current.from}-${dados.current.to}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      },
    });
    await carregar();
  })();
})(window.Alba);
