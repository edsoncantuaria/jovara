'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  let boot;
  const TONS = () => ({ warm: L('Warm', 'Caloroso', 'Cercano'), direct: L('Straight to the point', 'Direto', 'Directo'), formal: L('Formal', 'Formal', 'Formal') });
  const PAPEIS = () => ({ owner: L('Owner', 'Dona(o)', 'Dueño/a'), instructor: L('Instructor', 'Instrutor(a)', 'Instructor/a'), staff: L('Staff', 'Equipe', 'Equipo') });

  function conexao() {
    const c = boot.connection;
    const meta = boot.business.provider === 'meta';
    const estado = c.configured
      ? `<p class="aviso ok">${L('The server has the credentials for this provider.', 'O servidor tem as credenciais deste provedor.', 'El servidor tiene las credenciales de este proveedor.')}</p>`
      : `<p class="aviso alerta">${L('Not connected: the server has no credentials for this provider yet, so Alba cannot send or receive WhatsApp messages.', 'Não conectado: o servidor ainda não tem as credenciais deste provedor, então a Alba não envia nem recebe mensagens do WhatsApp.', 'Sin conexión: el servidor aún no tiene las credenciales de este proveedor, así que Alba no envía ni recibe mensajes de WhatsApp.')}</p>`;
    return `${estado}<label class="campo">${L('Webhook address (paste it in the provider)', 'Endereço do webhook (cole no provedor)', 'Dirección del webhook (pégala en el proveedor)')}<span class="linha-f"><input readonly value="${U.esc(c.webhookUrl)}" data-webhook aria-label="Webhook URL"><button type="button" class="btn" data-acao="copiar">${L('Copy', 'Copiar', 'Copiar')}</button></span></label>
      ${meta ? `<label class="campo">${L('Phone number ID (Meta)', 'ID do número de telefone (Meta)', 'ID del número de teléfono (Meta)')}<input name="phoneNumberId" inputmode="numeric" value="${U.esc(boot.business.phoneNumberId || '')}" maxlength="30" aria-describedby="erro-fone"><span class="erro-campo" id="erro-fone" role="alert"></span></label>` : ''}`;
  }

  function equipe() {
    const papeis = PAPEIS();
    return `<section class="cartao pilha"><div class="linha-f entre"><h2>${L('Team', 'Equipe', 'Equipo')}</h2><button type="button" class="btn" data-acao="pessoa">+ ${L('Add person', 'Adicionar pessoa', 'Añadir persona')}</button></div>${boot.team.map((p) => `<div class="menu-linha"><span class="menu-num">${U.esc(p.name[0])}</span><div><h3 class="nome-longo">${U.esc(p.name)}</h3><p class="mudo peq">${papeis[p.role]}</p></div></div>`).join('')}</section>`;
  }

  function pintar() {
    const aj = boot.assistant;
    const b = boot.business;
    const tons = TONS();
    main.innerHTML = `<div class="pagina"><div class="cab"><h1>${L('Settings', 'Ajustes', 'Ajustes')}</h1></div><div class="duas"><form class="cartao pilha" novalidate>
      <h2>${L('Business', 'Negócio', 'Negocio')}</h2>
      <label class="campo">${L('Business name', 'Nome do negócio', 'Nombre del negocio')}<input name="negocio" value="${U.esc(b.name)}" maxlength="80" aria-describedby="erro-negocio"><span class="erro-campo" id="erro-negocio" role="alert"></span></label>
      <label class="campo">${L('City', 'Cidade', 'Ciudad')}<input name="cidade" value="${U.esc(b.city)}" maxlength="60"></label>
      <h2>${L('Assistant', 'Assistente', 'Asistente')}</h2>
      <label class="campo">${L('Name', 'Nome', 'Nombre')}<input name="nome" value="${U.esc(aj.name)}" maxlength="24" aria-describedby="erro-nome"><span class="erro-campo" id="erro-nome" role="alert"></span></label>
      <label class="campo">${L('Tone', 'Tom', 'Tono')}<select name="tom">${Object.entries(tons).map(([k, v]) => `<option value="${k}"${aj.tone === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <fieldset style="border:0"><legend class="rotulo">${L('Languages served', 'Idiomas atendidos', 'Idiomas atendidos')}</legend><div class="checks">${['en', 'pt', 'es'].map((l) => `<label class="escolha"><input type="checkbox" name="linguas" value="${l}"${b.languages.includes(l) ? ' checked' : ''}>${A.nomeLingua(l)}</label>`).join('')}</div><p class="erro-campo mudo" data-erro-linguas role="alert"></p></fieldset>
      <h2 class="titulo-i">WhatsApp${U.info(L('WAHA connects through WhatsApp Web: quick, unofficial, the number can be blocked. Meta Cloud API is official, needs a verified business account and approved templates after 24h.', 'WAHA conecta pelo WhatsApp Web: rápido, não oficial, o número pode ser bloqueado. A Meta Cloud API é oficial, exige conta business verificada e modelos aprovados depois de 24h.', 'WAHA conecta por WhatsApp Web: rápido, no oficial, el número puede ser bloqueado. Meta Cloud API es oficial, requiere cuenta business verificada y plantillas aprobadas pasadas 24 h.'))}</h2>
      <label class="escolha"><input type="radio" name="provedor" value="waha"${b.provider === 'waha' ? ' checked' : ''}><span><b>WAHA</b><br><span class="peq mudo">${L('Unofficial. Quick to set up. Risk of the number being blocked.', 'Não oficial. Rápido de configurar. Risco de bloqueio do número.', 'No oficial. Rápido de configurar. Riesgo de bloqueo del número.')}</span></span></label>
      <label class="escolha"><input type="radio" name="provedor" value="meta"${b.provider === 'meta' ? ' checked' : ''}><span><b>Meta Cloud API</b><br><span class="peq mudo">${L('Official. Verified business account required.', 'Oficial. Exige conta business verificada.', 'Oficial. Requiere cuenta business verificada.')}</span></span></label>
      <div data-conexao class="pilha">${conexao()}</div>
      <div class="linha-f"><button class="btn primario" type="submit">${L('Save changes', 'Salvar ajustes', 'Guardar cambios')}</button></div>
    </form><div class="pilha">${equipe()}${b.demo ? `<section class="cartao pilha"><h2>${L('Demo data', 'Dados de demonstração', 'Datos de demostración')}</h2><p class="mudo peq">${L('This account holds fictional data for a ceramics studio. Nothing here is a real client.', 'Esta conta tem dados fictícios de um ateliê de cerâmica. Nada aqui é cliente real.', 'Esta cuenta tiene datos ficticios de un taller de cerámica. Nada aquí es un cliente real.')}</p></section>` : ''}</div></div></div>`;
    main.querySelector('form').addEventListener('change', (ev) => {
      if (ev.target.name === 'provedor') { boot.business.provider = ev.target.value; main.querySelector('[data-conexao]').innerHTML = conexao(); }
    });
    main.querySelector('form').addEventListener('submit', enviar);
  }

  async function enviar(ev) {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const negocio = f.get('negocio').trim();
    const nome = f.get('nome').trim();
    const linguas = f.getAll('linguas');
    const fone = (f.get('phoneNumberId') || '').trim();
    const erros = {
      negocio: negocio.length >= 2 ? '' : L('Use at least 2 characters.', 'Use pelo menos 2 caracteres.', 'Usa al menos 2 caracteres.'),
      nome: nome.length >= 2 ? '' : L('Use at least 2 characters.', 'Use pelo menos 2 caracteres.', 'Usa al menos 2 caracteres.'),
      fone: /^\d{0,30}$/.test(fone) ? '' : L('Use digits only.', 'Use apenas números.', 'Usa solo números.'),
    };
    Object.entries(erros).forEach(([k, v]) => {
      const el = main.querySelector(`#erro-${k === 'fone' ? 'fone' : k}`);
      if (el) el.textContent = v;
    });
    main.querySelector('[name=nome]').setAttribute('aria-invalid', String(Boolean(erros.nome)));
    main.querySelector('[data-erro-linguas]').textContent = linguas.length ? '' : L('Keep at least one language.', 'Mantenha pelo menos um idioma.', 'Mantén al menos un idioma.');
    if (Object.values(erros).some(Boolean) || !linguas.length) return;
    try {
      await A.api.put('/business', { name: negocio, city: f.get('cidade').trim(), assistantName: nome, assistantTone: f.get('tom'), languages: linguas, provider: f.get('provedor'), ...(f.get('provedor') === 'meta' ? { phoneNumberId: fone } : {}) });
      boot = await A.reboot();
      pintar();
      U.aviso(L('Settings saved.', 'Ajustes salvos.', 'Ajustes guardados.'));
    } catch (err) {
      U.aviso(A.erroTexto(err));
    }
  }

  U.acoes({
    copiar: async () => {
      const campo = main.querySelector('[data-webhook]');
      try { await navigator.clipboard.writeText(campo.value); U.aviso(L('Address copied.', 'Endereço copiado.', 'Dirección copiada.')); } catch (erro) { campo.select(); U.aviso(L('Press Ctrl+C to copy.', 'Use Ctrl+C para copiar.', 'Usa Ctrl+C para copiar.')); }
    },
    pessoa: async () => {
      const form = await U.modal({
        titulo: L('Add person', 'Adicionar pessoa', 'Añadir persona'),
        ok: L('Add', 'Adicionar', 'Añadir'),
        corpo: `<label class="campo">${L('Name', 'Nome', 'Nombre')}<input name="name" maxlength="60" autocomplete="off"></label><label class="campo">${L('Role', 'Função', 'Función')}<select name="role"><option value="instructor">${PAPEIS().instructor}</option><option value="staff">${PAPEIS().staff}</option></select></label>`,
        validar: (f) => (f.get('name').trim().length >= 2 ? '' : L('Type the name (at least 2 characters).', 'Digite o nome (pelo menos 2 caracteres).', 'Escribe el nombre (al menos 2 caracteres).')),
      });
      if (!form) return;
      try {
        await A.api.post('/team', { name: form.get('name').trim(), role: form.get('role') });
        boot = await A.reboot();
        pintar();
        U.aviso(L('Person added.', 'Pessoa adicionada.', 'Persona añadida.'));
      } catch (err) {
        U.aviso(A.erroTexto(err));
      }
    },
  });

  (async () => {
    boot = await A.boot();
    A.shell('ajustes.html', L('Settings', 'Ajustes', 'Ajustes'), { boot });
    pintar();
  })();
})(window.Alba);
