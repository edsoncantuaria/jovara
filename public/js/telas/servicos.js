'use strict';
(function (A) {
  const U = A.ui;
  const L = A.L;
  const main = document.getElementById('conteudo');
  let boot;
  const duracao = (m) => `${Math.floor(m / 60)}h${m % 60 || ''}`;
  const pessoa = (id) => boot.team.find((p) => p.id === id).name;
  const reais = (v) => Number(String(v).replace(',', '.'));
  const DIAS = () => [0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), new Intl.DateTimeFormat({ en: 'en-GB', pt: 'pt-BR', es: 'es-ES' }[A.lang], { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 11, 6 + d)))]);

  const validarPreco = (f) => {
    const preco = reais(f.get('price'));
    const vagas = Number(f.get('capacity'));
    if (!(preco >= 1 && preco <= 5000)) return L('Price must be between R$ 1 and R$ 5,000.', 'O preço deve ficar entre R$ 1 e R$ 5.000.', 'El precio debe estar entre R$ 1 y R$ 5.000.');
    return Number.isInteger(vagas) && vagas >= 1 && vagas <= 30 ? '' : L('Capacity must be 1 to 30.', 'Vagas devem ser de 1 a 30.', 'Las plazas deben ser de 1 a 30.');
  };
  const campoFoto = (s) => `<div class="campo"><span class="rotulo">${L('Service photo (optional)', 'Foto do serviço (opcional)', 'Foto del servicio (opcional)')}</span><span class="foto-campo" data-foto><span class="foto-previa" data-foto-previa></span><span class="foto-acoes"><button type="button" class="btn" data-foto-botao data-adicionar="${L('Add photo', 'Adicionar foto', 'Añadir foto')}" data-trocar="${L('Change photo', 'Trocar foto', 'Cambiar foto')}">${L('Add photo', 'Adicionar foto', 'Añadir foto')}</button><button type="button" class="btn" data-foto-remover hidden>${L('Remove', 'Remover', 'Quitar')}</button><span class="mudo peq" data-foto-ajuda data-erro="${L('Photo over 240 KB. Pick a smaller one.', 'Foto acima de 240 KB. Escolha uma menor.', 'Foto de más de 240 KB. Elige una menor.')}">PNG, JPG, WebP · 240 KB</span></span><input type="file" accept="image/png,image/jpeg,image/webp" class="controle-oculto" tabindex="-1" aria-label="${L('Service photo', 'Foto do serviço', 'Foto del servicio')}"><input type="hidden" name="photoUrl" value="${s && s.photoUrl ? U.esc(s.photoUrl) : ''}"></span></div>`;
  const camposPreco = (s) => `<label class="campo">${L('Price in reais', 'Preço em reais', 'Precio en reales')}<input name="price" inputmode="decimal" value="${s ? s.priceCents / 100 : ''}"></label><label class="campo">${L('Capacity', 'Vagas', 'Plazas')}<input name="capacity" type="number" min="1" max="30" value="${s ? s.capacity : 4}"></label>`;

  function pintar() {
    const col = [L('Service', 'Serviço', 'Servicio'), L('Length', 'Duração', 'Duración'), L('Approved price', 'Preço aprovado', 'Precio aprobado'), L('Capacity', 'Vagas', 'Plazas'), L('Run by', 'Quem atende', 'Atiende'), ''];
    const b = boot.business;
    const fechado = b.closedWeekday === null ? L('Open every day.', 'Abre todos os dias.', 'Abre todos los días.') : `${L('Closed on', 'Fechado', 'Cerrado')} ${DIAS().find(([v]) => v === String(b.closedWeekday))[1]}.`;
    const linhas = boot.services.map((s) => [`<span class="nome-foto"><span class="foto-mini">${s.photoUrl ? `<img src="${U.esc(s.photoUrl)}" alt="">` : '<span aria-hidden="true">◐</span>'}</span><b class="nome-longo">${U.esc(A.serviceName(s))}</b></span>`, duracao(s.minutes), `${A.brl(s.priceCents)} <span class="mudo peq">${s.perClass ? L('per class', 'por aula', 'por clase') : L('per person', 'por pessoa', 'por persona')}</span>`, s.capacity, U.esc(pessoa(s.staffId)), `<button type="button" class="btn" data-acao="editar" data-id="${s.id}" aria-label="${U.esc(`${L('Edit', 'Editar', 'Editar')} ${A.serviceName(s)}`)}">${L('Edit', 'Editar', 'Editar')}</button>`]);
    main.innerHTML = `<div class="pagina"><div class="cab"><div><h1 class="titulo-i">${L('Services', 'Serviços', 'Servicios')}${U.info(L('Trivon only quotes prices saved here. Anything else is passed to a person.', 'A Trivon só cita preços salvos aqui. Qualquer outro vai para uma pessoa.', 'Trivon solo cita precios guardados aquí. Cualquier otro pasa a una persona.'))}</h1><p>${L('These feed the answers, the schedule and the menu.', 'Alimentam as respostas, a agenda e o menu.', 'Alimentan las respuestas, la agenda y el menú.')}</p></div>
      <button type="button" class="btn primario" data-acao="novo">+ ${L('New service', 'Novo serviço', 'Nuevo servicio')}</button></div>
      <section class="cartao"><label class="busca">${U.icone('busca')}<span class="so-leitor">${L('Search services', 'Buscar serviços', 'Buscar servicios')}</span><input type="search" data-busca placeholder="${L('Service name', 'Nome do serviço', 'Nombre del servicio')}"></label>
      <table class="tabela"><thead><tr>${col.map((c) => `<th scope="col">${c || `<span class="so-leitor">${L('Actions', 'Ações', 'Acciones')}</span>`}</th>`).join('')}</tr></thead><tbody data-linhas>
      ${linhas.map((cels, i) => `<tr data-nome="${U.esc(A.serviceName(boot.services[i]).toLowerCase())}">${cels.map((v, j) => `<td data-r="${col[j]}"><span>${v}</span></td>`).join('')}</tr>`).join('')}
      </tbody></table></section>
      <section class="cartao pilha" style="margin-top:20px"><div class="linha-f entre"><h2>${L('Opening hours', 'Horário de funcionamento', 'Horario de apertura')}</h2><button type="button" class="btn" data-acao="horario">${L('Edit', 'Editar', 'Editar')}</button></div><p>${b.opensHour}:00–${b.closesHour}:00. ${fechado}</p>${A.horizonte([{ slots: [{ ini: `${String(b.opensHour).padStart(2, '0')}:00`, fim: `${String(b.closesHour).padStart(2, '0')}:00`, tipo: 'marcado', texto: L('open', 'aberto', 'abierto') }] }], L('Opening hours', 'Horário', 'Horario'), { abre: b.opensHour, fecha: b.closesHour })}</section></div>`;
    main.querySelector('[data-busca]').addEventListener('input', (ev) => {
      const q = ev.target.value.trim().toLowerCase();
      main.querySelectorAll('[data-linhas] tr').forEach((tr) => { tr.hidden = !tr.dataset.nome.includes(q); });
    });
  }

  async function salvar(acao, aviso) {
    try {
      await acao();
      boot = await A.reboot();
      pintar();
      U.aviso(aviso);
    } catch (err) {
      U.aviso(A.erroTexto(err));
    }
  }

  const campoNome = (l, obrigatorio) => `<label class="campo">${L('Name', 'Nome', 'Nombre')} (${l.toUpperCase()})<input name="name_${l}" maxlength="60"${obrigatorio ? ' required' : ''}></label>`;
  U.acoes({
    editar: async (b) => {
      const s = boot.services.find((x) => x.id === b.dataset.id);
      const form = await U.modal({ titulo: A.serviceName(s), ok: L('Save', 'Salvar', 'Guardar'), corpo: campoFoto(s) + camposPreco(s), validar: validarPreco });
      if (form) salvar(() => A.api.put(`/services/${s.id}`, { priceCents: Math.round(reais(form.get('price')) * 100), capacity: Number(form.get('capacity')), photoUrl: form.get('photoUrl') || '' }), L('Saved. The price answer already uses it.', 'Salvo. A resposta de preço já usa o novo valor.', 'Guardado. La respuesta de precios ya lo usa.'));
    },
    novo: async () => {
      const equipe = boot.team.filter((p) => p.role !== 'staff');
      const form = await U.modal({
        titulo: L('New service', 'Novo serviço', 'Nuevo servicio'),
        ok: L('Add service', 'Adicionar serviço', 'Añadir servicio'),
        corpo: `${['en', 'pt', 'es'].map((l) => campoNome(l, l === 'en')).join('')}
          <label class="campo">${L('Length in minutes', 'Duração em minutos', 'Duración en minutos')}<input name="minutes" type="number" min="15" max="480" step="15" value="60"></label>
          ${campoFoto(null)}
          ${camposPreco(null)}
          <label class="campo">${L('Run by', 'Quem atende', 'Atiende')}<select name="staff">${equipe.map((p) => `<option value="${U.esc(p.id)}">${U.esc(p.name)}</option>`).join('')}</select></label>
          <label class="escolha"><input type="checkbox" name="perClass"><span>${L('The price is per class, not per person', 'O preço é por aula, não por pessoa', 'El precio es por clase, no por persona')}</span></label>`,
        validar: (f) => {
          if (f.get('name_en').trim().length < 2) return L('Type the service name in English.', 'Digite o nome do serviço em inglês.', 'Escribe el nombre del servicio en inglés.');
          const minutos = Number(f.get('minutes'));
          if (!(Number.isInteger(minutos) && minutos >= 15 && minutos <= 480)) return L('Length must be 15 to 480 minutes.', 'A duração deve ser de 15 a 480 minutos.', 'La duración debe ser de 15 a 480 minutos.');
          return validarPreco(f);
        },
      });
      if (!form) return;
      salvar(() => A.api.post('/services', {
        name: { en: form.get('name_en').trim(), pt: form.get('name_pt').trim(), es: form.get('name_es').trim() },
        minutes: Number(form.get('minutes')),
        priceCents: Math.round(reais(form.get('price')) * 100),
        capacity: Number(form.get('capacity')),
        perClass: form.get('perClass') === 'on',
        staffId: form.get('staff'),
        photoUrl: form.get('photoUrl') || '',
      }), L('Service added.', 'Serviço adicionado.', 'Servicio añadido.'));
    },
    horario: async () => {
      const b = boot.business;
      const horas = (sel) => Array.from({ length: 25 }, (_, h) => `<option value="${h}"${h === sel ? ' selected' : ''}>${h}:00</option>`).join('');
      const form = await U.modal({
        titulo: L('Opening hours', 'Horário de funcionamento', 'Horario de apertura'),
        ok: L('Save', 'Salvar', 'Guardar'),
        corpo: `<label class="campo">${L('Opens', 'Abre', 'Abre')}<select name="opens">${horas(b.opensHour)}</select></label><label class="campo">${L('Closes', 'Fecha', 'Cierra')}<select name="closes">${horas(b.closesHour)}</select></label>
          <label class="campo">${L('Closed day', 'Dia fechado', 'Día cerrado')}<select name="closed"><option value="">${L('Open every day', 'Abre todos os dias', 'Abre todos los días')}</option>${DIAS().map(([v, n]) => `<option value="${v}"${v === String(b.closedWeekday) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`,
        validar: (f) => (Number(f.get('closes')) > Number(f.get('opens')) ? '' : L('It must close after it opens.', 'O horário de fechar deve ser depois do de abrir.', 'Debe cerrar después de abrir.')),
      });
      if (!form) return;
      salvar(() => A.api.put('/business', { opensHour: Number(form.get('opens')), closesHour: Number(form.get('closes')), closedWeekday: form.get('closed') === '' ? null : Number(form.get('closed')) }), L('Opening hours saved.', 'Horário salvo.', 'Horario guardado.'));
    },
  });

  (async () => {
    boot = await A.boot();
    A.shell('servicos.html', L('Services', 'Serviços', 'Servicios'), { boot });
    pintar();
  })();
})(window.Alba);
