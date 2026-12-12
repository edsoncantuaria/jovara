'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  const MOTIVOS = ['price', 'refund', 'no-answer'];
  const motivoUrl = new URLSearchParams(location.search).get('motivo');
  const filtro = { busca: '', status: 'todas', motivo: MOTIVOS.includes(motivoUrl) ? motivoUrl : '' };
  let boot;
  let lista = [];
  let detail = null;
  let atualId = new URLSearchParams(location.search).get('id');
  const norma = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  const bate = (c) => {
    if (filtro.motivo && c.handoffReason !== filtro.motivo) return false;
    const { name, phone, lang } = c.customer;
    return norma([name, phone, phone.replace(/\D/g, ''), A.nomeLingua(lang), lang].join(' ')).includes(norma(filtro.busca.trim()));
  };
  const passa = (c, st) => st === 'todas' || (st === 'novas' ? c.unread > 0 : st === 'resolvida' ? c.status === 'resolved' : c.status === st);
  const cartoes = (cs) => cs.map((c) => A.cartaoConversa(c, c.id === atualId, boot)).join('');
  const titulo = (nome, n) => `<li class="grupo">${nome} <span>${n}</span></li>`;

  /* O que está aberto vem primeiro, o resolvido depois, do mais recente. */
  function itens(visiveis) {
    if (filtro.status !== 'todas') return cartoes(visiveis);
    const abertas = visiveis.filter((c) => c.status !== 'resolved');
    const resolvidas = visiveis.filter((c) => c.status === 'resolved');
    return (abertas.length ? titulo(L('Open', 'Abertas', 'Abiertas'), abertas.length) + cartoes(abertas) : '')
      + (resolvidas.length ? titulo(L('Resolved', 'Resolvidas', 'Resueltas'), resolvidas.length) + cartoes(resolvidas) : '');
  }

  function desenharLista() {
    const visiveis = lista.filter((c) => passa(c, filtro.status) && bate(c));
    const pill = (st, nome) => `<button type="button" class="pill" aria-pressed="${filtro.status === st}" data-acao="filtrar" data-id="${st}">${nome} <span>${lista.filter((c) => passa(c, st)).length}</span></button>`;
    main.querySelector('[data-pills]').innerHTML = pill('todas', L('All', 'Todas', 'Todas')) + pill('novas', L('Unread', 'Não lidas', 'Sin leer')) + pill('waiting', L('Waiting', 'Aguardando', 'En espera'))
      + pill('alba', L('With Trivon', 'Com o Trivon', 'Con Trivon')) + pill('mine', L('With me', 'Comigo', 'Conmigo')) + pill('resolvida', L('Resolved', 'Resolvidas', 'Resueltas'));
    const nomes = { 'no-answer': L('No approved answer', 'Sem resposta aprovada', 'Sin respuesta aprobada'), price: L('Price not on the list', 'Preço fora da lista', 'Precio fuera de la lista'), refund: L('Refund request', 'Pedido de reembolso', 'Pedido de reembolso') };
    main.querySelector('[data-motivo]').innerHTML = filtro.motivo ? `<button type="button" class="pill" data-acao="sem-motivo" aria-label="${U.esc(`${L('Remove filter', 'Remover filtro', 'Quitar filtro')}: ${nomes[filtro.motivo]}`)}">${L('Handoff reason', 'Motivo da passagem', 'Motivo del traspaso')}: ${nomes[filtro.motivo]} ✕</button>` : '';
    main.querySelector('[data-lista]').innerHTML = visiveis.length ? itens(visiveis)
      : `<li class="vazio">${lista.length ? L('Nothing matches this search or filter.', 'Nada encontrado com essa busca ou filtro.', 'Nada coincide con la búsqueda o el filtro.') : L('No conversations yet. They appear here when a client writes on WhatsApp.', 'Nenhuma conversa ainda. Elas aparecem aqui quando um cliente escrever no WhatsApp.', 'Aún no hay conversaciones. Aparecen aquí cuando un cliente escribe por WhatsApp.')}<br>${lista.length ? `<button type="button" class="lnk" data-acao="limpar">${L('Clear search and filters', 'Limpar busca e filtros', 'Limpiar búsqueda y filtros')}</button>` : ''}</li>`;
  }

  function desenharDetalhe(manter) {
    const meio = main.querySelector('[data-meio]');
    const lado = main.querySelector('[data-lado]');
    if (!detail) {
      meio.innerHTML = `<p class="vazio">${L('Pick a conversation to read it.', 'Escolha uma conversa para ler.', 'Elige una conversación para leerla.')}</p>`;
      lado.innerHTML = '';
      return;
    }
    const velha = main.querySelector('.rolagem');
    const medida = velha && { scrollTop: velha.scrollTop, scrollHeight: velha.scrollHeight, clientHeight: velha.clientHeight };
    meio.innerHTML = `${A.cabecalho(detail)}<div class="rolagem">${A.fio(detail, boot)}</div>${A.compositor(detail, boot)}`;
    lado.innerHTML = A.painel(detail, boot);
    A.reposicionar(medida, main.querySelector('.rolagem'), manter);
  }

  async function recarregarLista() {
    lista = (await A.api.get(`/conversations?lang=${A.lang}`)).conversations;
  }
  const ctl = {
    get boot() { return boot; },
    id: () => atualId,
    detail: () => detail,
    async refresh(manter, recem, recarregar = true) {
      if (recarregar && atualId) {
        detail = await A.carregarConversa(atualId);
        await recarregarLista();
        if (recem) A.recem = detail.messages.find((m) => m.id === recem)?.bookingId;
      }
      desenharLista();
      desenharDetalhe(manter);
      A.recem = null;
    },
  };

  async function abrir(id) {
    atualId = id;
    A.limparRascunho();
    detail = null;
    await ctl.refresh();
    if (lista.find((c) => c.id === id)?.unread) { await A.api.post(`/conversations/${id}/read`); await recarregarLista(); desenharLista(); }
  }

  /* O horizonte de hoje abre a caixa de entrada: o arco com a data do negócio. */
  const arcoDoDia = () => `<div class="arco-dia"><svg viewBox="0 0 320 52" preserveAspectRatio="none" aria-hidden="true"><path d="M16 52C64 -8 256 -8 304 52"/></svg><span aria-hidden="true"></span><p>${A.dataLonga(boot.today)}</p></div>`;

  async function iniciar() {
    boot = await A.boot();
    A.shell('conversas.html', L('Inbox', 'Conversas', 'Bandeja'), { boot });
    main.innerHTML = `<h1 class="so-leitor">${L('Inbox', 'Conversas', 'Bandeja')}</h1><div class="inbox">
      <section class="col" aria-label="${L('Conversation list', 'Lista de conversas', 'Lista de conversaciones')}">
        ${arcoDoDia()}
        <div class="lista-topo">
          <label class="busca">${U.icone('busca')}<span class="so-leitor">${L('Search conversations', 'Buscar conversas', 'Buscar conversaciones')}</span><input type="search" data-busca placeholder="${L('Name, phone or language', 'Nome, telefone ou idioma', 'Nombre, teléfono o idioma')}"></label>
          <div class="pills" data-pills></div>
          <div data-motivo></div>
        </div>
        <ul class="lista" data-lista></ul>
      </section>
      <section class="col" data-meio aria-label="${L('Conversation', 'Conversa', 'Conversación')}"></section>
      <aside class="col" data-lado></aside></div>`;
    main.querySelector('[data-busca]').addEventListener('input', (ev) => { filtro.busca = ev.target.value; desenharLista(); });
    main.addEventListener('click', (ev) => {
      const item = ev.target.closest('[data-conv]');
      if (!item || innerWidth < 768) return;
      ev.preventDefault();
      abrir(item.dataset.conv);
    });
    U.acoes({
      filtrar: (b) => { filtro.status = b.dataset.id; desenharLista(); },
      'sem-motivo': () => { filtro.motivo = ''; desenharLista(); },
      limpar: () => { filtro.busca = ''; filtro.status = 'todas'; filtro.motivo = ''; main.querySelector('[data-busca]').value = ''; desenharLista(); },
    });
    A.ligarConversa(ctl);
    await recarregarLista();
    const primeira = lista.find((c) => c.id === atualId) || lista.find((c) => c.status !== 'resolved') || lista[0];
    if (primeira && innerWidth >= 768) await abrir(primeira.id);
    else { atualId = null; desenharLista(); desenharDetalhe(); }
  }
  iniciar();
})(window.Alba);
