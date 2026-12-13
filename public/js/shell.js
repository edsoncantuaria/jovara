'use strict';
/* Barra superior com cinco áreas, subnavegação, barra inferior (telas estreitas) e idioma. */
(function (A) {
  const U = A.ui;
  const areas = () => [
    { icone: 'caixa', nome: A.L('Inbox', 'Conversas', 'Bandeja'), paginas: [['conversas.html']] },
    { icone: 'agenda', nome: A.L('Schedule', 'Agenda', 'Agenda'), paginas: [['agenda.html']] },
    { icone: 'robo', nome: A.L('Automation', 'Automação', 'Automatizar'), paginas: [
      ['faq.html', A.L('Answers', 'Respostas', 'Respuestas')],
      ['servicos.html', A.L('Services', 'Serviços', 'Servicios')],
      ['fluxo.html', A.L('Menu flow', 'Fluxo', 'Flujo')],
      ['testar.html', A.L('Test', 'Testar', 'Probar')]] },
    { icone: 'grafico', nome: A.L('Reports', 'Relatórios', 'Informes'), paginas: [['relatorios.html']] },
    { icone: 'ajustes', nome: A.L('Settings', 'Ajustes', 'Ajustes'), paginas: [
      ['ajustes.html', A.L('Assistant & WhatsApp', 'Assistente e WhatsApp', 'Asistente y WhatsApp')],
      ['plano.html', A.L('Plan & billing', 'Plano e cobrança', 'Plan y cobro')]] },
  ];
  const NOMES = { en: 'English', pt: 'Português', es: 'Español' };
  /* Bandeiras flag-icons 4x3 (MIT, ver img/flags/LICENSE.txt), embutidas no repo. */
  const BANDEIRAS = { en: 'us', pt: 'br', es: 'es' };
  const CODIGOS = { en: 'EN', pt: 'BR', es: 'ES' };
  const bandeira = (l) => `<img class="bandeira" src="img/flags/${BANDEIRAS[l]}.svg" alt="" aria-hidden="true">`;
  A.linguasHtml = () => `<div class="linguas"><button type="button" class="linguas-botao" data-linguas-botao aria-haspopup="listbox" aria-expanded="false" aria-label="${A.L('Interface language', 'Idioma da interface', 'Idioma de la interfaz')}: ${NOMES[A.lang]}">${bandeira(A.lang)}<span>${CODIGOS[A.lang]}</span><span class="linguas-seta" aria-hidden="true"></span></button><div class="linguas-menu" role="listbox" aria-label="${A.L('Interface language', 'Idioma da interface', 'Idioma de la interfaz')}" hidden>${['en', 'pt', 'es'].map((l) => `<button type="button" role="option" data-lingua="${l}" aria-selected="${A.lang === l}">${bandeira(l)}<span>${NOMES[l]}</span>${A.lang === l ? '<span class="certo" aria-hidden="true">✓</span>' : ''}</button>`).join('')}</div></div>`;
  document.addEventListener('click', (ev) => {
    const botao = ev.target.closest('[data-linguas-botao]');
    if (botao) {
      const menu = botao.parentElement.querySelector('.linguas-menu');
      const abrir = menu.hidden;
      menu.hidden = !abrir;
      botao.setAttribute('aria-expanded', String(abrir));
      return;
    }
    if (!ev.target.closest('.linguas')) {
      document.querySelectorAll('.linguas-menu').forEach((m) => { m.hidden = true; });
      document.querySelectorAll('[data-linguas-botao]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    }
    const b = ev.target.closest('[data-lingua]');
    if (b) A.definirLingua(b.dataset.lingua);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    document.querySelectorAll('.linguas-menu').forEach((m) => { m.hidden = true; });
    document.querySelectorAll('[data-linguas-botao]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  });

  /* opcoes.conversa: tela de conversa cheia, sem barra inferior. */
  A.shell = (atual, titulo, opcoes = {}) => {
    const { user, business } = opcoes.boot;
    document.title = `${titulo} · Trivon`;
    document.body.classList.add(opcoes.conversa ? 'chat' : 'com-barra');
    const lista = areas();
    const aqui = (area) => area.paginas.some(([href]) => href === atual);
    const link = (area, conteudo) => `<a href="${area.paginas[0][0]}"${aqui(area) ? ' aria-current="page"' : ''}>${conteudo}</a>`;
    const conta = [
      { href: 'comecar.html', rotulo: A.L('Redo setup', 'Refazer configuração', 'Repetir configuración') },
      ...(business.demo ? [{ href: 'estados.html', rotulo: A.L('Screen states', 'Estados de tela', 'Estados de pantalla') }] : []),
      ...['en', 'pt', 'es'].map((l) => ({ acao: 'lingua', id: l, classe: 'so-estreito', bandeira: `img/flags/${BANDEIRAS[l]}.svg`, rotulo: `${NOMES[l]}${l === A.lang ? ' ✓' : ''}` })),
      { acao: 'sair', rotulo: A.L('Sign out', 'Sair', 'Salir') },
    ];
    const area = lista.find(aqui);
    const sub = area && area.paginas.length > 1
      ? `<nav class="subnav" aria-label="${U.esc(area.nome)}">${area.paginas.map(([href, nome]) => `<a href="${href}"${href === atual ? ' aria-current="page"' : ''}>${nome}</a>`).join('')}</nav>` : '';
    document.body.insertAdjacentHTML('afterbegin', `
      <a class="so-leitor" href="#conteudo">${A.L('Skip to content', 'Pular para o conteúdo', 'Saltar al contenido')}</a>
      <header class="topo">
        <a class="marca" href="index.html">${U.marca()}<span>Trivon</span></a>
        <nav class="nav" aria-label="${A.L('Main', 'Principal', 'Principal')}">${lista.map((a) => link(a, a.nome)).join('')}</nav>
        <div class="topo-fim">
          ${business.demo ? `<span class="demo-tag selo neutro" aria-label="${A.L('Demonstration data', 'Dados de demonstração', 'Datos de demostración')}">Demo</span>` : ''}
          ${A.linguasHtml()}
          <button type="button" class="conta" data-menu="${U.esc(JSON.stringify(conta))}" aria-expanded="false" aria-label="${U.esc(`${A.L('Account', 'Conta', 'Cuenta')}: ${user.name}`)}">${U.esc(user.name.slice(0, 1).toUpperCase())}</button>
        </div>
      </header>${sub}`);
    U.acoes({
      lingua: (b) => A.definirLingua(b.dataset.id),
      sair: async () => { await A.api.post('/auth/logout'); location.href = 'entrar.html'; },
    });
    if (opcoes.conversa) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="fade-barra" aria-hidden="true"></div>
      <nav class="barra" aria-label="${A.L('Main (bottom)', 'Principal (inferior)', 'Principal (inferior)')}">
        ${lista.map((a) => link(a, `${U.icone(a.icone)}<span>${a.nome}</span>`)).join('')}
      </nav>`);
  };
})(window.Alba);
