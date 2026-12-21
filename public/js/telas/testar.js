'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  let lingua = 'es';
  let msgs = [];
  let oferta = null;
  let enviando = false;
  const EXEMPLOS = {
    en: ['Hi', '2', 'How much is a class?', 'Do you give a group discount?', 'I want a refund', '3'],
    es: ['Hola', '2', '¿Cuánto cuesta una clase?', '¿Hay descuento para grupos?', 'Quiero un reembolso', '3'],
    pt: ['Oi', '2', 'Quanto custa uma aula?', 'Tem desconto para grupo?', 'Quero reembolso', '3'],
  };
  const FONTES = () => ({
    faq: ['ok', L('Source: approved answer', 'Fonte: resposta aprovada', 'Fuente: respuesta aprobada')],
    schedule: ['info', L('Source: schedule', 'Fonte: agenda', 'Fuente: agenda')],
    handoff: ['alerta', L('Handed to a person', 'Passou para uma pessoa', 'Pasó a una persona')],
    menu: ['neutro', L('Source: menu', 'Fonte: menu', 'Fuente: menú')],
    ai: ['info', L('Source: approved texts, written by the model', 'Fonte: textos aprovados, escrita pelo modelo', 'Fuente: textos aprobados, escrita por el modelo')],
  });

  function fio() {
    const el = main.querySelector('[data-fio]');
    const fontes = FONTES();
    el.innerHTML = msgs.length ? msgs.map((m) => `<div class="balao ${m.de}"><p lang="${lingua}">${U.esc(m.texto)}</p>${m.de === 'customer' ? '' : `<div style="margin-top:6px">${U.selo(...(fontes[m.fonte] || fontes.menu))}</div>`}</div>`).join('')
      : `<p class="sys">${L('Pick an example or type as the client.', 'Escolha um exemplo ou escreva como se fosse o cliente.', 'Elige un ejemplo o escribe como el cliente.')}</p>`;
    el.scrollTop = el.scrollHeight;
  }

  async function enviar(texto) {
    if (!texto.trim() || enviando) return;
    enviando = true;
    msgs.push({ de: 'customer', texto });
    fio();
    try {
      const r = await A.api.post('/test-chat', { text: texto, lang: lingua, offer: oferta });
      oferta = r.offer;
      msgs.push({ de: 'alba', texto: r.text, fonte: r.source });
    } catch (err) {
      msgs.push({ de: 'alba', texto: A.erroTexto(err), fonte: 'menu' });
    } finally {
      enviando = false;
      fio();
    }
  }

  function pintar() {
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1 class="titulo-i">${L('Test as a client', 'Testar como cliente', 'Probar como cliente')}${U.info(L('Runs the real rules and your approved answers. Open questions use the language model when it is configured on the server.', 'Roda as regras reais e as suas respostas aprovadas. Perguntas abertas usam o modelo de linguagem quando ele está configurado no servidor.', 'Ejecuta las reglas reales y tus respuestas aprobadas. Las preguntas abiertas usan el modelo cuando está configurado en el servidor.'))}</h1><p>${L('Nothing here is sent to anyone.', 'Nada daqui é enviado a ninguém.', 'Nada de aquí se envía a nadie.')}</p></div></div>
      <div class="duas"><div class="celular"><div class="fio" data-fio aria-live="polite"></div><form class="entrada"><input aria-label="${L('Client message', 'Mensagem do cliente', 'Mensaje del cliente')}" placeholder="${L('Type as the client…', 'Escreva como o cliente…', 'Escribe como el cliente…')}" maxlength="300"><button class="btn primario" type="submit">${L('Send', 'Enviar', 'Enviar')}</button></form></div>
      <aside class="cartao pilha"><h2>${L('Client language', 'Idioma do cliente', 'Idioma del cliente')}</h2><div class="pills">${['en', 'es', 'pt'].map((l) => `<button type="button" class="pill" aria-pressed="${l === lingua}" data-acao="lingua" data-id="${l}">${A.nomeLingua(l)}</button>`).join('')}</div>
      <h2>${L('Examples', 'Exemplos', 'Ejemplos')}</h2><div class="pills">${EXEMPLOS[lingua].map((e) => `<button type="button" class="pill" data-acao="exemplo" data-id="${U.esc(e)}" lang="${lingua}">${U.esc(e)}</button>`).join('')}</div>
      <button type="button" class="btn" data-acao="zerar">${L('Clear conversation', 'Limpar conversa', 'Limpiar conversación')}</button></aside></div></div>`;
    main.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const campo = ev.target.querySelector('input');
      const texto = campo.value;
      campo.value = '';
      enviar(texto);
    });
    fio();
  }
  U.acoes({
    lingua: (b) => { lingua = b.dataset.id; msgs = []; oferta = null; pintar(); },
    exemplo: (b) => enviar(b.dataset.id),
    zerar: () => { msgs = []; oferta = null; fio(); },
  });
  (async () => {
    const boot = await A.boot();
    A.shell('testar.html', L('Test Jovara', 'Testar o Jovara', 'Probar Jovara'), { boot });
    pintar();
  })();
})(window.Alba);
