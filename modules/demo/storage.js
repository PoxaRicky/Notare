/* ==========================================================================
   Notare (Treinamento com dados fictícios) — Persistência e sincronização entre abas
   Adaptador de armazenamento (NotareStore + fallback) e revalidação multi-aba.
   Compatível com file:// sem build · Dependências explícitas · Sem envios reais
   ========================================================================== */
(function (global) {
  'use strict';

  const demo = (global.NotareDemo = global.NotareDemo || {});

  function createStoreAdapter(deps) {
    const {
      externalStore,
      storage,
      fallbackKey,
      deepClone
    } = deps;

    let memoryFallbackState = null;

    return {
      sourceLabel: 'memória local',
      hasExternalStore() {
        const store = typeof externalStore === 'function' ? externalStore() : externalStore;
        return Boolean(
          store &&
          typeof store.load === 'function' &&
          typeof store.save === 'function' &&
          typeof store.reset === 'function'
        );
      },
      load() {
        const store = typeof externalStore === 'function' ? externalStore() : externalStore;
        if (this.hasExternalStore()) {
          try {
            const data = store.load();
            this.sourceLabel = 'NotareStore (store.js)';
            if (data && typeof data === 'object' && data.schemaVersion === 1 && Array.isArray(data.users)) {
              return data;
            }
            return null;
          } catch (err) {
            console.warn('[Notare] Erro ao ler window.NotareStore.load():', err);
          }
        }
        try {
          const raw = storage ? storage.getItem(fallbackKey) : null;
          this.sourceLabel = 'fallback localStorage';
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.users)) {
              return parsed;
            }
          }
        } catch (err) {
          this.sourceLabel = 'memória da sessão';
        }
        return memoryFallbackState;
      },
      save(obj) {
        memoryFallbackState = deepClone(obj);
        const store = typeof externalStore === 'function' ? externalStore() : externalStore;
        if (this.hasExternalStore()) {
          try {
            store.save(obj);
            this.sourceLabel = 'NotareStore (store.js)';
            return;
          } catch (err) {
            console.warn('[Notare] Erro ao salvar em window.NotareStore.save():', err);
          }
        }
        try {
          if (storage) {
            storage.setItem(fallbackKey, JSON.stringify(obj));
            this.sourceLabel = 'fallback localStorage';
          }
        } catch (err) {
          this.sourceLabel = 'memória da sessão';
        }
      },
      reset() {
        memoryFallbackState = null;
        const store = typeof externalStore === 'function' ? externalStore() : externalStore;
        if (this.hasExternalStore()) {
          try {
            store.reset();
          } catch (err) {
            console.warn('[Notare] Erro em window.NotareStore.reset():', err);
          }
        }
        try {
          if (storage) storage.removeItem(fallbackKey);
        } catch (err) {
          // ignore
        }
      }
    };
  }

  function bindMultiTabSync(deps) {
    const {
      getState,
      storeAdapter,
      getConv,
      getCurrentUser,
      closeModal,
      closeProfileMenu,
      renderAll,
      showToast,
      documentRef
    } = deps;

    function refreshSharedData(event) {
      const state = getState();
      const latest = storeAdapter.load();
      if (!latest || latest.revision === state.revision) return;
      const selected = getConv(state.selectedConvId);
      const previousUser = getCurrentUser();
      for (const key of ['revision', 'users', 'conversations', 'orders', 'teamChannels',
        'quickReplies', 'auditLog', 'metrics', 'settings', 'globalUnlock', 'drafts']) {
        state[key] = latest[key];
      }
      const current = getCurrentUser();
      const updated = getConv(state.selectedConvId);
      if (current?.active && JSON.stringify(previousUser) === JSON.stringify(current)
          && selected?.ownerId === updated?.ownerId && selected?.status === updated?.status
          && selected?.queueId === updated?.queueId) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!current?.active) state.loggedIn = false;
      closeModal();
      closeProfileMenu();
      renderAll();
      showToast('Outra aba alterou o atendimento ou as permissões. Confira os dados antes de continuar.', 'warn');
    }

    for (const type of ['click', 'submit', 'change', 'input', 'keydown']) {
      documentRef.addEventListener(type, event => {
        if (type === 'keydown' && event.key !== 'Enter') return;
        if (!event.target.closest?.('.notare-panel')) refreshSharedData(event);
      }, true);
    }

    return { refreshSharedData };
  }

  demo.createStoreAdapter = createStoreAdapter;
  demo.bindMultiTabSync = bindMultiTabSync;
})(window);
