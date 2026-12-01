import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, FlatList, ScrollView, Modal, Image, Keyboard,
  Alert, BackHandler, KeyboardAvoidingView, Linking, Share, Platform, TextInput,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { C, PALETTE, PRIORITIES } from './src/theme';
import { I18N, LANGS } from './src/i18n';
import { loadAll, save } from './src/storage';
import { registerUser, sendSession, sendNotesCount, fetchBanner, reportBanner, setApiToken } from './src/api';
import { configureNotifications } from './src/notify';
import {
  s, uid, tint, pri, byName, fold, matchNote, findAll, digitsOf, sortNotes, highlight, openUrl, useFocusOnMount,
  Header, Btn, Field, Chip, Stars, Pill, NoteCard,
} from './src/ui';
import { AgendaHome, Appointments, ApptForm, AgendaGroups, ProfilesList, AgendaDetail, MyAgenda } from './src/screens/Agenda';
import { Archive, ArchiveFolder } from './src/screens/Archive';

/* ---------- Pantallas ---------- */
function Register({ t, onDone }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const go = () => {
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) return Alert.alert(t('needNameEmail'));
    onDone(name.trim(), email.trim().toLowerCase(), password);
  };
  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Image source={require('./assets/icon.png')} style={{ width: 64, height: 64, borderRadius: 16, marginTop: 32 }} />
      <Text style={[s.brand, { marginTop: 14 }]}>ofi-note</Text>
      <Text style={s.h1}>{t('welcome')}</Text>
      <Text style={s.muted}>{t('welcomeSub')}</Text>
      <View style={{ height: 24 }} />
      <Field placeholder={t('name')} value={name} onChangeText={setName} />
      <Field placeholder={t('email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Field placeholder={t('passwordOpt')} value={password} onChangeText={setPassword} secureTextEntry />
      <Btn label={t('enter')} onPress={go} />
    </ScrollView>
  );
}

function Home({ t, go }) {
  return (
    <View style={s.homeWrap}>
      <Pressable
        onPress={() => go({ n: 'topics' })}
        accessibilityRole="button" accessibilityLabel="ofi-note"
        style={({ pressed }) => [s.homeLogoBtn, pressed && { transform: [{ scale: 0.96 }], opacity: 0.9 }]}
      >
        <Image source={require('./assets/icon.png')} style={s.homeLogo} />
      </Pressable>
      <Text style={s.homeName}>ofi-note</Text>
      <Text style={s.homeHint}>{t('tapToEnter')}</Text>
    </View>
  );
}

const seenBanners = new Set(); // la impresión se cuenta una vez por sesión

function BannerAd({ t, lang }) {
  const [b, setB] = useState(null);
  useEffect(() => {
    let on = true;
    fetchBanner(lang).then((x) => {
      if (!on || !x) return;
      setB(x);
      if (!seenBanners.has(x.id)) { seenBanners.add(x.id); reportBanner(x.id, 'impression', lang); }
    });
    return () => { on = false; };
  }, [lang]);
  if (!b) return null;
  return (
    <Pressable style={s.banner} onPress={() => { reportBanner(b.id, 'click', lang); if (b.link) openUrl(b.link); }}>
      {b.local || b.image ? <Image source={b.local || { uri: b.image }} style={s.bannerImg} resizeMode="cover" /> : <Text style={s.bannerText}>{b.title}</Text>}
      <Text style={s.bannerTag}>{t('sponsored')}</Text>
    </Pressable>
  );
}

