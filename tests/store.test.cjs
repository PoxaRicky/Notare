const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../store.js'), 'utf8');

function openDemo(window) {
  vm.runInNewContext(source, { window });
  return window.NotareStore;
}

function storage() {
  const data = new Map();
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

function blocked() { throw new Error('Indisponível'); }

test('reabre a demo e remove somente seu estado', () => {
  const localStorage = storage();
  localStorage.setItem('outra', 'preservar');
  const store = openDemo({ localStorage });
  assert.equal(store.load(), null);
  store.save({ guias: ['0007'] });
  const reopened = openDemo({ localStorage });
  assert.equal(reopened.load().guias[0], '0007');
  reopened.reset();
  assert.equal(store.load(), null);
  assert.deepEqual([...localStorage.data], [['outra', 'preservar']]);
});

test('ignora JSON inválido e valores fora do contrato', () => {
  const localStorage = storage();
  const store = openDemo({ localStorage });
  store.save({});
  const [key] = localStorage.data.keys();
  for (const bad of ['{', 'null', '42', '[]', '"texto"']) {
    localStorage.setItem(key, bad);
    assert.equal(store.load(), null);
  }
});

test('acesso bloqueado mantém cópias independentes em memória', () => {
  const store = openDemo({ get localStorage() { return blocked(); } });
  assert.equal(store.load(), null);
  const obj = { fila: [1] };
  store.save(obj);
  obj.fila.push(2);
  store.load().fila.push(3);
  assert.equal(store.load().fila.length, 1);
  store.reset();
  assert.equal(store.load(), null);
});

test('falhas de gravação e remoção não ressuscitam estado antigo na página', () => {
  const localStorage = storage();
  const store = openDemo({ localStorage });
  store.save({ n: 1 });
  const write = localStorage.setItem;
  localStorage.setItem = localStorage.removeItem = blocked;
  store.save({ n: 2 });
  assert.equal(store.load().n, 2);
  store.reset();
  assert.equal(store.load(), null);
  localStorage.setItem = write;
  store.save({ n: 3 });
  assert.equal(openDemo({ localStorage }).load().n, 3);
  localStorage.getItem = blocked;
  assert.equal(store.load().n, 3);
});
