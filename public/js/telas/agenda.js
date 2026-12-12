'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const R = A.reservas;
  const main = document.getElementById('conteudo');
  const norma = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const VISIVEIS = 4;
  let boot;
  let reservas = [];
  let dia;
  let busca = '';
  const expandidos = new Set();

  const segunda = (d) => R.somarDias(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
  const fechado = (d) => new Date(`${d}T12:00:00Z`).getUTCDay() === boot.business.closedWeekday;
  const cliente = (b) => boot.customers.find((c) => c.id === b.customerId);
  const servico = (b) => boot.services.find((s) => s.id === b.serviceId);
  const equipe = (b) => boot.team.find((p) => p.id === servico(b).staffId);
  const ativas = () => reservas.filter((b) => b.status === 'confirmed');
  const futura = (b) => `${b.date} ${b.start}` > `${boot.today} ${boot.now}`;
  const fim = (b) => A.addMinutes(b.start, servico(b).minutes);

  const rotuloSemana = () => {
    const de = segunda(dia);
    const fmt = new Intl.DateTimeFormat({ en: 'en-GB', pt: 'pt-BR', es: 'es-ES' }[A.lang], { day: 'numeric', month: 'long', timeZone: 'UTC' });
    return `${L('Week of', 'Semana de', 'Semana del')} ${fmt.formatRange(new Date(`${de}T12:00:00Z`), new Date(`${R.somarDias(de, 6)}T12:00:00Z`))}`;
  };

  const linha = (b, comData) => {
    const nome = cliente(b).name;
    const acoes = futura(b)
      ? U.menu([{ acao: 'remarcar', id: b.id, rotulo: L('Reschedule…', 'Reagendar…', 'Reprogramar…') }, { acao: 'cancelar', id: b.id, rotulo: L('Cancel booking…', 'Cancelar agendamento…', 'Cancelar reserva…'), perigo: true }], `${L('Actions for', 'Ações de', 'Acciones de')} ${nome}`)
      : U.selo('neutro', L('Past', 'Já passou', 'Pasada'));
    const conversa = b.conversationId
      ? `<a class="btn pequeno" href="conversa.html?id=${U.esc(b.conversationId)}">${L('Open WhatsApp conversation', 'Abrir conversa no WhatsApp', 'Abrir conversación de WhatsApp')}<span class="so-leitor"> · ${U.esc(nome)}</span></a>` : '';
    return `<li><div class="hora">${b.start}<small>${comData ? A.dataCurta(b.date) : `${L('until', 'até', 'hasta')} ${fim(b)}`}</small></div>
      <div><b class="nome-longo">${U.esc(nome)}</b><div class="mudo peq">${U.esc(A.serviceName(servico(b)))} · ${U.esc(equipe(b).name)} · ${A.pessoas(b.people)}</div>
      <div class="linha-f">${U.selo(b.origin === 'alba' ? 'info' : 'neutro', b.origin === 'alba' ? L('Booked via Trivon', 'Marcado pelo Trivon', 'Reservado por Trivon') : L('Booked at the counter', 'Marcado no balcão', 'Reservado en el mostrador'))}${conversa}</div></div>${acoes}</li>`;
  };

  const horariosLivres = (disp) => boot.services.filter((s) => s.active).map((s) => {
    const horas = (disp.services.find((x) => x.serviceId === s.id) || { times: [] }).times;
    if (!horas.length) return '';
    const quem = boot.team.find((p) => p.id === s.staffId).name;
    const todos = expandidos.has(s.id);
    const mostra = todos ? horas : horas.slice(0, VISIVEIS);
    const rotulo = (x) => U.esc(`${L('Book', 'Marcar', 'Reservar')} ${x} · ${A.serviceName(s)} · ${quem}`);
    const mais = horas.length > VISIVEIS
      ? `<button type="button" class="pill" data-acao="expandir" data-id="${s.id}" aria-expanded="${todos}">${todos ? L('Show fewer', 'Mostrar menos', 'Mostrar menos') : `${L('Show all', 'Ver todos', 'Ver todos')} ${horas.length}`}</button>` : '';
    return `<div class="livre-serv"><b class="peq">${U.esc(A.serviceName(s))}</b> <span class="peq mudo">${L('with', 'com', 'con')} ${U.esc(quem)}</span><div class="livres">${mostra.map((x) => `<button type="button" class="pill" data-acao="marcar" data-id="${s.id}|${x}" aria-label="${rotulo(x)}">+ ${x}</button>`).join('')}${mais}</div></div>`;
  }).join('');

  async function corpo(novoId) {
    if (busca.trim()) {
      const achados = ativas().filter((b) => norma(`${cliente(b).name} ${A.serviceName(servico(b))}`).includes(norma(busca.trim())));
      return `<section class="cartao"><h2>${achados.length} ${L('results', 'resultados', 'resultados')}</h2><ul class="ags">${achados.map((b) => linha(b, true)).join('')}</ul>${achados.length ? '' : `<p class="mudo">${L('No booking matches.', 'Nenhum agendamento encontrado.', 'Ninguna reserva coincide.')}</p>`}</section>`;
    }
    const doDia = ativas().filter((b) => b.date === dia);
    const vazio = fechado(dia)
      ? L('Closed on this day. Trivon still answers messages and offers the next days.', 'Fechado neste dia. O Trivon segue respondendo e oferece os próximos dias.', 'Cerrado este día. Trivon sigue respondiendo y ofrece los próximos días.')
      : L('No bookings on this day yet.', 'Nenhum agendamento neste dia ainda.', 'Aún no hay reservas este día.');
    const disp = await A.api.get(`/availability?date=${dia}`);
    const livres = horariosLivres(disp);
    const quando = dia === boot.today ? ` · ${L('today', 'hoje', 'hoy')}` : dia === R.somarDias(boot.today, 1) ? ` · ${L('tomorrow', 'amanhã', 'mañana')}` : '';
    const horas = { abre: boot.business.opensHour, fecha: boot.business.closesHour };
    return `<div class="agenda-grade"><div class="agenda-dia"><section class="cartao hoje"><h2>${A.dataLonga(dia)}${quando}</h2>${A.horizonte(A.faixasDoDia(boot, ativas(), dia, novoId), A.dataLonga(dia), horas)}</section>
      <section class="cartao"><h2>${L('Bookings', 'Reservas', 'Reservas')} (${doDia.length})</h2>${doDia.length ? `<ul class="ags">${doDia.map((b) => linha(b)).join('')}</ul>` : `<p class="vazio-dia mudo">${vazio}</p>`}</section></div>
      <section class="cartao pilha livre-cartao"><div><h2>${L('Free times', 'Horários livres', 'Horarios libres')}</h2>${livres ? `<p class="peq mudo">${L('Pick a time to book it.', 'Toque num horário para marcar.', 'Toca un horario para reservarlo.')}</p>` : ''}</div>${livres || `<p class="mudo">${disp.closed ? L('Closed on this day.', 'Fechado neste dia.', 'Cerrado este día.') : L('No free times left on this day.', 'Não há horário livre neste dia.', 'No quedan horarios libres este día.')}</p>`}</section></div>`;
  }

  function semana() {
    return Array.from({ length: 7 }, (_, i) => R.somarDias(segunda(dia), i)).map((d) => {
      const n = ativas().filter((b) => b.date === d).length;
      const hojeMarca = d === boot.today;
      const rotulo = `${A.dataLonga(d)}${hojeMarca ? `, ${L('today', 'hoje', 'hoy')}` : ''}`;
      return `<button type="button" data-acao="dia" data-id="${d}" aria-pressed="${d === dia}"${hojeMarca ? ' data-hoje aria-current="date"' : ''} aria-label="${U.esc(rotulo)}"><span>${A.dataCurta(d).split(/[ ,]/)[0]}</span><b>${Number(d.slice(-2))}</b><span>${hojeMarca ? L('today', 'hoje', 'hoy') : fechado(d) ? L('closed', 'fechado', 'cerrado') : `${n} ${L('booked', 'marc.', 'res.')}`}</span></button>`;
    }).join('');
  }
  const titulo = () => (dia === boot.today ? L('Today’s schedule', 'Agenda de hoje', 'Agenda de hoy') : L('Schedule', 'Agenda', 'Agenda'));

  async function redesenhar(novoId) {
    main.querySelector('h1').textContent = titulo();
    main.querySelector('[data-rotulo]').textContent = rotuloSemana();
    main.querySelector('[data-semana]').innerHTML = semana();
    main.querySelector('[data-corpo]').innerHTML = await corpo(novoId);
  }

  async function recarregar() {
    boot = await A.boot();
    const r = await A.api.get(`/bookings?from=${R.somarDias(boot.today, -90)}&to=${R.somarDias(boot.today, 90)}`);
    reservas = r.bookings;
  }
  const depoisDeMudar = async (aviso, destino) => {
    await recarregar();
    if (destino) dia = destino.date;
    await redesenhar(destino && destino.id);
    if (aviso) U.aviso(aviso);
  };

  async function iniciar() {
    boot = await A.boot();
    A.shell('agenda.html', L('Schedule', 'Agenda', 'Agenda'), { boot });
    dia = new URLSearchParams(location.search).get('d') || boot.today;
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1></h1><p data-rotulo aria-live="polite"></p></div>
      <button type="button" class="btn primario" data-acao="novo">+ ${L('New booking', 'Novo agendamento', 'Nova reserva')}</button></div>
      <div class="agenda-barra"><div class="linha-f">
        <button type="button" class="btn icone" data-acao="semana" data-id="-7" aria-label="${L('Previous week', 'Semana anterior', 'Semana anterior')}">${U.icone('voltar')}</button>
        <button type="button" class="btn" data-acao="hoje">${L('Today', 'Hoje', 'Hoy')}</button>
        <button type="button" class="btn icone" data-acao="semana" data-id="7" aria-label="${L('Next week', 'Próxima semana', 'Semana siguiente')}">${U.icone('avancar')}</button></div>
      <label class="busca">${U.icone('busca')}<span class="so-leitor">${L('Search bookings', 'Buscar agendamentos', 'Buscar reservas')}</span><input type="search" data-busca placeholder="${L('Client or service', 'Cliente ou serviço', 'Cliente o servicio')}"></label></div>
      <div class="semana" data-semana></div><div data-corpo></div></div>`;
    main.querySelector('[data-busca]').addEventListener('input', async (ev) => { busca = ev.target.value; main.querySelector('[data-corpo]').innerHTML = await corpo(); });
    await recarregar();
    await redesenhar();
  }

  const achar = (id) => reservas.find((b) => b.id === id);
  U.acoes({
    dia: (b) => { dia = b.dataset.id; redesenhar(); },
    semana: (b) => { dia = R.somarDias(dia, Number(b.dataset.id)); redesenhar(); },
    hoje: () => { dia = boot.today; redesenhar(); },
    expandir: (b) => { const id = b.dataset.id; if (expandidos.has(id)) expandidos.delete(id); else expandidos.add(id); redesenhar(); },
    novo: async () => { const b = await R.novo({ date: dia }); if (b) depoisDeMudar(L('Booking added.', 'Agendamento criado.', 'Reserva creada.'), b); },
    marcar: async (b) => { const [serviceId, start] = b.dataset.id.split('|'); const nova = await R.novo({ date: dia, serviceId, start }); if (nova) depoisDeMudar(null, nova); },
    cancelar: async (b) => { if (await R.cancelar(achar(b.dataset.id))) depoisDeMudar(L('Booking cancelled.', 'Agendamento cancelado.', 'Reserva cancelada.')); },
    remarcar: async (b) => { const nova = await R.remarcar(achar(b.dataset.id)); if (nova) depoisDeMudar(L('Booking moved.', 'Agendamento remarcado.', 'Reserva movida.'), nova); },
  });
  iniciar();
})(window.Alba);
