import React from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Linking } from 'react-native';
import { C, PRIORITIES } from './theme';

export async function openUrl(url, onFail) {
  try { await Linking.openURL(url); } catch { if (onFail) onFail(); }
}

/* ---------- Utilidades ---------- */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const tint = (hex) => `${hex}1A`;
export const pri = (k) => PRIORITIES.find((p) => p.k === k) || PRIORITIES[1];
export const PR_ORDER = { urgent: 0, important: 1, low: 2 };
export const byName = (a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });

// Minúsculas y sin acentos, conservando la longitud (para ubicar coincidencias).
export const fold = (s) => (s || '').split('').map((ch) => ((ch.normalize('NFD')[0] || ch).toLowerCase()[0]) || ch).join('');
export const matchNote = (n, q) => fold(`${n.title} ${n.body}`).includes(fold(q.trim()));
export const findAll = (text, q) => {
  const out = [];
  const a = fold(text); const b = fold(q);
  if (!b) return out;
  let i = a.indexOf(b);
  while (i !== -1) { out.push(i); i = a.indexOf(b, i + b.length); }
  return out;
};
export const digitsOf = (v) => (v || '').replace(/\D/g, '');

export function sortNotes(list, by, asc) {
  const dir = asc ? 1 : -1;
  const cmp = {
    date: (a, b) => a.updatedAt - b.updatedAt,
    title: (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' }),
    priority: (a, b) => (PR_ORDER[a.priority || 'important'] - PR_ORDER[b.priority || 'important']) || (b.updatedAt - a.updatedAt),
  }[by];
  return [...list].sort((a, b) => dir * cmp(a, b));
}

// Texto con TODAS las coincidencias resaltadas con un solo color.
export function highlight(text, matches, len) {
  const parts = [];
  let last = 0;
  matches.forEach((i, k) => {
    if (i > last) parts.push(text.slice(last, i));
    parts.push(<Text key={k} style={s.hit}>{text.slice(i, i + len)}</Text>);
    last = i + len;
  });
  parts.push(text.slice(last));
  return parts;
}

/* ---------- Piezas pequeñas ---------- */
export const Header = ({ title, onBack, right }) => (
  <View style={s.header}>
    {onBack ? <Pressable onPress={onBack} hitSlop={14}><Text style={s.back}>‹</Text></Pressable> : <View style={{ width: 24 }} />}
    <Text style={s.hTitle} numberOfLines={1}>{title}</Text>
    {right || <View style={{ width: 24 }} />}
  </View>
);

export const Btn = ({ label, onPress, kind = 'primary' }) => (
  <Pressable onPress={onPress} style={[s.btn, kind === 'danger' && s.btnDanger, kind === 'muted' && s.btnMuted, kind === 'outline' && s.btnOutline]}>
    <Text style={[s.btnText, kind === 'danger' && { color: C.danger }, kind === 'muted' && { color: C.muted }, kind === 'outline' && { color: C.accent }]}>{label}</Text>
  </Pressable>
);

export const Field = React.forwardRef((props, ref) => (
  <TextInput ref={ref} placeholderTextColor={C.muted} {...props} style={[s.input, props.style]} />
));

// Enfoca el campo un instante después de abrir la pantalla. Con autoFocus, el teclado de la
// pantalla anterior podía robar el foco y el campo dejaba de recibir texto.
export function useFocusOnMount(ref, enabled = true) {
  React.useEffect(() => {
    if (!enabled) return undefined;
    const id = setTimeout(() => { if (ref.current) ref.current.focus(); }, 350);
    return () => clearTimeout(id);
  }, []);
}

export const Chip = ({ label, on, onPress, small }) => (
  <Pressable onPress={onPress} style={[s.chip, small && s.chipSm, on && s.chipOn]}>
    <Text style={[s.chipText, small && { fontSize: 12 }, on && { color: '#fff' }]}>{label}</Text>
  </Pressable>
);

export const Stars = ({ value = 0, onChange, size = 18 }) => (
  <View style={{ flexDirection: 'row' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Pressable key={n} disabled={!onChange} hitSlop={4} onPress={() => onChange(value === n ? 0 : n)}>
        <Text style={{ fontSize: size, color: n <= value ? '#E0A030' : C.line, marginRight: 2 }}>★</Text>
      </Pressable>
    ))}
  </View>
);

export const Pill = ({ text, color }) => (
  <View style={[s.pill, { backgroundColor: `${color}1F` }]}>
    <Text style={[s.pillText, { color }]}>{text}</Text>
  </View>
);

export const NoteCard = ({ t, note, topic, onPress, showTopic }) => {
  const p = pri(note.priority);
  return (
    <Pressable style={[s.card, { backgroundColor: tint(topic.color), alignItems: 'flex-start' }]} onPress={onPress}>
      <View style={[s.dot, { backgroundColor: topic.color, marginTop: 6 }]} />
      <View style={{ flex: 1 }}>
        <View style={s.rowBetween}>
          {note.done && <Text style={s.doneMark}>✓</Text>}
          <Text style={[s.cardTitle, { flex: 1 }, note.done && s.doneText]} numberOfLines={1}>{note.title || '—'}</Text>
          {note.locked && <Text style={s.lockIcon}>🔒</Text>}
        </View>
        {showTopic && <Text style={[s.topicTag, { color: topic.color }]}>{topic.name}</Text>}
        {!!note.body && <Text style={s.body} numberOfLines={2}>{note.body}</Text>}
        <View style={[s.rowBetween, { marginTop: 8 }]}>
          <Text style={[s.muted, { fontSize: 12 }]}>{new Date(note.updatedAt).toLocaleDateString()}</Text>
          <Pill color={p.color} text={`${t(p.label)} · ${t(p.action)}`} />
        </View>
      </View>
    </Pressable>
  );
};

