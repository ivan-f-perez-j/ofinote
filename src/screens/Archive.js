import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, FlatList, Alert } from 'react-native';
import { C, PRIORITIES } from '../theme';
import { s, tint, Header, Field, Chip, NoteCard, matchNote } from '../ui';

const DAY = 864e5;
const byTopicName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

// Desarchivar y eliminar (las notas con candado no se eliminan).
function actions(t, notes, saveNotes) {
  return {
    unarchive: (n) => saveNotes(notes.map((x) => (x.id === n.id ? { ...x, archived: false, archivedAt: null } : x))),
    remove: (n) => {
      if (n.locked) return Alert.alert(t('lockedMsg'));
      Alert.alert(t('confirm'), t('deleteNoteMsg'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('delete'), style: 'destructive', onPress: () => saveNotes(notes.filter((x) => x.id !== n.id)) },
      ]);
    },
  };
}

function ArchivedItem({ t, note, topic, showTopic, act, go }) {
  return (
    <View style={{ marginBottom: 4 }}>
      <NoteCard t={t} note={note} topic={topic} showTopic={showTopic} onPress={() => go({ n: 'noteForm', topicId: topic.id, id: note.id })} />
      <View style={[s.actionRow, { marginTop: -4, marginBottom: 12 }]}>
        <Chip small label={t('unarchive')} onPress={() => act.unarchive(note)} />
        <Chip small label={`${note.locked ? '🔒 ' : ''}${t('delete')}`} onPress={() => act.remove(note)} />
      </View>
    </View>
  );
}

/* ---------- Archivo: una carpeta por tema ---------- */
export function Archive({ t, notes, topics, folders, saveNotes, go }) {
  const [q, setQ] = useState('');
  const act = actions(t, notes, saveNotes);
  const arch = notes.filter((n) => n.archived);
  // Carpeta = tema con carpeta creada (al archivar por primera vez) o con notas archivadas.
  const ids = new Set([...folders.map((f) => f.topicId), ...arch.map((n) => n.topicId)]);
  const list = topics.filter((tp) => ids.has(tp.id)).sort(byTopicName);
  const searching = q.trim().length > 0;
  const results = searching ? arch.filter((n) => matchNote(n, q)).sort((a, b) => (b.archivedAt || 0) - (a.archivedAt || 0)) : [];

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('archive')} onBack={() => go({ n: 'settings' })} />
      <View style={s.searchWrap}>
        <Field placeholder={t('search')} value={q} onChangeText={setQ} style={{ marginBottom: 0 }} />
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
            return topic ? <ArchivedItem t={t} note={item} topic={topic} showTopic act={act} go={go} /> : null;
          }}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(x) => x.id}
          contentContainerStyle={s.pad}
          ListEmptyComponent={<Text style={s.muted}>{t('archiveEmpty')}</Text>}
          renderItem={({ item }) => (
            <Pressable style={[s.card, { backgroundColor: tint(item.color) }]} onPress={() => go({ n: 'archiveFolder', tid: item.id })}>
              <Text style={{ fontSize: 22, marginRight: 14 }}>📁</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{item.name}</Text>
                <Text style={s.muted}>{arch.filter((n) => n.topicId === item.id).length} {t('notes').toLowerCase()}</Text>
              </View>
              <View style={[s.dot, { backgroundColor: item.color, marginRight: 0 }]} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

/* ---------- Dentro de una carpeta: filtros por fecha, prioridad y hechas ---------- */
export function ArchiveFolder({ t, notes, topics, tid, saveNotes, go }) {
  const topic = topics.find((x) => x.id === tid);
  const [q, setQ] = useState('');
  const [prio, setPrio] = useState('');
  const [onlyDone, setOnlyDone] = useState(false);
  const [range, setRange] = useState('any');
  const [asc, setAsc] = useState(false);
  const act = actions(t, notes, saveNotes);

  if (!topic) { go({ n: 'archive' }); return null; }
  const arch = notes.filter((n) => n.archived && n.topicId === tid);
  const since = { today: new Date().setHours(0, 0, 0, 0), '7': Date.now() - 7 * DAY, '30': Date.now() - 30 * DAY }[range];
  const list = arch
    .filter((n) => (!prio || (n.priority || 'important') === prio)
      && (!onlyDone || n.done)
      && (range === 'any' || (n.archivedAt || n.updatedAt) >= since)
      && (!q.trim() || matchNote(n, q)))
    .sort((a, b) => ((a.archivedAt || 0) - (b.archivedAt || 0)) * (asc ? 1 : -1));

  const row = { flexDirection: 'row', gap: 8, paddingBottom: 10 };
  return (
    <View style={{ flex: 1 }}>
      <Header title={`📁 ${topic.name}`} onBack={() => go({ n: 'archive' })} right={<View style={[s.dot, { backgroundColor: topic.color, marginRight: 0 }]} />} />
      <View style={s.searchWrap}>
        <Field placeholder={t('search')} value={q} onChangeText={setQ} style={{ marginBottom: 10 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={row}>
          {[['any', 'anyDate'], ['today', 'today'], ['7', 'days7'], ['30', 'days30']].map(([k, l]) => (
            <Chip key={k} small on={range === k} label={t(l)} onPress={() => setRange(k)} />
          ))}
          <Chip small on label={`${t('sortDate')} ${asc ? '↑' : '↓'}`} onPress={() => setAsc(!asc)} />
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={row}>
          <Chip small on={prio === ''} label={t('allPrio')} onPress={() => setPrio('')} />
          {PRIORITIES.map((p) => <Chip key={p.k} small on={prio === p.k} label={t(p.label)} onPress={() => setPrio(p.k)} />)}
          <Chip small on={onlyDone} label={`✓ ${t('doneF')}`} onPress={() => setOnlyDone(!onlyDone)} />
        </ScrollView>
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => x.id}
        contentContainerStyle={s.pad}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={s.muted}>{arch.length ? t('noResults') : t('folderEmpty')}</Text>}
        renderItem={({ item }) => <ArchivedItem t={t} note={item} topic={topic} act={act} go={go} />}
      />
    </View>
  );
}
