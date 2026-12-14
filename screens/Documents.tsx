import React, { useState, useMemo } from 'react';
import { View, ScrollView, Pressable, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, IconCircle, EmptyState, useTheme, useLayout } from '../components/ui';
import { useStore, DocItem } from '../lib/store';

// نرمال‌سازی فارسی برای جستجو: یکسان‌سازی ی/ك و حذف نیم‌فاصله و اعراب
function norm(s: string): string {
  return (s || '')
    .replace(/[\u064A\u0649]/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/[\u200c\u200f\u200e\u064b-\u0652\u0670]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

type Hit = { sectionTitle: string; snippet: string };

function findHits(doc: DocItem, q: string): Hit[] {
  const nq = norm(q).toLowerCase();
  if (!nq) return [];
  const hits: Hit[] = [];
  const scan = (title: string, body: string) => {
    const nb = norm(body).toLowerCase();
    const idx = nb.indexOf(nq);
    if (idx >= 0) {
      const start = Math.max(0, idx - 28);
      const end = Math.min(body.length, idx + nq.length + 40);
      const snippet = (start > 0 ? '…' : '') + body.slice(start, end).trim() + (end < body.length ? '…' : '');
      hits.push({ sectionTitle: title, snippet });
    }
  };
  if (norm(doc.summary).toLowerCase().includes(nq)) scan('خلاصه سند', doc.summary);
  doc.sections.forEach((s) => scan(s.title, s.body));
  return hits;
}

function docMatches(doc: DocItem, q: string): boolean {
  const nq = norm(q).toLowerCase();
  if (!nq) return true;
  if (norm(doc.title).toLowerCase().includes(nq)) return true;
  if (norm(doc.category).toLowerCase().includes(nq)) return true;
  if (norm(doc.summary).toLowerCase().includes(nq)) return true;
  return doc.sections.some((s) => norm(s.title).toLowerCase().includes(nq) || norm(s.body).toLowerCase().includes(nq));
}

export function Documents({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const { contentWidth } = useLayout();
  const [q, setQ] = useState('');
  const [active, setActive] = useState<DocItem | null>(null);

  const query = q.trim();
  const results = useMemo(() => data.documents.filter((d) => docMatches(d, query)), [query, data.documents]);
  const activeHits = useMemo(() => (active && query ? findHits(active, query) : []), [active, query]);

  if (active) {
    const nq = norm(query).toLowerCase();
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <Header title={active.title} subtitle={active.category} onBack={() => setActive(null)} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
          {query !== '' && (
            <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft, borderColor: theme.primary + '40' }}>
              <Row gap={8}><Ionicons name="search" size={18} color={theme.primary} /><T size={13} weight="700" color={theme.primary} style={{ flex: 1 }}>{activeHits.length > 0 ? `${toFaCount(activeHits.length)} مورد برای «${query}» یافت شد` : `موردی برای «${query}» در این سند یافت نشد`}</T></Row>
              {activeHits.map((h, i) => (
                <View key={i} style={{ marginTop: 10, backgroundColor: theme.card, borderRadius: 10, padding: 10 }}>
                  <T size={12} weight="700" color={theme.primary} style={{ marginBottom: 4 }}>{h.sectionTitle}</T>
                  <Highlighted text={h.snippet} term={nq} theme={theme} />
                </View>
              ))}
            </Card>
          )}
          <Card style={{ marginBottom: 12 }}>
            <Row gap={8} style={{ marginBottom: 8 }}><Ionicons name="time-outline" size={16} color={theme.muted} /><T size={12} color={theme.muted}>{active.updated}</T></Row>
            <T size={14} color={theme.subtext} style={{ lineHeight: 24 }}>{active.summary}</T>
          </Card>
          {active.sections.map((s) => (
            <Card key={s.id} style={{ marginBottom: 12 }}>
              <Row gap={8} style={{ marginBottom: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.primary }} /><T weight="800" size={15}>{s.title}</T></Row>
              {nq && norm(s.body).toLowerCase().includes(nq)
                ? <Highlighted text={s.body} term={nq} theme={theme} big />
                : <T size={14} color={theme.subtext} style={{ lineHeight: 26 }}>{s.body}</T>}
            </Card>
          ))}
          <Card style={{ backgroundColor: theme.primarySoft, borderColor: theme.primary + '40' }}>
            <Row gap={10}><Ionicons name="shield-checkmark-outline" size={20} color={theme.primary} /><T size={13} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>کل محتوای این سند به‌صورت آفلاین درون اپلیکیشن ذخیره شده و از طریق جستجوی فارسی قابل دسترسی است.</T></Row>
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="بایگانی اسناد" subtitle="اسناد شخصی و آموزشی معلم" onBack={onBack} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <View style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <Ionicons name="search" size={20} color={theme.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="جستجو در بایگانی اسناد..." placeholderTextColor={theme.muted} style={{ fontFamily: 'BTitr', flex: 1, paddingVertical: 12, color: theme.text, textAlign: 'right', fontSize: 15 }} />
          {q.length > 0 && <Pressable onPress={() => setQ('')} hitSlop={8}><Ionicons name="close-circle" size={20} color={theme.muted} /></Pressable>}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {query !== '' && <T size={13} color={theme.muted} style={{ marginBottom: 10 }}>{toFaCount(results.length)} سند شامل «{query}»</T>}
        {results.length === 0 ? <EmptyState icon="document-text-outline" title="نتیجه‌ای یافت نشد" subtitle="عبارت دیگری را جستجو کنید" /> : results.map((d) => {
          const hits = query ? findHits(d, query) : [];
          return (
            <Card key={d.id} accessibilityLabel={d.title} style={{ marginBottom: 12 }} onPress={() => setActive(d)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={12} style={{ flex: 1 }}>
                  <IconCircle name="document-text-outline" color={theme.primary} bg={theme.primarySoft} size={22} />
                  <View style={{ flex: 1 }}><T weight="800" size={15}>{d.title}</T><T size={12} color={theme.muted} style={{ marginTop: 2 }}>{d.category} • {toFaCount(d.sections.length)} بخش{query && hits.length ? ` • ${toFaCount(hits.length)} مورد یافت شد` : ''}</T></View>
                </Row>
                <Ionicons name="chevron-back" size={22} color={theme.muted} />
              </Row>
              {query && hits.length > 0 ? (
                <View style={{ marginTop: 10, backgroundColor: theme.cardAlt, borderRadius: 10, padding: 10 }}>
                  <T size={11.5} weight="700" color={theme.primary} style={{ marginBottom: 3 }}>{hits[0].sectionTitle}</T>
                  <Highlighted text={hits[0].snippet} term={norm(query).toLowerCase()} theme={theme} />
                </View>
              ) : (
                <T size={13} color={theme.subtext} style={{ marginTop: 10, lineHeight: 22 }} numberOfLines={2}>{d.summary}</T>
              )}
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Highlighted({ text, term, theme, big }: { text: string; term: string; theme: any; big?: boolean }) {
  if (!term) return <T size={big ? 14 : 13} color={theme.subtext} style={{ lineHeight: big ? 26 : 22 }}>{text}</T>;
  const nText = norm(text).toLowerCase();
  const parts: { s: string; hit: boolean }[] = [];
  let i = 0;
  // walk using normalized index but slice original text by same offsets (norm keeps length roughly; use char-by-char safe approach)
  const lowOrig = text;
  let cursor = 0;
  while (cursor < lowOrig.length) {
    const idx = nText.indexOf(term, cursor);
    if (idx < 0) { parts.push({ s: lowOrig.slice(cursor), hit: false }); break; }
    if (idx > cursor) parts.push({ s: lowOrig.slice(cursor, idx), hit: false });
    parts.push({ s: lowOrig.slice(idx, idx + term.length), hit: true });
    cursor = idx + term.length;
    i++;
    if (i > 50) { parts.push({ s: lowOrig.slice(cursor), hit: false }); break; }
  }
  return (
    <T size={big ? 14 : 13} color={theme.subtext} style={{ lineHeight: big ? 26 : 22 }}>
      {parts.map((p, k) => p.hit
        ? <T key={k} size={big ? 14 : 13} weight="800" color={theme.primary} style={{ backgroundColor: theme.primary + '26' }}>{p.s}</T>
        : <T key={k} size={big ? 14 : 13} color={theme.subtext}>{p.s}</T>)}
    </T>
  );
}

function toFaCount(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}
