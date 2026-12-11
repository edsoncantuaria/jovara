'use strict';
/* Regras de pagamento (puras, em centavos, a soma sempre fecha). Espelham src/domain/payment-plan.ts. */
(function (A) {
  const MINIMO = 5000;
  const dividir = (total, n) => {
    const base = Math.floor(total / n);
    const resto = total - base * n;
    return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0));
  };
  A.pagamento = {
    MINIMO,
    /* modo: full | card | installments | half | partial. Devolve as partes ou null se o valor for inválido. */
    partes(total, modo, { parcelas = 2, valor = 0 } = {}) {
      if (modo === 'full') return [total];
      const parcelasOk = Number.isInteger(parcelas) && parcelas >= 2 && parcelas <= 12;
      if (modo === 'card') return parcelasOk ? [total] : null;
      if (modo === 'installments') return parcelasOk ? dividir(total, parcelas) : null;
      if (modo === 'half') return dividir(total, 2);
      return Number.isInteger(valor) && valor >= MINIMO && valor < total ? [valor, total - valor] : null;
    },
    /* Texto digitado ("300", "1.200,50") para centavos. */
    centavos(texto) {
      const limpo = String(texto).trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
      return /^\d+(\.\d{1,2})?$/.test(limpo) ? Math.round(Number(limpo) * 100) : NaN;
    },
  };
})(window.Alba);
