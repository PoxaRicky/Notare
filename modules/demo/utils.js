/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Utilitários puros
   Funções sem estado para formatação, clonagem, escape HTML e identificadores.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function minutesAgoIso(mins) {
    return new Date(Date.now() - mins * 60000).toISOString();
  }

  function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatWait(iso) {
    if (!iso) return 'agora';
    const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (diffMin < 1) return 'agora';
    if (diffMin < 60) return `há ${diffMin} min`;
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return m ? `há ${h}h ${m}m` : `há ${h}h`;
  }

  function waitMinutes(iso) {
    if (!iso) return 0;
    return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now().toString(36).slice(-4);
  }

  function dajeBadgeClass(status) {
    switch (status) {
      case 'Pago (confirmado)': return 'badge-ok';
      case 'A conferir': return 'badge-warn';
      case 'Divergência': return 'badge-err';
      case 'Pagamento não localizado': return 'badge-err';
      case 'Consulta indisponível': return 'badge-info';
      default: return '';
    }
  }

  demo.utils = {
    deepClone,
    escapeHtml,
    nowIso,
    minutesAgoIso,
    formatTime,
    formatDateTime,
    formatWait,
    waitMinutes,
    initials,
    uid,
    dajeBadgeClass
  };
})(window);
