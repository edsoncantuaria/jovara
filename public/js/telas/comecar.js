'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  let boot;
  let r;
  let passo = 0;

  const escolha = (tipo, nome, valor, marcado, titulo, texto, dica) => `<div class="linha-f" style="flex-wrap:nowrap"><label class="escolha" style="flex:1"><input type="${tipo}" name="${nome}" value="${valor}"${marcado ? ' checked' : ''}><span><b>${titulo}</b>${texto ? `<br><span class="peq mudo">${texto}</span>` : ''}</span></label>${dica ? U.info(dica) : ''}</div>`;
  const PASSOS = [
    [L('Your business', 'Seu negócio', 'Tu negocio'), () => `<label class="campo">${L('Business name', 'Nome do negócio', 'Nombre del negocio')}<input name="negocio" value="${U.esc(r.negocio)}" maxlength="60"></label><label class="campo">${L('City', 'Cidade', 'Ciudad')}<input name="cidade" value="${U.esc(r.cidade)}" maxlength="60"></label>`, () => (r.negocio.trim().length >= 2 && r.cidade.trim() ? '' : L('Fill in name and city.', 'Preencha nome e cidade.', 'Completa nombre y ciudad.'))],
    [L('Languages you serve', 'Idiomas que você atende', 'Idiomas que atiendes'), () => ['en', 'pt', 'es'].map((l) => escolha('checkbox', 'linguas', l, r.linguas.includes(l), A.nomeLingua(l))).join(''), () => (r.linguas.length ? '' : L('Pick at least one language.', 'Escolha pelo menos um idioma.', 'Elige al menos un idioma.'))],
    [L('The menu clients see', 'O menu que o cliente vê', 'El menú que ve el cliente'), () => [[1, L('Questions', 'Dúvidas', 'Dudas'), L('Trivon answers from texts you approve.', 'O Trivon responde com os textos que você aprovar.', 'Trivon responde con textos que tú apruebes.')], [2, L('Free times', 'Horários', 'Horarios'), L('Trivon reads your schedule and offers times.', 'O Trivon lê a sua agenda e oferece horários.', 'Trivon lee tu agenda y ofrece horarios.')], [3, L('Talk to a person', 'Falar com uma pessoa', 'Hablar con una persona'), L('The chat comes to you.', 'A conversa vem para você.', 'El chat llega a ti.')]].map(([n, t, d]) => `<div class="menu-linha"><span class="menu-num">${n}</span><div><h3>${t}</h3><p class="mudo peq">${d}</p></div></div>`).join(''), () => ''],
    [L('Your assistant', 'Sua assistente', 'Tu asistente'), () => `<label class="campo">${L('Name', 'Nome', 'Nombre')}<input name="nome" value="${U.esc(r.nome)}" maxlength="24"></label>${[['warm', L('Warm', 'Calorosa', 'Cercana'), L('“Hi! So glad you wrote.”', '“Oi! Que bom que você escreveu.”', '“¡Hola! Qué bien que escribiste.”')], ['direct', L('Straight', 'Direta', 'Directa'), L('“Hi. How can I help?”', '“Oi. Como posso ajudar?”', '“Hola. ¿En qué ayudo?”')], ['formal', L('Formal', 'Formal', 'Formal'), L('“Good day. How may I assist you?”', '“Bom dia. Em que posso auxiliar?”', '“Buen día. ¿En qué puedo asistirle?”')]].map(([v, t, x]) => escolha('radio', 'tom', v, r.tom === v, t, x)).join('')}`, () => (r.nome.trim().length >= 2 ? '' : L('The name needs 2 characters.', 'O nome precisa de 2 caracteres.', 'El nombre necesita 2 caracteres.'))],
    [L('WhatsApp provider', 'Provedor de WhatsApp', 'Proveedor de WhatsApp'), () => `${escolha('radio', 'provedor', 'waha', r.provedor === 'waha', 'WAHA', L('Quick to start. Unofficial.', 'Rápido para começar. Não oficial.', 'Rápido para empezar. No oficial.'), L('Connects through WhatsApp Web. It is not an official integration and the number can be blocked. Good for demo and tests only.', 'Conecta pelo WhatsApp Web. Não é integração oficial e o número pode ser bloqueado. Indicado só para demo e teste.', 'Conecta por WhatsApp Web. No es una integración oficial y el número puede ser bloqueado. Solo para demo y pruebas.'))}${escolha('radio', 'provedor', 'meta', r.provedor === 'meta', 'Meta Cloud API', L('Official.', 'Oficial.', 'Oficial.'), L('Requires a verified business account. Outside the 24h window, only approved templates can be sent.', 'Exige conta business verificada. Fora das 24h, só modelos aprovados podem ser enviados.', 'Requiere cuenta business verificada. Fuera de las 24 h solo se envían plantillas aprobadas.'))}<p class="aviso info">${L('You paste the webhook address and finish the connection later in Settings.', 'Você cola o endereço do webhook e termina a conexão depois, em Ajustes.', 'Pegas la dirección del webhook y terminas la conexión después, en Ajustes.')}</p>`, () => ''],
  ];

  function pintar() {
    const [titulo, corpo] = PASSOS[passo];
    const ultimo = passo === PASSOS.length - 1;
    main.querySelector('[data-passo]').innerHTML = `<p class="mudo peq">${L('Step', 'Passo', 'Paso')} ${passo + 1} / ${PASSOS.length}</p><h1>${titulo}</h1><div class="pilha" style="margin-top:18px">${corpo()}</div><p class="campo"><span class="erro-campo" role="alert" data-erro></span></p>
      <div class="passo-acoes">${passo ? `<button type="button" class="btn" data-acao="voltar">${L('Back', 'Voltar', 'Volver')}</button>` : '<span></span>'}<button type="submit" class="btn primario">${ultimo ? L('Finish and add my first service', 'Concluir e cadastrar meu primeiro serviço', 'Terminar y añadir mi primer servicio') : L('Continue', 'Continuar', 'Continuar')} ${U.seta}</button></div>`;
    const sol = main.querySelector('.sol');
    sol.style.transform = `translateX(${(passo / (PASSOS.length - 1)) * 100}%)`;
  }
  (async () => {
    boot = await A.boot();
    r = { negocio: boot.business.name, cidade: boot.business.city, linguas: [...boot.business.languages], nome: boot.assistant.name, tom: boot.assistant.tone, provedor: boot.business.provider };
    main.innerHTML = `<div class="acesso"><header class="acesso-topo"><a class="marca" href="index.html">${U.marca()}<span>Trivon</span></a>${A.linguasHtml()}</header><div class="passos"><div class="trilho" aria-hidden="true"><div class="sol"><svg viewBox="0 0 34 17"><path d="M0 17a17 17 0 0 1 34 0z" fill="#B4B8D6"/></svg></div></div><form data-passo novalidate></form></div></div>`;

    const form = main.querySelector('form');
    form.addEventListener('input', (ev) => {
      const { name, value, type } = ev.target;
      r[name] = type === 'checkbox' ? [...form.querySelectorAll(`[name=${name}]:checked`)].map((x) => x.value) : value;
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const erro = PASSOS[passo][2]();
      if (erro) { form.querySelector('[data-erro]').textContent = erro; return; }
      if (passo < PASSOS.length - 1) { passo += 1; pintar(); return; }
      try {
        await A.api.put('/business', { name: r.negocio.trim(), city: r.cidade.trim(), languages: r.linguas, assistantName: r.nome.trim(), assistantTone: r.tom, provider: r.provedor, onboardingDone: true });
        await A.reboot();
        location.href = 'servicos.html';
      } catch (err) {
        form.querySelector('[data-erro]').textContent = A.erroTexto(err);
      }
    });
    U.acoes({ voltar: () => { passo -= 1; pintar(); } });
    pintar();
  })();
})(window.Alba);
