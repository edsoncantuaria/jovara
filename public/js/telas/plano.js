'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const P = A.pagamento;
  const main = document.getElementById('conteudo');
  let boot;
  let recibos = [];
  const esc = { plano: 'studio', modo: 'full', parcelas: 3, valor: '' };
  const MODOS = () => ({ full: L('All at once', 'À vista', 'Al contado'), card: L('Credit card (2–12x)', 'Cartão de crédito (2–12x)', 'Tarjeta de crédito (2–12x)'), installments: L('Split into 2–12 payments', 'Dividir em 2–12 pagamentos', 'Dividir en 2–12 pagos'), half: L('Half now, half later', 'Metade agora, metade depois', 'Mitad ahora, mitad después'), partial: L('Part of it now', 'Pagar uma parte agora', 'Pagar una parte ahora') });
  const NOMES = { studio: { en: 'Studio', pt: 'Estúdio', es: 'Estudio' }, team: { en: 'Team', pt: 'Equipe', es: 'Equipo' } };
  const INCLUI = { studio: { en: 'One number, 1 assistant, up to 2 people.', pt: 'Um número, 1 assistente, até 2 pessoas.', es: 'Un número, 1 asistente, hasta 2 personas.' }, team: { en: 'One number, 1 assistant, up to 8 people.', pt: 'Um número, 1 assistente, até 8 pessoas.', es: 'Un número, 1 asistente, hasta 8 personas.' } };
  const plano = () => boot.plans.find((p) => p.id === esc.plano);
  const partes = () => P.partes(plano().cents, esc.modo, { parcelas: esc.parcelas, valor: P.centavos(esc.valor) });
  const quando = (i) => (i === 0 ? L('now', 'agora', 'ahora') : `+${i * 30} ${L('days', 'dias', 'días')}`);
  const saldo = (r) => r.parts.filter((p) => p.status !== 'paid').reduce((t, p) => t + p.amountCents, 0);

  function resumo() {
    const ps = partes();
    const el = main.querySelector('[data-resumo]');
    if (!ps) {
      el.innerHTML = `<p class="aviso alerta" role="alert">${L('Type an amount from', 'Digite um valor a partir de', 'Escribe un importe desde')} ${A.brl(P.MINIMO)} ${L('and below the total', 'e menor que o total', 'y menor que el total')} (${A.brl(plano().cents)}).</p>`;
      return;
    }
    el.innerHTML = `<p class="mudo peq">${L('Pay now', 'A pagar agora', 'A pagar ahora')}</p><p class="total-agora" data-agora>${A.brl(ps[0])}</p>
      <ul class="parcelas">${esc.modo === 'card' ? `<li><span>${esc.parcelas}x ${L('on your card · any interest is shown by Mercado Pago', 'no cartão · juros, se houver, aparecem no Mercado Pago', 'en tu tarjeta · los intereses, si los hay, los muestra Mercado Pago')}</span><b>${A.brl(Math.round(ps[0] / esc.parcelas))}</b></li>` : ps.map((v, i) => `<li><span>${ps.length > 1 ? `${i + 1}/${ps.length} · ` : ''}${quando(i)}</span><b>${A.brl(v)}</b></li>`).join('')}</ul>
      <p class="peq mudo">${L('Total', 'Total', 'Total')} ${A.brl(plano().cents)} · ${L('Balance after this payment', 'Saldo depois deste pagamento', 'Saldo tras este pago')} <b data-saldo>${A.brl(plano().cents - ps[0])}</b></p>`;
  }

  function pintarRecibos() {
    main.querySelector('[data-recibos]').innerHTML = recibos.length ? recibos.map((r) => {
      const aberto = saldo(r);
      const proxima = r.parts.find((p) => p.status !== 'paid');
      return `<div class="recibo"><div class="linha-f entre"><b>${L('Receipt', 'Recibo', 'Recibo')} #${r.number} · ${U.esc(A.tx(NOMES[r.planId]))}${r.installments > 1 ? ` · ${r.installments}x ${L('card', 'no cartão', 'tarjeta')}` : ''}</b>${U.selo(aberto ? 'alerta' : 'ok', aberto ? `${L('Balance', 'Saldo', 'Saldo')} ${A.brl(aberto)}` : L('Paid in full', 'Quitado', 'Pagado'))}</div>
        <ul class="parcelas">${r.parts.map((p) => `<li><span>${p.seq}/${r.parts.length} · ${p.status === 'paid' ? `${L('paid', 'paga', 'pagada')} ${A.dataCurta(new Date(p.paidAt).toISOString().slice(0, 10))}` : L('open', 'em aberto', 'pendiente')}</span><b>${A.brl(p.amountCents)}</b></li>`).join('')}</ul>
        ${proxima ? `<div class="linha-f"><button type="button" class="btn" data-acao="quitar" data-id="${proxima.id}">${r.parts.filter((p) => p.status !== 'paid').length > 1 ? L('Pay next installment', 'Pagar próxima parcela', 'Pagar siguiente cuota') : L('Pay the remaining', 'Pagar o restante', 'Pagar el resto')}</button></div>` : ''}</div>`;
    }).join('') : `<p class="mudo">${L('No receipts yet.', 'Nenhum recibo ainda.', 'Aún no hay recibos.')}</p>`;
  }

  const custoIa = (rel) => {
    const { assumption: a, current: r } = rel;
    const nota = L(
      `Estimate, not measured: about ${A.usd(a.usdPer100)} per 100 client messages, assuming ${a.openPer100} open questions and ${a.translationsPer100} translations per 100 messages at US$ ${a.usdPerMillion[0]} / ${a.usdPerMillion[1]} per million tokens in / out. Prices change. WhatsApp fees, server and taxes are not included.`,
      `Estimativa, não medida: cerca de ${A.usd(a.usdPer100)} a cada 100 mensagens de clientes, supondo ${a.openPer100} perguntas abertas e ${a.translationsPer100} traduções a cada 100 mensagens a US$ ${a.usdPerMillion[0]} / ${a.usdPerMillion[1]} por milhão de tokens de entrada / saída. O preço muda. Não inclui tarifas do WhatsApp, servidor nem impostos.`,
      `Estimación, no medida: unos ${A.usd(a.usdPer100)} por cada 100 mensajes, suponiendo ${a.openPer100} preguntas abiertas y ${a.translationsPer100} traducciones por cada 100 mensajes a US$ ${a.usdPerMillion[0]} / ${a.usdPerMillion[1]} por millón de tokens de entrada / salida. El precio cambia. No incluye tarifas de WhatsApp, servidor ni impuestos.`,
    );
    return `<section class="cartao pilha" style="margin-top:20px"><h2 class="titulo-i">${L('AI usage cost', 'Custo de uso da IA', 'Coste de uso de la IA')}${U.info(nota)}</h2>
      <p><b class="total-agora">${A.usd(r.aiCostUsd)}</b><br><span class="mudo peq">${L('measured, last 30 days', 'medido, últimos 30 dias', 'medido, últimos 30 días')} · ${r.aiCalls} ${L('model calls', 'chamadas ao modelo', 'llamadas al modelo')}</span></p>
      <p><b>≈ ${A.usd(a.usdPer100)}</b> ${L('per 100 messages', 'a cada 100 mensagens', 'por cada 100 mensajes')}<br><span class="mudo peq">${L('estimate, see the ⓘ for the assumption', 'estimativa, veja o ⓘ para a premissa', 'estimación, mira el ⓘ para la suposición')}</span></p></section>`;
  };

  /* Vai para o checkout do Mercado Pago; sem credenciais no servidor, diz isso em vez de fingir. */
  async function irParaCheckout(chamada) {
    try {
      const r = await chamada();
      location.href = r.checkoutUrl;
    } catch (err) {
      const naoConfigurado = err.code === 'not_configured';
      await U.modal({ titulo: naoConfigurado ? L('Payments are not set up here', 'Pagamentos não estão configurados aqui', 'Los pagos no están configurados aquí') : L('Could not open the payment', 'Não foi possível abrir o pagamento', 'No se pudo abrir el pago'), ok: L('Understood', 'Entendi', 'Entendido'), semCancelar: true, corpo: `<p>${naoConfigurado ? L('This server has no Mercado Pago credentials. Nothing was charged and no receipt was created.', 'Este servidor não tem credenciais do Mercado Pago. Nada foi cobrado e nenhum recibo foi criado.', 'Este servidor no tiene credenciales de Mercado Pago. No se cobró nada ni se creó ningún recibo.') : A.erroTexto(err)}</p>` });
    }
  }

  U.acoes({
    pagar: async () => {
      const ps = partes();
      if (!ps) { U.aviso(L('Check the amount first.', 'Confira o valor antes.', 'Revisa el importe primero.')); return; }
      const corpo = { planId: esc.plano, mode: esc.modo };
      if (esc.modo === 'installments' || esc.modo === 'card') corpo.installments = esc.parcelas;
      if (esc.modo === 'partial') corpo.partialCents = P.centavos(esc.valor);
      const ok = await U.modal({ titulo: L('Pay on Mercado Pago', 'Pagar no Mercado Pago', 'Pagar en Mercado Pago'), ok: `${L('Pay', 'Pagar', 'Pagar')} ${A.brl(ps[0])}`, corpo: `<p>${L('You will leave Trivon to pay on Mercado Pago. The receipt appears here after the payment is confirmed.', 'Você vai sair da Trivon para pagar no Mercado Pago. O recibo aparece aqui depois que o pagamento for confirmado.', 'Saldrás de Trivon para pagar en Mercado Pago. El recibo aparece aquí cuando se confirme el pago.')}</p>` });
      if (ok) irParaCheckout(() => A.api.post('/billing/purchase', corpo));
    },
    quitar: (b) => irParaCheckout(() => A.api.post(`/billing/parts/${b.dataset.id}/pay`)),
  });

  (async () => {
    boot = await A.boot();
    A.shell('plano.html', L('Plan', 'Plano', 'Plan'), { boot });
    [recibos, esc.relatorio] = await Promise.all([A.api.get('/billing/receipts').then((r) => r.receipts), A.api.get('/reports?days=30')]);
    const atual = boot.business.plan;
    const status = boot.business.planStatus;
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1>${L('Plan', 'Plano', 'Plan')}</h1><p>${status === 'active' ? U.selo('ok', `${L('Current plan', 'Plano atual', 'Plan actual')}: ${A.tx(NOMES[atual])}`) : status === 'balance_due' ? U.selo('alerta', L('Balance due', 'Saldo a pagar', 'Saldo pendiente')) : U.selo('neutro', L('Trial', 'Teste', 'Prueba'))}</p></div></div>
      <fieldset class="planos" style="border-width:1px 0 0"><legend class="so-leitor">${L('Yearly plan', 'Plano anual', 'Plan anual')}</legend>${boot.plans.map((p) => `<label class="plano"><span class="nome"><input type="radio" name="plano" value="${p.id}"${p.id === esc.plano ? ' checked' : ''}><span><b>${U.esc(A.tx(NOMES[p.id]))}</b><br><span class="mudo peq">${A.tx(INCLUI[p.id])}</span></span></span><span class="preco">${A.brl(p.cents)}<small>${L('per year', 'por ano', 'al año')}</small></span></label>`).join('')}</fieldset>
      <div class="checkout"><section class="cartao pilha"><h2>${L('How to pay', 'Como pagar', 'Cómo pagar')}</h2>${Object.entries(MODOS()).map(([k, v]) => `<label class="escolha"><input type="radio" name="modo" value="${k}"${k === esc.modo ? ' checked' : ''}><b>${v}</b></label>`).join('')}
        <label class="campo" data-campo="installments" hidden>${L('Number of installments', 'Número de parcelas', 'Número de cuotas')}<select name="parcelas">${Array.from({ length: 11 }, (_, i) => i + 2).map((n) => `<option value="${n}"${n === esc.parcelas ? ' selected' : ''}>${n}x</option>`).join('')}</select></label>
        <label class="campo" data-campo="partial" hidden>${L('Amount to pay now (R$)', 'Valor a pagar agora (R$)', 'Importe a pagar ahora (R$)')}<input name="valor" inputmode="decimal" placeholder="300,00"></label></section>
        <aside class="cartao pilha"><h2>${L('Summary', 'Resumo', 'Resumen')}</h2><div data-resumo class="pilha"></div><button type="button" class="btn primario" data-acao="pagar">${L('Continue to payment', 'Continuar para o pagamento', 'Continuar al pago')} ${U.seta}</button></aside></div>
      <section class="cartao" style="margin-top:20px"><h2>${L('Receipts and balance', 'Recibos e saldo', 'Recibos y saldo')}</h2><div data-recibos></div></section>${custoIa(esc.relatorio)}</div>`;
    main.addEventListener('input', (ev) => {
      const { name, value } = ev.target;
      if (!(name in esc)) return;
      esc[name] = name === 'parcelas' ? Number(value) : value;
      main.querySelectorAll('[data-campo]').forEach((c) => { c.hidden = c.dataset.campo !== (esc.modo === 'card' ? 'installments' : esc.modo); });
      resumo();
    });
    resumo();
    pintarRecibos();
  })();
})(window.Alba);
