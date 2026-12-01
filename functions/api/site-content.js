function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}

const canonicalOrigin = 'https://cx-review.com.ar';
const digest = async value => Array.from(new Uint8Array(await crypto.subtle.digest(
  'SHA-256', new TextEncoder().encode(value)
)), byte => byte.toString(16).padStart(2, '0')).join('');

function fromEditor(request) {
  return new URL(request.url).origin === canonicalOrigin && request.headers.get('Origin') === canonicalOrigin;
}

export async function onRequestPost({ env, request }) {
  if (!fromEditor(request)) return json({ error: 'Abrí el editor desde cx-review.com.ar.' }, 403);
  if (!env.CX_SITE_EDITOR_EMAIL || !env.RESEND_API_KEY || !env.CONTACT_DB) {
    return json({ error: 'Falta activar el acceso de edición.' }, 503);
  }
  try {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    const hash = await digest(code);
    const now = Math.floor(Date.now() / 1000);
    const result = await env.CONTACT_DB.prepare(
      'INSERT INTO site_editor_access (id, digest, expires_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET digest = excluded.digest, expires_at = excluded.expires_at WHERE site_editor_access.expires_at <= ?'
    ).bind(hash, now + 900, now).run();
    if (result.meta.changes !== 1) return json({ error: 'Ya hay un código activo. Revisá tu correo o esperá 15 minutos para pedir otro.' }, 429);
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'CX-Review <formularios@send.cx-review.com.ar>',
        to: [env.CX_SITE_EDITOR_EMAIL],
        subject: 'Código de edición del sitio CX-Review',
        text: 'Tu código de edición es ' + code + '. Pegalo en https://cx-review.com.ar/editar/. Vence a los 15 minutos.'
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!sent.ok) {
      await env.CONTACT_DB.prepare('DELETE FROM site_editor_access WHERE id = 1 AND digest = ?').bind(hash).run();
      return json({ error: 'No se pudo enviar el código.' }, 503);
    }
    return json({ sent: true });
  } catch {
    return json({ error: 'No se pudo confirmar el envío. Revisá tu correo antes de intentar otra vez.' }, 503);
  }
}

async function snapshot(database) {
  const row = await database.prepare('SELECT version, data FROM site_content WHERE id = 1').first();
  return row ? { version: row.version, values: JSON.parse(row.data) } : { version: 0, values: {} };
}

export async function onRequestGet({ env }) {
  try {
    return json(await snapshot(env.CONTACT_DB));
  } catch {
    return json({ error: 'No se pudo consultar el contenido publicado.' }, 503);
  }
}

export async function onRequestPut({ env, request }) {
  const url = new URL(request.url);
  if (!fromEditor(request)) return json({ error: 'Abrí el editor desde cx-review.com.ar.' }, 403);
  if (!env.CX_SITE_EDITOR_EMAIL || !env.CONTACT_DB) return json({ error: 'Falta activar el acceso de edición.' }, 503);
  const key = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{32})$/)?.[1];
  if (!key) return json({ error: 'Ingresá el código recibido por correo.' }, 401);

  try {
    const authorized = await env.CONTACT_DB.prepare('SELECT id FROM site_editor_access WHERE id = 1 AND digest = ? AND expires_at > ?').bind(await digest(key), Math.floor(Date.now() / 1000)).first();
    if (!authorized) return json({ error: 'El código es incorrecto o venció.' }, 401);
    const body = await request.text();
    if (body.length > 30000) return json({ error: 'La edición supera el tamaño permitido.' }, 413);
    const { version, values } = JSON.parse(body);
    const asset = await env.ASSETS.fetch(new URL('/assets/site-content.json', url));
    if (!asset.ok) throw new Error('Missing content definitions');
    const groups = await asset.json();
    const fields = new Map(groups.flatMap(group => group.fields.map(field => [field.key, field])));
    if (!Number.isSafeInteger(version) || version < 0 || !values || typeof values !== 'object' || Array.isArray(values)) {
      return json({ error: 'Los datos de la edición están incompletos.' }, 400);
    }
    const changes = Object.entries(values);
    if (!changes.length || changes.some(([name, value]) =>
      !fields.has(name) || typeof value !== 'string' || !value.trim() || value.length > fields.get(name).max)) {
      return json({ error: 'Revisá los campos vacíos o demasiado largos.' }, 400);
    }

    const current = await snapshot(env.CONTACT_DB);
    const conflict = () => json({ error: 'Otra edición ya se publicó. Recargá los textos y volvé a aplicar tus cambios.' }, 409);
    if (current.version !== version) return conflict();
    const next = { version: version + 1, values: { ...current.values, ...Object.fromEntries(changes.map(([name, value]) => [name, value.trim()])) } };
    const result = await env.CONTACT_DB.prepare(
      'INSERT INTO site_content (id, version, data, published_at) VALUES (1, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET version = excluded.version, data = excluded.data, published_at = excluded.published_at WHERE site_content.version = ?'
    ).bind(next.version, JSON.stringify(next.values), version).run();
    return result.meta.changes === 1 ? json(next) : conflict();
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'No se pudo leer la edición.' }, 400);
    return json({ error: 'No se pudo publicar. Conservamos tu edición en pantalla.' }, 503);
  }
}
