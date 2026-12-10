'use strict';
/* A conversa do topo: o visitante responde como Camila e o horário sobe no horizonte do dia (ilustração local). */
(function (A) {
  const U = A.ui;
  const alvo = document.querySelector('[data-vivo]');
  const f = (en, pt, es) => ({ en, pt, es });
  const PEDIDO = f('Hi! Is there a wheel class tomorrow for two?', 'Oi! Tem aula de torno amanhã para duas pessoas?', '¡Hola! ¿Hay clase de torno mañana para dos?');
  const OFERTA = f('Hi Camila! Tomorrow I have 14:00 and 16:00. R$ 180 per person.', 'Oi, Camila! Amanhã tenho 14:00 e 16:00. R$ 180 por pessoa.', '¡Hola, Camila! Mañana tengo 14:00 y 16:00. R$ 180 por persona.');
  const escolha = (h) => f(`At ${h}, please.`, `Às ${h}, por favor.`, `A las ${h}, por favor.`);
  const confirmacao = (h) => f(`Booked: Wheel-throwing trial class, Friday 11 December, ${h}, for 2 people. See you at the studio!`, `Agendado: Aula experimental de torno, sexta-feira, 11 de dezembro, ${h}, para 2 pessoas. Até lá no ateliê!`, `Reservado: Clase de prueba de torno, viernes 11 de diciembre, ${h}, para 2 personas. ¡Nos vemos en el taller!`);
  let escolhido = null;

  /* Camila escreve em espanhol; quem visita em EN ou PT lê a tradução logo abaixo. */
  const fala = (quem, texto, extra = '') => {
    const trad = A.lang === 'es' ? '' : `<em class="trad" lang="${A.lang === 'pt' ? 'pt-BR' : 'en'}"><b>${A.lang.toUpperCase()}</b> ${U.esc(texto[A.lang])}</em>`;
    return `<p class="fala ${quem}${extra}" lang="es">${U.esc(texto.es)}${trad}</p>`;
  };

  function pintar(recem) {
    const chega = recem ? ' chega' : '';
    const inicio = fala('cli', PEDIDO) + fala('alba', OFERTA);
    const fim = escolhido
      ? `${fala('cli', escolha(escolhido), chega)}${fala('alba', confirmacao(escolhido), chega)}
        <p class="depois"><a class="lnk" href="entrar.html?modo=criar">${A.L('Create my account', 'Criar minha conta', 'Crear mi cuenta')}</a><button type="button" class="lnk" data-refazer>${A.L('Start over', 'Recomeçar', 'Empezar de nuevo')}</button></p>`
      : `<div class="escolhas"><p class="peq mudo">${A.L('Your turn: answer as Camila.', 'Sua vez: responda como Camila.', 'Tu turno: responde como Camila.')}</p><div class="linha-f">${['14:00', '16:00'].map((h) => `<button type="button" class="btn" data-hora="${h}" lang="es">A las ${h} ${U.seta}</button>`).join('')}</div></div>`;
    alvo.innerHTML = inicio + fim;
    A.dia.pintar(escolhido, recem);
  }

  alvo.addEventListener('click', (ev) => {
    const botao = ev.target.closest('button');
    if (!botao) return;
    if (botao.dataset.hora) {
      escolhido = botao.dataset.hora;
      pintar(true);
      alvo.querySelector('.lnk').focus({ preventScroll: true });
      return;
    }
    escolhido = null;
    pintar();
    alvo.querySelector('[data-hora]').focus({ preventScroll: true });
  });

  A.vivo = { pintar: () => pintar() };
})(window.Alba);
