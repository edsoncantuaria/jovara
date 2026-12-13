'use strict';
/* Entrar, criar conta, recuperar e redefinir a senha. */
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  const params = new URLSearchParams(location.search);
  const resetToken = params.get('reset');
  let modo = resetToken ? 'redefinir' : params.get('modo') === 'criar' ? 'criar' : 'entrar';
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const campo = (nome, rotulo, tipo, auto) => `<label class="campo">${rotulo}<input name="${nome}" type="${tipo}" autocomplete="${auto}" aria-describedby="e-${nome}" required><span class="erro-campo" id="e-${nome}" role="alert"></span></label>`;
  const SENHA = L('Password (8 or more characters)', 'Senha (8 caracteres ou mais)', 'Contraseña (8 caracteres o más)');

  const TELAS = {
    entrar: { titulo: L('Sign in', 'Entrar', 'Entrar'), campos: ['email', 'senha'], ok: L('Sign in', 'Entrar', 'Entrar') },
    criar: { titulo: L('Create your account', 'Criar sua conta', 'Crea tu cuenta'), campos: ['negocio', 'nome', 'email', 'senha'], ok: L('Create account', 'Criar conta', 'Crear cuenta') },
    recuperar: { titulo: L('Recover password', 'Recuperar senha', 'Recuperar contraseña'), campos: ['email'], ok: L('Send the link', 'Enviar o link', 'Enviar el enlace') },
    redefinir: { titulo: L('Choose a new password', 'Escolher uma nova senha', 'Elegir una nueva contraseña'), campos: ['senha'], ok: L('Save new password', 'Salvar nova senha', 'Guardar nueva contraseña') },
  };
  const CAMPOS = {
    negocio: () => campo('negocio', L('Business name', 'Nome do negócio', 'Nombre del negocio'), 'text', 'organization'),
    nome: () => campo('nome', L('Your name', 'Seu nome', 'Tu nombre'), 'text', 'name'),
    email: () => campo('email', L('Email', 'E-mail', 'Correo'), 'email', 'email'),
    senha: () => campo('senha', SENHA, 'password', modo === 'entrar' ? 'current-password' : 'new-password'),
  };
  const troca = (para, rotulo) => `<button type="button" class="lnk" data-acao="modo" data-id="${para}">${rotulo}</button>`;

  function pintar() {
    const t = TELAS[modo];
    const links = modo === 'entrar'
      ? troca('recuperar', L('Forgot password', 'Recuperar senha', 'Recuperar contraseña')) + troca('criar', L('Create account', 'Criar conta', 'Crear cuenta'))
      : troca('entrar', L('Back to sign in', 'Voltar para entrar', 'Volver a entrar'));
    main.querySelector('[data-form]').innerHTML = `<h2>${t.titulo}</h2>
      ${t.campos.map((c) => CAMPOS[c]()).join('')}
      <button class="btn primario" type="submit">${t.ok} ${U.seta}</button>
      <div data-retorno aria-live="polite"></div>
      <div class="linha-f entre">${links}</div>`;
  }

  const MSG = {
    email: L('Type a valid email.', 'Digite um e-mail válido.', 'Escribe un correo válido.'),
    nome: L('Type your name.', 'Digite seu nome.', 'Escribe tu nombre.'),
    negocio: L('Type the business name.', 'Digite o nome do negócio.', 'Escribe el nombre del negocio.'),
    senha: L('The password has at least 8 characters.', 'A senha tem pelo menos 8 caracteres.', 'La contraseña tiene al menos 8 caracteres.'),
  };
  /* Mesmas regras do servidor: o cliente só avisa mais cedo. */
  const REGRAS = {
    email: (v) => emailOk(v.trim()),
    nome: (v) => v.trim().length >= 2,
    negocio: (v) => v.trim().length >= 2,
    senha: (v) => v.length >= 8,
  };
  const marcar = (f, nome, texto) => {
    f.querySelector(`#e-${nome}`).textContent = texto;
    f[nome].setAttribute('aria-invalid', String(Boolean(texto)));
  };
  const aviso = (f, tipo, texto) => { f.querySelector('[data-retorno]').innerHTML = `<p class="aviso ${tipo}" role="${tipo === 'erro' ? 'alert' : 'status'}">${U.esc(texto)}</p>`; };

  const ERROS = {
    invalid_credentials: L('Email or password is wrong.', 'E-mail ou senha incorretos.', 'Correo o contraseña incorrectos.'),
    email_in_use: L('That email already has an account. Sign in instead.', 'Esse e-mail já tem conta. Entre com ele.', 'Ese correo ya tiene cuenta. Entra con él.'),
    mail_unavailable: L('Email is not set up on this server, so the link cannot be sent.', 'O e-mail não está configurado neste servidor, então o link não pode ser enviado.', 'El correo no está configurado en este servidor, así que no se puede enviar el enlace.'),
    invalid_token: L('This link is invalid or expired. Ask for a new one.', 'Este link é inválido ou venceu. Peça um novo.', 'Este enlace no es válido o caducó. Pide uno nuevo.'),
  };

  async function enviar(f) {
    const v = (n) => f[n].value;
    if (modo === 'entrar') await A.api.post('/auth/login', { email: v('email'), password: v('senha') });
    if (modo === 'criar') await A.api.post('/auth/register', { business: v('negocio'), name: v('nome'), email: v('email'), password: v('senha') });
    if (modo === 'recuperar') await A.api.post('/auth/forgot', { email: v('email') });
    if (modo === 'redefinir') await A.api.post('/auth/reset', { token: resetToken, password: v('senha') });
    if (modo === 'entrar') {
      const next = params.get('next');
      location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : 'conversas.html';
    } else if (modo === 'criar') location.href = 'comecar.html';
    else if (modo === 'redefinir') { modo = 'entrar'; history.replaceState(null, '', 'entrar.html'); pintar(); aviso(main.querySelector('form'), 'info', L('Password changed. Sign in with the new one.', 'Senha alterada. Entre com a nova.', 'Contraseña cambiada. Entra con la nueva.')); }
    else aviso(f, 'info', L('If that address has an account, a single-use link is on its way. It expires in 30 minutes.', 'Se esse endereço tiver conta, um link de uso único está a caminho. Ele vence em 30 minutos.', 'Si esa dirección tiene cuenta, un enlace de un solo uso va en camino. Caduca en 30 minutos.'));
  }

  main.innerHTML = `<div class="acesso"><header class="acesso-topo"><a class="marca" href="index.html">${U.marca()}<span>Trivon</span></a>${A.linguasHtml()}</header>
    <div class="entrada-grade"><div class="amanhecer"><h1>${L('See who wrote overnight.', 'Veja quem escreveu enquanto você dormia.', 'Mira quién escribió mientras dormías.')}</h1><p class="mudo">${L('Messages in their language, times on your day.', 'Mensagens no idioma deles, horários no seu dia.', 'Mensajes en su idioma, horarios en tu día.')}</p>
      <svg viewBox="0 0 480 120" aria-hidden="true"><path d="M40 90Q240 -8 440 90" fill="none" stroke="#353A68" stroke-width="1.5" stroke-dasharray="4 6"/><path d="M180 90a60 60 0 0 1 120 0z" fill="#FFB37C" fill-opacity=".22" stroke="#FFB37C" stroke-width="1.8"/><path d="M0 90h480" stroke="#B4B8D6" stroke-width="1.5"/><path d="M60 90a22 22 0 0 1 44 0M360 90a30 30 0 0 1 60 0" fill="#262A52" stroke="#7C86C8" stroke-width="1.5"/><path d="M130 104h220M190 116h100" stroke="#353A68" stroke-width="1.5"/></svg></div>
    <form class="pilha linha-form" data-form novalidate></form></div></div>`;

  main.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const campos = TELAS[modo].campos;
    campos.forEach((n) => marcar(f, n, REGRAS[n](f[n].value) ? '' : MSG[n]));
    const ruim = campos.find((n) => !REGRAS[n](f[n].value));
    if (ruim) { f[ruim].focus(); return; }
    const botao = f.querySelector('[type=submit]');
    botao.disabled = true;
    try {
      await enviar(f);
    } catch (err) {
      aviso(f, 'erro', ERROS[err.code] || A.erroTexto(err));
    } finally {
      botao.disabled = false;
    }
  });
  U.acoes({ modo: (b) => { modo = b.dataset.id; pintar(); } });
  pintar();
})(window.Alba);
