'use strict';
/* Landing: troca de idioma sobre o HTML em inglês, tradução da equipe e perguntas ao motor do negócio de exemplo. */
(function (A) {
  const nos = [...document.querySelectorAll('[data-pt]')];
  const rotulados = [...document.querySelectorAll('[data-pt-label]')];
  nos.forEach((n) => { n.dataset.en = n.textContent; });
  rotulados.forEach((n) => { n.dataset.enLabel = n.getAttribute('aria-label'); });
  const campos = [...document.querySelectorAll('[data-pt-ph]')];
  campos.forEach((n) => { n.dataset.enPh = n.placeholder; });
  const custo = document.querySelector('[data-custo]');
  const traducao = document.querySelector('[data-trad]');
  const FRASES = { en: 'We are six friends. Is there a group price?', pt: 'Somos seis amigos. Tem preço de grupo?' };
  const resposta = document.querySelector('[data-resposta]');
  const formulario = document.querySelector('.perguntar');
  /* Estimativa, não medição: 40 perguntas abertas (2000/200 tokens) e 20 traduções (600/200) por 100 mensagens a US$ 0,02 / 0,20 por milhão. */
  const CUSTO_POR_100 = (40 * (2000 * 0.02 + 200 * 0.2) + 20 * (600 * 0.02 + 200 * 0.2)) / 1e6;
  let original = true;
  let pergunta = { texto: '¿Me devuelven el dinero si no puedo ir?', lingua: 'es' };

  /* Alterna entre o que o cliente escreveu (inglês) e o que a equipe do exemplo lê (português). */
  function pintarTraducao() {
    const lingua = original ? 'en' : 'pt';
    traducao.firstChild.textContent = FRASES[lingua];
    traducao.lang = lingua;
    traducao.querySelector('span').textContent = lingua.toUpperCase();
  }
  /* Pergunta de verdade ao servidor: só regras e respostas aprovadas do exemplo, sem modelo. */
  async function responder() {
    const { texto, lingua } = pergunta;
    let corpo = '';
    try {
      const r = await A.api.post('/demo/ask', { text: texto, lang: lingua });
      const fonte = r.handoff ? ['alerta', A.L('Passed to the team', 'Passou para a equipe', 'Pasó al equipo')] : ['ok', A.L('Answered from the approved list', 'Respondido pela lista aprovada', 'Respondido con la lista aprobada')];
      corpo = `<p class="fala alba chega" lang="${lingua}">${A.ui.esc(r.text || '…')}</p>${A.ui.selo(...fonte)}`;
    } catch (err) {
      corpo = `<p class="aviso erro" role="alert">${A.ui.esc(A.erroTexto(err))}</p>`;
    }
    resposta.innerHTML = `<p class="fala cli chega" lang="${lingua}">${A.ui.esc(texto)}<span>${lingua.toUpperCase()}</span></p>${corpo}`;
  }
  const pintarPrecos = () => document.querySelectorAll('[data-preco]').forEach((n) => { n.textContent = A.brl(Number(n.dataset.preco)).replace(/[.,]00$/, ''); });
  /* Os preços são os do servidor; sem negócio de exemplo não há a quem perguntar. */
  async function sincronizar() {
    const { plans, example } = await A.api.get('/plans');
    plans.forEach((p) => { document.querySelector(`[data-plano="${p.id}"]`).dataset.preco = p.cents; });
    pintarPrecos();
    if (!example) document.querySelectorAll('[data-pergunte] > :not([data-resposta])').forEach((n) => n.remove());
  }
  function aplicar(lingua) {
    A.lang = lingua;
    document.documentElement.lang = lingua === 'pt' ? 'pt-BR' : lingua;
    nos.forEach((n) => { n.textContent = n.dataset[lingua]; });
    rotulados.forEach((n) => n.setAttribute('aria-label', n.dataset[`${lingua}Label`]));
    campos.forEach((n) => { n.placeholder = n.dataset[`${lingua}Ph`]; });
    custo.textContent = A.usd(CUSTO_POR_100);
    pintarPrecos();
    const NOMES = { en: 'English', pt: 'Português', es: 'Español' };
    const BANDEIRAS = { en: 'us', pt: 'br', es: 'es' };
    const CODIGOS = { en: 'EN', pt: 'BR', es: 'ES' };
    const ROTULOS = { en: 'Language', pt: 'Idioma', es: 'Idioma' };
    document.querySelectorAll('[data-lp]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.lp === lingua));
      b.querySelector('[data-lp-certo]')?.remove();
      if (b.dataset.lp === lingua) b.insertAdjacentHTML('beforeend', '<span class="certo" data-lp-certo aria-hidden="true">✓</span>');
    });
    const botaoLp = document.querySelector('[data-lp-botao]');
    botaoLp.setAttribute('aria-label', `${ROTULOS[lingua]}: ${NOMES[lingua]}`);
    botaoLp.querySelector('[data-lp-bandeira]').src = `img/flags/${BANDEIRAS[lingua]}.svg`;
    botaoLp.querySelector('[data-lp-codigo]').textContent = CODIGOS[lingua];
    document.querySelector('[data-lp-menu]').setAttribute('aria-label', ROTULOS[lingua]);
    try { localStorage.setItem('alba:lang', lingua); } catch (e) { console.warn('storage', e.name); }
    A.vivo.pintar();
  }
  const botaoLp = document.querySelector('[data-lp-botao]');
  const menuLp = document.querySelector('[data-lp-menu]');
  const fecharLp = () => { menuLp.hidden = true; botaoLp.setAttribute('aria-expanded', 'false'); };
  botaoLp.addEventListener('click', () => {
    const abrir = menuLp.hidden;
    menuLp.hidden = !abrir;
    botaoLp.setAttribute('aria-expanded', String(abrir));
  });
  document.addEventListener('click', (ev) => { if (!ev.target.closest('.linguas')) fecharLp(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecharLp(); });
  document.querySelectorAll('[data-lp]').forEach((b) => b.addEventListener('click', () => { fecharLp(); aplicar(b.dataset.lp); }));
  document.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
    pergunta = { texto: b.textContent, lingua: b.dataset.q };
    responder();
  }));
  formulario.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const campo = formulario.querySelector('input');
    if (!campo.value.trim()) { campo.focus(); return; }
    pergunta = { texto: campo.value.trim(), lingua: A.lang };
    campo.value = '';
    responder();
  });
  document.querySelector('[data-original]').addEventListener('click', (ev) => {
    original = !original;
    ev.currentTarget.setAttribute('aria-pressed', !original);
    pintarTraducao();
  });
  aplicar(A.lang);
  sincronizar().catch((err) => console.warn('plans', err.code || err.name));
})(window.Alba);