/* ---------- Estilos ---------- */
export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 20, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  hTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: C.ink, marginHorizontal: 12 },
  back: { fontSize: 30, color: C.accent, lineHeight: 30 },
  link: { color: C.accent, fontSize: 15, fontWeight: '500' },
  brand: { fontSize: 15, color: C.accent, fontWeight: '700', letterSpacing: 1, marginTop: 40, marginBottom: 16 },
  h1: { fontSize: 28, fontWeight: '700', color: C.ink, marginBottom: 8 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 20 },
  label: { color: C.muted, fontSize: 13, marginBottom: 10 },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, color: C.ink, marginBottom: 12 },
  searchWrap: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
  btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  btnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.danger, marginTop: 12 },
  btnMuted: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line, marginTop: 12 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 16, marginBottom: 12 },
  dirRow: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, justifyContent: 'space-between', marginTop: 28 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: C.ink, marginBottom: 2 },
  topicTag: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  body: { color: C.ink, fontSize: 14, lineHeight: 20, opacity: 0.8, marginTop: 2 },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 14 },
  lockIcon: { fontSize: 14, marginLeft: 8 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  pillText: { fontSize: 11, fontWeight: '700' },
  footer: { padding: 20, paddingTop: 8 },
  noteBox: { borderRadius: 14, padding: 8, marginBottom: 12 },
  noteTitle: { backgroundColor: 'transparent', borderWidth: 0, fontWeight: '600', marginBottom: 0 },
  noteBody: { color: C.ink, paddingHorizontal: 14, paddingVertical: 10, minHeight: 220 },
  hit: { backgroundColor: '#FFE08A', color: C.ink },
  chip: { paddingVertical: 9, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.ink, fontSize: 14, fontWeight: '500' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  funnelBox: { marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  funnelCount: { fontSize: 20, fontWeight: '700', color: C.accent, marginBottom: 10, textAlign: 'center' },
  banner: { marginHorizontal: 20, marginTop: 4, borderRadius: 14, overflow: 'hidden', backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  bannerImg: { width: '100%', height: 90 },
  bannerText: { padding: 14, fontSize: 15, fontWeight: '600', color: C.ink },
  bannerTag: { position: 'absolute', top: 6, right: 8, fontSize: 10, fontWeight: '700', color: '#fff', backgroundColor: 'rgba(31,36,48,0.55)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  homeWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  homeLogoBtn: { borderRadius: 44, shadowColor: '#1F2430', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  homeLogo: { width: 176, height: 176, borderRadius: 44 },
  homeName: { fontSize: 28, fontWeight: '700', color: C.ink, marginTop: 28, letterSpacing: 0.5 },
  homeHint: { color: C.muted, fontSize: 15, marginTop: 8 },
  chipSm: { paddingVertical: 6, paddingHorizontal: 12 },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.accent, marginTop: 12 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  doneMark: { color: '#2FB380', fontWeight: '800', marginRight: 6, fontSize: 16 },
  doneText: { textDecorationLine: 'line-through', opacity: 0.6 },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  checkBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: C.accent, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: C.card },
  checkBoxOn: { backgroundColor: C.accent },
  checkMark: { color: '#fff', fontWeight: '800', fontSize: 15, lineHeight: 18 },
  prioOpt: { flex: 1, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  prioTitle: { fontSize: 13, fontWeight: '600', color: C.ink, textAlign: 'center' },
  prioAction: { fontSize: 12, color: C.muted, marginTop: 2, textAlign: 'center' },
  menuBtn: { fontSize: 26, color: C.accent, lineHeight: 26, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(31,36,48,0.25)', alignItems: 'flex-end', paddingTop: 70, paddingRight: 14 },
  menu: { backgroundColor: C.card, borderRadius: 14, paddingVertical: 6, minWidth: 220, borderWidth: 1, borderColor: C.line },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18 },
  menuLabel: { fontSize: 16, color: C.ink },
  sizeBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: C.line },
  sizeBtnText: { color: C.accent, fontWeight: '700' },
  sizeVal: { width: 34, textAlign: 'center', color: C.ink, fontSize: 14 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(31,36,48,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 18, paddingBottom: 28 },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.ink, paddingHorizontal: 18, paddingBottom: 8 },
  sheetSection: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 2 },
  findBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 8, backgroundColor: C.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  findInput: { flex: 1, fontSize: 15, color: C.ink, paddingVertical: 6 },
  findCount: { color: C.muted, fontSize: 13, minWidth: 24, textAlign: 'right' },
  findBtn: { color: C.accent, fontSize: 16, fontWeight: '700' },
});
