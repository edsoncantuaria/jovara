'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const LINGUAS = ['en', 'pt', 'es'];
  const main = document.getElementById('conteudo');
  const filtro = { busca: '', faltando: false };
  let respostas = [];
  let lacunas = [];
  const norma = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const faltam = (f) => LINGUAS.filter((l) => !f.q[l] || !f.a[l]);

  function lista() {
    const itens = respostas.filter((f) => (!filtro.faltando || faltam(f).length) && norma(Object.values(f.q).concat(Object.values(f.a), f.keywords).join(' ')).includes(norma(filtro.busca.trim())));
    main.querySelector('[data-lista]').innerHTML = itens.map((f) => `<article class="item-faq"><div><h2 class="pergunta">${U.esc(f.q[A.lang] || f.q.en)}</h2><p>${U.esc(f.a[A.lang] || f.a.en)}</p><div class="linha-f" style="margin-top:8px">${faltam(f).length ? U.selo('alerta', `${L('Missing translation', 'Falta tradução', 'Falta traducción')}: ${faltam(f).join(', ').toUpperCase()}`) : U.selo('ok', 'EN · PT · ES')}</div></div>
      <button type="button" class="btn" data-acao="editar" data-id="${f.id}" aria-label="${U.esc(`${L('Edit', 'Editar', 'Editar')}: ${f.q[A.lang] || f.q.en}`)}">${L('Edit', 'Editar', 'Editar')}</button></article>`).join('') || `<p class="vazio mudo">${respostas.length ? L('No answer matches.', 'Nenhuma resposta encontrada.', 'Ninguna respuesta coincide.') : L('No approved answers yet. Add the first one.', 'Nenhuma resposta aprovada ainda. Adicione a primeira.', 'Aún no hay respuestas aprobadas. Añade la primera.')}</p>`;
  }
  function pintarLacunas() {
    main.querySelector('[data-lacunas]').innerHTML = lacunas.length ? lacunas.map((x) => `<div class="lacuna"><b class="nome-longo">${U.esc(x.question)}</b><a class="lnk" href="conversa.html?id=${x.conversationId}">${L('See the conversation', 'Ver a conversa', 'Ver la conversación')}</a><button type="button" class="btn" data-acao="criar" data-id="${x.id}">${L('Create answer from this question', 'Criar resposta a partir desta dúvida', 'Crear respuesta desde esta duda')}</button></div>`).join('') : `<p class="mudo">${L('No open gaps. Nice.', 'Nenhuma lacuna aberta.', 'No quedan dudas sin respuesta.')}</p>`;
  }

  async function formulario(item, titulo) {
    const campo = (l) => `<label class="campo">${L('Question', 'Pergunta', 'Pregunta')} (${l.toUpperCase()})<input name="q_${l}" value="${U.esc(item.q[l] || '')}" maxlength="140"></label><label class="campo">${L('Answer', 'Resposta', 'Respuesta')} (${l.toUpperCase()})<textarea name="a_${l}" maxlength="500">${U.esc(item.a[l] || '')}</textarea></label>`;
    const form = await U.modal({
      titulo,
      ok: L('Approve answer', 'Aprovar resposta', 'Aprobar respuesta'),
      corpo: `${LINGUAS.map(campo).join('')}<label class="campo">${L('Keywords (optional, separated by commas)', 'Palavras-chave (opcional, separadas por vírgula)', 'Palabras clave (opcional, separadas por comas)')}<input name="keywords" value="${U.esc(item.keywords || '')}" maxlength="200"></label>`,
      validar: (f) => (f.get('q_en').trim() && f.get('a_en').trim() ? '' : L('English question and answer are required.', 'Pergunta e resposta em inglês são obrigatórias.', 'La pregunta y la respuesta en inglés son obligatorias.')),
    });
    if (!form) return null;
    const por = (p) => Object.fromEntries(LINGUAS.map((l) => [l, form.get(`${p}_${l}`).trim()]));
    return { q: por('q'), a: por('a'), keywords: form.get('keywords').trim() };
  }

  async function carregar() {
    const r = await A.api.get('/answers');
    respostas = r.answers;
    lacunas = r.gaps;
    lista();
    pintarLacunas();
  }
  async function salvar(envio) {
    try {
      await envio();
      await carregar();
      U.aviso(L('Answer approved.', 'Resposta aprovada.', 'Respuesta aprobada.'));
    } catch (err) {
      U.aviso(A.erroTexto(err));
    }
  }

  U.acoes({
    faltando: (b) => { filtro.faltando = !filtro.faltando; b.setAttribute('aria-pressed', filtro.faltando); lista(); },
    editar: async (b) => {
      const item = respostas.find((f) => f.id === b.dataset.id);
      const r = await formulario(item, L('Edit answer', 'Editar resposta', 'Editar respuesta'));
      if (r) salvar(() => A.api.put(`/answers/${item.id}`, r));
    },
    nova: async () => {
      const r = await formulario({ q: {}, a: {} }, L('New answer', 'Nova resposta', 'Nueva respuesta'));
      if (r) salvar(() => A.api.post('/answers', r));
    },
    criar: async (b) => {
      const x = lacunas.find((l) => l.id === b.dataset.id);
      const r = await formulario({ q: { [x.lang]: x.question, en: x.lang === 'en' ? x.question : '' }, a: {} }, L('Create answer', 'Criar resposta', 'Crear respuesta'));
      if (r) salvar(() => A.api.post('/answers', { ...r, gapId: x.id }));
    },
  });

  (async () => {
    const boot = await A.boot();
    A.shell('faq.html', L('Answers', 'Respostas', 'Respuestas'), { boot });
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1 class="titulo-i">${L('Approved answers', 'Respostas aprovadas', 'Respuestas aprobadas')}${U.info(L('Trivon answers open questions using only these texts as context. What is not here goes to a person.', 'A Trivon responde perguntas abertas usando só estes textos como contexto. O que não está aqui vai para uma pessoa.', 'Trivon responde preguntas abiertas usando solo estos textos como contexto. Lo que no está aquí pasa a una persona.'))}</h1></div>
      <button type="button" class="btn primario" data-acao="nova">${L('New answer', 'Nova resposta', 'Nueva respuesta')} ${U.seta}</button></div>
      <div class="duas"><section class="cartao pilha"><label class="busca">${U.icone('busca')}<span class="so-leitor">${L('Search answers', 'Buscar respostas', 'Buscar respuestas')}</span><input type="search" data-busca placeholder="${L('Search in any language', 'Buscar em qualquer idioma', 'Buscar en cualquier idioma')}"></label>
        <div class="pills"><button type="button" class="pill" data-acao="faltando" aria-pressed="false">${L('Missing translation only', 'Só com tradução faltando', 'Solo con traducción pendiente')}</button></div><div data-lista></div></section>
      <aside class="cartao"><h2 class="titulo-i">${L('Trivon did not know', 'O Trivon não soube', 'Trivon no supo')}${U.info(L('Real gaps only. Refunds, complaints and unlisted prices go to the team by rule and are not listed here.', 'Só lacunas de verdade. Reembolso, reclamação e preço fora da lista vão para a equipe por regra e não aparecem aqui.', 'Solo dudas reales. Reembolsos, quejas y precios fuera de la lista pasan al equipo por regla y no aparecen aquí.'))}</h2><div data-lacunas></div></aside></div></div>`;
    main.querySelector('[data-busca]').addEventListener('input', (ev) => { filtro.busca = ev.target.value; lista(); });
    await carregar();
  })();
})(window.Alba);
