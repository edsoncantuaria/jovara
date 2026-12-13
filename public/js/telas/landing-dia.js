'use strict';
/* O horizonte da landing: a rolagem é o relógio do dia da demonstração. Subir a página volta o dia. */
(function (A) {
  const DATA = '2026-12-11';
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palco = document.querySelector('[data-palco]');
  const relogio = document.querySelector('[data-relogio]');
  const horas = [...document.querySelectorAll('.hora[data-h]')];
  const reguaLinks = [...document.querySelectorAll('[data-regua-h]')];
  const reveals = [...document.querySelectorAll('.reveal')];
  const limitar = (v) => Math.min(1, Math.max(0, v));
  const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

  /* Ilustração: a agenda de um dia de demonstração, não vem do servidor. */
  const HORAS = { abre: 9, fecha: 18 };
  function slots(escolhido, recem) {
    const marcados = [{ ini: '09:00', fim: '11:00', nome: 'João', tipo: 'marcado' }];
    const livres = ['14:00', '16:00'].filter((h) => h !== escolhido).map((h) => ({ ini: h, fim: A.addMinutes(h, 120), tipo: 'livre' }));
    const novo = escolhido ? [{ ini: escolhido, fim: A.addMinutes(escolhido, 120), nome: 'Camila', tipo: 'novo', novo: recem }] : [];
    return [...marcados, ...livres, ...novo];
  }
  /* Altura do centro do sol acima do horizonte: sempre por cima dos horários marcados. */
  function trajeto(faixa, astro) {
    const piso = faixa.clientHeight < 80 ? 28 : 38;
    const amplitude = Math.max(8, faixa.clientHeight - piso - astro.offsetHeight - 4);
    return (p) => piso + Math.sin(p * Math.PI) * amplitude;
  }
  function desenharArco() {
    const faixa = palco.querySelector('.hz-faixa');
    const astro = palco.querySelector('.astro');
    if (!faixa || !astro) return;
    const { clientWidth: w, clientHeight: h } = faixa;
    const r = astro.offsetHeight / 2;
    const altura = trajeto(faixa, astro);
    const pontos = Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${(r + (i / 40) * (w - 2 * r)).toFixed(1)} ${(h - r - altura(i / 40)).toFixed(1)}`);
    const svg = palco.querySelector('.arco');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.firstElementChild.setAttribute('d', pontos.join(''));
  }

  /* Hora do dia conforme a rolagem: cada capítulo ancora a sua própria hora. */
  function horaAtual() {
    const fim = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const marcos = [[0, 9], ...horas.slice(0, -1).map((el) => [Math.min(fim, el.getBoundingClientRect().top + scrollY - innerHeight * 0.34), Number(el.dataset.h)]), [fim, 18]];
    const y = Math.min(fim, scrollY);
    const i = Math.max(1, marcos.findIndex(([m]) => m >= y));
    const [[y0, h0], [y1, h1]] = [marcos[i - 1], marcos[i]];
    return y1 > y0 ? h0 + (h1 - h0) * limitar((y - y0) / (y1 - y0)) : h1;
  }

  function marcarRegua(hora) {
    const ativo = reguaLinks.filter((el) => Number(el.dataset.reguaH) <= hora + 0.25).pop() || reguaLinks[0];
    reguaLinks.forEach((el) => {
      const atual = el === ativo;
      el.classList.toggle('ativa', atual);
      if (atual) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    });
  }

  function mover() {
    const hora = parado ? 13 : horaAtual();
    const faixa = palco.querySelector('.hz-faixa');
    const astro = palco.querySelector('.astro');
    if (!faixa || !astro) return;
    const p = (hora - 9) / 9;
    astro.style.transform = `translate(${p * (faixa.clientWidth - astro.offsetWidth)}px, ${-trajeto(faixa, astro)(p)}px)`;
    relogio.textContent = `${String(Math.floor(hora)).padStart(2, '0')}:${String(Math.floor((hora % 1) * 4) * 15).padStart(2, '0')}`;
    marcarRegua(hora);
    if (parado) return;
    palco.querySelectorAll('.hz-slot:not(.novo)').forEach((el) => {
      const k = limitar((hora * 60 - Number(el.dataset.min) + 90) / 90);
      el.style.opacity = k;
      el.style.transform = `translateY(${(1 - k) * -32}px)`;
    });
    const atual = horas.filter((el) => Number(el.dataset.h) <= hora + 0.05).pop();
    horas.forEach((el) => el.classList.toggle('agora', el === atual));
    revelar();
  }

  /* Cada peça do capítulo entra na proporção do quanto já apareceu acima do horizonte. */
  function revelar() {
    const base = innerHeight - palco.parentElement.parentElement.offsetHeight;
    reveals.forEach((bloco) => {
      const caixa = bloco.getBoundingClientRect();
      const topo = caixa.top - Number(bloco.dataset.y || 0);
      const k = limitar((base - topo) / (innerHeight * 0.28));
      const y = (1 - k) * 32;
      bloco.dataset.y = y;
      bloco.style.opacity = 0.18 + k * 0.82;
      bloco.style.transform = k < 1 ? `translateY(${y}px)` : '';
    });
  }

  A.dia = {
    pintar(escolhido, recem) {
      const lista = slots(escolhido, recem);
      palco.innerHTML = A.horizonte([{ slots: lista }], A.dataLonga(DATA), HORAS);
      palco.querySelectorAll('.hz-slot').forEach((el, i) => { el.dataset.min = minutos(lista[i].ini); });
      palco.querySelector('.hz-faixa').insertAdjacentHTML('afterbegin', `<svg class="arco" aria-hidden="true"><path/></svg><span class="astro" aria-hidden="true"></span>`);
      desenharArco();
      mover();
    },
  };
  let pendente = false;
  const pedir = () => { if (!pendente) { pendente = true; requestAnimationFrame(() => { pendente = false; mover(); }); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', () => { desenharArco(); pedir(); });
})(window.Alba);
