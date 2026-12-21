'use strict';
/* Cartão de conversa, fio de mensagens e painel "Cliente e reservas". */
(function (A) {
  const U = A.ui;
  const L = A.L;
  A.originaisAbertos = new Set();

  A.situacao = (c) => ({
    waiting: U.selo('alerta', L('Waiting for team', 'Aguardando equipe', 'Esperando al equipo')),
    alba: U.selo('info', L('With Jovara', 'Com o Jovara', 'Con Jovara')),
    mine: U.selo('neutro', L('With the team', 'Com a equipe', 'Con el equipo')),
    resolved: U.selo('ok', L('Resolved', 'Resolvida', 'Resuelta')),
  })[c.status];

  const primeiroNome = (nome) => nome.split(' ')[0];
  const quando = (c, hoje) => (c.lastDate === hoje ? c.lastTime : A.dataCurta(c.lastDate));
  const remetente = (c, boot) => {
    if (!c.preview) return '';
    const nome = { customer: primeiroNome(c.customer.name), alba: boot.assistant.name, team: L('You', 'Você', 'Tú'), note: L('Note', 'Nota', 'Nota'), system: '' }[c.preview.author];
    return nome ? `<b class="remetente">${U.esc(nome)}:</b> ` : '';
  };
  const naoLidas = (n) => `<span class="nao-lidas">${n}<span class="so-leitor"> ${L('unread', 'não lidas', 'sin leer')}</span></span>`;

  A.cartaoConversa = (c, atual, boot) => `<li><a class="item${c.unread ? ' nova' : ''}" href="conversa.html?id=${c.id}" data-conv="${c.id}"${atual ? ' aria-current="true"' : ''}>
    <span class="l1"><b class="elipse">${U.esc(c.customer.name)}</b><time>${quando(c, boot.today)}</time></span>
    <span class="l2"><span class="elipse">${remetente(c, boot)}${U.esc(c.preview ? previewTexto(c.preview) : '')}</span>${c.unread ? naoLidas(c.unread) : ''}</span>
    <span class="l3">${A.situacao(c)} ${U.selo('neutro', c.customer.lang.toUpperCase())}</span></a></li>`;

  /* Eventos do sistema vêm como JSON no corpo; aqui viram frase na língua da interface. */
  const dataEvento = (iso) => A.dataLonga(iso);
  const EVENTOS = {
    took_over: () => L('Conversation taken over. Jovara stays quiet.', 'Conversa assumida. O Jovara fica quieto.', 'Conversación tomada. Jovara queda en silencio.'),
    returned: () => L('Returned to Jovara.', 'Devolvida para o Jovara.', 'Devuelta a Jovara.'),
    reopened: () => L('Conversation reopened.', 'Conversa reaberta.', 'Conversación reabierta.'),
    resolved: () => L('Conversation resolved.', 'Conversa resolvida.', 'Conversación resuelta.'),
    booking_moved: (e) => L(`Booking moved to ${dataEvento(e.date)}, ${e.time}.`, `Reserva movida para ${dataEvento(e.date)}, ${e.time}.`, `Reserva movida al ${dataEvento(e.date)}, ${e.time}.`),
    booking_cancelled: (e) => L(`Booking of ${dataEvento(e.date)} cancelled.${e.refundDue ? ' Refund due.' : ''}`, `Reserva de ${dataEvento(e.date)} cancelada.${e.refundDue ? ' Reembolso a fazer.' : ''}`, `Reserva del ${dataEvento(e.date)} cancelada.${e.refundDue ? ' Reembolso pendiente.' : ''}`),
  };
  const textoEvento = (corpo) => {
    try {
      const e = JSON.parse(corpo);
      return EVENTOS[e.event] ? EVENTOS[e.event](e) : '';
    } catch {
      return '';
    }
  };
  function previewTexto(preview) {
    return preview.author === 'system' ? textoEvento(preview.text) : preview.text;
  }

  const FONTES = {
    faq: L('from the answers', 'das respostas aprovadas', 'de las respuestas'),
    schedule: L('from the schedule', 'da agenda', 'de la agenda'),
    menu: L('from the menu', 'do menu', 'del menú'),
    handoff: L('passed to the team', 'passou para a equipe', 'pasó al equipo'),
    ai: L('answer from approved texts', 'resposta de textos aprovados', 'respuesta de textos aprobados'),
  };
  const ENTREGA = {
    failed: L('Not delivered', 'Não entregue', 'No entregado'),
    not_configured: L('WhatsApp is not connected', 'WhatsApp não conectado', 'WhatsApp no conectado'),
  };
  const autor = (m, c, boot) => {
    if (m.author === 'customer') return `${U.esc(primeiroNome(c.customer.name))} ${U.selo('neutro', m.lang.toUpperCase())}`;
    if (m.author === 'team') return U.esc(boot.user.name);
    if (m.author === 'note') return L('Internal note · only the team sees it', 'Nota interna · só a equipe vê', 'Nota interna · solo la ve el equipo');
    return `${U.esc(boot.assistant.name)}${m.source ? ` · ${FONTES[m.source]}` : ''}`;
  };

  const rotuloOriginal = (m, aberto) => (aberto ? L('Hide original', 'Ocultar original', 'Ocultar original') : `${L('See original', 'Ver original', 'Ver original')} (${m.lang.toUpperCase()})`);
  const animar = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reanimar = (el, classe) => { el.classList.remove('troca-entra', 'troca-sai'); void el.offsetWidth; el.classList.add(classe); };

  /* Alterna original/tradução no próprio balão: o texto novo entra com fade e deslocamento curto (CSS,
     transform/opacity), sem redesenhar a conversa, então o foco e a posição de leitura ficam onde estão.
     Com prefers-reduced-motion a troca é instantânea. */
  A.alternarOriginal = (botao, m) => {
    const aberto = !A.originaisAbertos.has(m.id);
    if (aberto) A.originaisAbertos.add(m.id); else A.originaisAbertos.delete(m.id);
    botao.setAttribute('aria-expanded', String(aberto));
    const rotulo = botao.querySelector('.ver-rotulo');
    rotulo.textContent = rotuloOriginal(m, aberto);
    const orig = botao.closest('.balao').querySelector('.orig');
    if (!aberto) {
      if (!orig) return;
      if (!animar()) { orig.remove(); return; }
      reanimar(orig, 'troca-sai');
      orig.addEventListener('animationend', () => orig.remove(), { once: true });
    } else if (!orig) {
      const p = document.createElement('p');
      p.className = 'orig';
      p.lang = m.lang;
      p.textContent = m.original;
      botao.before(p);
      if (animar()) reanimar(p, 'troca-entra');
    }
    if (animar()) reanimar(rotulo, 'troca-entra');
  };

  function balao(m, c, boot) {
    if (m.author === 'system') return `<p class="sys">${U.esc(textoEvento(m.text))} · ${m.time}</p>`;
    const chave = m.id;
    const aberto = A.originaisAbertos.has(chave);
    const entrega = ENTREGA[m.delivery] && m.author !== 'note' && m.author !== 'customer' ? `<p class="entrega">${U.esc(ENTREGA[m.delivery])}</p>` : '';
    return `<div class="balao ${m.author}">
      <div class="autor">${autor(m, c, boot)} · ${m.time}</div>
      <p>${U.esc(m.text)}</p>
      ${m.original && aberto ? `<p class="orig" lang="${m.lang}">${U.esc(m.original)}</p>` : ''}
      ${m.original ? `<button type="button" class="lnk ver" data-acao="original" data-id="${chave}" aria-expanded="${aberto}"><span class="ver-rotulo">${rotuloOriginal(m, aberto)}</span></button>` : ''}
      ${entrega}
    </div>`;
  }

  /* Horizonte dos horários oferecidos; o escolhido sobe uma única vez. */
  A.horizonteOferta = (detail, boot, m) => {
    const oferta = m.offer;
    const dados = detail.ofertas[m.id];
    const servico = boot.services.find((s) => s.id === oferta.serviceId);
    const pessoa = boot.team.find((p) => p.id === servico.staffId);
    const reserva = m.bookingId ? detail.bookings.find((b) => b.id === m.bookingId) : null;
    const nome = A.ui.esc(detail.conversation.customer.name.split(' ')[0]);
    const ocupados = dados.dia.filter((b) => b.status === 'confirmed' && b.id !== m.bookingId && boot.services.find((s) => s.id === b.serviceId).staffId === pessoa.id)
      .map((b) => ({ ini: b.start, fim: A.addMinutes(b.start, boot.services.find((s) => s.id === b.serviceId).minutes), tipo: 'ocupado', texto: L('Taken', 'Ocupado', 'Ocupado') }));
    const livres = reserva ? [] : dados.livres.map((h) => ({ ini: h, fim: A.addMinutes(h, servico.minutes), tipo: 'livre' }));
    const novo = reserva && reserva.status === 'confirmed' && reserva.date === oferta.date ? [{ ini: reserva.start, fim: A.addMinutes(reserva.start, servico.minutes), tipo: 'novo', texto: nome, novo: A.recem === reserva.id }] : [];
    const chave = (tipo, texto) => `<li><i class="${tipo}" aria-hidden="true"></i>${U.esc(texto)}</li>`;
    const legenda = [...ocupados.map((s) => chave('ocupado', `${s.ini}–${s.fim} · ${L('another client', 'outro cliente', 'otro cliente')}`)),
      ...novo.map((s) => chave('novo', `${s.ini}–${s.fim} · ${L('booked for', 'reservado para', 'reservado para')} ${detail.conversation.customer.name.split(' ')[0]}`))].join('');
    const horas = { abre: boot.business.opensHour, fecha: boot.business.closesHour };
    return { reserva, html: `${A.horizonte([{ quem: pessoa.name, slots: [...ocupados, ...livres, ...novo] }], A.dataLonga(oferta.date), horas)}<ul class="hz-legenda">${legenda}</ul>` };
  };

  function blocoOferta(detail, boot, m) {
    const { reserva, html } = A.horizonteOferta(detail, boot, m);
    const oferta = m.offer;
    const servico = boot.services.find((s) => s.id === oferta.serviceId);
    const botoes = oferta.hours.filter((h) => detail.ofertas[m.id].livres.includes(h))
      .map((h) => `<button type="button" class="btn" data-acao="agendar" data-id="${m.id}|${h}">${L('Book', 'Marcar', 'Reservar')} ${h} ${U.seta}</button>`).join('');
    return `<div class="oferta"><p class="peq forte">${U.esc(A.serviceName(servico))} · ${A.dataCurta(oferta.date)} · ${A.pessoas(oferta.people)}</p>${html}
      ${reserva ? '' : `<div class="linha-f">${botoes || `<span class="mudo peq">${L('These times are no longer free.', 'Esses horários não estão mais livres.', 'Esos horarios ya no están libres.')}</span>`}</div>`}</div>`;
  }

  A.fio = (detail, boot) => {
    const { messages, conversation } = detail;
    const dia = messages.length ? messages[0].date : boot.today;
    return `<div class="fio"><div class="dia-sep">${A.dataLonga(dia)}</div>${messages.map((m) => balao(m, conversation, boot) + (m.offer ? blocoOferta(detail, boot, m) : '')).join('')}</div>`;
  };

  /* Rola até o fim começando num balão inteiro, com folga sob o cabeçalho. */
  A.rolarAoFim = (area) => {
    const fio = area.firstElementChild;
    fio.style.paddingBottom = '';
    const max = area.scrollHeight - area.clientHeight;
    if (max <= 0) return;
    const topo = (el) => el.getBoundingClientRect().top - fio.getBoundingClientRect().top;
    const inicio = [...fio.children].map((el) => topo(el) - 16).find((y) => y >= max);
    const sobra = inicio - max;
    if (sobra <= 180) fio.style.paddingBottom = `${18 + sobra}px`;
    area.scrollTop = area.scrollHeight;
  };

  /* Ao redesenhar: quem estava no fim continua no fim; senão fica onde estava. */
  A.reposicionar = (velha, nova, manter) => {
    if (manter === true && velha && velha.scrollHeight - velha.scrollTop - velha.clientHeight >= 40) nova.scrollTop = velha.scrollTop;
    else A.rolarAoFim(nova);
  };
})(window.Alba);
