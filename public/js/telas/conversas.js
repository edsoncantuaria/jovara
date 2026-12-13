'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  const MOTIVOS = ['price', 'refund', 'no-answer'];
  const STATUS_VALIDOS = ['todas', 'novas', 'waiting', 'alba', 'mine', 'resolvida'];
  const paramsUrl = new URLSearchParams(location.search);
  const motivoUrl = paramsUrl.get('motivo');
  const statusUrl = paramsUrl.get('status');
  const filtro = { busca: '', status: STATUS_VALIDOS.includes(statusUrl) ? statusUrl : 'todas', motivo: MOTIVOS.includes(motivoUrl) ? motivoUrl : '' };
  let boot;
  let lista = [];
  let detail = null;
  let atualId = paramsUrl.get('id');
  let ficha = false;
  let comboAberto = null;
  const norma = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  const opcoesStatus = () => [
    ['todas', L('All', 'Todas', 'Todas')],
    ['novas', L('Unread', 'Não lidas', 'Sin leer')],
    ['waiting', L('Waiting', 'Aguardando', 'En espera')],
    ['alba', L('With Trivon', 'Com o Trivon', 'Con Trivon')],
    ['mine', L('With the team', 'Com a equipe', 'Con el equipo')],
    ['resolvida', L('Resolved', 'Resolvidas', 'Resueltas')],
  ];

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

  function fecharCombo(devolver) {
    if (!comboAberto) return;
    comboAberto.caixa.remove();
    comboAberto.botao.setAttribute('aria-expanded', 'false');
    if (devolver) comboAberto.botao.focus();
    comboAberto = null;
  }

  function abrirCombo(botao) {
    fecharCombo();
    const opcoes = opcoesStatus();
    let ativo = Math.max(0, opcoes.findIndex(([st]) => st === filtro.status));
    const caixa = document.createElement('div');
    caixa.className = 'seletor-caixa';
    caixa.setAttribute('role', 'listbox');
    caixa.setAttribute('aria-label', L('Filter by status', 'Filtrar por status', 'Filtrar por estado'));
    caixa.innerHTML = opcoes.map(([st, nome], i) => {
      const n = lista.filter((c) => passa(c, st)).length;
      const sel = st === filtro.status;
      return `<button type="button" role="option" data-st="${st}" data-i="${i}" aria-selected="${sel}" class="seletor-opcao${i === ativo ? ' ativa' : ''}"><span>${U.esc(nome)}</span><span class="peq mudo">${n}${sel ? ' ✓' : ''}</span></button>`;
    }).join('');
    document.body.append(caixa);
    const r = botao.getBoundingClientRect();
    caixa.style.minWidth = `${Math.max(180, r.width)}px`;
    caixa.style.left = `${Math.max(8, Math.min(r.right - caixa.offsetWidth, innerWidth - caixa.offsetWidth - 8))}px`;
    caixa.style.top = `${r.bottom + caixa.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - caixa.offsetHeight - 4) : r.bottom + 4}px`;
    botao.setAttribute('aria-expanded', 'true');
    const escolher = (st) => { filtro.status = st; fecharCombo(true); desenharLista(); };
    caixa.addEventListener('click', (ev) => { const b = ev.target.closest('[data-st]'); if (b) escolher(b.dataset.st); });
    caixa.addEventListener('mousemove', (ev) => {
      const b = ev.target.closest('[data-i]');
      if (!b) return;
      ativo = Number(b.dataset.i);
      caixa.querySelectorAll('.seletor-opcao').forEach((x, j) => x.classList.toggle('ativa', j === ativo));
    });
    comboAberto = { botao, caixa, opcoes, getAtivo: () => ativo, setAtivo: (i) => { ativo = i; caixa.querySelectorAll('.seletor-opcao').forEach((x, j) => x.classList.toggle('ativa', j === ativo)); }, escolher };
  }

  function desenharLista() {
    const visiveis = lista.filter((c) => passa(c, filtro.status) && bate(c));
    const opcoes = opcoesStatus();
    const atual = opcoes.find(([st]) => st === filtro.status) || opcoes[0];
    const qtdAtual = lista.filter((c) => passa(c, atual[0])).length;
    const combo = main.querySelector('[data-combo-status]');
    if (combo) {
      combo.dataset.ativo = String(filtro.status !== 'todas');
      combo.querySelector('[data-combo-texto]').textContent = `${atual[1]} (${qtdAtual})`;
    }
    const nomesMotivo = {
      'no-answer': L('No approved answer', 'Sem resposta aprovada', 'Sin respuesta aprobada'),
      price: L('Price not on the list', 'Preço fora da lista', 'Precio fuera de la lista'),
      refund: L('Refund request', 'Pedido de reembolso', 'Pedido de reembolso'),
    };
    const chips = [];
    if (filtro.status !== 'todas') {
      chips.push(`<button type="button" class="chip" data-acao="limpar-status" aria-label="${U.esc(`${L('Remove filter', 'Remover filtro', 'Quitar filtro')}: ${atual[1]}`)}">${U.esc(atual[1])} <span>${qtdAtual}</span> <span aria-hidden="true">✕</span></button>`);
    }
    if (filtro.motivo) {
      chips.push(`<button type="button" class="chip" data-acao="sem-motivo" aria-label="${U.esc(`${L('Remove filter', 'Remover filtro', 'Quitar filtro')}: ${nomesMotivo[filtro.motivo]}`)}">${L('Handoff reason', 'Motivo da passagem', 'Motivo del traspaso')}: ${U.esc(nomesMotivo[filtro.motivo])} <span aria-hidden="true">✕</span></button>`);
    }
    const areaChips = main.querySelector('[data-chips]');
    areaChips.innerHTML = chips.join('');
    areaChips.hidden = !chips.length;
    main.querySelector('[data-lista]').innerHTML = visiveis.length ? itens(visiveis)
      : `<li class="vazio">${lista.length ? L('Nothing matches this search or filter.', 'Nada encontrado com essa busca ou filtro.', 'Nada coincide con la búsqueda o el filtro.') : L('No conversations yet. They appear here when a client writes on WhatsApp.', 'Nenhuma conversa ainda. Elas aparecem aqui quando um cliente escrever no WhatsApp.', 'Aún no hay conversaciones. Aparecen aquí cuando un cliente escribe por WhatsApp.')}<br>${lista.length ? `<button type="button" class="btn pequeno" data-acao="limpar">${L('Clear search and filters', 'Limpar busca e filtros', 'Limpiar búsqueda y filtros')}</button>` : ''}</li>`;
  }

  function desenharDetalhe(manter) {
    const meio = main.querySelector('[data-meio]');
    const caixaFicha = main.querySelector('[data-ficha]');
    if (!detail) {
      meio.innerHTML = `<p class="vazio">${L('Pick a conversation to read it.', 'Escolha uma conversa para ler.', 'Elige una conversación para leerla.')}</p>`;
      caixaFicha.innerHTML = '';
      return;
    }
    const velha = main.querySelector('.rolagem');
    const medida = velha && { scrollTop: velha.scrollTop, scrollHeight: velha.scrollHeight, clientHeight: velha.clientHeight };
    meio.innerHTML = `${A.cabecalho(detail, false, ficha)}<div class="rolagem">${A.fio(detail, boot)}</div>${A.compositor(detail, boot)}`;
    caixaFicha.innerHTML = ficha
      ? `<button type="button" class="veu" data-acao="ficha" tabindex="-1" aria-label="${L('Close client sheet', 'Fechar ficha do cliente', 'Cerrar ficha del cliente')}"></button><aside class="ficha-drawer" role="dialog" aria-modal="true" aria-label="${L('Client & bookings', 'Cliente e reservas', 'Cliente y reservas')}">${A.painel(detail, boot)}</aside>`
      : '';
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
    ficha = false;
    A.limparRascunho();
    detail = null;
    await ctl.refresh();
    if (lista.find((c) => c.id === id)?.unread) { await A.api.post(`/conversations/${id}/read`); await recarregarLista(); desenharLista(); }
  }

  function alternarFicha() {
    if (!detail) return;
    ficha = !ficha;
    desenharDetalhe(true);
    const foco = main.querySelector(ficha ? '.fechar-ficha' : '.abrir-ficha');
    if (foco) foco.focus();
  }

  /* O horizonte de hoje abre a caixa de entrada: a data do negócio. */
  const arcoDoDia = () => `<div class="arco-dia"><svg viewBox="0 0 320 52" preserveAspectRatio="none" aria-hidden="true"><path d="M16 52C64 -8 256 -8 304 52"/></svg><span aria-hidden="true"></span><p>${A.dataLonga(boot.today)}</p></div>`;

  async function iniciar() {
    boot = await A.boot();
    A.shell('conversas.html', L('Inbox', 'Conversas', 'Bandeja'), { boot });
    main.innerHTML = `<h1 class="so-leitor">${L('Inbox', 'Conversas', 'Bandeja')}</h1><div class="inbox">
      <section class="col" aria-label="${L('Conversation list', 'Lista de conversas', 'Lista de conversaciones')}">
        ${arcoDoDia()}
        <div class="lista-topo">
          <div class="inbox-filtros">
            <label class="busca">${U.icone('busca')}<span class="so-leitor">${L('Search conversations', 'Buscar conversas', 'Buscar conversaciones')}</span><input type="search" data-busca placeholder="${L('Name, phone or language', 'Nome, telefone ou idioma', 'Nombre, teléfono o idioma')}"></label>
            <button type="button" class="filtro-combo" data-combo-status aria-haspopup="listbox" aria-expanded="false" aria-label="${L('Filter by status', 'Filtrar por status', 'Filtrar por estado')}"><span class="elipse" data-combo-texto></span><span class="seletor-seta" aria-hidden="true"></span></button>
          </div>
          <div class="chips-ativos" data-chips hidden></div>
        </div>
        <ul class="lista" data-lista></ul>
      </section>
      <section class="col" data-meio aria-label="${L('Conversation', 'Conversa', 'Conversación')}"></section></div><div data-ficha></div>`;
    main.querySelector('[data-busca]').addEventListener('input', (ev) => { filtro.busca = ev.target.value; desenharLista(); });
    const combo = main.querySelector('[data-combo-status]');
    combo.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (comboAberto && comboAberto.botao === combo) fecharCombo();
      else abrirCombo(combo);
    });
    combo.addEventListener('keydown', (ev) => {
      const aberta = comboAberto && comboAberto.botao === combo;
      if (!aberta && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); abrirCombo(combo); return; }
      if (!aberta) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        const prox = Math.min(comboAberto.opcoes.length - 1, Math.max(0, comboAberto.getAtivo() + (ev.key === 'ArrowDown' ? 1 : -1)));
        comboAberto.setAtivo(prox);
      }
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); comboAberto.escolher(comboAberto.opcoes[comboAberto.getAtivo()][0]); }
      if (ev.key === 'Escape') { ev.preventDefault(); fecharCombo(true); }
    });
    document.addEventListener('click', (ev) => {
      if (comboAberto && !ev.target.closest('.seletor-caixa') && !ev.target.closest('[data-combo-status]')) fecharCombo();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && comboAberto) { fecharCombo(true); return; }
      if (ev.key === 'Escape' && ficha && !ev.defaultPrevented && !document.querySelector('dialog')) alternarFicha();
    });
    main.addEventListener('click', (ev) => {
      const item = ev.target.closest('[data-conv]');
      if (!item || innerWidth < 768) return;
      ev.preventDefault();
      abrir(item.dataset.conv);
    });
    U.acoes({
      ficha: alternarFicha,
      'limpar-status': () => { filtro.status = 'todas'; desenharLista(); },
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
