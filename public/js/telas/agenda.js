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
  let dispAtual = null;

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

  const linha = (b, comData, novoId) => {
    const nome = cliente(b).name;
    const acoes = futura(b)
      ? U.menu([{ acao: 'remarcar', id: b.id, rotulo: L('Reschedule…', 'Reagendar…', 'Reprogramar…') }, { acao: 'cancelar', id: b.id, rotulo: L('Cancel booking…', 'Cancelar agendamento…', 'Cancelar reserva…'), perigo: true }], `${L('Actions for', 'Ações de', 'Acciones de')} ${nome}`)
      : U.selo('neutro', L('Past', 'Já passou', 'Pasada'));
    const conversa = b.conversationId
      ? `<a class="btn pequeno" href="conversa.html?id=${U.esc(b.conversationId)}">${L('Open WhatsApp conversation', 'Abrir conversa no WhatsApp', 'Abrir conversación de WhatsApp')}<span class="so-leitor"> · ${U.esc(nome)}</span></a>` : '';
    return `<li data-ag="${U.esc(b.id)}"${b.id === novoId ? ' class="ag-novo"' : ''}><div class="hora">${b.start}<small>${comData ? A.dataCurta(b.date) : `${L('until', 'até', 'hasta')} ${fim(b)}`}</small></div>
      <div><b class="nome-longo">${U.esc(nome)}</b><div class="mudo peq">${U.esc(A.serviceName(servico(b)))} · ${U.esc(equipe(b).name)} · ${A.pessoas(b.people)}</div>
      <div class="linha-f">${U.selo(b.origin === 'alba' ? 'info' : 'neutro', b.origin === 'alba' ? L('Booked via Trivon', 'Marcado pelo Trivon', 'Reservado por Trivon') : L('Booked at the counter', 'Marcado no balcão', 'Reservado en el mostrador'))}${conversa}</div></div>${acoes}</li>`;
  };

  const horariosLivresHtml = (disp, expandidos, staffId) => {
    const ativos = boot.services.filter((s) => s.active);
    const ordenados = staffId
      ? [...ativos.filter((s) => s.staffId === staffId), ...ativos.filter((s) => s.staffId !== staffId)]
      : ativos;
    return ordenados.map((s) => {
      const horas = (disp.services.find((x) => x.serviceId === s.id) || { times: [] }).times;
      if (!horas.length) return '';
      const quem = boot.team.find((p) => p.id === s.staffId).name;
      const todos = expandidos.has(s.id);
      const mostra = todos ? horas : horas.slice(0, VISIVEIS);
      const rotulo = (x) => U.esc(`${L('Book', 'Marcar', 'Reservar')} ${x} · ${A.serviceName(s)} · ${quem}`);
      const mais = horas.length > VISIVEIS
        ? `<button type="button" class="pill" data-modal-expandir="${s.id}" aria-expanded="${todos}">${todos ? L('Show fewer', 'Mostrar menos', 'Mostrar menos') : `${L('Show all', 'Ver todos', 'Ver todos')} ${horas.length}`}</button>` : '';
      return `<div class="livre-serv"><b class="peq">${U.esc(A.serviceName(s))}</b> <span class="peq mudo">${L('with', 'com', 'con')} ${U.esc(quem)}</span><div class="livres">${mostra.map((x) => `<button type="button" class="pill" data-escolher="${s.id}|${x}" aria-label="${rotulo(x)}">+ ${x}</button>`).join('')}${mais}</div></div>`;
    }).join('');
  };

  const totalLivres = (disp) => disp.services.reduce((n, s) => n + s.times.length, 0);

  async function abrirLivres(staffId) {
    const disp = dispAtual && dispAtual.date === dia ? dispAtual.data : await A.api.get(`/availability?date=${dia}`);
    const expandidos = new Set();
    const d = document.createElement('dialog');
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-labelledby', 'dlg-livres-t');
    const fechar = () => { d.close(); d.remove(); };
    const pintar = () => {
      const conteudo = horariosLivresHtml(disp, expandidos, staffId);
      const vazio = disp.closed
        ? L('Closed on this day.', 'Fechado neste dia.', 'Cerrado este día.')
        : L('No free times left on this day.', 'Não há horário livre neste dia.', 'No quedan horarios libres este día.');
      d.innerHTML = `<div class="pilha">
        <div class="linha-f entre"><h2 id="dlg-livres-t">${L('Free times', 'Horários livres', 'Horarios libres')}</h2><span class="peq mudo">${A.dataLonga(dia)}</span></div>
        ${conteudo ? `<p class="peq mudo">${L('Pick a time to book it.', 'Toque num horário para marcar.', 'Toca un horario para reservarlo.')}</p><div class="pilha">${conteudo}</div>` : `<p class="mudo">${vazio}</p>`}
        <div class="dialog-acoes"><button type="button" class="btn" data-fechar-livres>${L('Close', 'Fechar', 'Cerrar')}</button></div>
      </div>`;
    };
    pintar();
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar(); });
    d.addEventListener('click', async (ev) => {
      if (ev.target.closest('[data-fechar-livres]')) { fechar(); return; }
      const exp = ev.target.closest('[data-modal-expandir]');
      if (exp) {
        const id = exp.dataset.modalExpandir;
        if (expandidos.has(id)) expandidos.delete(id); else expandidos.add(id);
        pintar();
        return;
      }
      const esc = ev.target.closest('[data-escolher]');
      if (esc) {
        const [serviceId, start] = esc.dataset.escolher.split('|');
        fechar();
        const nova = await R.novo({ date: dia, serviceId, start });
        if (nova) depoisDeMudar(L('Booking added.', 'Agendamento criado.', 'Reserva creada.'), nova);
      }
    });
    document.body.append(d);
    d.showModal();
  }

  async function corpo(novoId) {
    if (busca.trim()) {
      const achados = ativas().filter((b) => norma(`${cliente(b).name} ${A.serviceName(servico(b))}`).includes(norma(busca.trim())));
      return `<section class="cartao"><h2>${achados.length} ${L('results', 'resultados', 'resultados')}</h2><ul class="ags">${achados.map((b) => linha(b, true, novoId)).join('')}</ul>${achados.length ? '' : `<p class="mudo">${L('No booking matches.', 'Nenhum agendamento encontrado.', 'Ninguna reserva coincide.')}</p>`}</section>`;
    }
    const doDia = ativas().filter((b) => b.date === dia);
    const diaFechado = fechado(dia);
    const vazio = diaFechado
      ? L('Closed on this day. Trivon still answers messages and offers the next days.', 'Fechado neste dia. O Trivon segue respondendo e oferece os próximos dias.', 'Cerrado este día. Trivon sigue respondiendo y ofrece los próximos días.')
      : L('No bookings on this day yet.', 'Nenhum agendamento neste dia ainda.', 'Aún no hay reservas este día.');
    const disp = await A.api.get(`/availability?date=${dia}`);
    dispAtual = { date: dia, data: disp };
    const qtdLivres = totalLivres(disp);
    const quando = dia === boot.today ? ` · ${L('today', 'hoje', 'hoy')}` : dia === R.somarDias(boot.today, 1) ? ` · ${L('tomorrow', 'amanhã', 'mañana')}` : '';
    const horas = { abre: boot.business.opensHour, fecha: boot.business.closesHour };
    const botaoLivres = !diaFechado
      ? `<button type="button" class="btn pequeno" data-acao="livres">${L('Free times', 'Horários livres', 'Horarios libres')}${qtdLivres ? ` (${qtdLivres})` : ''}</button>`
      : '';
    const legenda = !diaFechado
      ? `<ul class="hz-legenda"><li><i class="ocupado" aria-hidden="true"></i>${L('Booked', 'Ocupado', 'Ocupado')}</li><li><i class="livre" aria-hidden="true"></i>${L('Free · click track to book', 'Livre · clique na régua para marcar', 'Libre · haz clic en la regla para reservar')}</li></ul>`
      : '';
    const listaHtml = doDia.length
      ? `<ul class="ags">${doDia.map((b) => linha(b, false, novoId)).join('')}</ul>`
      : `<div class="vazio-dia"><p class="mudo">${vazio}</p>${diaFechado ? '' : `<button type="button" class="btn primario" data-acao="novo">+ ${L('New booking', 'Novo agendamento', 'Nueva reserva')}</button>`}</div>`;
    return `<section class="cartao agenda-unificada">
      <div class="dia-cab">
        <div><h2>${A.dataLonga(dia)}${quando}</h2><p class="peq mudo">${doDia.length} ${doDia.length === 1 ? L('booking', 'agendamento', 'reserva') : L('bookings', 'agendamentos', 'reservas')}</p></div>
        ${botaoLivres}
      </div>
      <div class="agenda-regua">${A.horizonte(A.faixasDoDia(boot, ativas(), dia, novoId), A.dataLonga(dia), horas, { interativo: !diaFechado })}${legenda}</div>
      <div class="agenda-lista">${listaHtml}</div>
    </section>`;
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
    if (aviso) {
      const opcoes = destino ? {
        acao: {
          rotulo: L('View in schedule', 'Ver na agenda', 'Ver en agenda'),
          aoClicar: () => {
            const el = main.querySelector(`[data-ag="${destino.id}"]`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          },
        },
      } : undefined;
      U.aviso(aviso, opcoes);
    }
  };

  async function iniciar() {
    boot = await A.boot();
    A.shell('agenda.html', L('Schedule', 'Agenda', 'Agenda'), { boot });
    dia = new URLSearchParams(location.search).get('d') || boot.today;
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1></h1><p data-rotulo aria-live="polite"></p></div>
      <button type="button" class="btn primario" data-acao="novo">+ ${L('New booking', 'Novo agendamento', 'Nueva reserva')}</button></div>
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
    livres: (b) => { abrirLivres(b.dataset.id || ''); },
    novo: async () => { const b = await R.novo({ date: dia }); if (b) depoisDeMudar(L('Booking added.', 'Agendamento criado.', 'Reserva creada.'), b); },
    cancelar: async (b) => { if (await R.cancelar(achar(b.dataset.id))) depoisDeMudar(L('Booking cancelled.', 'Agendamento cancelado.', 'Reserva cancelada.')); },
    remarcar: async (b) => { const nova = await R.remarcar(achar(b.dataset.id)); if (nova) depoisDeMudar(L('Booking moved.', 'Agendamento remarcado.', 'Reserva movida.'), nova); },
  });
  iniciar();
})(window.Alba);
