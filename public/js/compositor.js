'use strict';
/* Cabeçalho da conversa e compositor: resposta com prévia traduzida editável, nota, assumir. */
(function (A) {
  const U = A.ui;
  const L = A.L;
  const f = (en, pt, es) => ({ en, pt, es });
  A.rascunho = { aba: 'resposta', texto: '', direto: false, previa: '', previaDe: '', traduzindo: false };
  const R = A.rascunho;

  const RAPIDAS = {
    price: f('Hi! About the price for your group, let me check the options and I will get back to you today.', 'Oi! Sobre o valor para o seu grupo, vou conferir as opções e te respondo hoje.', '¡Hola! Sobre el precio para tu grupo, voy a revisar las opciones y te respondo hoy.'),
    refund: f('Hi! I can move your booking to another day or refund it. Which do you prefer?', 'Oi! Posso mudar a reserva para outro dia ou devolver o valor. O que você prefere?', '¡Hola! Puedo cambiar la reserva a otro día o devolverla. ¿Qué prefieres?'),
    'no-answer': f('Thanks for waiting! I will check this and get back to you today.', 'Obrigada por esperar! Vou conferir isso e te respondo hoje.', '¡Gracias por esperar! Lo reviso y te respondo hoy.'),
  };
  const GERAIS = [
    f('Thanks for waiting! I will check and get back to you today.', 'Obrigada por esperar! Vou conferir e te respondo hoje.', '¡Gracias por esperar! Lo reviso y te respondo hoy.'),
    f('Can I help with anything else?', 'Posso ajudar em mais alguma coisa?', '¿Te ayudo con algo más?'),
  ];
  A.respostasRapidas = (c) => [RAPIDAS[c.handoffReason], ...GERAIS].filter(Boolean).map((s) => s[A.lang]);
  A.modeloTexto = (boot, lang) => ({
    en: `Hello! This is ${boot.business.name}, may we continue our conversation?`,
    pt: `Olá! Aqui é o ${boot.business.name}, podemos continuar a conversa?`,
    es: `¡Hola! Somos ${boot.business.name}, ¿seguimos la conversación?`,
  })[lang];

  const seloJanela = (c) => {
    if (!c.windowRule) return '';
    const h = c.windowHoursLeft;
    const dica = L('WhatsApp only allows free replies for 24 hours after the client’s last message. After that, the official API requires an approved template.', 'O WhatsApp só libera resposta livre até 24 h depois da última mensagem do cliente. Depois disso, a API oficial exige um modelo aprovado.', 'WhatsApp solo permite respuestas libres hasta 24 h después del último mensaje del cliente. Después, la API oficial exige una plantilla aprobada.');
    const selo = h > 0 ? U.selo('ok', `${L('24h window', 'Janela de 24h', 'Ventana de 24 h')} · ${h}h`) : U.selo('erro', L('Outside the 24h window', 'Fora da janela de 24h', 'Fuera de la ventana de 24 h'));
    return `<button type="button" class="janela" data-pop="${U.esc(dica)}" aria-expanded="false">${selo}<span class="so-leitor"> · ${L('About the 24h window', 'Sobre a janela de 24h', 'Sobre la ventana de 24 h')}</span>${U.icone('info')}</button>`;
  };

  A.cabecalho = (detail, voltar) => {
    const c = detail.conversation;
    const devolver = L('Return to Trivon', 'Devolver para o Trivon', 'Devolver a Trivon');
    const resolver = L('Resolve', 'Resolver', 'Resolver');
    const ficha = L('Client & bookings', 'Cliente e reservas', 'Cliente y reservas');
    const itens = c.status === 'resolved'
      ? [{ acao: 'reabrir', rotulo: L('Reopen conversation', 'Reabrir conversa', 'Reabrir conversación') }]
      : c.status === 'mine'
        ? [{ acao: 'devolver', rotulo: devolver, classe: 'so-estreito' }, { acao: 'resolver', rotulo: `${resolver}…`, classe: 'so-estreito' }]
        : [{ acao: 'resolver', rotulo: L('Resolve conversation…', 'Resolver conversa…', 'Resolver conversación…') }];
    const atalho = voltar
      ? `<button type="button" class="btn icone abrir-ficha" data-acao="ficha" aria-haspopup="dialog" aria-label="${ficha}">${U.icone('pessoa')}</button>`
      : `<a class="btn icone abrir-ficha" href="conversa.html?id=${c.id}&ficha=1" aria-label="${ficha}">${U.icone('pessoa')}</a>`;
    itens.push({ acao: 'aba', id: 'nota', rotulo: L('Add internal note', 'Escrever nota interna', 'Escribir nota interna'), classe: 'so-estreito' });
    itens.push({ href: 'agenda.html', rotulo: L('Open schedule', 'Abrir agenda', 'Abrir agenda') });
    const botoes = c.status === 'mine'
      ? `<button type="button" class="btn so-largo" data-acao="devolver">${devolver}</button><button type="button" class="btn discreto so-largo" data-acao="resolver">${resolver}</button>` : '';
    return `<div class="cab-conversa">${voltar ? `<a class="btn icone" href="conversas.html" aria-label="${L('Back to inbox', 'Voltar às conversas', 'Volver a la bandeja')}">${U.icone('voltar')}</a>` : ''}
      <div class="quem"><h2 class="elipse" aria-label="${U.esc(c.customer.name)}">${U.esc(c.customer.name)}</h2><div class="situacao">${A.situacao(c)}${seloJanela(c)}</div></div>
      <div class="acoes">${botoes}${atalho}${U.menu(itens)}</div></div>`;
  };

  /* Língua em que a resposta é escrita e se existe tradução a conferir antes de enviar. */
  A.modoEscrita = (detail, boot) => {
    const cliente = detail.conversation.customer.lang;
    const mesma = cliente === A.lang;
    const semTraducao = !mesma && !boot.features.translation;
    return { cliente, mesma, semTraducao, traduz: !mesma && !semTraducao && !R.direto, direto: !mesma && (R.direto || semTraducao) };
  };

  function previa(detail, boot) {
    const modo = A.modoEscrita(detail, boot);
    if (R.aba === 'nota' || modo.mesma) return '';
    const nomeCliente = A.nomeLingua(modo.cliente);
    const rotulo = A.lang === 'en' ? nomeCliente : nomeCliente.toLowerCase();
    const troca = modo.semTraducao ? '' : `<label class="escolha-direta"><input type="checkbox" data-direto${R.direto ? ' checked' : ''}><span>${L(`Write directly in ${nomeCliente}`, `Escrever direto em ${nomeCliente}`, `Escribir directamente en ${nomeCliente}`)}</span></label>`;
    if (modo.semTraducao) return `<div class="previa"><p class="peq">${L(`Translation is not set up on this server. Write the reply in ${nomeCliente}; it is sent as typed.`, `A tradução não está configurada neste servidor. Escreva a resposta em ${nomeCliente}; ela é enviada como digitada.`, `La traducción no está configurada en este servidor. Escribe la respuesta en ${nomeCliente}; se envía tal cual.`)}</p></div>`;
    if (modo.direto) return `<div class="previa">${troca}<p class="peq mudo">${L(`It will be sent exactly as typed, in ${nomeCliente}.`, `Será enviada exatamente como digitada, em ${nomeCliente}.`, `Se enviará tal cual, en ${nomeCliente}.`)}</p></div>`;
    if (!R.texto.trim()) return `<div class="previa">${troca}</div>`;
    const atual = R.previaDe === R.texto.trim();
    const estado = R.traduzindo ? L('Translating…', 'Traduzindo…', 'Traduciendo…') : atual ? '' : L('Translate to see the preview.', 'Traduza para ver a prévia.', 'Traduce para ver la vista previa.');
    return `<div class="previa" data-previa><strong>${L('It will be sent like this, in', 'Vai assim, em', 'Se envía así, en')} ${rotulo} · ${L('automatic translation: you can edit it', 'tradução automática: você pode editar', 'traducción automática: puedes editarla')}</strong>
      <textarea rows="3" lang="${modo.cliente}" data-previa-texto aria-label="${L('Translated message, editable', 'Mensagem traduzida, editável', 'Mensaje traducido, editable')}"${R.previa ? '' : ' hidden'}>${U.esc(R.previa)}</textarea>
      ${estado ? `<span class="peq mudo" role="status">${estado}</span>` : ''}${atual || R.traduzindo ? '' : `<button type="button" class="btn pequeno" data-acao="traduzir">${L('Translate', 'Traduzir', 'Traducir')}</button>`}${troca}</div>`;
  }
  A.previaHtml = previa;

  const travado = (c, nome) => (c.status === 'alba'
    ? L(`Trivon is answering. Take over to write as ${nome}.`, `O Trivon está respondendo. Assuma para escrever como ${nome}.`, `Trivon está respondiendo. Toma el chat para escribir como ${nome}.`)
    : L(`Take over to write as ${nome}. Trivon stays quiet until you return the chat.`, `Assuma para escrever como ${nome}. O Trivon fica quieto até você devolver.`, `Toma el chat para escribir como ${nome}. Trivon calla hasta que lo devuelvas.`));

  A.compositor = (detail, boot) => {
    const c = detail.conversation;
    const minha = c.status === 'mine';
    const fora = c.needsTemplate;
    const nota = R.aba === 'nota';
    const podeEscrever = nota || (minha && !fora);
    const nome = boot.user.name;
    const aba = (id, rotulo) => `<button type="button" role="tab" class="aba" aria-selected="${R.aba === id}" data-acao="aba" data-id="${id}">${rotulo}</button>`;
    const dica = nota ? L('Note for the team…', 'Anotação para a equipe…', 'Nota para el equipo…') : L(`Reply as ${nome}…`, `Responder como ${nome}…`, `Responder como ${nome}…`);
    const botao = (acao, rotulo) => `<button type="button" class="btn primario" data-acao="${acao}">${rotulo}</button>`;
    const acao = nota ? botao('enviar', L('Save note', 'Salvar nota', 'Guardar nota'))
      : !minha ? botao('assumir', `${L('Take over conversation', 'Assumir conversa', 'Tomar la conversación')} ${U.seta}`)
        : fora ? botao('modelo', L('Send approved template', 'Enviar modelo aprovado', 'Enviar plantilla aprobada'))
          : botao('enviar', `${L('Send', 'Enviar', 'Enviar')} ${U.seta}`);
    const rapidas = A.respostasRapidas(c).map((rotulo, i) => ({ acao: 'sugerir', id: String(i), rotulo }));
    const ferramentas = podeEscrever && !nota
      ? `<div class="ferramentas"><button type="button" class="btn rapidas" data-menu="${U.esc(JSON.stringify(rapidas))}" aria-haspopup="true" aria-expanded="false">${U.icone('raio')}${L('Quick replies', 'Respostas rápidas', 'Respuestas rápidas')}</button></div>` : '';
    return `<div class="comp ${!minha && !nota ? 'espera' : ''} ${nota ? 'nota-aberta' : ''}">
      <div class="comp-topo"><div class="abas" role="tablist">${aba('resposta', L('Reply', 'Resposta', 'Respuesta'))}${aba('nota', L('Internal note', 'Nota interna', 'Nota interna'))}</div>${ferramentas}</div>
      ${fora && !nota ? `<p class="aviso alerta">${L('Outside the 24h window: only an approved template can be sent.', 'Fora das 24h: só dá para enviar um modelo aprovado.', 'Fuera de las 24 h: solo se puede enviar una plantilla aprobada.')}</p>` : ''}
      ${podeEscrever ? `<div class="comp-linha"><textarea rows="2" aria-label="${dica}" placeholder="${dica}" data-texto>${U.esc(R.texto)}</textarea>${acao}</div>` : ''}
      <div data-area-previa>${podeEscrever ? previa(detail, boot) : ''}</div>
      ${podeEscrever ? '' : `<div class="comp-controles">${minha ? '' : `<p class="travado">${travado(c, nome)}</p>`}<span class="fim linha-f">${acao}</span></div>`}
    </div>`;
  };

  A.limparRascunho = () => { R.texto = ''; R.previa = ''; R.previaDe = ''; R.aba = 'resposta'; R.direto = false; R.traduzindo = false; };
})(window.Alba);
