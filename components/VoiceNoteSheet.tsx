import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '../lib/icons';
import {
  useAudioRecorder,
  useAudioPlayer,
  useAudioPlayerStatus,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { T, Card, Row, Sheet, Field, Button, useTheme } from './ui';
import { saveAudioNote, resolveAudioRef, clockLabel } from '../lib/audio';
import { toFa } from '../lib/persian';

export type SavedAudio = { uri: string; durationSec: number; title?: string };

const MAX_SECONDS = 180; // حداکثر ۳ دقیقه برای هر یادداشت

/**
 * شیت ضبط یادداشت صوتی — «به نام دانش‌آموز» ذخیره می‌شود.
 * ضبط → پخش آزمایشی → ذخیره (data-URI ماندگار)
 */
export function VoiceNoteSheet({
  visible, onClose, studentName, onSave,
}: {
  visible: boolean;
  onClose: () => void;
  studentName: string;
  onSave: (audio: SavedAudio) => void;
}) {
  const theme = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [uri, setUri] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const player = useAudioPlayer(uri || undefined);
  const status = useAudioPlayerStatus(player);

  const clearTick = () => { if (tick.current) { clearInterval(tick.current); tick.current = null; } };

  // مقدار اولیه هنگام باز شدن شیت
  useEffect(() => {
    if (!visible) { clearTick(); setRecording(false); setElapsed(0); setUri(null); setDuration(0); setTitle(''); setErr(''); }
  }, [visible]);

  useEffect(() => () => clearTick(), []);

  const start = async () => {
    setErr('');
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) { setErr('دسترسی به میکروفن داده نشد. از تنظیمات برنامه اجازهٔ میکروفن را فعال کنید.'); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      setElapsed(0);
      setUri(null);
      clearTick();
      tick.current = setInterval(() => {
        setElapsed((e) => {
          const next = e + 1;
          if (next >= MAX_SECONDS) { void stop(next); return MAX_SECONDS; }
          return next;
        });
      }, 1000);
    } catch (e) {
      setErr('شروع ضبط ممکن نشد. میکروفن در اختیار برنامهٔ دیگری است؟');
      setRecording(false);
    }
  };

  const stop = async (seconds?: number) => {
    clearTick();
    try {
      await recorder.stop();
      const u = recorder.uri;
      setRecording(false);
      if (u) { setUri(u); setDuration(Math.max(1, Math.round(seconds ?? elapsed))); }
    } catch {
      setRecording(false);
      setErr('پایان ضبط ناموفق بود. دوباره تلاش کنید.');
    }
  };

  const save = async () => {
    if (!uri) return;
    setBusy(true);
    setErr('');
    try {
      const ref = await saveAudioNote(uri);
      onSave({ uri: ref, durationSec: duration, title: title.trim() || undefined });
      onClose();
    } catch (e: any) {
      const full = String(e?.message || '').includes('storage-full');
      setErr(
        full
          ? 'حافظهٔ دستگاه برای ذخیرهٔ صدا کافی نیست. چند یادداشت قدیمی را حذف کنید یا از اطلاعات پشتیبان بگیرید.'
          : 'ذخیرهٔ فایل صوتی ناموفق بود.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={() => { if (recording) void stop(); onClose(); }} title="ضبط یادداشت صوتی">
      <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
        <Row gap={8} style={{ alignItems: 'center' }}>
          <Ionicons name="person-circle-outline" size={20} color={theme.primary} />
          <T size={12.5} weight="700" color={theme.primary} style={{ flex: 1 }} numberOfLines={2}>
            این یادداشت به نام «{studentName || 'دانش‌آموز'}» ذخیره می‌شود.
          </T>
        </Row>
      </Card>

      <View style={{ alignItems: 'center', paddingVertical: 14 }}>
        <Pressable
          accessibilityLabel={recording ? 'پایان ضبط' : 'شروع ضبط'}
          onPress={() => (recording ? void stop() : void start())}
          style={{
            width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center',
            backgroundColor: recording ? theme.danger : theme.primary,
            borderWidth: 6, borderColor: recording ? theme.danger + '33' : theme.primary + '33',
          }}
        >
          <Ionicons name={recording ? 'stop' : 'mic'} size={38} color="#fff" />
        </Pressable>
        <T size={16} weight="800" style={{ marginTop: 12 }}>{clockLabel(recording ? elapsed : duration)}</T>
        <T size={12} color={theme.muted} style={{ marginTop: 4 }}>
          {recording ? 'در حال ضبط… برای پایان دکمه را بزنید' : uri ? 'آمادهٔ ذخیره یا پخش آزمایشی' : `برای ضبط دکمه را بزنید (حداکثر ${toFa(MAX_SECONDS / 60)} دقیقه)`}
        </T>

        {!!uri && !recording && (
          <Row gap={10} style={{ marginTop: 12, alignItems: 'center' }}>
            <Pressable
              accessibilityLabel="پخش یادداشت"
              onPress={() => { try { if (status.playing) player.pause(); else { player.seekTo(0); player.play(); } } catch {} }}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name={status.playing ? 'pause' : 'play'} size={20} color={theme.primary} />
            </Pressable>
            <T size={12} color={theme.muted}>{status.playing ? 'در حال پخش…' : 'پخش آزمایشی'}</T>
          </Row>
        )}
      </View>

      <Field label="برچسب (اختیاری)" value={title} onChangeText={setTitle} placeholder="مثلاً جلسهٔ مشاوره" />

      {!!err && (
        <Card style={{ marginBottom: 10, backgroundColor: theme.danger + '12' }}>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <Ionicons name="alert-circle-outline" size={18} color={theme.danger} />
            <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>{err}</T>
          </Row>
        </Card>
      )}

      <Button
        label={busy ? 'در حال ذخیره…' : 'ذخیرهٔ یادداشت صوتی'}
        icon="save-outline"
        disabled={!uri || recording || busy}
        onPress={() => void save()}
      />
    </Sheet>
  );
}

/** دکمهٔ پخش یک یادداشت صوتی ذخیره‌شده */
export function AudioNoteRow({
  uri, label, meta, onRemove,
}: {
  uri: string;
  label: string;
  meta?: string;
  onRemove?: () => void;
}) {
  const theme = useTheme();
  // ارجاع ذخیره‌شده (audio:… یا مسیر فایل) به منبع قابل‌پخش تبدیل می‌شود
  const [src, setSrc] = useState<string | null>(uri && uri.startsWith('data:') ? uri : null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let alive = true;
    resolveAudioRef(uri)
      .then((r) => { if (alive) { setSrc(r); setMissing(!r); } })
      .catch(() => alive && setMissing(true));
    return () => { alive = false; };
  }, [uri]);
  const player = useAudioPlayer(src as any);
  const status = useAudioPlayerStatus(player);
  const done = status.didJustFinish;

  useEffect(() => { if (done) { try { player.seekTo(0); } catch {} } }, [done, player]);

  return (
    <Card style={{ marginBottom: 8, paddingVertical: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={10} style={{ flex: 1 }}>
          <Pressable
            accessibilityLabel="پخش یادداشت صوتی"
            accessibilityRole="button"
            disabled={!src}
            onPress={() => { try { if (status.playing) player.pause(); else player.play(); } catch {} }}
            style={{ width: 38, height: 38, borderRadius: 18, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={status.playing ? 'pause' : 'play'} size={18} color={theme.primary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T size={13} weight="700" numberOfLines={1}>{label}</T>
            {!!meta && <T size={11.5} color={theme.muted} numberOfLines={1}>{meta}</T>}
            {missing && <T size={11.5} color={theme.danger} numberOfLines={1}>فایل صوتی در دسترس نیست</T>}
            {status.playing && (
              <View style={{ height: 3, backgroundColor: theme.cardAlt, borderRadius: 9, marginTop: 6, overflow: 'hidden' }}>
                <View style={{ height: 3, borderRadius: 9, backgroundColor: theme.primary, width: `${Math.min(100, Math.max(0, (status.currentTime / Math.max(1, status.duration || 1)) * 100))}%` }} />
              </View>
            )}
          </View>
        </Row>
        {onRemove && (
          <Pressable onPress={onRemove} hitSlop={10} accessibilityLabel="حذف یادداشت صوتی" style={{ minWidth: 44, minHeight: 44, marginVertical: -10, marginHorizontal: -8, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={18} color={theme.danger} />
          </Pressable>
        )}
      </Row>
    </Card>
  );
}
