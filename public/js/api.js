'use strict';
/* Cliente da API: JSON, erros com status, e volta para a entrada quando a sessão acaba. */
(function (A) {
  class ApiError extends Error {
    constructor(status, body) {
      super(body.error || 'request_failed');
      this.status = status;
      this.code = body.error || 'request_failed';
      this.details = body.details || [];
    }
  }
  A.ApiError = ApiError;

  async function call(method, path, body) {
    const res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith('/auth/')) {
      location.href = `entrar.html?next=${encodeURIComponent(location.pathname + location.search)}`;
      return new Promise(() => {});
    }
    if (!res.ok) throw new ApiError(res.status, data);
    return data;
  }

  A.api = {
    get: (path) => call('GET', path),
    post: (path, body) => call('POST', path, body === undefined ? {} : body),
    put: (path, body) => call('PUT', path, body),
  };

  /* Dados que quase toda tela usa: conta, equipe, serviços e clientes. */
  let cache = null;
  A.boot = async (force) => {
    if (!cache || force) cache = await A.api.get('/bootstrap');
    return cache;
  };
  A.reboot = () => A.boot(true);
  A.serviceName = (service) => service.name[A.lang] || service.name.en;

  /* Mensagem humana para um erro da API, na língua da interface. */
  const MENSAGENS = {
    rate_limited: ['Too many attempts. Wait a few minutes and try again.', 'Muitas tentativas. Espere alguns minutos e tente de novo.', 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'],
    unauthenticated: ['Your session ended. Sign in again.', 'Sua sessão terminou. Entre de novo.', 'Tu sesión terminó. Entra de nuevo.'],
    slot_unavailable: ['That time was just taken. Pick another.', 'Esse horário acabou de ser ocupado. Escolha outro.', 'Ese horario acaba de ocuparse. Elige otro.'],
    not_configured: ['This is not set up on the server yet.', 'Isso ainda não está configurado no servidor.', 'Esto aún no está configurado en el servidor.'],
    phone_number_taken: ['That phone number ID is already used by another account.', 'Esse ID de número já está em uso por outra conta.', 'Ese ID de número ya lo usa otra cuenta.'],
    invalid_data: ['Check the highlighted fields.', 'Confira os campos destacados.', 'Revisa los campos marcados.'],
  };
  A.erroTexto = (err) => {
    const m = err instanceof ApiError && MENSAGENS[err.code];
    if (m) return A.L(...m);
    return A.L('Something went wrong. Try again.', 'Algo deu errado. Tente de novo.', 'Algo salió mal. Inténtalo de nuevo.');
  };
})(window.Alba);
