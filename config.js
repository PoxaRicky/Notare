/* ==========================================================================
   Notare — Configuração institucional genérica
   Personalize para qualquer tabelionato de notas ou cartório.
   Autor: Henrique (@PoxaRicky) · Licença MIT
   ========================================================================== */
(function () {
  'use strict';

  var defaultConfig = {
    nomeCartorio: 'Tabelionato de Notas',
    cidade: '',
    uf: '',
    logo: '',
    modulos: { protesto: false, daje: false },
    rotuloGuia: 'Guia de emolumentos'
  };

  if (typeof window !== 'undefined') {
    var existing = window.NotareConfig || {};
    window.NotareConfig = Object.assign({}, defaultConfig, existing, {
      modulos: Object.assign({}, defaultConfig.modulos, existing.modulos || {})
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = defaultConfig;
  }
})();
