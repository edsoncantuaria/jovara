'use strict';
/* Peças compartilhadas: ícones, popover ⓘ, menu "…", modal de confirmação, aviso. */
(function (A) {
  const U = (A.ui = {});
  U.esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ICONES = {
    sol: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 7V4M5.5 10.5 3.8 9M18.500 10.5 20.2 9"/>',
    busca: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.500-4.500"/>',
    globo: '<circle cx="12" cy="12" r="8.500"/><path d="M3.5 12h17M12 3.500c3 3 3 14 0 17-3-3-3-14 0-17"/>',
    info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.1"/>',
    mais: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    caixa: '<path d="M4 5h16v11H9l-5 4zM8 10h8"/>',
    agenda: '<path d="M3 17h18M6 17a3 3 0 0 1 6 0M14 17v-5h5v5M3 7h18"/>',
    faq: '<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>',
    grafico: '<path d="M4 20h16M7 17v-5M12 17V6M17 17v-8"/>',
    voltar: '<path d="m14 6-6 6 6 6"/>',
    certo: '<path d="m5 12 4.500 4.500L19 7"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    falha: '<path d="M12 3 2 20h20zM12 10v4M12 17v.1"/>',
  };
  Object.assign(ICONES, {
    robo: '<path d="M5 9h14v10H5zM12 9V5M9 13h.1M15 13h.1M9 16h6"/>',
    ajustes: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    pessoa: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    clipe: '<path d="m20 11-8 8a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"/>',
    raio: '<path d="m13 3-8 11h6l-1 7 8-11h-6z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    avancar: '<path d="m10 6 6 6-6 6"/>',
  });
  U.icone = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
  U.marca = () => `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="#14162A" stroke="#353A68" stroke-width="1.5"/><path d="M6 21C9 11 23 11 26 21" fill="none" stroke="#B4B8D6" stroke-width="1.5" stroke-dasharray="2.5 2.5" stroke-linecap="round"/><path d="M11 21a5 5 0 0 1 10 0Z" fill="#FFB37C"/><path d="M5 21h22" stroke="#F2EEE7" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  U.seta = '<span class="seta" aria-hidden="true">→</span>';
  /* Os três estados levam ícone além do rótulo. */
  const ICONE_DO_SELO = { ok: 'certo', alerta: 'relogio', erro: 'falha' };
  U.selo = (tipo, texto) => `<span class="selo ${tipo}">${ICONE_DO_SELO[tipo] ? U.icone(ICONE_DO_SELO[tipo]) : ''}${U.esc(texto)}</span>`;
  U.info = (texto, rotulo) => `<span class="pop"><button type="button" data-pop="${U.esc(texto)}" aria-expanded="false" aria-label="${U.esc(rotulo || A.L('More information', 'Mais informações', 'Más información'))}">${U.icone('info')}</button></span>`;
  U.menu = (itens, rotulo) => `<button type="button" class="btn icone" data-menu="${U.esc(JSON.stringify(itens))}" aria-haspopup="true" aria-expanded="false" aria-label="${U.esc(rotulo || A.L('More actions', 'Mais ações', 'Más acciones'))}">${U.icone('mais')}</button>`;

  let aberto = null;
  const fechar = (devolver) => {
    if (!aberto) return;
    aberto.caixa.remove();
    aberto.gatilho.setAttribute('aria-expanded', 'false');
    if (devolver) aberto.gatilho.focus();
    aberto = null;
  };
  function abrir(gatilho, caixa) {
    fechar();
    document.body.append(caixa);
    const r = gatilho.getBoundingClientRect();
    const largura = caixa.offsetWidth;
    const altura = caixa.offsetHeight;
    caixa.style.left = `${Math.max(12, Math.min(r.right - largura, innerWidth - largura - 12))}px`;
    caixa.style.top = `${r.bottom + altura + 8 > innerHeight ? Math.max(8, r.top - altura - 4) : r.bottom + 4}px`;
    gatilho.setAttribute('aria-expanded', 'true');
    aberto = { gatilho, caixa };
  }
  function abrirPop(b) {
    const caixa = document.createElement('div');
    caixa.className = 'pop-caixa';
    caixa.setAttribute('role', 'note');
    caixa.textContent = b.dataset.pop;
    abrir(b, caixa);
  }
  function abrirMenu(b) {
    const caixa = document.createElement('div');
    caixa.className = 'menu-caixa';
    caixa.innerHTML = JSON.parse(b.dataset.menu).map((i) => i.href
      ? `<a href="${U.esc(i.href)}" class="${i.classe || ''}">${U.esc(i.rotulo)}</a>`
      : `<button type="button" data-acao="${U.esc(i.acao)}" data-id="${U.esc(i.id || '')}" class="${i.perigo ? 'perigo' : ''} ${i.classe || ''}">${i.bandeira ? `<img class="bandeira" src="${U.esc(i.bandeira)}" alt="" aria-hidden="true">` : ''}${U.esc(i.rotulo)}</button>`).join('');
    abrir(b, caixa);
    caixa.querySelector('a,button').focus();
  }
  document.addEventListener('click', (ev) => {
    const gatilho = ev.target.closest('[data-pop],[data-menu]');
    if (gatilho) {
      const mesmo = aberto && aberto.gatilho === gatilho;
      fechar();
      if (!mesmo) (gatilho.dataset.pop !== undefined ? abrirPop : abrirMenu)(gatilho);
      return;
    }
    if (aberto && !ev.target.closest('.pop-caixa')) fechar();
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && aberto) { ev.preventDefault(); fechar(true); } });
  addEventListener('resize', () => fechar());
  document.addEventListener('scroll', () => fechar(), true);

  /* Modal próprio. Resolve com o FormData ao confirmar, ou null ao desistir. */
  U.modal = ({ titulo, corpo, ok, perigo, validar, semCancelar }) => new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.setAttribute('role', 'alertdialog');
    d.setAttribute('aria-labelledby', 'dlg-t');
    d.innerHTML = `<form novalidate><h2 id="dlg-t">${U.esc(titulo)}</h2><div class="pilha">${corpo || ''}</div><p class="campo"><span class="erro-campo" role="alert"></span></p><div class="dialog-acoes">${semCancelar ? '' : `<button type="button" class="btn" data-nao>${A.L('Back', 'Voltar', 'Volver')}</button>`}<button type="submit" class="btn ${perigo ? 'destrutivo' : 'primario'}">${U.esc(ok)}</button></div></form>`;
    const sair = (valor) => { fecharCaixa(); d.close(); d.remove(); resolve(valor); };
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); if (caixaAberta) { fecharCaixa(true); return; } sair(null); });
    d.addEventListener('click', (ev) => { if (ev.target.closest('[data-nao]')) sair(null); });
    d.addEventListener('input', () => { d.querySelector('[role=alert]').textContent = ''; });
    d.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const dados = new FormData(ev.target);
      const erro = validar && validar(dados, d);
      if (erro) { d.querySelector('[role=alert]').textContent = erro; return; }
      sair(dados);
    });
    document.body.append(d);
    melhorarControles(d);
    d.showModal();
  });

  U.aviso = (texto, opcoes = {}) => {
    document.querySelector('.toast')?.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    const msg = document.createElement('span');
    msg.textContent = texto;
    t.append(msg);
    if (opcoes && opcoes.acao && opcoes.acao.rotulo) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-acao';
      btn.textContent = opcoes.acao.rotulo;
      btn.addEventListener('click', () => { t.remove(); if (opcoes.acao.aoClicar) opcoes.acao.aoClicar(); });
      t.append(btn);
    }
    document.body.append(t);
    setTimeout(() => t.remove(), opcoes && opcoes.acao ? 5200 : 3600);
  };
  U.acoes = (mapa) => document.addEventListener('click', (ev) => {
    const alvo = ev.target.closest('[data-acao]');
    if (!alvo || !mapa[alvo.dataset.acao]) return;
    fechar();
    mapa[alvo.dataset.acao](alvo, ev);
  });

  /* Controles proprios: seletor, calendario, numero com passo e foto.
     O campo nativo fica oculto como fonte do valor (formulario e eventos
     continuam iguais); nada da UI do sistema aparece. */
  const rotuloDe = (el) => el.getAttribute('aria-label') || (el.closest('label') ? el.closest('label').childNodes[0].textContent.trim() : '') || el.name || '';
  const disparar = (el) => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  let caixaAberta = null;
  let seqControle = 0;
  const fecharCaixa = (devolver) => {
    if (!caixaAberta) return;
    const { botao, caixa } = caixaAberta;
    caixa.remove();
    botao.setAttribute('aria-expanded', 'false');
    botao.removeAttribute('aria-controls');
    caixaAberta = null;
    if (devolver) botao.focus();
  };
  function abrirCaixa(botao, caixa) {
    fecharCaixa();
    (botao.closest('dialog') || document.body).append(caixa);
    const r = botao.getBoundingClientRect();
    caixa.style.minWidth = `${r.width}px`;
    caixa.style.left = `${Math.max(8, Math.min(r.left, innerWidth - caixa.offsetWidth - 8))}px`;
    caixa.style.top = `${r.bottom + caixa.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - caixa.offsetHeight - 4) : r.bottom + 4}px`;
    botao.setAttribute('aria-expanded', 'true');
    if (caixa.id) botao.setAttribute('aria-controls', caixa.id);
    caixaAberta = { botao, caixa };
  }
  document.addEventListener('click', (ev) => { if (caixaAberta && !ev.target.closest('.seletor-caixa,.calendario-caixa') && ev.target !== caixaAberta.botao && !caixaAberta.botao.contains(ev.target)) fecharCaixa(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && caixaAberta) { ev.preventDefault(); ev.stopPropagation(); fecharCaixa(true); } }, true);

  function melhorarSeletor(sel) {
    sel.dataset.controle = '1';
    const rotulo = rotuloDe(sel);
    const wrap = document.createElement('span');
    wrap.className = 'seletor';
    sel.before(wrap);
    wrap.append(sel);
    sel.classList.add('controle-oculto');
    sel.tabIndex = -1;
    sel.removeAttribute('required');
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'seletor-botao';
    botao.setAttribute('role', 'combobox');
    botao.setAttribute('aria-haspopup', 'listbox');
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-autocomplete', 'none');
    if (rotulo) botao.setAttribute('aria-label', rotulo);
    botao.innerHTML = '<span class="seletor-valor"></span><span class="seletor-seta" aria-hidden="true"></span>';
    wrap.append(botao);
    const sincronizar = () => { const o = sel.options[sel.selectedIndex]; botao.querySelector('.seletor-valor').textContent = o ? o.textContent : ''; };
    sel._sincronizar = sincronizar;
    sincronizar();
    sel.addEventListener('change', sincronizar);
    let ativo = 0;
    const escolher = (i) => { if (sel.options[i]) { sel.selectedIndex = i; sincronizar(); disparar(sel); } fecharCaixa(true); };
    const abrir = () => {
      ativo = Math.max(0, sel.selectedIndex);
      const caixa = document.createElement('div');
      caixa.id = `seletor-lista-${++seqControle}`;
      caixa.className = 'seletor-caixa';
      caixa.setAttribute('role', 'listbox');
      if (rotulo) caixa.setAttribute('aria-label', rotulo);
      caixa.innerHTML = [...sel.options].map((o, i) => `<button type="button" role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}" class="seletor-opcao${i === ativo ? ' ativa' : ''}"><span>${U.esc(o.textContent)}</span>${i === sel.selectedIndex ? '<span aria-hidden="true">✓</span>' : ''}</button>`).join('');
      caixa.addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (b) escolher(Number(b.dataset.i)); });
      caixa.addEventListener('mousemove', (ev) => { const b = ev.target.closest('[data-i]'); if (b) { ativo = Number(b.dataset.i); caixa.querySelectorAll('.seletor-opcao').forEach((x, j) => x.classList.toggle('ativa', j === ativo)); } });
      abrirCaixa(botao, caixa);
      caixa.querySelector('.ativa')?.scrollIntoView({ block: 'nearest' });
    };
    botao.addEventListener('click', (ev) => { ev.preventDefault(); sincronizar(); if (caixaAberta && caixaAberta.botao === botao) fecharCaixa(); else abrir(); });
    botao.addEventListener('keydown', (ev) => {
      const aberta = caixaAberta && caixaAberta.botao === botao;
      if (!aberta && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); abrir(); return; }
      if (!aberta) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        if (ev.key === 'Home') ativo = 0;
        else if (ev.key === 'End') ativo = sel.options.length - 1;
        else ativo = Math.min(sel.options.length - 1, Math.max(0, ativo + (ev.key === 'ArrowDown' ? 1 : -1)));
        caixaAberta.caixa.querySelectorAll('.seletor-opcao').forEach((x, j) => x.classList.toggle('ativa', j === ativo));
        caixaAberta.caixa.querySelector('.ativa')?.scrollIntoView({ block: 'nearest' });
      }
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); escolher(ativo); }
    });
  }

  function melhorarData(inp) {
    inp.dataset.controle = '1';
    const rotulo = rotuloDe(inp);
    const wrap = document.createElement('span');
    wrap.className = 'seletor';
    inp.before(wrap);
    wrap.append(inp);
    inp.classList.add('controle-oculto');
    inp.tabIndex = -1;
    inp.removeAttribute('required');
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'seletor-botao';
    botao.setAttribute('aria-haspopup', 'dialog');
    botao.setAttribute('aria-expanded', 'false');
    if (rotulo) botao.setAttribute('aria-label', rotulo);
    botao.innerHTML = '<span class="seletor-valor"></span><span class="seletor-seta" aria-hidden="true"></span>';
    wrap.append(botao);
    const fmt = () => {
      if (!inp.value) return '—';
      const [a, m, d] = inp.value.split('-').map(Number);
      return new Intl.DateTimeFormat(document.documentElement.lang || 'pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d)));
    };
    const sincronizar = () => { botao.querySelector('.seletor-valor').textContent = fmt(); };
    inp._sincronizar = sincronizar;
    sincronizar();
    inp.addEventListener('change', sincronizar);
    botao.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (caixaAberta && caixaAberta.botao === botao) { fecharCaixa(); return; }
      const base = inp.value ? inp.value.split('-').map(Number) : (() => { const h = new Date(); return [h.getFullYear(), h.getMonth() + 1, h.getDate()]; })();
      let ano = base[0]; let mes = base[1] - 1;
      const caixa = document.createElement('div');
      caixa.className = 'calendario-caixa';
      caixa.setAttribute('role', 'dialog');
      if (rotulo) caixa.setAttribute('aria-label', rotulo);
      const pintar = () => {
        const primeiro = new Date(Date.UTC(ano, mes, 1));
        const dias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
        const inicio = (primeiro.getUTCDay() + 6) % 7;
        const nomeMes = new Intl.DateTimeFormat(document.documentElement.lang || 'pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(primeiro);
        let celulas = '';
        for (let i = 0; i < inicio; i++) celulas += '<span></span>';
        for (let d = 1; d <= dias; d++) {
          const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const fora = (inp.min && iso < inp.min) || (inp.max && iso > inp.max);
          celulas += `<button type="button" data-dia="${iso}" ${fora ? 'disabled' : ''} class="${iso === inp.value ? 'escolhido' : ''}" aria-pressed="${iso === inp.value}">${d}</button>`;
        }
        caixa.innerHTML = `<div class="cal-cab"><button type="button" data-nav="-1" aria-label="Mês anterior">‹</button><strong>${U.esc(nomeMes)}</strong><button type="button" data-nav="1" aria-label="Próximo mês">›</button></div><div class="cal-grade">${celulas}</div>`;
      };
      pintar();
      caixa.addEventListener('click', (ev) => {
        const nav = ev.target.closest('[data-nav]');
        if (nav) { mes += Number(nav.dataset.nav); if (mes < 0) { mes = 11; ano--; } if (mes > 11) { mes = 0; ano++; } pintar(); return; }
        const dia = ev.target.closest('[data-dia]');
        if (dia) { inp.value = dia.dataset.dia; sincronizar(); disparar(inp); fecharCaixa(); botao.focus(); }
      });
      abrirCaixa(botao, caixa);
    });
  }

  function melhorarNumero(inp) {
    inp.dataset.controle = '1';
    const passo = Number(inp.step) || 1;
    const min = inp.min === '' ? -Infinity : Number(inp.min);
    const max = inp.max === '' ? Infinity : Number(inp.max);
    if (!inp.getAttribute('aria-label') && rotuloDe(inp)) inp.setAttribute('aria-label', rotuloDe(inp));
    inp.type = 'text';
    inp.inputMode = 'numeric';
    const wrap = document.createElement('span');
    wrap.className = 'numero';
    inp.before(wrap);
    const menos = document.createElement('button');
    menos.type = 'button'; menos.textContent = '−'; menos.setAttribute('aria-label', 'Diminuir');
    const mais = document.createElement('button');
    mais.type = 'button'; mais.textContent = '+'; mais.setAttribute('aria-label', 'Aumentar');
    wrap.append(menos, inp, mais);
    const ajustar = (delta) => {
      const atual = Number(String(inp.value).replace(',', '.')) || 0;
      inp.value = String(Math.min(max, Math.max(min, atual + delta)));
      disparar(inp);
    };
    menos.addEventListener('click', () => ajustar(-passo));
    mais.addEventListener('click', () => ajustar(passo));
  }

  function melhorarFoto(caixaFoto) {
    caixaFoto.dataset.controle = '1';
    const arquivo = caixaFoto.querySelector('input[type="file"]');
    const oculto = caixaFoto.querySelector('input[type="hidden"]');
    const previa = caixaFoto.querySelector('[data-foto-previa]');
    const botao = caixaFoto.querySelector('[data-foto-botao]');
    const remover = caixaFoto.querySelector('[data-foto-remover]');
    const ajuda = caixaFoto.querySelector('[data-foto-ajuda]');
    if (!arquivo || !oculto || !botao) return;
    const pintar = () => {
      if (previa) previa.innerHTML = oculto.value ? `<img src="${oculto.value}" alt="">` : '<span aria-hidden="true">◐</span>';
      if (remover) remover.hidden = !oculto.value;
      botao.textContent = oculto.value ? botao.dataset.trocar || botao.textContent : botao.dataset.adicionar || botao.textContent;
    };
    pintar();
    botao.addEventListener('click', () => arquivo.click());
    if (remover) remover.addEventListener('click', () => { oculto.value = ''; pintar(); disparar(oculto); });
    arquivo.addEventListener('change', () => {
      const f = arquivo.files && arquivo.files[0];
      arquivo.value = '';
      if (!f) return;
      if (f.size > 240 * 1024) { if (ajuda) ajuda.textContent = ajuda.dataset.erro || '240 KB'; return; }
      const leitor = new FileReader();
      leitor.onload = () => { oculto.value = String(leitor.result); pintar(); disparar(oculto); };
      leitor.readAsDataURL(f);
    });
  }

  function melhorarControles(raiz) {
    (raiz || document).querySelectorAll('select:not([data-controle])').forEach(melhorarSeletor);
    (raiz || document).querySelectorAll('input[type="date"]:not([data-controle]),input[type="time"]:not([data-controle])').forEach((inp) => {
      if (inp.type === 'time') { inp.type = 'text'; inp.inputMode = 'numeric'; inp.pattern = '[0-9]{2}:[0-9]{2}'; inp.dataset.controle = '1'; return; }
      melhorarData(inp);
    });
    (raiz || document).querySelectorAll('input[type="number"]:not([data-controle])').forEach(melhorarNumero);
    (raiz || document).querySelectorAll('[data-foto]:not([data-controle])').forEach(melhorarFoto);
    (raiz || document).querySelectorAll('[title]').forEach((el) => {
      if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.getAttribute('title'));
      el.removeAttribute('title');
    });
  }
  U.melhorarControles = melhorarControles;
  const observador = new MutationObserver(() => melhorarControles(document));
  observador.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => melhorarControles(document));
  setInterval(() => document.querySelectorAll('select[data-controle],input[type="date"][data-controle]').forEach((el) => el._sincronizar && el._sincronizar()), 700);

})(window.Alba);
