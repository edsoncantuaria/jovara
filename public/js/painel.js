'use strict';
/* Painel "Cliente e reservas" ao lado da conversa. */
(function (A) {
  const U = A.ui;
  const L = A.L;

  const cartaoReserva = (boot, b, selo, acoes = '', classe = '') => {
    const s = boot.services.find((x) => x.id === b.serviceId);
    return `<div class="ag ${classe}"><div class="linha-f entre"><b>${A.dataCurta(b.date)} · ${b.start}</b>${selo}</div><div>${U.esc(A.serviceName(s))} · ${A.pessoas(b.people)}</div>${acoes ? `<div class="ag-acoes">${acoes}</div>` : ''}</div>`;
  };
  const grupo = (titulo, itens) => (itens.length ? `<div><h3>${titulo}</h3>${itens.join('')}</div>` : '');
  const futura = (boot, b) => `${b.date} ${b.start}` > `${boot.today} ${boot.now}`;

  function reservasDoCliente(boot, bookings) {
    const ativas = bookings.filter((b) => b.status === 'confirmed');
    const proximas = ativas.filter((b) => futura(boot, b)).map((b) => cartaoReserva(boot, b, U.selo('ok', L('Confirmed', 'Confirmada', 'Confirmada')),
      `<button type="button" class="btn" data-acao="remarcar" data-id="${b.id}">${L('Reschedule', 'Reagendar', 'Reprogramar')}</button><button type="button" class="btn destrutivo" data-acao="cancelar" data-id="${b.id}">${L('Cancel / refund', 'Cancelar / reembolsar', 'Cancelar / reembolsar')}</button>`));
    const canceladas = bookings.filter((b) => b.status === 'cancelled').map((b) => {
      const selo = b.refund === 'due' ? U.selo('alerta', L('Refund due', 'Reembolso a fazer', 'Reembolso pendiente')) : b.refund === 'done' ? U.selo('neutro', L('Refunded', 'Reembolsada', 'Reembolsada')) : U.selo('erro', L('Cancelled', 'Cancelada', 'Cancelada'));
      return cartaoReserva(boot, b, selo, b.refund === 'due' ? `<button type="button" class="btn" data-acao="devolvido" data-id="${b.id}">${L('Mark as refunded', 'Marcar como devolvido', 'Marcar como devuelto')}</button>` : '');
    });
    const passadas = ativas.filter((b) => !futura(boot, b)).map((b) => cartaoReserva(boot, b, U.selo('neutro', L('Past', 'Já passou', 'Pasada')), '', 'passada'));
    if (!bookings.length) return `<div><h3>${L('Bookings', 'Agendamentos', 'Reservas')}</h3><p class="mudo peq">${L('No bookings yet.', 'Nenhum agendamento ainda.', 'Aún no hay reservas.')}</p></div>`;
    return grupo(L('Upcoming', 'Próximas', 'Próximas'), proximas) + grupo(L('Cancelled', 'Canceladas', 'Canceladas'), canceladas) + grupo(L('Past', 'Passadas', 'Pasadas'), passadas);
  }

  A.painel = (detail, boot) => {
    const { customer } = detail.conversation;
    const aberta = [...detail.messages].reverse().find((m) => m.offer && !m.bookingId);
    return `<div class="painel">
      <div class="linha-f entre"><h2 class="titulo-i">${L('Client & bookings', 'Cliente e reservas', 'Cliente y reservas')}</h2><button type="button" class="btn fechar-ficha" data-acao="ficha">${L('Close', 'Fechar', 'Cerrar')}</button></div>
      <dl><dt>${L('Name', 'Nome', 'Nombre')}</dt><dd>${U.esc(customer.name)}</dd><dt>${L('Phone', 'Telefone', 'Teléfono')}</dt><dd>+${U.esc(customer.phone)}</dd><dt>${L('Writes in', 'Escreve em', 'Escribe en')}</dt><dd>${A.nomeLingua(customer.lang)}</dd></dl>
      ${reservasDoCliente(boot, detail.bookings)}
      ${aberta ? `<div class="pilha"><h3>${L('Times offered', 'Horários oferecidos', 'Horarios ofrecidos')}</h3>${A.horizonteOferta(detail, boot, aberta).html}</div>` : ''}
      <div class="linha-f"><button type="button" class="btn" data-acao="novaReserva">+ ${L('New booking', 'Novo agendamento', 'Nueva reserva')}</button><a class="lnk" href="agenda.html">${L('Open schedule', 'Abrir agenda', 'Abrir agenda')}</a></div></div>`;
  };
})(window.Alba);
