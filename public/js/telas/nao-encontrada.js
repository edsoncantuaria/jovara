'use strict';
(function (A) {
  const T = {
    titulo: ['This page is below the horizon', 'Esta página está abaixo do horizonte', 'Esta página está bajo el horizonte'],
    texto: ['The address does not exist or was moved.', 'O endereço não existe ou mudou de lugar.', 'La dirección no existe o cambió de lugar.'],
    botao: ['Back to the start', 'Voltar ao início', 'Volver al inicio'],
  };
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = A.L(...T[el.dataset.t]); });
})(window.Alba);
