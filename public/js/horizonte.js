'use strict';
/* A faixa "horizonte": o dia, do abrir ao fechar, com horários sobre a linha. */
(function (A) {
  const U = A.ui;
  const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  const hhmm = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  A.addMinutes = (h, m) => hhmm(min(h) + m);

  /* faixas: [{quem, staffId, fechado, trilhaRotulo, slots:[{ini, fim, tipo, texto, novo}]}]; horas: {abre, fecha} do negócio. */
  A.horizonte = (faixas, rotulo, horas, opcoes = {}) => {
    const { abre, fecha } = horas;
    const total = (fecha - abre) * 60;
    const pct = (h) => ((min(h) - abre * 60) / total) * 100;
    const slot = (s) => `<span class="hz-slot ${s.tipo}${s.novo ? ' hz-sobe' : ''}" style="left:${pct(s.ini)}%;width:calc(${pct(s.fim) - pct(s.ini)}% - 2px)">${U.esc(s.texto || s.ini)}${s.nome ? `<span class="hz-nome">&nbsp;· ${U.esc(s.nome)}</span>` : ''}</span>`;
    const marcas = [];
    for (let h = abre; h <= fecha; h += 2) marcas.push(h);
    if (marcas[marcas.length - 1] !== fecha && fecha - marcas[marcas.length - 1] >= 2) marcas.push(fecha);
    const eixo = marcas.map((h) => `<span style="left:${((h - abre) / (fecha - abre)) * 100}%">${h}:00</span>`).join('');
    const descricao = faixas.flatMap((f) => f.slots.map((s) => `${f.quem || ''} ${s.ini}–${s.fim} ${s.texto || ''}`)).join('; ');
    const interativo = Boolean(opcoes && opcoes.interativo);
    const roleAttr = interativo ? `role="region" aria-label="${U.esc(rotulo)}"` : `role="img" aria-label="${U.esc(`${rotulo}. ${descricao}`)}"`;
    const renderFaixa = (f) => {
      const trilha = interativo && !f.fechado
        ? `<button type="button" class="hz-trilha" data-acao="livres" data-id="${U.esc(f.staffId || '')}" aria-label="${U.esc(f.trilhaRotulo || rotulo)}"></button>`
        : (!f.fechado && interativo === false ? '' : '');
      const classe = `hz-faixa${f.fechado ? ' hz-fechada' : ' hz-aberta'}`;
      return `<div class="${classe}">${f.quem ? `<span class="hz-quem">${U.esc(f.quem)}</span>` : ''}${trilha}${f.slots.map(slot).join('')}${f.vazio && !f.slots.length ? `<span class="hz-vazio">${U.esc(f.vazio)}</span>` : ''}</div>`;
    };
    return `<div class="hz" ${roleAttr}>${faixas.map(renderFaixa).join('')}<div class="hz-eixo">${eixo}</div></div>`;
  };

  const vazio = (boot, data) => {
    const dia = new Date(`${data}T12:00:00Z`).getUTCDay();
    if (dia === boot.business.closedWeekday) return A.L('Closed', 'Fechado', 'Cerrado');
    return data < boot.today ? A.L('No bookings', 'Sem reservas', 'Sin reservas') : A.L('No bookings yet', 'Sem reservas ainda', 'Sin reservas aún');
  };

  /* Faixas de um dia da agenda, uma por pessoa que atende. `reservas` já vem filtrada para ativas. */
  A.faixasDoDia = (boot, reservas, data, novoId) => {
    const servico = (id) => boot.services.find((s) => s.id === id);
    const cliente = (id) => boot.customers.find((c) => c.id === id);
    const diaFechado = new Date(`${data}T12:00:00Z`).getUTCDay() === boot.business.closedWeekday;
    return boot.team.filter((p) => p.role !== 'staff').map((p) => ({
      quem: p.name,
      staffId: p.id,
      fechado: diaFechado,
      trilhaRotulo: `${A.L('See free times with', 'Ver horários livres com', 'Ver horarios libres con')} ${p.name}`,
      vazio: vazio(boot, data),
      slots: reservas.filter((b) => b.date === data && servico(b.serviceId).staffId === p.id).map((b) => ({
        ini: b.start,
        fim: A.addMinutes(b.start, servico(b.serviceId).minutes),
        nome: (cliente(b.customerId)?.name || '').split(' ')[0],
        tipo: b.id === novoId ? 'novo' : 'marcado',
        novo: b.id === novoId,
      })),
    }));
  };
})(window.Alba);
