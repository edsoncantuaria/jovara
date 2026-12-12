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
  U.marca = () => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 21a9 9 0 0 1 18 0z" fill="#FFB37C"/><path d="M2 21h28" stroke="#F2EEE7" stroke-width="2" stroke-linecap="round"/><path d="M9 26h14" stroke="#8A8FB5" stroke-width="2" stroke-linecap="round"/></svg>`;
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
      : `<button type="button" data-acao="${U.esc(i.acao)}" data-id="${U.esc(i.id || '')}" class="${i.perigo ? 'perigo' : ''} ${i.classe || ''}">${U.esc(i.rotulo)}</button>`).join('');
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
    const sair = (valor) => { d.close(); d.remove(); resolve(valor); };
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); sair(null); });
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
    d.showModal();
  });

  U.aviso = (texto) => {
    document.querySelector('.toast')?.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.textContent = texto;
    document.body.append(t);
    setTimeout(() => t.remove(), 3600);
  };
  U.acoes = (mapa) => document.addEventListener('click', (ev) => {
    const alvo = ev.target.closest('[data-acao]');
    if (!alvo || !mapa[alvo.dataset.acao]) return;
    fechar();
    mapa[alvo.dataset.acao](alvo, ev);
  });
})(window.Alba);
