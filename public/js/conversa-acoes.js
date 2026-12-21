'use strict';
/* Carrega a conversa e liga os botões do cabeçalho, do fio, do painel e do compositor. */
(function (A) {
  const U = A.ui;
  const L = A.L;
  const R = A.rascunho;
  const ATRASO_TRADUCAO = 800;

  /* Dados que o fio precisa para desenhar cada oferta de horários. */
  async function carregarOfertas(detail) {
    detail.ofertas = {};
    const comOferta = detail.messages.filter((m) => m.offer);
    await Promise.all(comOferta.map(async (m) => {
      const { date, serviceId } = m.offer;
      const [dia, disp] = await Promise.all([A.api.get(`/bookings?from=${date}&to=${date}`), A.api.get(`/availability?date=${date}`)]);
      const livres = (disp.services.find((s) => s.serviceId === serviceId) || { times: [] }).times;
      detail.ofertas[m.id] = { dia: dia.bookings, livres: livres.filter((h) => m.offer.hours.includes(h)) };
    }));
  }

  A.carregarConversa = async (id) => {
    const detail = await A.api.get(`/conversations/${id}?lang=${A.lang}`);
    await carregarOfertas(detail);
    return detail;
  };

  /* ctl: { boot, id(), detail(), refresh(manter, recem), irPara? } */
  A.ligarConversa = (ctl) => {
    const id = () => ctl.id();
    const post = async (caminho, corpo) => {
      try {
        await A.api.post(`/conversations/${id()}/${caminho}`, corpo);
        return true;
      } catch (err) {
        U.aviso(A.erroTexto(err));
        return false;
      }
    };
    const transicao = (caminho) => async () => { if (await post(caminho)) ctl.refresh(); };
    const cliente = () => ctl.detail().conversation.customer.lang;

    const atualizarPrevia = () => {
      const area = document.querySelector('[data-area-previa]');
      if (area) area.innerHTML = A.previaHtml(ctl.detail(), ctl.boot);
    };
    async function traduzir() {
      const texto = R.texto.trim();
      if (!texto || R.traduzindo) return;
      R.traduzindo = true;
      atualizarPrevia();
      try {
        const r = await A.api.post(`/conversations/${id()}/translate`, { text: texto, to: cliente() });
        if (r.available) { R.previa = r.text; R.previaDe = texto; } else { R.direto = true; U.aviso(L('Translation is not available now. Write directly in the client’s language.', 'A tradução não está disponível agora. Escreva direto no idioma do cliente.', 'La traducción no está disponible ahora. Escribe directamente en el idioma del cliente.')); }
      } catch (err) {
        U.aviso(A.erroTexto(err));
      } finally {
        R.traduzindo = false;
        atualizarPrevia();
      }
    }

    async function enviar() {
      const texto = R.texto.trim();
      if (!texto) { U.aviso(L('Write something first.', 'Escreva algo antes.', 'Escribe algo primero.')); return; }
      if (R.aba === 'nota') {
        if (await post('notes', { text: texto, lang: A.lang })) { A.limparRascunho(); ctl.refresh(); }
        return;
      }
      const modo = A.modoEscrita(ctl.detail(), ctl.boot);
      let corpo = { text: texto, lang: modo.cliente };
      if (modo.traduz) {
        if (!R.previa.trim() || R.previaDe !== texto) {
          await traduzir();
          if (R.previaDe === texto) U.aviso(L('Check the translation, then press Send.', 'Confira a tradução e toque em Enviar.', 'Revisa la traducción y pulsa Enviar.'));
          return;
        }
        corpo = { text: R.previa.trim(), lang: modo.cliente, authored: { lang: A.lang, text: texto } };
      }
      if (await post('messages', corpo)) { A.limparRascunho(); ctl.refresh(); }
    }

    async function agendar(b) {
      const [messageId, start] = b.dataset.id.split('|');
      const detail = ctl.detail();
      const m = detail.messages.find((x) => x.id === messageId);
      const servico = ctl.boot.services.find((s) => s.id === m.offer.serviceId);
      const ok = await U.modal({
        titulo: L('Confirm booking', 'Confirmar agendamento', 'Confirmar reserva'),
        ok: `${L('Confirm', 'Confirmar', 'Confirmar')} ${start}`,
        corpo: `<p><b>${U.esc(detail.conversation.customer.name)}</b><br>${U.esc(A.serviceName(servico))} · ${A.dataLonga(m.offer.date)} · ${start} · ${A.pessoas(m.offer.people)}</p><p class="mudo peq">${L('Jovara sends the confirmation in the client’s language.', 'A Jovara envia a confirmação no idioma do cliente.', 'Jovara envía la confirmación en el idioma del cliente.')}</p>`,
      });
      if (!ok) return;
      if (await post('book', { messageId, start })) ctl.refresh(false, messageId);
    }

    const bookingDe = (bid) => ctl.detail().bookings.find((x) => x.id === bid);
    U.acoes({
      original: (b) => { const s = A.originaisAbertos; if (s.has(b.dataset.id)) s.delete(b.dataset.id); else s.add(b.dataset.id); ctl.refresh(true, null, false); },
      aba: (b) => { R.aba = b.dataset.id; R.texto = ''; R.previa = ''; R.previaDe = ''; ctl.refresh(true, null, false); },
      assumir: transicao('take-over'),
      devolver: transicao('return'),
      reabrir: transicao('reopen'),
      resolver: async () => {
        const ok = await U.modal({ titulo: L('Resolve this conversation?', 'Resolver esta conversa?', '¿Resolver esta conversación?'), ok: L('Resolve', 'Resolver', 'Resolver'), corpo: `<p>${L('It leaves the open list. A new message from the client reopens it.', 'Ela sai da lista de abertas. Se o cliente escrever de novo, ela volta.', 'Sale de la lista abierta. Si el cliente escribe de nuevo, vuelve.')}</p>` });
        if (ok && await post('resolve')) ctl.refresh();
      },
      sugerir: (b) => { R.texto = A.respostasRapidas(ctl.detail().conversation)[Number(b.dataset.id)]; R.previa = ''; R.previaDe = ''; ctl.refresh(true, null, false).then(() => { document.querySelector('[data-texto]').focus(); traduzirSeAutomatico(); }); },
      traduzir,
      enviar,
      modelo: async () => { if (await post('template', { text: A.modeloTexto(ctl.boot, cliente()) })) ctl.refresh(); },
      agendar,
      remarcar: async (b) => { if (await A.reservas.remarcar(bookingDe(b.dataset.id))) ctl.refresh(true); },
      cancelar: async (b) => { if (await A.reservas.cancelar(bookingDe(b.dataset.id), { comReembolso: true })) ctl.refresh(); },
      devolvido: async (b) => {
        try { await A.api.post(`/bookings/${b.dataset.id}/refunded`); ctl.refresh(true); } catch (err) { U.aviso(A.erroTexto(err)); }
      },
      novaReserva: async () => { if (await A.reservas.novo({ customerId: ctl.detail().conversation.customer.id })) ctl.refresh(true); },
    });

    let espera;
    function traduzirSeAutomatico() {
      const modo = A.modoEscrita(ctl.detail(), ctl.boot);
      clearTimeout(espera);
      if (modo.traduz && R.aba === 'resposta' && R.texto.trim()) espera = setTimeout(traduzir, ATRASO_TRADUCAO);
    }
    document.addEventListener('input', (ev) => {
      if (ev.target.matches('[data-texto]')) {
        R.texto = ev.target.value;
        atualizarPrevia();
        traduzirSeAutomatico();
      } else if (ev.target.matches('[data-previa-texto]')) {
        R.previa = ev.target.value;
      }
    });
    document.addEventListener('change', (ev) => {
      if (!ev.target.matches('[data-direto]')) return;
      R.direto = ev.target.checked;
      atualizarPrevia();
      traduzirSeAutomatico();
    });
  };
})(window.Alba);
