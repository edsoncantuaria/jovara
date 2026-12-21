'use strict';
(async function (A) {
  const U = A.ui;
  const L = A.L;
  A.shell('estados.html', L('Screen states', 'Estados de tela', 'Estados de pantalla'), { boot: await A.boot() });
  const arte = (sol, y) => `<svg class="arte" viewBox="0 0 240 64" aria-hidden="true">${sol ? `<path d="M96 ${y}a24 24 0 0 1 48 0z" fill="none" stroke="#B4B8D6" stroke-width="1.5"/>` : ''}<path d="M4 46h232" stroke="#8A8FB5" stroke-width="1.5"/><path d="M60 54h120M90 61h60" stroke="#353A68" stroke-width="1.5"/></svg>`;
  const bloco = (rot, html) => `<section class="estado"><span class="rot">${rot}</span>${html}</section>`;
  const carregando = `<div class="pilha" style="width:100%" role="status"><span class="so-leitor">${L('Loading', 'Carregando', 'Cargando')}</span><div class="osso m"></div><div class="osso"></div><div class="osso p"></div></div>`;

  document.getElementById('conteudo').innerHTML = `<div class="pagina"><div class="cab"><div><h1>${L('Screen states', 'Estados de tela', 'Estados de pantalla')}</h1><p>${L('How Jovara behaves when there is nothing, something fails or it must stop.', 'Como o Jovara se comporta quando não há nada, algo falha ou ele precisa parar.', 'Cómo se comporta Jovara cuando no hay nada, algo falla o debe parar.')}</p></div></div><div class="estados">
    ${bloco(L('Empty inbox', 'Caixa vazia', 'Bandeja vacía'), `${arte(true, 46)}<h2>${L('No conversation yet', 'Nenhuma conversa ainda', 'Aún no hay conversaciones')}</h2><p class="mudo">${L('When a client writes, it shows up here. You can rehearse first.', 'Quando um cliente escrever, aparece aqui. Dá para ensaiar antes.', 'Cuando un cliente escriba aparecerá aquí. Puedes ensayar antes.')}</p><a class="btn" href="testar.html">${L('Rehearse a conversation', 'Ensaiar uma conversa', 'Ensayar una conversación')}</a>`)}
    ${bloco(L('Loading', 'Carregando', 'Cargando'), carregando)}
    ${bloco(L('Connection error', 'Erro de conexão', 'Error de conexión'), `<div data-erro class="pilha" style="width:100%"><p class="aviso erro" role="alert">${L('It was not possible to reach the server. What you typed is still here.', 'Não foi possível falar com o servidor. O que você digitou continua aqui.', 'No fue posible conectar con el servidor. Lo que escribiste sigue aquí.')}</p><div><button type="button" class="btn" data-acao="tentar">${L('Try again', 'Tentar de novo', 'Reintentar')}</button></div></div>`)}
    ${bloco(L('No permission', 'Sem permissão', 'Sin permiso'), `<h2>${L('Only the owner sees this', 'Só a dona ou o dono vê isto', 'Solo la persona dueña ve esto')}</h2><p class="mudo">${L('Plan and payments are visible to the account owner. Ask them if you need access.', 'Plano e pagamentos aparecem para quem é dono(a) da conta. Peça acesso se precisar.', 'El plan y los pagos los ve quien es dueño/a de la cuenta. Pide acceso si lo necesitas.')}</p><a class="btn" href="conversas.html">${L('Back to inbox', 'Voltar às conversas', 'Volver a la bandeja')}</a>`)}
    ${bloco(L('Outside the 24h window', 'Fora das 24h', 'Fuera de las 24 h'), `<p class="aviso alerta">${L('More than 24 hours since the client wrote. Only an approved template can be sent.', 'Faz mais de 24 h que o cliente escreveu. Só dá para enviar um modelo aprovado.', 'Han pasado más de 24 h desde que escribió el cliente. Solo se puede enviar una plantilla aprobada.')}</p><a class="btn" href="conversas.html">${L('Open the inbox', 'Abrir as conversas', 'Abrir la bandeja')}</a>`)}
    ${bloco(L('Day without bookings', 'Dia sem agendamento', 'Día sin reservas'), `${arte(false, 46)}<h2>${L('A quiet day', 'Um dia livre', 'Un día libre')}</h2><p class="mudo">${L('On closed days Jovara still answers and offers the next days.', 'Em dias fechados o Jovara segue respondendo e oferece os próximos dias.', 'En días cerrados Jovara sigue respondiendo y ofrece los próximos días.')}</p><a class="btn" href="agenda.html">${L('Open the schedule', 'Abrir a agenda', 'Abrir la agenda')}</a>`)}
    ${bloco(L('Search with no results', 'Busca sem resultado', 'Búsqueda sin resultados'), `<h2>${L('Nothing found', 'Nada encontrado', 'Sin resultados')}</h2><p class="mudo">${L('Try a name, a phone number or a language.', 'Tente um nome, um telefone ou um idioma.', 'Prueba un nombre, un teléfono o un idioma.')}</p><a class="btn" href="conversas.html">${L('Open the inbox', 'Abrir as conversas', 'Abrir la bandeja')}</a>`)}
    ${bloco(L('Jovara is not sure', 'O Jovara não tem certeza', 'Jovara no está seguro'), `<p class="aviso info">${A.ui.esc(L('That one has no answer yet. A person from the studio is being called.', 'Essa ainda não tem resposta. Uma pessoa do ateliê está sendo chamada.', 'Eso todavía no tiene respuesta. Se está llamando a una persona del taller.'))}</p><a class="btn" href="faq.html">${L('See open gaps', 'Ver lacunas abertas', 'Ver dudas abiertas')}</a>`)}
  </div></div>`;
  U.acoes({
    tentar: () => {
      const el = document.querySelector('[data-erro]');
      const antes = el.innerHTML;
      el.innerHTML = carregando;
      setTimeout(() => { el.innerHTML = antes; U.aviso(L('Still offline in this example.', 'Neste exemplo continua sem conexão.', 'En este ejemplo sigue sin conexión.')); }, 900);
    },
  });
})(window.Alba);
