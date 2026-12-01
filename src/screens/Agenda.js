import React, { useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, FlatList, Alert, Platform, TextInput, Modal, StyleSheet } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { C, PALETTE, PRIORITIES } from '../theme';
import { s, uid, pri, byName, digitsOf, openUrl, useFocusOnMount, Header, Btn, Field, Chip, Pill } from '../ui';
import { GROUPS, findProfile, findGroup, groupName, profileName, blockText } from '../agendas';
import { ensurePermission, cancelIds, scheduleAppt, notificationsAvailable } from '../notify';

/* ---------- Utilidades ---------- */
const pad = (n) => String(n).padStart(2, '0');
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const combine = (date, time) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.getHours(), time.getMinutes(), 0, 0);
const namesOf = (a, contacts) => contacts.filter((c) => (a.attendees || []).includes(c.id)).map((c) => c.name).join(', ');
const apptBody = (a, contacts) => {
  const n = namesOf(a, contacts);
  return `${hm(new Date(a.ts))}${n ? ` · ${n}` : ''}`;
};
const normTime = (v) => {
  const [h, m] = (v || '').split(':');
  return `${pad(parseInt(h, 10) || 0)}:${pad(parseInt(m, 10) || 0)}`;
};
const TIME_SIZE = 8; // tamaño de la hora de cada actividad (antes 15)
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

// Mensaje que se envía a los asistentes.
const meetingText = (t, subject, when, names) => [
  t('serviceNotice'),
  `${t('meetingScheduled')}:`,
  `${t('subject')}: ${subject}`,
  `${t('date')}: ${when.toLocaleDateString()}`,
  `${t('time')}: ${hm(when)}`,
  `${t('attendees')}: ${names}`,
].join('\n');

// Lista numerada: al pulsar Enter en una línea "1. texto" se crea "2. " en la siguiente;
// si la línea numerada está vacía, la lista termina.
function listInput(prev, next) {
  if (next.length === prev.length + 1 && next.startsWith(prev) && next.endsWith('\n')) {
    const lines = prev.split('\n');
    const m = lines[lines.length - 1].match(/^(\s*)(\d+)([.)])\s*(.*)$/);
    if (m) {
      if (!m[4].trim()) { lines[lines.length - 1] = ''; return lines.join('\n'); }
      return `${next}${m[1]}${parseInt(m[2], 10) + 1}${m[3]} `;
    }
  }
  return next;
}

const ListHint = ({ t, text, onChange }) => {
  const lines = text.split('\n');
  const last = lines[lines.length - 1];
  if (!/^\d{1,2}$/.test(last)) return null;
  return (
    <Pressable style={a.hintBtn} onPress={() => { lines[lines.length - 1] = `${last}. `; onChange(lines.join('\n')); }}>
      <Text style={a.hintText}>↳ {t('listSuggest')} ({last}.)</Text>
    </Pressable>
  );
};

/* ---------- Inicio de Agenda ---------- */
export function AgendaHome({ t, go }) {
  const sec = { marginTop: 28 };
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('agenda')} onBack={() => go({ n: 'settings' })} />
      <ScrollView contentContainerStyle={s.pad}>
        <Text style={s.label}>{t('appts')}</Text>
        <View style={s.wrapRow}><Chip label={t('appts')} onPress={() => go({ n: 'appts' })} /></View>
        <Text style={[s.label, sec]}>{t('myAgenda')}</Text>
        <View style={s.wrapRow}><Chip label={t('myAgenda')} onPress={() => go({ n: 'myAgenda' })} /></View>
        <Text style={[s.label, sec]}>{t('findAgenda')}</Text>
        <View style={s.wrapRow}><Chip label={t('agendasType')} onPress={() => go({ n: 'agendas' })} /></View>
      </ScrollView>
    </View>
  );
}

