'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  let lingua = 'en';
  let textos = {};

  const menu = () => [
    [1, L('Questions (FAQ)', 'Dúvidas (FAQ)', 'Dudas (FAQ)'), L('Answers from the approved texts. A language model is used only for open questions.', 'Responde com os textos aprovados. O modelo de linguagem só entra em pergunta aberta.', 'Responde con los textos aprobados. El modelo solo entra en preguntas abiertas.'), 'faq.html', L('Edit answers', 'Editar respostas', 'Editar respuestas')],
    [2, L('Free times', 'Horários', 'Horarios'), L('Reads the schedule and offers free times.', 'Lê a agenda e oferece horários livres.', 'Lee la agenda y ofrece horarios libres.'), 'agenda.html', L('Open schedule', 'Abrir agenda', 'Abrir agenda')],
    [3, L('Talk to a person', 'Falar com uma pessoa', 'Hablar con una persona'), L('Goes to the team. Trivon stays quiet until someone returns the chat.', 'Vai para a equipe. O Trivon fica quieto até alguém devolver a conversa.', 'Va al equipo. Trivon queda en silencio hasta que alguien devuelva el chat.'), 'conversas.html', L('Open inbox', 'Abrir conversas', 'Abrir bandeja')],
  ];
  const nunca = () => [
    [L('Quote a price that is not saved', 'Citar preço que não está salvo', 'Dar un precio que no está guardado'), L('passes to a person', 'passa para uma pessoa', 'pasa a una persona')],
    [L('Decide a refund', 'Decidir reembolso', 'Decidir un reembolso'), L('passes to a person', 'passa para uma pessoa', 'pasa a una persona')],
    [L('Handle a complaint', 'Tratar reclamação', 'Gestionar una queja'), L('passes to a person', 'passa para uma pessoa', 'pasa a una persona')],
    [L('Answer without an approved source', 'Responder sem fonte aprovada', 'Responder sin fuente aprobada'), L('sends the fallback', 'envia a mensagem de “não sei”', 'envía el mensaje alternativo')],
  ];

  function previa() {
    const t = textos[lingua];
    const bolha = (rotulo, texto) => `<div class="balao alba" lang="${lingua}"><div class="autor">${rotulo}</div><p>${U.esc(texto)}</p></div>`;
    main.querySelector('[data-previa-fluxo]').innerHTML = `${bolha(L('Welcome', 'Boas-vindas', 'Bienvenida'), t.welcome)}
      <div class="balao customer"><div class="autor">${L('Client', 'Cliente', 'Cliente')} ${U.selo('neutro', lingua.toUpperCase())}</div><p>3</p></div>
      ${bolha(L('Handoff', 'Passagem', 'Traspaso'), t.person)}${bolha(L('Fallback', 'Não entendi', 'No entendido'), t.fallback)}`;
    main.querySelectorAll('[data-acao=lingua]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === lingua));
  }

  (async () => {
    const boot = await A.boot();
    textos = (await A.api.get('/bot-texts')).texts;
    A.shell('fluxo.html', L('Menu flow', 'Fluxo', 'Flujo'), { boot });
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1>${L('Menu flow', 'Fluxo do menu', 'Flujo del menú')}</h1><p>${L('What the client sees first, and where each option leads.', 'O que o cliente vê primeiro e para onde cada opção leva.', 'Lo que el cliente ve primero y adónde lleva cada opción.')}</p></div><a class="btn primario" href="testar.html">${L('Try it as a client', 'Testar como cliente', 'Probar como cliente')} ${U.seta}</a></div>
      <div class="duas"><div class="pilha">
        <section class="cartao"><h2>${L('Menu', 'Menu', 'Menú')}</h2>${menu().map(([n, t, d, href, a]) => `<div class="menu-linha"><span class="menu-num">${n}</span><div><h3>${t}</h3><p class="mudo peq">${d}</p><a class="lnk" href="${href}">${a}</a></div></div>`).join('')}</section>
        <section class="cartao"><h2 class="titulo-i">${L('What Trivon never does alone', 'O que o Trivon nunca faz sozinho', 'Lo que Trivon nunca hace solo')}${U.info(L('These rules run before the language model, so it cannot be talked out of them.', 'Estas regras rodam antes do modelo de linguagem, então não dá para convencê-lo do contrário.', 'Estas reglas se aplican antes del modelo, así que no se le puede convencer de saltarlas.'))}</h2><ul class="nunca">${nunca().map(([a, b]) => `<li><span>${a}</span>${U.selo('alerta', b)}</li>`).join('')}</ul></section>
      </div>
      <aside class="cartao pilha"><h2>${L('Preview by language', 'Prévia por idioma', 'Vista previa por idioma')}</h2><div class="pills">${['en', 'es', 'pt'].map((l) => `<button type="button" class="pill" data-acao="lingua" data-id="${l}">${A.nomeLingua(l)}</button>`).join('')}</div><div class="pilha" data-previa-fluxo></div></aside></div></div>`;
    U.acoes({ lingua: (b) => { lingua = b.dataset.id; previa(); } });
    previa();
  })();
})(window.Alba);
