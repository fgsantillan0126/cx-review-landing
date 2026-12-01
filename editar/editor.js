const get = id => document.getElementById(id);
const form = get('editor-form');
const status = get('editor-status');
const fields = get('editor-fields');
const pages = get('editor-pages');
const publish = get('editor-publish');
const reload = get('editor-reload');
const key = get('editor-key');
const send = get('editor-send');
let groups = [];
let current = 0;
let published = { version: 0, values: {} };
let busy = false;
const draft = new Map();

function hasChanges() {
  return draft.size > 0;
}

window.addEventListener('beforeunload', event => {
  if (!hasChanges()) return;
  event.preventDefault();
  event.returnValue = '';
});

function render() {
  const group = groups[current];
  get('editor-title').textContent = group.label;
  get('editor-live').href = group.url;
  [...pages.children].forEach((button, index) => button.setAttribute('aria-pressed', String(index === current)));
  fields.replaceChildren(...group.fields.map(field => {
    const label = document.createElement('label');
    const input = document.createElement('textarea');
    const original = published.values[field.key] ?? field.value;
    label.textContent = field.label;
    input.value = draft.get(field.key) ?? original;
    input.maxLength = field.max;
    input.required = true;
    input.rows = field.max > 150 ? 3 : 1;
    input.addEventListener('input', () => {
      if (input.value === original) draft.delete(field.key);
      else draft.set(field.key, input.value);
      publish.disabled = !hasChanges();
    });
    label.append(input);
    return label;
  }));
  publish.disabled = busy || !hasChanges();
}

async function api(options) {
  const response = await fetch('/api/site-content', options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function load() {
  const response = await fetch('/assets/site-content.json');
  if (!response.ok) throw new Error('No se pudo cargar el editor.');
  groups = await response.json();
  published = await api();
  pages.replaceChildren(...groups.map((group, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = group.label;
    button.addEventListener('click', () => {
      current = index;
      render();
    });
    return button;
  }));
  form.hidden = false;
  render();
}

function lock(value) {
  busy = value;
  for (const input of form.querySelectorAll('textarea, input, button')) input.disabled = value;
  for (const button of pages.children) button.disabled = value;
  publish.disabled = value || !hasChanges();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!hasChanges() || busy) return;
  if ([...draft.values()].some(value => !value.trim())) {
    status.textContent = 'Completá los campos vacíos antes de publicar.';
    return;
  }
  lock(true);
  status.textContent = 'Publicando…';
  try {
    published = await api({
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + key.value, 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: published.version, values: Object.fromEntries(draft) })
    });
    draft.clear();
    render();
    status.textContent = 'Cambios publicados.';
  } catch (error) {
    status.textContent = error.message || 'No se pudo publicar.';
  } finally {
    lock(false);
  }
});

send.addEventListener('click', async () => {
  lock(true);
  status.textContent = 'Solicitando código…';
  try {
    await api({ method: 'POST' });
    status.textContent = 'Código enviado al correo de administración. Vence a los 15 minutos.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    lock(false);
    key.focus();
  }
});

reload.addEventListener('click', async () => {
  lock(true);
  try {
    published = await api();
    render();
    status.textContent = hasChanges()
      ? 'Textos actualizados. Revisá tus cambios pendientes antes de publicar.'
      : 'Textos publicados actualizados.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    lock(false);
  }
});

load().catch(error => { status.textContent = error.message; });