/* ---------- Citas: lista ---------- */
export function Appointments({ t, appts, contacts, saveAppts, go }) {
  const [f, setF] = useState('upcoming');
  const now = Date.now();
  let list = [...appts];
  if (f === 'upcoming') list = list.filter((x) => !x.done && x.ts >= now);
  if (f === 'done') list = list.filter((x) => x.done);
  // Próximas: la más cercana primero. Todo y Hechas: de la más reciente a la más antigua.
  list.sort((x, y) => (f === 'upcoming' ? x.ts - y.ts : y.ts - x.ts));

  const toggle = async (ap) => {
    const done = !ap.done;
    await cancelIds(ap.notifIds);
    const ids = done ? [] : await scheduleAppt({ ts: ap.ts, subject: ap.subject, body: apptBody(ap, contacts), mode: ap.remMode, lead: ap.lead });
    saveAppts(appts.map((x) => (x.id === ap.id ? { ...x, done, notifIds: ids } : x)));
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('appts')} onBack={() => go({ n: 'agendaHome' })} />
      <View style={[s.searchWrap, { flexDirection: 'row', gap: 8 }]}>
        <Chip on={f === 'upcoming'} label={t('upcoming')} onPress={() => setF('upcoming')} />
        <Chip on={f === 'all'} label={t('filterAll')} onPress={() => setF('all')} />
        <Chip on={f === 'done'} label={t('doneF')} onPress={() => setF('done')} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        contentContainerStyle={s.pad}
        ListEmptyComponent={<Text style={s.muted}>{t('noAppts')}</Text>}
        renderItem={({ item: ap }) => {
          const p = pri(ap.priority);
          const names = namesOf(ap, contacts);
          return (
            <Pressable
              style={[s.card, { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderLeftWidth: 4, borderLeftColor: p.color }]}
              onPress={() => go({ n: 'apptForm', id: ap.id })}
            >
              <View style={{ flex: 1 }}>
                <Text style={[s.cardTitle, ap.done && s.doneText]} numberOfLines={2}>{ap.subject}</Text>
                <Text style={s.muted}>{new Date(ap.ts).toLocaleDateString()} · {hm(new Date(ap.ts))}{ap.remMode !== 'none' ? '  🔔' : ''}</Text>
                {!!names && <Text style={s.muted} numberOfLines={1}>{names}</Text>}
                <View style={s.badgeRow}><Pill color={p.color} text={`${t(p.label)} · ${t(p.action)}`} /></View>
              </View>
              <Pressable onPress={() => toggle(ap)} hitSlop={12} style={[s.checkBox, { marginRight: 0 }, ap.done && s.checkBoxOn]}>
                {ap.done && <Text style={s.checkMark}>✓</Text>}
              </Pressable>
            </Pressable>
          );
        }}
      />
      <View style={s.footer}><Btn label={`+ ${t('apptNew')}`} onPress={() => go({ n: 'apptForm' })} /></View>
    </View>
  );
}

