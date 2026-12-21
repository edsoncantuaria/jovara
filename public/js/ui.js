'use strict';
/* Peças compartilhadas: ícones, popover ⓘ, menu "…", modal de confirmação, aviso. */
(function (A) {
  const U = (A.ui = {});
  U.esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  /* Ícones: paths do pacote lucide-static (ISC, ver img/icons/LICENSE.txt), traço de 1.75 em viewBox 24. */
  const ICONES = {
    sol: '<path d="M12 3v6"/> <path d="M16 17a4 4 0 0 0-8 0"/> <path d="m19.07 9.93-1.41 1.41"/> <path d="M2 17h2"/> <path d="M20 17h2"/> <path d="M22 21H2"/> <path d="m4.93 9.93 1.41 1.41"/> <path d="m9 6 3-3 3 3"/>',
    busca: '<path d="m21 21-4.34-4.34"/> <circle cx="11" cy="11" r="8"/>',
    globo: '<circle cx="12" cy="12" r="10"/> <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/> <path d="M2 12h20"/>',
    info: '<circle cx="12" cy="12" r="10"/> <path d="M12 16v-4"/> <path d="M12 8h.01"/>',
    mais: '<circle cx="12" cy="12" r="1"/> <circle cx="19" cy="12" r="1"/> <circle cx="5" cy="12" r="1"/>',
    caixa: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/> <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>',
    agenda: '<path d="M8 2v3"/> <path d="M16 2v3"/> <rect x="3" y="3" width="18" height="18" rx="2"/> <path d="M3 9h18"/> <path d="M8 13h.01"/> <path d="M12 13h.01"/> <path d="M16 13h.01"/> <path d="M8 17h.01"/> <path d="M12 17h.01"/> <path d="M16 17h.01"/>',
    faq: '<path d="M12 5v16"/> <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
    grafico: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/> <path d="M18 17V9"/> <path d="M13 17V5"/> <path d="M8 17v-3"/>',
    voltar: '<path d="m12 19-7-7 7-7"/> <path d="M19 12H5"/>',
    certo: '<path d="M20 6 9 17l-5-5"/>',
    relogio: '<circle cx="12" cy="12" r="10"/> <path d="M12 6v6l4 2"/>',
    falha: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/> <path d="M12 9v4"/> <path d="M12 17h.01"/>',
    robo: '<path d="M12 8V4H8"/> <rect width="16" height="12" x="4" y="8" rx="2"/> <path d="M2 14h2"/> <path d="M20 14h2"/> <path d="M15 13v2"/> <path d="M9 13v2"/>',
    ajustes: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/> <circle cx="12" cy="12" r="3"/>',
    pessoa: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/> <circle cx="12" cy="7" r="4"/>',
    clipe: '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/>',
    raio: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
    menu: '<path d="M4 5h16"/> <path d="M4 12h16"/> <path d="M4 19h16"/>',
    avancar: '<path d="m9 18 6-6-6-6"/>',
    bussola: '<circle cx="12" cy="12" r="10"/> <path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
    baixar: '<path d="M12 15V3"/> <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/> <path d="m7 10 5 5 5-5"/>',
    concluir: '<circle cx="12" cy="12" r="10"/> <path d="m16 9-5.5 5.5L8 12"/>',
    falta: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/> <circle cx="9" cy="7" r="4"/> <line x1="17" x2="22" y1="8" y2="13"/> <line x1="22" x2="17" y1="8" y2="13"/>',
    cancelar: '<circle cx="12" cy="12" r="10"/> <path d="M4.929 4.929 19.07 19.071"/>'
  };
  U.icone = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
  /* Canhoto de bilhete framboesa (entalhes laterais) com a bússola Lucide em branco. Mesmo desenho de favicon.svg e docs/assets/logo.svg. */
  U.marca = () => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4h22a2 2 0 0 1 2 2v7.2a2.8 2.8 0 0 0 0 5.6V26a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7.2a2.8 2.8 0 0 0 0-5.6V6a2 2 0 0 1 2-2z" fill="#8E1F4F"/><g transform="translate(8 8) scale(.667)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/></g></svg>`;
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
