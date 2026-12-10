'use strict';
/* Conversa em tela cheia (telas estreitas e link direto). */
(function (A) {
  const L = A.L;
  const main = document.getElementById('conteudo');
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  let boot;
  let detail;
  let ficha = params.has('ficha');

  function desenhar(manter) {
    const velha = main.querySelector('.rolagem');
    const medida = velha && { scrollTop: velha.scrollTop, scrollHeight: velha.scrollHeight, clientHeight: velha.clientHeight };
    const nome = A.ui.esc(detail.conversation.customer.name);
    main.innerHTML = `<h1 class="so-leitor">${L('Conversation with', 'Conversa com', 'Conversación con')} ${nome}</h1><div class="cheia${ficha ? ' ver-ficha' : ''}">
      <section>${A.cabecalho(detail, true)}<div class="rolagem">${A.fio(detail, boot)}</div>${A.compositor(detail, boot)}</section>
      ${ficha ? `<button type="button" class="veu" data-acao="ficha" tabindex="-1" aria-label="${L('Close client sheet', 'Fechar ficha do cliente', 'Cerrar ficha del cliente')}"></button>` : ''}
      <aside${ficha ? ` role="dialog" aria-label="${L('Client & bookings', 'Cliente e reservas', 'Cliente y reservas')}"` : ''}>${A.painel(detail, boot)}</aside></div>`;
    main.querySelector('.cheia>section').inert = ficha && innerWidth < 1180;
    A.reposicionar(medida, main.querySelector('.rolagem'), manter);
  }

  const ctl = {
    get boot() { return boot; },
    id: () => id,
    detail: () => detail,
    async refresh(manter, recem, recarregar = true) {
      if (recarregar) {
        detail = await A.carregarConversa(id);
        if (recem) A.recem = detail.messages.find((m) => m.id === recem)?.bookingId;
      }
      desenhar(manter);
      A.recem = null;
    },
  };

  const alternarFicha = () => { ficha = !ficha; desenhar(true); main.querySelector(ficha ? '.fechar-ficha' : '.abrir-ficha').focus(); };

  async function iniciar() {
    if (!id) { location.replace('conversas.html'); return; }
    boot = await A.boot();
    A.shell('conversas.html', L('Conversation', 'Conversa', 'Conversación'), { conversa: true, boot });
    try {
      detail = await A.carregarConversa(id);
    } catch (err) {
      main.innerHTML = `<div class="pagina"><p class="aviso erro" role="alert">${L('This conversation was not found.', 'Esta conversa não foi encontrada.', 'No se encontró esta conversación.')} <a class="lnk" href="conversas.html">${L('Back to inbox', 'Voltar às conversas', 'Volver a la bandeja')}</a></p></div>`;
      return;
    }
    A.ui.acoes({ ficha: alternarFicha });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ficha && !ev.defaultPrevented && !document.querySelector('dialog')) alternarFicha(); });
    A.ligarConversa(ctl);
    desenhar();
    if (detail.conversation.unread) await A.api.post(`/conversations/${id}/read`);
  }
  iniciar();
})(window.Alba);
