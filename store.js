// Apenas para o protótipo com dados fictícios.
(function (window) {
  'use strict';
  const key = 'notare.demo.v1';
  let snapshot = null;
  let memoryOnly = false;

  function load() {
    if (!memoryOnly) {
      try {
        snapshot = window.localStorage.getItem(key);
      } catch {
        memoryOnly = true;
      }
    }
    try {
      const value = JSON.parse(snapshot);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  }

  function save(obj) {
    snapshot = JSON.stringify(obj);
    try {
      window.localStorage.setItem(key, snapshot);
      memoryOnly = false;
    } catch {
      // Não recarregar uma versão antiga se a cota acabou.
      memoryOnly = true;
    }
  }

  function reset() {
    snapshot = null;
    try {
      window.localStorage.removeItem(key);
      memoryOnly = false;
    } catch {
      memoryOnly = true;
    }
  }

  window.NotareStore = { load, save, reset };
})(window);