/* ---------- Recordatorio a asistentes: correo, SMS y WhatsApp ---------- */
function ReminderSheet({ t, open, onClose, subject, text, recipients }) {
  const [view, setView] = useState('main');
  const enc = encodeURIComponent;
  const withMail = recipients.filter((c) => c.email);
  const withPhone = recipients.filter((c) => c.phone);
  const close = () => { setView('main'); onClose(); };
  const run = (url) => { close(); openUrl(url, () => Alert.alert(t('appError'))); };
  const none = () => Alert.alert(t('noRecipients'));

  const mail = () => (withMail.length
    ? run(`mailto:${withMail.map((c) => c.email).join(',')}?subject=${enc(subject)}&body=${enc(text)}`) : none());
  const sms = () => (withPhone.length
    ? run(`sms:${withPhone.map((c) => c.phone.replace(/[^\d+]/g, '')).join(',')}${Platform.OS === 'ios' ? '&' : '?'}body=${enc(text)}`) : none());
  const wa = (c) => run(`https://wa.me/${digitsOf(c.phone)}?text=${enc(text)}`);

  const Row = ({ label, sub, onPress }) => (
    <Pressable style={s.menuRow} onPress={onPress}>
      <Text style={s.menuLabel}>{label}</Text>
      {!!sub && <Text style={[s.muted, { marginLeft: 8, flex: 1 }]} numberOfLines={1}>{sub}</Text>}
    </Pressable>
  );

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.sheetBackdrop} onPress={close}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.sheetTitle}>{t('sendReminder')}</Text>
          <ScrollView style={{ maxHeight: 420 }}>
            {view === 'wa' ? (
              <>
                <Pressable style={s.menuRow} onPress={() => setView('main')}><Text style={s.link}>‹ WhatsApp</Text></Pressable>
                {withPhone.map((c) => <Row key={c.id} label={c.name} sub={c.phone} onPress={() => wa(c)} />)}
              </>
            ) : (
              <>
                <Row label={t('viaMail')} sub={`${withMail.length}/${recipients.length}`} onPress={mail} />
                <Row label="SMS" sub={`${withPhone.length}/${recipients.length}`} onPress={sms} />
                <Row label="WhatsApp" sub={`${withPhone.length}/${recipients.length}`} onPress={() => (withPhone.length ? setView('wa') : none())} />
              </>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ---------- Citas: formulario ---------- */
function DateTimeField({ label, value, mode, onChange }) {
  if (Platform.OS === 'ios') {
    return (
      <View style={[s.input, s.rowBetween, { paddingVertical: 8 }]}>
        <Text style={s.menuLabel}>{label}</Text>
        <DateTimePicker value={value} mode={mode} display="compact" onChange={(e, d) => d && onChange(d)} />
      </View>
    );
  }
  const open = () => DateTimePickerAndroid.open({
    value, mode, is24Hour: true,
    onChange: (e, d) => { if (e.type === 'set' && d) onChange(d); },
  });
  return (
    <Pressable style={[s.input, s.rowBetween]} onPress={open}>
      <Text style={s.menuLabel}>{label}</Text>
      <Text style={s.link}>{mode === 'date' ? value.toLocaleDateString() : hm(value)}</Text>
    </Pressable>
  );
}

const LEADS = [[0, 'atTime'], [10, 'min10'], [30, 'min30'], [60, 'hour1'], [1440, 'day1']];

export function ApptForm({ t, appts, contacts, id, from, prefill, saveAppts, go }) {
  const cur = appts.find((x) => x.id === id);
  const init = cur ? new Date(cur.ts) : prefill ? new Date(prefill.ts) : (() => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d; })();
  const [subject, setSubject] = useState(cur?.subject || prefill?.subject || '');
  const [date, setDate] = useState(init);
  const [time, setTime] = useState(init);
  const [priority, setPriority] = useState(cur?.priority || 'important');
  const [att, setAtt] = useState(cur?.attendees || []);
  const [prep, setPrep] = useState(cur?.prep || '');
  const [material, setMaterial] = useState(cur?.material || '');
  const [remMode, setRemMode] = useState(cur?.remMode || 'none');
  const [lead, setLead] = useState(cur?.lead ?? 10);
  const [remindOpen, setRemindOpen] = useState(false);
  const subjectRef = useRef(null);
  useFocusOnMount(subjectRef, !cur && !prefill);
  const back = () => go({ n: from === 'myAgenda' ? 'myAgenda' : 'appts' });
  const toggleAtt = (cid) => setAtt((x) => (x.includes(cid) ? x.filter((y) => y !== cid) : [...x, cid]));

  const sorted = [...contacts].sort(byName);
  const rowA = sorted.filter((_, i) => i % 2 === 0);
  const rowB = sorted.filter((_, i) => i % 2 === 1);
  const recipients = contacts.filter((c) => att.includes(c.id));

  const openReminder = () => {
    if (!subject.trim()) return Alert.alert(t('needSubject'));
    setRemindOpen(true);
  };

  const submit = async () => {
    if (!subject.trim()) return Alert.alert(t('needSubject'));
    const when = combine(date, time);
    const ts = when.getTime();
    const names = recipients.map((c) => c.name).join(', ');
    if (cur) await cancelIds(cur.notifIds);
    let ids = [];
    if (remMode !== 'none' && !cur?.done) {
      if (!notificationsAvailable()) Alert.alert(t('notifUnavail'));
      else if (await ensurePermission()) {
        ids = await scheduleAppt({ ts, subject: subject.trim(), body: `${hm(when)}${names ? ` · ${names}` : ''}`, mode: remMode, lead });
      } else Alert.alert(t('notifDenied'));
    }
    const data = { subject: subject.trim(), ts, priority, attendees: att, prep, material, remMode, lead, done: cur?.done || false, notifIds: ids };
    saveAppts(cur ? appts.map((x) => (x.id === id ? { ...x, ...data } : x)) : [...appts, { id: uid(), ...data }]);
    back();
  };

  const remove = () => Alert.alert(t('confirm'), undefined, [
    { text: t('cancel'), style: 'cancel' },
    { text: t('delete'), style: 'destructive', onPress: async () => { await cancelIds(cur.notifIds); saveAppts(appts.filter((x) => x.id !== id)); back(); } },
  ]);

  const chip = (c) => <Chip key={c.id} small on={att.includes(c.id)} label={c.name} onPress={() => toggleAtt(c.id)} />;

  return (
    <View style={{ flex: 1 }}>
      <Header title={cur ? t('apptEdit') : t('apptNew')} onBack={back} />
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>{t('subject')}</Text>
        <Field ref={subjectRef} value={subject} onChangeText={setSubject} />

        <DateTimeField label={t('date')} value={date} mode="date" onChange={setDate} />
        <DateTimeField label={t('time')} value={time} mode="time" onChange={setTime} />

        <Text style={s.label}>{t('priority')}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          {PRIORITIES.map((o) => (
            <Pressable key={o.k} onPress={() => setPriority(o.k)} style={[s.prioOpt, priority === o.k && { backgroundColor: o.color, borderColor: o.color }]}>
              <Text style={[s.prioTitle, priority === o.k && { color: '#fff' }]}>{t(o.label)}</Text>
              <Text style={[s.prioAction, priority === o.k && { color: '#fff' }]}>{t(o.action)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={s.label}>{t('attendees')}</Text>
        {contacts.length === 0 ? (
          <Text style={[s.muted, { marginBottom: 16 }]}>{t('noContacts')}</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} keyboardShouldPersistTaps="handled">
            <View>
              <View style={a.chipRow}>{rowA.map(chip)}</View>
              <View style={[a.chipRow, { marginTop: 8 }]}>{rowB.map(chip)}</View>
            </View>
          </ScrollView>
        )}

        <Text style={s.label}>{t('prepMaterial')}</Text>
        <Field placeholder={t('prep')} value={prep} onChangeText={(v) => setPrep(listInput(prep, v))} multiline style={a.area} />
        <ListHint t={t} text={prep} onChange={setPrep} />
        <Field placeholder={t('material')} value={material} onChangeText={(v) => setMaterial(listInput(material, v))} multiline style={a.area} />
        <ListHint t={t} text={material} onChange={setMaterial} />

        <Text style={s.label}>{t('reminder')}</Text>
        <View style={s.wrapRow}>
          <Chip on={remMode === 'none'} label={t('remNone')} onPress={() => setRemMode('none')} />
          <Chip on={remMode === 'alert'} label={t('remAlert')} onPress={() => setRemMode('alert')} />
          <Chip on={remMode === 'permanent'} label={t('remPermanent')} onPress={() => setRemMode('permanent')} />
        </View>
        {remMode !== 'none' && (
          <>
            <Text style={[s.label, { marginTop: 12 }]}>{t('remLead')}</Text>
            <View style={s.wrapRow}>
              {LEADS.map(([m, k]) => <Chip key={m} small on={lead === m} label={t(k)} onPress={() => setLead(m)} />)}
            </View>
            {remMode === 'permanent' && <Text style={[s.muted, { marginTop: 10 }]}>{t('remNote')}</Text>}
          </>
        )}

        <View style={{ height: 16 }} />
        <Btn label={t('save')} onPress={submit} />
        {att.length > 0 && <Btn kind="outline" label={t('sendReminder')} onPress={openReminder} />}
        {cur && <Btn kind="danger" label={t('delete')} onPress={remove} />}
      </ScrollView>

      <ReminderSheet
        t={t} open={remindOpen} onClose={() => setRemindOpen(false)} subject={t('serviceNotice')}
        text={meetingText(t, subject.trim(), combine(date, time), recipients.map((c) => c.name).join(', '))}
        recipients={recipients}
      />
    </View>
  );
}

/* ---------- Agendas tipo: grupos de perfiles → perfiles ---------- */
export function AgendaGroups({ t, lang, go }) {
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('agendasType')} onBack={() => go({ n: 'agendaHome' })} />
      <ScrollView contentContainerStyle={s.pad}>
        <Text style={s.h1}>{t('profiles')}</Text>
        <Text style={[s.muted, { marginBottom: 16 }]}>{t('agendasIntro')}</Text>
        {GROUPS.map((g, i) => (
          <Pressable key={g.id} style={[s.card, { backgroundColor: C.card, borderWidth: 1, borderColor: C.line }]} onPress={() => go({ n: 'profiles', gid: g.id })}>
            <Text style={a.emoji}>{g.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{i + 1}. {groupName(g, lang)}</Text>
              <Text style={s.muted}>{g.profiles.length}</Text>
            </View>
            <Text style={s.back}>›</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function ProfilesList({ t, lang, gid, agenda, go }) {
  const g = findGroup(gid) || GROUPS[0];
  return (
    <View style={{ flex: 1 }}>
      <Header title={`${g.emoji} ${groupName(g, lang)}`} onBack={() => go({ n: 'agendas' })} />
      <ScrollView contentContainerStyle={s.pad}>
        {g.profiles.map((p, i) => {
          const on = agenda?.tid === p.id;
          return (
            <Pressable key={p.id} style={[s.card, { backgroundColor: C.card, borderWidth: 1, borderColor: on ? C.accent : C.line }]} onPress={() => go({ n: 'agendaDetail', tid: p.id, gid: g.id })}>
              <View style={[s.dot, { backgroundColor: PALETTE[i % PALETTE.length] }]} />
              <Text style={[s.cardTitle, { flex: 1, marginBottom: 0 }]}>{profileName(p, lang)}</Text>
              {on && <Pill color={C.accent} text={t('active')} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/* ---------- Agenda tipo / propia: lectura y edición ---------- */
export function AgendaDetail({ t, lang, tid, gid, from, agenda, saveAgenda, go }) {
  const prof = findProfile(tid);
  const active = agenda?.tid === tid;
  const title = prof ? profileName(prof, lang) : (agenda?.title || tid);
  const fresh = () => (prof ? prof.blocks : []).map(([time], i) => ({ id: `b${i}`, time, text: blockText(prof, i, lang) }));
  const [editing, setEditing] = useState(from === 'myAgenda');
  const [role, setRole] = useState(active ? agenda.role : '');
  const [company, setCompany] = useState(active ? agenda.company : '');
  const [city, setCity] = useState(active ? agenda.city : '');
  const [items, setItems] = useState(active ? agenda.items : fresh());
  const setItem = (i, k, v) => setItems((x) => x.map((y, j) => (j === i ? { ...y, [k]: v } : y)));
  const move = (i, d) => setItems((x) => {
    const j = i + d;
    if (j < 0 || j >= x.length) return x;
    const c = [...x]; [c[i], c[j]] = [c[j], c[i]];
    return c;
  });
  const back = () => go(from === 'myAgenda' ? { n: 'myAgenda' } : { n: 'profiles', gid: gid || prof?.group });
  const meta = [role, company, city].filter(Boolean).join(' · ');

  // Se conserva el orden que el usuario dejó en los bloques.
  const persist = () => {
    const clean = items
      .filter((x) => x.time.trim() || x.text.trim())
      .map((x) => ({ ...x, time: x.time.trim() ? normTime(x.time) : '' }));
    saveAgenda({ tid, title, role: role.trim(), company: company.trim(), city: city.trim(), items: clean });
    Alert.alert(t('saved'));
    go({ n: 'myAgenda' });
  };
  const cancelEdit = () => {
    if (from === 'myAgenda') return back();
    setRole(active ? agenda.role : ''); setCompany(active ? agenda.company : ''); setCity(active ? agenda.city : '');
    setItems(active ? agenda.items : fresh());
    setEditing(false);
  };
  const reset = () => Alert.alert(t('resetTemplate'), t('resetMsg'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('reset'), style: 'destructive', onPress: () => setItems(fresh()) },
  ]);

  if (!editing) {
    return (
      <View style={{ flex: 1 }}>
        <Header title={title} onBack={back} />
        <ScrollView contentContainerStyle={s.pad}>
          {active && <View style={{ flexDirection: 'row', marginBottom: 12 }}><Pill color={C.accent} text={t('active')} /></View>}
          {!!meta && <Text style={[s.muted, { marginBottom: 12 }]}>{meta}</Text>}
          {items.map((it) => (
            <View key={it.id} style={a.rdRow}>
              <Text style={a.rdTime}>{it.time}</Text>
              <Text style={a.rdText}>{it.text}</Text>
            </View>
          ))}
          <View style={{ height: 16 }} />
          {!active && <Btn label={t('useAgenda')} onPress={persist} />}
          <Btn kind={active ? 'primary' : 'outline'} label={t('edit')} onPress={() => setEditing(true)} />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={title} onBack={back} />
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Field placeholder={t('fRole')} value={role} onChangeText={setRole} />
        <Field placeholder={t('company')} value={company} onChangeText={setCompany} />
        <Field placeholder={t('fCity')} value={city} onChangeText={setCity} />

        <Text style={[s.label, { marginTop: 8 }]}>{t('typicalDay')}</Text>
        {items.map((it, i) => (
          <View key={it.id} style={a.editRow}>
            <TextInput
              style={[s.input, a.timeInput]}
              value={it.time} onChangeText={(v) => setItem(i, 'time', v)}
              placeholder="00:00" placeholderTextColor={C.muted} keyboardType="numbers-and-punctuation" maxLength={5}
            />
            <TextInput
              style={[s.input, a.textInput]}
              value={it.text} onChangeText={(v) => setItem(i, 'text', v)}
              placeholder={t('activity')} placeholderTextColor={C.muted}
              multiline scrollEnabled={false} textAlignVertical="top"
            />
            <View style={a.moveCol}>
              <Pressable hitSlop={8} disabled={i === 0} onPress={() => move(i, -1)}><Text style={[a.moveBtn, i === 0 && a.moveOff]}>▲</Text></Pressable>
              <Pressable hitSlop={8} disabled={i === items.length - 1} onPress={() => move(i, 1)}><Text style={[a.moveBtn, i === items.length - 1 && a.moveOff]}>▼</Text></Pressable>
              <Pressable hitSlop={8} onPress={() => setItems((x) => x.filter((_, j) => j !== i))}><Text style={s.findBtn}>✕</Text></Pressable>
            </View>
          </View>
        ))}
        <Btn kind="outline" label={`+ ${t('addBlock')}`} onPress={() => setItems((x) => [...x, { id: uid(), time: '', text: '' }])} />

        <View style={{ height: 12 }} />
        <Btn label={t('save')} onPress={persist} />
        {!!prof && <Btn kind="muted" label={t('resetTemplate')} onPress={reset} />}
        <Btn kind="muted" label={t('cancel')} onPress={cancelEdit} />
      </ScrollView>
    </View>
  );
}

/* ---------- Mi agenda: día típico conectado con las citas ---------- */
export function MyAgenda({ t, lang, agenda, appts, go }) {
  const [day, setDay] = useState(startOfToday());
  if (!agenda) {
    return (
      <View style={{ flex: 1 }}>
        <Header title={t('myAgenda')} onBack={() => go({ n: 'agendaHome' })} />
        <ScrollView contentContainerStyle={s.pad}>
          <Text style={[s.muted, { marginBottom: 20 }]}>{t('noAgenda')}</Text>
          <Btn label={t('agendasType')} onPress={() => go({ n: 'agendas' })} />
        </ScrollView>
      </View>
    );
  }

  const shift = (n) => { const d = new Date(day); d.setDate(d.getDate() + n); setDay(d); };
  const next = new Date(day); next.setDate(next.getDate() + 1);
  const entries = agenda.items.map((it) => ({ kind: 'block', key: it.id, time: it.time ? normTime(it.time) : '', it }));
  appts
    .filter((x) => x.ts >= day.getTime() && x.ts < next.getTime())
    .sort((x, y) => x.ts - y.ts)
    .forEach((x) => {
      const time = hm(new Date(x.ts));
      const at = entries.findIndex((e) => e.kind === 'block' && e.time && e.time > time);
      const entry = { kind: 'appt', key: x.id, time, ap: x };
      if (at === -1) entries.push(entry); else entries.splice(at, 0, entry);
    });
  const meta = [agenda.role, agenda.company, agenda.city].filter(Boolean).join(' · ');
  const isToday = day.getTime() === startOfToday().getTime();

  const addAppt = (it) => {
    const [h, m] = normTime(it.time || '09:00').split(':').map(Number);
    const ts = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0).getTime();
    go({ n: 'apptForm', from: 'myAgenda', prefill: { ts, subject: it.text } });
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('myAgenda')} onBack={() => go({ n: 'agendaHome' })} />
      <ScrollView contentContainerStyle={s.pad}>
        <Text style={s.h1}>{agenda.title}</Text>
        {!!meta && <Text style={[s.muted, { marginBottom: 12 }]}>{meta}</Text>}

        <View style={a.dayNav}>
          <Pressable hitSlop={12} onPress={() => shift(-1)}><Text style={s.back}>‹</Text></Pressable>
          <Pressable onPress={() => setDay(startOfToday())}>
            <Text style={[s.cardTitle, { marginBottom: 0 }, isToday && { color: C.accent }]}>
              {day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </Pressable>
          <Pressable hitSlop={12} onPress={() => shift(1)}><Text style={s.back}>›</Text></Pressable>
        </View>

        {entries.map((e) => (e.kind === 'block' ? (
          <View key={e.key} style={a.tlRow}>
            <Text style={a.tlTime}>{e.time}</Text>
            <Text style={a.tlText}>{e.it.text}</Text>
            <Chip small label={`+ ${t('apptShort')}`} onPress={() => addAppt(e.it)} />
          </View>
        ) : (
          <Pressable key={e.key} style={[s.card, { backgroundColor: `${pri(e.ap.priority).color}1A`, borderLeftWidth: 4, borderLeftColor: pri(e.ap.priority).color }]} onPress={() => go({ n: 'apptForm', id: e.ap.id, from: 'myAgenda' })}>
            <Text style={a.tlTime}>{e.time}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[s.cardTitle, e.ap.done && s.doneText]} numberOfLines={2}>{e.ap.subject}</Text>
              <Text style={s.muted}>{t('apptShort')}{e.ap.remMode !== 'none' ? '  🔔' : ''}</Text>
            </View>
          </Pressable>
        )))}

        <View style={{ height: 12 }} />
        <Btn kind="outline" label={t('editAgenda')} onPress={() => go({ n: 'agendaDetail', tid: agenda.tid, from: 'myAgenda' })} />
        <Btn kind="muted" label={t('changeAgenda')} onPress={() => go({ n: 'agendas' })} />
      </ScrollView>
    </View>
  );
}

const a = StyleSheet.create({
  chipRow: { flexDirection: 'row', gap: 8 },
  emoji: { fontSize: 26, marginRight: 14 },
  area: { minHeight: 70, textAlignVertical: 'top' },
  hintBtn: { alignSelf: 'flex-start', marginTop: -4, marginBottom: 12, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(30,78,95,0.1)' },
  hintText: { color: C.accent, fontSize: 13, fontWeight: '600' },
  dayNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  tlRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  tlTime: { width: 44, fontWeight: '700', color: C.accent, fontSize: TIME_SIZE },
  rdRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rdTime: { width: 44, paddingTop: 7, fontWeight: '700', color: C.accent, fontSize: TIME_SIZE },
  rdText: { flex: 1, color: C.ink, fontSize: 16, lineHeight: 23 },
  editRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  timeInput: { width: 58, marginBottom: 0, textAlign: 'center', fontSize: TIME_SIZE, paddingHorizontal: 4 },
  textInput: { flex: 1, marginBottom: 0, minHeight: 46 },
  moveCol: { alignItems: 'center', gap: 8, paddingTop: 2 },
  moveBtn: { color: C.accent, fontSize: 16, fontWeight: '700' },
  moveOff: { opacity: 0.25 },
  tlText: { flex: 1, color: C.ink, fontSize: 15, marginRight: 8 },
});