function Topics({ t, lang, topics, notes, go }) {
  const [q, setQ] = useState('');
  const searching = q.trim().length > 0;
  const results = searching ? sortNotes(notes.filter((n) => matchNote(n, q)), 'date', false) : [];
  const count = (id, k) => notes.filter((n) => n.topicId === id && !n.done && (n.priority || 'important') === k).length;
  return (
    <View style={{ flex: 1 }}>
      <Header title={`${t('notebook')} · ${t('topics')}`} right={<Pressable onPress={() => go({ n: 'settings' })}><Text style={s.link}>{t('settings')}</Text></Pressable>} />
      <View style={s.searchWrap}>
        <Field placeholder={t('searchAll')} value={q} onChangeText={setQ} returnKeyType="search" style={{ marginBottom: 0 }} />
      </View>
      {searching ? (
        <FlatList
          data={results}
          keyExtractor={(x) => x.id}
          contentContainerStyle={s.pad}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={s.muted}>{t('noResults')}</Text>}
          renderItem={({ item }) => {
            const topic = topics.find((x) => x.id === item.topicId);
            return topic ? <NoteCard t={t} note={item} topic={topic} showTopic onPress={() => go({ n: 'noteForm', topicId: topic.id, id: item.id })} /> : null;
          }}
        />
      ) : (
        <FlatList
          data={topics}
          keyExtractor={(x) => x.id}
          contentContainerStyle={s.pad}
          ListEmptyComponent={<Text style={s.muted}>{t('noTopics')}</Text>}
          renderItem={({ item }) => {
            const badges = ['urgent', 'important'].map((k) => [k, count(item.id, k)]).filter(([, n]) => n > 0);
            return (
              <Pressable style={[s.card, { backgroundColor: tint(item.color) }]} onPress={() => go({ n: 'notes', topicId: item.id })}>
                <View style={[s.dot, { backgroundColor: item.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{item.name}</Text>
                  <Text style={s.muted}>{notes.filter((x) => x.topicId === item.id).length} {t('notes').toLowerCase()}</Text>
                  {badges.length > 0 && (
                    <View style={s.badgeRow}>
                      {badges.map(([k, n]) => <Pill key={k} color={pri(k).color} text={`${t(k)} · ${n}`} />)}
                    </View>
                  )}
                </View>
                <Pressable hitSlop={10} onPress={() => go({ n: 'topicForm', id: item.id })}><Text style={s.link}>{t('edit')}</Text></Pressable>
              </Pressable>
            );
          }}
        />
      )}
      <BannerAd t={t} lang={lang} />
      <View style={s.footer}><Btn label={`+ ${t('newTopic')}`} onPress={() => go({ n: 'topicForm' })} /></View>
    </View>
  );
}

function TopicForm({ t, topics, notes, folders, id, saveTopics, saveNotes, saveFolders, go }) {
  const cur = topics.find((x) => x.id === id);
  const [name, setName] = useState(cur ? cur.name : '');
  const nameRef = useRef(null);
  useFocusOnMount(nameRef, !cur);
  const submit = () => {
    if (!name.trim()) return Alert.alert(t('required'));
    if (cur) saveTopics(topics.map((x) => (x.id === id ? { ...x, name: name.trim() } : x)));
    else {
      const color = PALETTE.find((c) => !topics.some((x) => x.color === c)) || PALETTE[topics.length % PALETTE.length];
      saveTopics([...topics, { id: uid(), name: name.trim(), color }]);
    }
    go({ n: 'topics' });
  };
  const remove = () => {
    if (notes.some((x) => x.topicId === id && x.locked)) return Alert.alert(t('topicHasLocked'));
    Alert.alert(t('confirm'), t('deleteTopicMsg'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => {
        saveNotes(notes.filter((x) => x.topicId !== id));
        saveFolders(folders.filter((f) => f.topicId !== id));
        saveTopics(topics.filter((x) => x.id !== id));
        go({ n: 'topics' });
      } },
    ]);
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title={cur ? t('editTopic') : t('newTopic')} onBack={() => go({ n: 'topics' })} />
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Field ref={nameRef} placeholder={t('topicName')} value={name} onChangeText={setName} />
        <Btn label={t('save')} onPress={submit} />
        {cur && <Btn kind="danger" label={t('delete')} onPress={remove} />}
      </ScrollView>
    </View>
  );
}

const SORTS = [['date', 'sortDate'], ['title', 'sortTitle'], ['priority', 'sortPriority']];

function Notes({ t, topic, notes, sortDefault, go }) {
  const [q, setQ] = useState('');
  const [by, setBy] = useState(sortDefault);
  const [asc, setAsc] = useState(sortDefault !== 'date');
  const pick = (k) => { if (k === by) setAsc(!asc); else { setBy(k); setAsc(k !== 'date'); } };
  const mine = notes.filter((x) => x.topicId === topic.id);
  const list = sortNotes(q.trim() ? mine.filter((n) => matchNote(n, q)) : mine, by, asc);
  return (
    <View style={{ flex: 1 }}>
      <Header title={topic.name} onBack={() => go({ n: 'topics' })} right={<View style={[s.dot, { backgroundColor: topic.color, marginRight: 0 }]} />} />
      <View style={s.searchWrap}>
        <Field placeholder={t('search')} value={q} onChangeText={setQ} style={{ marginBottom: 10 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SORTS.map(([k, label]) => (
            <Chip key={k} on={by === k} onPress={() => pick(k)} label={`${t(label)}${by === k ? (asc ? ' ↑' : ' ↓') : ''}`} />
          ))}
        </View>
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        contentContainerStyle={s.pad}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={s.muted}>{mine.length ? t('noResults') : t('noNotes')}</Text>}
        renderItem={({ item }) => (
          <NoteCard t={t} note={item} topic={topic} onPress={() => go({ n: 'noteForm', topicId: topic.id, id: item.id })} />
        )}
      />
      <View style={s.footer}><Btn label={`+ ${t('newNote')}`} onPress={() => go({ n: 'noteForm', topicId: topic.id })} /></View>
    </View>
  );
}

/* ---------- Enviar nota: correo, contactos, directorio y redes ---------- */
function SendSheet({ t, open, setOpen, subject, text, directory }) {
  const [view, setView] = useState('main'); // main | directory | channel
  const [target, setTarget] = useState(null);
  const enc = encodeURIComponent;

  const finish = () => { setOpen(false); setView('main'); setTarget(null); };
  const launch = async (url, fallback) => {
    finish();
    try { await Linking.openURL(url); } catch {
      if (fallback) { try { await Linking.openURL(fallback); return; } catch {} }
      Alert.alert(t('appError'));
    }
  };

  const mailTo = (addr) => launch(`mailto:${addr || ''}?subject=${enc(subject)}&body=${enc(text)}`);
  const smsTo = (num) => launch(`sms:${num || ''}${Platform.OS === 'ios' ? '&' : '?'}body=${enc(text)}`);
  const waTo = (num) => launch(`https://wa.me/${digitsOf(num)}?text=${enc(text)}`);
  const telegram = () => launch(`tg://msg?text=${enc(text)}`, `https://t.me/share/url?url=%20&text=${enc(text)}`);
  const xNet = () => launch(`https://twitter.com/intent/tweet?text=${enc(text.slice(0, 270))}`);
  const more = () => { finish(); Share.share({ message: text, title: subject }).catch(() => {}); };

  const pickPhoneContact = async () => {
    setOpen(false);
    await new Promise((r) => setTimeout(r, 350)); // deja cerrar el modal antes del selector nativo
    try {
      const Contacts = require('expo-contacts/legacy');
      const c = await Contacts.presentContactPickerAsync();
      if (c) {
        setTarget({ name: c.name || '', phone: c.phoneNumbers?.[0]?.number, email: c.emails?.[0]?.email });
        setView('channel');
        setOpen(true);
      }
    } catch { Alert.alert(t('appError')); }
  };

  const Row = ({ label, sub, onPress }) => (
    <Pressable style={s.menuRow} onPress={onPress}>
      <Text style={s.menuLabel}>{label}</Text>
      {!!sub && <Text style={[s.muted, { marginLeft: 8, flex: 1 }]} numberOfLines={1}>{sub}</Text>}
    </Pressable>
  );

  let body;
  if (view === 'directory') {
    body = (
      <>
        <Pressable onPress={() => setView('main')} style={s.menuRow}><Text style={s.link}>‹ {t('viaDirectory')}</Text></Pressable>
        {directory.length === 0 && <Text style={[s.muted, { padding: 16 }]}>{t('dirEmpty')}</Text>}
        {[...directory].sort(byName).map((c) => (
          <Row key={c.id} label={c.name} sub={c.role} onPress={() => { setTarget(c); setView('channel'); }} />
        ))}
      </>
    );
  } else if (view === 'channel' && target) {
    const has = target.phone || target.email;
    body = (
      <>
        <Pressable onPress={() => setView('main')} style={s.menuRow}><Text style={s.link}>‹ {target.name}</Text></Pressable>
        {!has && <Text style={[s.muted, { padding: 16 }]}>{t('noSendData')}</Text>}
        {!!target.phone && <Row label="WhatsApp" sub={target.phone} onPress={() => waTo(target.phone)} />}
        {!!target.phone && <Row label="SMS" sub={target.phone} onPress={() => smsTo(target.phone)} />}
        {!!target.email && <Row label={t('viaMail')} sub={target.email} onPress={() => mailTo(target.email)} />}
      </>
    );
  } else {
    body = (
      <>
        <Row label={t('viaMail')} onPress={() => mailTo('')} />
        <Row label={t('viaContacts')} onPress={pickPhoneContact} />
        <Row label={t('viaDirectory')} onPress={() => setView('directory')} />
        <Text style={s.sheetSection}>{t('social')}</Text>
        <Row label="WhatsApp" onPress={() => waTo('')} />
        <Row label="Telegram" onPress={telegram} />
        <Row label="X" onPress={xNet} />
        <Row label={t('moreApps')} onPress={more} />
      </>
    );
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={finish}>
      <Pressable style={s.sheetBackdrop} onPress={finish}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.sheetTitle}>{t('sendTitle')}</Text>
          <ScrollView style={{ maxHeight: 420 }}>{body}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function NoteForm({ t, topic, notes, id, saveNotes, ensureFolder, fontSize, changeFont, directory, go }) {
  const cur = notes.find((x) => x.id === id);
  const [title, setTitle] = useState(cur ? cur.title : '');
  const [body, setBody] = useState(cur ? cur.body : '');
  const [priority, setPriority] = useState(cur?.priority || 'important');
  const [done, setDone] = useState(!!cur?.done);
  const [lockedNew, setLockedNew] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [fq, setFq] = useState('');

  const locked = cur ? !!cur.locked : lockedNew;
  const matches = findAll(body, fq);
  const lineHeight = Math.round(fontSize * 1.45);
  const back = () => go({ n: 'notes', topicId: topic.id });
  const p = pri(priority);
  const sendText = `${title}\n${topic.name} · ${t(p.label)} · ${t(p.action)}\n\n${body}`.trim();

  const toggleLock = () => {
    if (cur) saveNotes(notes.map((x) => (x.id === id ? { ...x, locked: !x.locked } : x)));
    else setLockedNew((v) => !v);
  };

  const submit = () => {
    if (!title.trim() && !body.trim()) return back();
    const now = Date.now();
    if (cur) saveNotes(notes.map((x) => (x.id === id ? { ...x, title: title.trim(), body, priority, done, updatedAt: now } : x)));
    else saveNotes([...notes, { id: uid(), topicId: topic.id, title: title.trim(), body, priority, done, locked: lockedNew, createdAt: now, updatedAt: now }]);
    back();
  };

  const archive = () => {
    if (!cur && !title.trim() && !body.trim()) return back();
    ensureFolder(topic.id); // la carpeta del tema se crea la primera vez que se archiva una nota
    const now = Date.now();
    if (cur) saveNotes(notes.map((x) => (x.id === id ? { ...x, title: title.trim(), body, priority, done, archived: true, archivedAt: now, updatedAt: now } : x)));
    else saveNotes([...notes, { id: uid(), topicId: topic.id, title: title.trim(), body, priority, done, locked: lockedNew, archived: true, archivedAt: now, createdAt: now, updatedAt: now }]);
    back();
  };

  const remove = () => {
    if (locked) return Alert.alert(t('lockedMsg'));
    Alert.alert(t('confirm'), t('deleteNoteMsg'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => { saveNotes(notes.filter((x) => x.id !== id)); back(); } },
    ]);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header
        title={cur ? t('editNote') : t('newNote')}
        onBack={back}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {locked && <Text style={[s.lockIcon, { marginRight: 10 }]}>🔒</Text>}
            <View style={[s.dot, { backgroundColor: topic.color, marginRight: 12 }]} />
            <Pressable onPress={() => setMenu(true)} hitSlop={14}><Text style={s.menuBtn}>⋯</Text></Pressable>
          </View>
        }
      />

      {findOpen && (
        <View style={s.findBar}>
          <TextInput
            style={s.findInput} placeholder={t('findPlaceholder')} placeholderTextColor={C.muted}
            value={fq} onChangeText={setFq} autoFocus returnKeyType="search"
          />
          <Text style={s.findCount}>{fq ? matches.length : ''}</Text>
          <Pressable hitSlop={10} onPress={() => { setFindOpen(false); setFq(''); }}><Text style={s.findBtn}>✕</Text></Pressable>
        </View>
      )}

      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>{t('priority')}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          {PRIORITIES.map((o) => (
            <Pressable key={o.k} onPress={() => setPriority(o.k)} style={[s.prioOpt, priority === o.k && { backgroundColor: o.color, borderColor: o.color }]}>
              <Text style={[s.prioTitle, priority === o.k && { color: '#fff' }]}>{t(o.label)}</Text>
              <Text style={[s.prioAction, priority === o.k && { color: '#fff' }]}>{t(o.action)}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={s.checkRow} onPress={() => setDone(!done)}>
          <View style={[s.checkBox, done && s.checkBoxOn]}>{done && <Text style={s.checkMark}>✓</Text>}</View>
          <Text style={s.menuLabel}>{t('markDone')}</Text>
        </Pressable>

        <View style={[s.noteBox, { backgroundColor: tint(topic.color) }]}>
          <Field placeholder={t('title')} value={title} onChangeText={setTitle} style={[s.noteTitle, { fontSize: fontSize + 4 }]} />
          {findOpen ? (
            <Text selectable style={[s.noteBody, { fontSize, lineHeight }]}>{highlight(body, matches, fq.length)}</Text>
          ) : (
            <TextInput
              placeholder={t('text')} placeholderTextColor={C.muted}
              value={body} onChangeText={setBody} multiline textAlignVertical="top"
              style={[s.noteBody, { fontSize, lineHeight }]}
            />
          )}
        </View>
        <Btn label={t('save')} onPress={submit} />
        <Btn kind="outline" label={t('archiveBtn')} onPress={archive} />
        {cur && <Btn kind={locked ? 'muted' : 'danger'} label={locked ? `🔒 ${t('lockedDelete')}` : t('delete')} onPress={remove} />}
      </ScrollView>

      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={s.backdrop} onPress={() => setMenu(false)}>
          <Pressable style={s.menu} onPress={() => {}}>
            <Pressable style={s.menuRow} onPress={() => { setMenu(false); setFindOpen(true); }}>
              <Text style={s.menuLabel}>{t('menuFind')}</Text>
            </Pressable>
            <View style={s.menuRow}>
              <Text style={[s.menuLabel, { flex: 1 }]}>{t('menuSize')}</Text>
              <Pressable hitSlop={8} onPress={() => changeFont(Math.max(12, fontSize - 2))} style={s.sizeBtn}><Text style={s.sizeBtnText}>A−</Text></Pressable>
              <Text style={s.sizeVal}>{fontSize}</Text>
              <Pressable hitSlop={8} onPress={() => changeFont(Math.min(30, fontSize + 2))} style={s.sizeBtn}><Text style={s.sizeBtnText}>A+</Text></Pressable>
            </View>
            <Pressable style={s.menuRow} onPress={() => { setMenu(false); setSendOpen(true); }}>
              <Text style={s.menuLabel}>{t('menuMail')}</Text>
            </Pressable>
            <Pressable style={s.menuRow} onPress={() => { toggleLock(); setMenu(false); }}>
              <Text style={s.menuLabel}>{locked ? t('unlock') : t('lock')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <SendSheet t={t} open={sendOpen} setOpen={setSendOpen} subject={title || topic.name} text={sendText} directory={directory} />
    </KeyboardAvoidingView>
  );
}

/* ---------- Directorio ---------- */
const DIR_FIELDS = [['all', 'filterAll'], ['name', 'fName'], ['role', 'fRole'], ['city', 'fCity']];

function Directory({ t, contacts, go }) {
  const [field, setField] = useState('all');
  const [q, setQ] = useState('');
  const query = q.trim();
  const fail = () => Alert.alert(t('appError'));
  const hint = field === 'all' ? t('searchDir') : `${t(DIR_FIELDS.find(([k]) => k === field)[1])}…`;

  const list = contacts.filter((c) => {
    if (!query) return true;
    const txt = (v) => fold(v).includes(fold(query));
    if (field === 'all') {
      const qd = digitsOf(query);
      return txt(`${c.name} ${c.role} ${c.city} ${c.phone}`) || (qd.length > 0 && digitsOf(c.phone).includes(qd));
    }
    return txt(c[field]);
  }).sort(byName);

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('directory')} onBack={() => go({ n: 'settings' })} />
      <View style={s.searchWrap}>
        <Field placeholder={hint} value={q} onChangeText={setQ} style={{ marginBottom: 10 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {DIR_FIELDS.map(([k, label]) => <Chip key={k} on={field === k} label={t(label)} onPress={() => setField(k)} />)}
        </ScrollView>
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        contentContainerStyle={s.pad}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={s.muted}>{contacts.length ? t('noResults') : t('dirEmpty')}</Text>}
        renderItem={({ item }) => {
          const phone = (item.phone || '').replace(/[^\d+]/g, '');
          return (
            <Pressable style={[s.card, { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, flexDirection: 'column', alignItems: 'stretch' }]} onPress={() => go({ n: 'contactForm', id: item.id })}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{item.name}</Text>
                  {!!(item.role || item.city) && <Text style={s.muted}>{[item.role, item.city].filter(Boolean).join(' · ')}</Text>}
                  {!!item.phone && <Text style={s.muted}>{item.phone}</Text>}
                </View>
                {item.rating > 0 && <Stars value={item.rating} size={14} />}
              </View>
              {(!!phone || !!item.email) && (
                <View style={s.actionRow}>
                  {!!phone && <Chip small label={t('callBtn')} onPress={() => openUrl(`tel:${phone}`, fail)} />}
                  {!!phone && <Chip small label="WhatsApp" onPress={() => openUrl(`https://wa.me/${digitsOf(item.phone)}`, fail)} />}
                  {!!item.email && <Chip small label={t('viaMail')} onPress={() => openUrl(`mailto:${item.email}`, fail)} />}
                </View>
              )}
            </Pressable>
          );
        }}
      />
      <View style={s.footer}><Btn label={`+ ${t('dirNew')}`} onPress={() => go({ n: 'contactForm' })} /></View>
    </View>
  );
}

function ContactForm({ t, contacts, id, saveContacts, go }) {
  const cur = contacts.find((x) => x.id === id);
  const nameRef = useRef(null);
  useFocusOnMount(nameRef, !cur);
  const [f, setF] = useState({ name: cur?.name || '', role: cur?.role || '', city: cur?.city || '', phone: cur?.phone || '', email: cur?.email || '', rating: cur?.rating || 0 });
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const back = () => go({ n: 'directory' });
  const submit = () => {
    if (!f.name.trim()) return Alert.alert(t('required'));
    const data = { ...f, name: f.name.trim(), role: f.role.trim(), city: f.city.trim(), phone: f.phone.trim(), email: f.email.trim() };
    saveContacts(cur ? contacts.map((x) => (x.id === id ? { ...x, ...data } : x)) : [...contacts, { id: uid(), ...data }]);
    back();
  };
  const remove = () => Alert.alert(t('confirm'), t('deleteContactMsg'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('delete'), style: 'destructive', onPress: () => { saveContacts(contacts.filter((x) => x.id !== id)); back(); } },
  ]);
  return (
    <View style={{ flex: 1 }}>
      <Header title={cur ? t('dirEdit') : t('dirNew')} onBack={back} />
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Field ref={nameRef} placeholder={t('fName')} value={f.name} onChangeText={set('name')} />
        <Field placeholder={t('fRole')} value={f.role} onChangeText={set('role')} />
        <Field placeholder={t('fCity')} value={f.city} onChangeText={set('city')} />
        <Field placeholder={t('fPhone')} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
        <Field placeholder={t('fEmail')} value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        <Text style={s.label}>{t('fRating')}</Text>
        <View style={{ marginBottom: 20 }}><Stars value={f.rating} onChange={set('rating')} size={32} /></View>
        <Btn label={t('save')} onPress={submit} />
        {cur && <Btn kind="danger" label={t('delete')} onPress={remove} />}
      </ScrollView>
    </View>
  );
}

/* ---------- Ajustes ---------- */
const BUILD = '2026-11-30-a'; // versión: sirve para comprobar que la app muestra el código más reciente

function Settings({ t, lang, user, changeLang, saveAccount, sortDefault, changeSortDefault, go }) {
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const submit = async () => {
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) return Alert.alert(t('needNameEmail'));
    await saveAccount(name.trim(), email.trim().toLowerCase());
    Alert.alert(t('saved'));
  };
  const section = { marginTop: 28 };
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('settings')} onBack={() => go({ n: 'topics' })} />
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>{t('language')}</Text>
        <View style={s.wrapRow}>
          {LANGS.map(([k, l]) => <Chip key={k} on={lang === k} label={l} onPress={() => changeLang(k)} />)}
        </View>

        <Text style={[s.label, section]}>{t('orderStart')}</Text>
        <View style={s.wrapRow}>
          <Chip on={sortDefault === 'priority'} label={t('sortPriority')} onPress={() => changeSortDefault('priority')} />
          <Chip on={sortDefault === 'date'} label={t('sortDate')} onPress={() => changeSortDefault('date')} />
        </View>

        <Text style={[s.label, section]}>{t('directory')}</Text>
        <View style={s.wrapRow}><Chip label={t('directory')} onPress={() => go({ n: 'directory' })} /></View>

        <Text style={[s.label, section]}>{t('agenda')}</Text>
        <View style={s.wrapRow}><Chip label={t('agenda')} onPress={() => go({ n: 'agendaHome' })} /></View>

        <Text style={[s.label, section]}>{t('archive')}</Text>
        <View style={s.wrapRow}><Chip label={t('archive')} onPress={() => go({ n: 'archive' })} /></View>

        <Text style={[s.label, section]}>{t('account')}</Text>
        <Field placeholder={t('name')} value={name} onChangeText={setName} />
        <Field placeholder={t('email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Btn label={t('save')} onPress={submit} />
        <Text style={[s.muted, { marginTop: 24, textAlign: 'center' }]}>ofi-note · build {BUILD}</Text>
      </ScrollView>
    </View>
  );
}

/* ---------- App ---------- */
const BACK = {
  topics: () => ({ n: 'home' }),
  contactForm: () => ({ n: 'directory' }), directory: () => ({ n: 'settings' }),
  agendaHome: () => ({ n: 'settings' }), archive: () => ({ n: 'settings' }),
  archiveFolder: () => ({ n: 'archive' }),
  appts: () => ({ n: 'agendaHome' }), myAgenda: () => ({ n: 'agendaHome' }), agendas: () => ({ n: 'agendaHome' }),
  profiles: () => ({ n: 'agendas' }),
  apptForm: (r) => ({ n: r.from === 'myAgenda' ? 'myAgenda' : 'appts' }),
  agendaDetail: (r) => (r.from === 'myAgenda' ? { n: 'myAgenda' } : { n: 'profiles', gid: r.gid }),
  noteForm: (r) => ({ n: 'notes', topicId: r.topicId }),
};

export default function App() {
  const [ready, setReady] = useState(false);
  const [lang, setLang] = useState('es');
  const [user, setUser] = useState(null);
  const [topics, setTopics] = useState([]);
  const [notes, setNotes] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [appts, setAppts] = useState([]);
  const [agenda, setAgenda] = useState(null);
  const [folders, setFolders] = useState([]);
  const [fontSize, setFontSize] = useState(16);
  const [sortDefault, setSortDefault] = useState('date');
  const [route, setRoute] = useState({ n: 'home' });
  useEffect(() => { setApiToken(user?.token || null); }, [user]);
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;

  useEffect(() => {
    configureNotifications();
    (async () => {
      const d = await loadAll();
      setLang(d.lang); setUser(d.user); setTopics(d.topics); setNotes(d.notes);
      setContacts(d.contacts); setAppts(d.appts); setAgenda(d.agenda); setFolders(d.folders);
      setFontSize(d.fontSize); setSortDefault(d.sortDefault); setReady(true);
      if (d.user?.token) sendSession(d.user.token, { language: d.lang });
    })();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.n === 'home' || !user) return false;
      Keyboard.dismiss();
      setRoute((BACK[route.n] || (() => ({ n: 'topics' })))(route));
      return true;
    });
    return () => sub.remove();
  }, [route, user]);

  const saveTopics = (v) => { setTopics(v); save('topics', v); };
  const saveFolders = (v) => { setFolders(v); save('folders', v); };
  const ensureFolder = (topicId) => {
    if (folders.some((f) => f.topicId === topicId)) return;
    saveFolders([...folders, { topicId, createdAt: Date.now() }]);
  };
  const saveNotes = (v) => {
    setNotes(v); save('notes', v);
    if (user?.token) {
      const archived = v.filter((n) => n.archived);
      const folderIds = new Set([...folders.map((f) => f.topicId), ...archived.map((n) => n.topicId)]);
      sendNotesCount(user.token, { notes_count: v.length, archived_count: archived.length, folders_count: folderIds.size });
    }
  };
  const saveContacts = (v) => { setContacts(v); save('contacts', v); };
  const saveAppts = (v) => { setAppts(v); save('appts', v); };
  const saveAgenda = (v) => { setAgenda(v); save('agenda', v); };
  const changeLang = (l) => { setLang(l); save('lang', l); };
  const changeFont = (v) => { setFontSize(v); save('fontSize', v); };
  const changeSortDefault = (v) => { setSortDefault(v); save('sortDefault', v); };

  const register = async (name, email, password) => {
    const res = await registerUser({ name, email, password: password || null, language: lang });
    const u = { name, email, token: res?.token || null };
    setUser(u); save('user', u);
    if (u.token) sendSession(u.token, { language: lang });
  };

  const saveAccount = async (name, email) => {
    const res = await registerUser({ name, email, password: null, language: lang });
    const u = { name, email, token: res?.token || (email === user?.email ? user?.token : null) || null };
    setUser(u); save('user', u);
  };

  if (!ready) return null;
  const topic = topics.find((x) => x.id === route.topicId);
  const active = notes.filter((n) => !n.archived); // las archivadas solo se ven en Archivo
  const go = (r) => { Keyboard.dismiss(); setRoute(r); };
  let screen;
  if (!user) screen = <Register t={t} onDone={register} />;
  else if (route.n === 'topicForm') screen = <TopicForm t={t} topics={topics} notes={notes} folders={folders} id={route.id} saveTopics={saveTopics} saveNotes={saveNotes} saveFolders={saveFolders} go={go} />;
  else if (route.n === 'notes' && topic) screen = <Notes t={t} topic={topic} notes={active} sortDefault={sortDefault} go={go} />;
  else if (route.n === 'noteForm' && topic) screen = <NoteForm key={route.id || 'new'} t={t} topic={topic} notes={notes} id={route.id} saveNotes={saveNotes} ensureFolder={ensureFolder} fontSize={fontSize} changeFont={changeFont} directory={contacts} go={go} />;
  else if (route.n === 'directory') screen = <Directory t={t} contacts={contacts} go={go} />;
  else if (route.n === 'contactForm') screen = <ContactForm t={t} contacts={contacts} id={route.id} saveContacts={saveContacts} go={go} />;
  else if (route.n === 'agendaHome') screen = <AgendaHome t={t} go={go} />;
  else if (route.n === 'appts') screen = <Appointments t={t} appts={appts} contacts={contacts} saveAppts={saveAppts} go={go} />;
  else if (route.n === 'apptForm') screen = <ApptForm key={`${route.id || 'new'}-${route.prefill?.ts || ''}`} t={t} appts={appts} contacts={contacts} id={route.id} from={route.from} prefill={route.prefill} saveAppts={saveAppts} go={go} />;
  else if (route.n === 'myAgenda') screen = <MyAgenda t={t} lang={lang} agenda={agenda} appts={appts} go={go} />;
  else if (route.n === 'agendas') screen = <AgendaGroups t={t} lang={lang} go={go} />;
  else if (route.n === 'profiles') screen = <ProfilesList t={t} lang={lang} gid={route.gid} agenda={agenda} go={go} />;
  else if (route.n === 'agendaDetail') screen = <AgendaDetail key={route.tid} t={t} lang={lang} tid={route.tid} gid={route.gid} from={route.from} agenda={agenda} saveAgenda={saveAgenda} go={go} />;
  else if (route.n === 'archive') screen = <Archive t={t} notes={notes} topics={topics} folders={folders} saveNotes={saveNotes} go={go} />;
  else if (route.n === 'archiveFolder') screen = <ArchiveFolder t={t} notes={notes} topics={topics} tid={route.tid} saveNotes={saveNotes} go={go} />;
  else if (route.n === 'settings') screen = <Settings t={t} lang={lang} user={user} changeLang={changeLang} saveAccount={saveAccount} sortDefault={sortDefault} changeSortDefault={changeSortDefault} go={go} />;
  else if (route.n === 'home') screen = <Home t={t} go={go} />;
  else screen = <Topics t={t} lang={lang} topics={topics} notes={active} go={go} />;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <StatusBar style="dark" />
        {screen}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
