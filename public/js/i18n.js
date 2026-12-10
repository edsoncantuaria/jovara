'use strict';
window.Alba = window.Alba || {};
(function (A) {
  const LINGUAS = ['en', 'pt', 'es'];
  const daUrl = new URLSearchParams(location.search).get('lang');
  let salva = null;
  try { salva = localStorage.getItem('alba:lang'); } catch (e) { console.warn('storage', e.name); }
  A.lang = [daUrl, salva].find((l) => LINGUAS.includes(l)) || 'en';
  document.documentElement.lang = A.lang === 'pt' ? 'pt-BR' : A.lang;

  A.L = (en, pt, es) => ({ en, pt, es })[A.lang];
  A.tx = (obj) => obj[A.lang] || obj.en;
  A.definirLingua = (l) => {
    try { localStorage.setItem('alba:lang', l); } catch (e) { console.warn('storage', e.name); }
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    A.lang = l;
    location.replace(url);
  };
  A.NOMES_LINGUA = {
    en: { en: 'English', pt: 'Inglês', es: 'Inglés' },
    es: { en: 'Spanish', pt: 'Espanhol', es: 'Español' },
    pt: { en: 'Portuguese', pt: 'Português', es: 'Portugués' },
  };
  A.nomeLingua = (l) => A.NOMES_LINGUA[l][A.lang];
  const LOCAL = { en: 'en-GB', pt: 'pt-BR', es: 'es-ES' };
  /* Em espanhol o Intl escreve "BRL"; o resto da demo (e o taller) usa R$. */
  A.brl = (centavos) => (A.lang === 'es'
    ? `R$ ${new Intl.NumberFormat(LOCAL.es, { minimumFractionDigits: 2, useGrouping: 'always' }).format(centavos / 100)}`
    : new Intl.NumberFormat(LOCAL[A.lang], { style: 'currency', currency: 'BRL' }).format(centavos / 100));
  A.usd = (v) => new Intl.NumberFormat(LOCAL[A.lang], { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(v);
  A.pessoas = (n) => `${n} ${n === 1 ? A.L('person', 'pessoa', 'persona') : A.L('people', 'pessoas', 'personas')}`;
  A.num = (v) => new Intl.NumberFormat(LOCAL[A.lang]).format(v);
  A.dataLonga = (iso, l) => new Intl.DateTimeFormat(LOCAL[l || A.lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
  A.dataCurta = (iso, l) => new Intl.DateTimeFormat(LOCAL[l || A.lang], { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
})(window.Alba);
