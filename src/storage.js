import AsyncStorage from '@react-native-async-storage/async-storage';

const K = {
  user: 'ofi:user', topics: 'ofi:topics', notes: 'ofi:notes', lang: 'ofi:lang',
  fontSize: 'ofi:fontSize', contacts: 'ofi:contacts', sortDefault: 'ofi:sortDefault',
  appts: 'ofi:appts', agenda: 'ofi:agenda', folders: 'ofi:folders',
};
const parse = (v, d) => { try { return v ? JSON.parse(v) : d; } catch { return d; } };

export async function loadAll() {
  const [u, t, n, l, f, c, sd, ap, ag, fo] = await Promise.all(Object.values(K).map((k) => AsyncStorage.getItem(k)));
  return {
    user: parse(u, null),
    topics: parse(t, []),
    notes: parse(n, []),
    lang: parse(l, 'es'),
    fontSize: parse(f, 16),
    contacts: parse(c, []),
    sortDefault: parse(sd, 'date'),
    appts: parse(ap, []),
    agenda: parse(ag, null),
    folders: parse(fo, []),
  };
}
export const save = (key, value) => AsyncStorage.setItem(K[key], JSON.stringify(value));
