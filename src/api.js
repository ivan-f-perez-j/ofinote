import { API_URL, DEMO_BANNER } from './config';

// Si no hay API o falla la red, la app sigue funcionando sin conexión.
async function post(path, body, token) {
  if (!API_URL) return null;
  try {
    const r = await fetch(`${API_URL}/api${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

// Token del usuario y último banner mostrado (para rotar y contar alcance único).
let authToken = null;
let lastBannerId = 0;
export const setApiToken = (t) => { authToken = t; };

export const registerUser = (d) => post('/register', d);
export const sendSession = (token, d) => post('/metrics/session', d, token);
// Solo cantidades (notas, archivadas, carpetas); nunca el contenido.
export const sendNotesCount = (token, counts) => post('/metrics/notes', counts, token);

export async function fetchBanner(lang) {
  if (!API_URL) return DEMO_BANNER ? { id: 0, title: 'ofi-note', local: require('../assets/banner-demo.png'), link: null } : null;
  try {
    const r = await fetch(`${API_URL}/api/banner?lang=${lang}&exclude=${lastBannerId}`, { headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    const d = await r.json();
    if (d && d.id) lastBannerId = d.id;
    return d && d.id ? d : null;
  } catch {
    return null;
  }
}
export const reportBanner = (id, kind, language) => (id ? post(`/banner/${id}/${kind}`, { language }, authToken) : Promise.resolve(null));
