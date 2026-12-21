'use strict';
/* Modais de reserva (nova, reagendar, cancelar), usados pela agenda e pela conversa. */
(function (A) {
  const U = A.ui;
  const L = A.L;
  const opcoes = (lista) => lista.map(([v, n, marcado]) => `<option value="${U.esc(v)}"${marcado ? ' selected' : ''}>${U.esc(n)}</option>`).join('');
  const somarDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  const cliente = (boot, id) => boot.customers.find((c) => c.id === id);
  const servico = (boot, id) => boot.services.find((s) => s.id === id);

  const disponibilidade = (() => {
    const cache = new Map();
    return async (data, ignorar) => {
      const chave = `${data}|${ignorar || ''}`;
      if (!cache.has(chave)) cache.set(chave, A.api.get(`/availability?date=${data}${ignorar ? `&ignore=${ignorar}` : ''}`));
      const r = await cache.get(chave);
      setTimeout(() => cache.delete(chave), 5000);
      return r;
    };
  })();
  const horasDe = (disp, servicoId) => (disp.services.find((s) => s.serviceId === servicoId) || { times: [] }).times;
  const horasHtml = (horas, escolhida) => (horas.length
    ? opcoes(horas.map((h) => [h, h, h === escolhida]))
    : `<option value="">${L('No free time this day', 'Sem horário livre neste dia', 'Sin horario libre este día')}</option>`);

  /* Abre o modal e deixa o chamador ligar eventos antes de esperar a resposta. */
  async function abrirModal(config, aoAbrir) {
    const espera = U.modal(config);
    aoAbrir(document.querySelector('dialog'));
    return espera;
  }

  async function remarcar(booking) {
    const boot = await A.boot();
    const s = servico(boot, booking.serviceId);
    const c = cliente(boot, booking.customerId);
    let disp = await disponibilidade(booking.date, booking.id);
    const form = await abrirModal({
      titulo: L('Reschedule', 'Reagendar', 'Reprogramar'),
      ok: L('Move booking', 'Mudar horário', 'Mover reserva'),
      validar: (f) => (f.get('start') ? '' : L('Pick a day with a free time.', 'Escolha um dia com horário livre.', 'Elige un día con horario libre.')),
      corpo: `<p>${U.esc(c.name)} · ${U.esc(A.serviceName(s))}</p>
        <label class="campo">${L('Day', 'Dia', 'Día')}<input name="date" type="date" min="${boot.today}" value="${booking.date}"></label>
        <label class="campo">${L('Time', 'Horário', 'Hora')}<select name="start">${horasHtml(horasDe(disp, s.id), booking.start)}</select></label>`,
    }, (dlg) => {
      dlg.querySelector('[name=date]').addEventListener('change', async (ev) => {
        disp = await disponibilidade(ev.target.value, booking.id);
        const start = dlg.querySelector('[name=start]');
        start.innerHTML = horasHtml(horasDe(disp, s.id));
        if (start._sincronizar) start._sincronizar();
      });
    });
    if (!form) return null;
    try {
      return (await A.api.post(`/bookings/${booking.id}/reschedule`, { date: form.get('date'), start: form.get('start') })).booking;
    } catch (err) {
      U.aviso(A.erroTexto(err));
      return null;
    }
  }

  /* comReembolso: oferece registrar que há dinheiro a devolver (a devolução é feita fora do Jovara). */
  async function cancelar(booking, { comReembolso = false } = {}) {
    const boot = await A.boot();
    const c = cliente(boot, booking.customerId);
    const caixa = comReembolso ? `<label class="escolha"><input type="checkbox" name="refund"><span><b>${L('A refund is due', 'Há reembolso a fazer', 'Hay un reembolso pendiente')}</b><br><span class="peq mudo">${L('You return the money yourself; Jovara only keeps the reminder.', 'Você devolve o dinheiro; a Jovara só guarda o lembrete.', 'Tú devuelves el dinero; Jovara solo guarda el recordatorio.')}</span></span></label>` : '';
    const form = await U.modal({
      titulo: L('Cancel this booking?', 'Cancelar este agendamento?', '¿Cancelar esta reserva?'),
      ok: L('Cancel booking', 'Cancelar agendamento', 'Cancelar reserva'),
      perigo: true,
      corpo: `<p>${U.esc(c.name)} · ${A.dataLonga(booking.date)} · ${booking.start}. ${L('The time becomes free again.', 'O horário volta a ficar livre.', 'El horario vuelve a quedar libre.')}</p>${caixa}`,
    });
    if (!form) return null;
    try {
      return (await A.api.post(`/bookings/${booking.id}/cancel`, { refundDue: form.get('refund') === 'on' })).booking;
    } catch (err) {
      U.aviso(A.erroTexto(err));
      return null;
    }
  }

  const validarNovo = (boot, disp) => (f) => {
    const n = Number(f.get('people'));
    if (f.get('customer') === 'new' && f.get('name').trim().length < 2) return L('Type the client name.', 'Digite o nome do cliente.', 'Escribe el nombre del cliente.');
    if (f.get('customer') === 'new' && f.get('phone').replace(/\D/g, '').length < 8) return L('Type a phone with at least 8 digits.', 'Digite um telefone com pelo menos 8 números.', 'Escribe un teléfono de al menos 8 dígitos.');
    if (!horasDe(disp(), f.get('service')).includes(f.get('start'))) return L('Pick a day and a free time.', 'Escolha um dia e um horário livre.', 'Elige un día y una hora libre.');
    const max = servico(boot, f.get('service')).capacity;
    return Number.isInteger(n) && n >= 1 && n <= max ? '' : `${L('Choose 1 to', 'Escolha de 1 a', 'Elige de 1 a')} ${max} ${L('people', 'pessoas', 'personas')}.`;
  };

  /* opcoes: date, serviceId, start, customerId (já escolhido, ex.: vindo da conversa). */
  async function novo(inicial = {}) {
    const boot = await A.boot();
    const ativos = boot.services.filter((s) => s.active);
    const s0 = inicial.serviceId || ativos[0].id;
    let data = inicial.date && inicial.date >= boot.today ? inicial.date : boot.today;
    let disp = await disponibilidade(data);
    for (let i = 0; i < 14 && !horasDe(disp, s0).length; i += 1) { data = somarDias(data, 1); disp = await disponibilidade(data); }
    const clientes = [...boot.customers.map((c) => [c.id, c.name, c.id === inicial.customerId]), ['new', L('New client…', 'Cliente novo…', 'Cliente nuevo…')]];
    const form = await abrirModal({
      titulo: L('New booking', 'Novo agendamento', 'Nueva reserva'),
      ok: L('Book', 'Marcar', 'Reservar'),
      validar: validarNovo(boot, () => disp),
      corpo: `<label class="campo">${L('Client', 'Cliente', 'Cliente')}<select name="customer">${opcoes(clientes)}</select></label>
        <div class="pilha" data-cli-novo hidden><label class="campo">${L('Name', 'Nome', 'Nombre')}<input name="name" maxlength="60" autocomplete="off"></label><label class="campo">${L('Phone', 'Telefone', 'Teléfono')}<input name="phone" type="tel" maxlength="20" autocomplete="off"></label></div>
        <label class="campo">${L('Service', 'Serviço', 'Servicio')}<select name="service">${opcoes(ativos.map((x) => [x.id, A.serviceName(x), x.id === s0]))}</select></label>
        <label class="campo">${L('Day', 'Dia', 'Día')}<input name="date" type="date" min="${boot.today}" value="${data}"></label>
        <label class="campo">${L('Time', 'Horário', 'Hora')}<select name="start">${horasHtml(horasDe(disp, s0), inicial.start)}</select></label>
        <label class="campo">${L('People', 'Pessoas', 'Personas')}<input name="people" type="number" min="1" max="${servico(boot, s0).capacity}" value="1"></label>`,
    }, (dlg) => {
      const el = (n) => dlg.querySelector(`[name=${n}]`);
      dlg.addEventListener('change', async (ev) => {
        if (ev.target.name === 'customer') dlg.querySelector('[data-cli-novo]').hidden = ev.target.value !== 'new';
        if (ev.target.name === 'service' || ev.target.name === 'date') {
          disp = await disponibilidade(el('date').value);
          el('start').innerHTML = horasHtml(horasDe(disp, el('service').value));
          if (el('start')._sincronizar) el('start')._sincronizar();
          el('people').max = servico(boot, el('service').value).capacity;
        }
      });
    });
    if (!form) return null;
    const corpo = { serviceId: form.get('service'), date: form.get('date'), start: form.get('start'), people: Number(form.get('people')) };
    if (form.get('customer') === 'new') corpo.newCustomer = { name: form.get('name').trim(), phone: form.get('phone'), lang: A.lang };
    else corpo.customerId = form.get('customer');
    try {
      const { booking } = await A.api.post('/bookings', corpo);
      await A.reboot();
      return booking;
    } catch (err) {
      U.aviso(A.erroTexto(err));
      return null;
    }
  }

  A.reservas = { remarcar, cancelar, novo, somarDias };
})(window.Alba);
