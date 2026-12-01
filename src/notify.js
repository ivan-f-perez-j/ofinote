import { Platform } from 'react-native';

// expo-notifications necesita un módulo nativo que Expo Go no incluye.
// Se carga de forma opcional: si falta, la app abre igual y solo se desactivan las alertas.
let N = null;
try { N = require('expo-notifications'); } catch { N = null; }

const CHANNEL = 'citas';
const REPEAT_MS = 10 * 60 * 1000; // recordación permanente: cada 10 min
const REPEAT_COUNT = 18;          // hasta 3 horas

export const notificationsAvailable = () => !!N;

export function configureNotifications() {
  if (!N) return;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      N.setNotificationChannelAsync(CHANNEL, {
        name: 'Citas', importance: N.AndroidImportance.MAX, vibrationPattern: [0, 250, 250, 250],
      }).catch(() => {});
    }
  } catch {}
}

export async function ensurePermission() {
  if (!N) return false;
  try {
    const cur = await N.getPermissionsAsync();
    if (cur.granted) return true;
    const r = await N.requestPermissionsAsync();
    return !!r.granted;
  } catch { return false; }
}

export async function cancelIds(ids = []) {
  if (!N) return;
  for (const id of ids) {
    try { await N.cancelScheduledNotificationAsync(id); } catch {}
  }
}

// Programa alertas locales. Devuelve los ids para poder cancelarlas.
// mode: 'alert' (una vez) | 'permanent' (se repite hasta marcar la cita como hecha).
export async function scheduleAppt({ ts, subject, body, mode, lead }) {
  if (!N || (mode !== 'alert' && mode !== 'permanent')) return [];
  const now = Date.now();
  const first = ts - (lead || 0) * 60000;
  let times = [];
  if (mode === 'alert') {
    if (first > now + 5000) times = [first];
    else if (ts > now + 5000) times = [ts];
  } else {
    const start = Math.max(first, now + 10000);
    if (start < ts + REPEAT_COUNT * REPEAT_MS) times = Array.from({ length: REPEAT_COUNT }, (_, i) => start + i * REPEAT_MS);
  }
  const ids = [];
  for (const at of times) {
    try {
      const id = await N.scheduleNotificationAsync({
        content: { title: subject || 'ofi-note', body, sound: true },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL },
      });
      ids.push(id);
    } catch {}
  }
  return ids;
}
