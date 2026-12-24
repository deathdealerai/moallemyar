/** ورود ادغامی و پیش‌نمایش امنِ محتوای آموزشی از فایل دستگاه */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { T, Card, Button, Sheet, useTheme } from '../../components/ui';
import { useStore } from '../../lib/store';
import { toFa } from '../../lib/persian';
import { countImportedRecords, mergeImportedData, sectionMeta, type TransferParseResult } from '../../lib/dataTransferCore';
import { parseTransferFile, pickTransferFile, transferErrorMessage } from '../../lib/dataTransferIO';

type Props = {
  visible: boolean;
  onClose: () => void;
  sections: string[];
  title: string;
  onImported?: (message: string) => void;
};

export function EducationalImportSheet({ visible, onClose, sections, title, onImported }: Props) {
  const theme = useTheme();
  const { data, update } = useStore();
  const [preview, setPreview] = useState<TransferParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<'pick' | 'apply' | ''>('');

  useEffect(() => {
    if (!visible) {
      setPreview(null);
      setFileName('');
      setMessage('');
      setBusy('');
    }
  }, [visible]);

  const counts = useMemo(() => preview ? countImportedRecords(preview.data) : {}, [preview]);
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const previewMerge = useMemo(
    () => preview ? mergeImportedData(data as any, preview.data) : null,
    [preview, data],
  );

  const close = () => {
    if (busy) return;
    setPreview(null);
    setMessage('');
    onClose();
  };

  const pick = async () => {
    setBusy('pick');
    setMessage('');
    setPreview(null);
    try {
      const file = await pickTransferFile();
      if (!file) return;
      const parsed = await parseTransferFile(file);
      const relevant: Record<string, any> = {};
      const found: string[] = [];
      for (const key of sections) {
        const value = parsed.data?.[key];
        if (Array.isArray(value) && value.length) {
          relevant[key] = value;
          found.push(key);
        }
      }
      if (!found.length) {
        setMessage(`در این فایل رکورد قابل‌ورودی برای «${title}» پیدا نشد. فایل‌های JSON، XLSX یا CSV مرتبط را انتخاب کن.`);
        return;
      }
      setFileName(file.name);
      setPreview({ ...parsed, data: relevant, sections: found });
    } catch (error) {
      setMessage(transferErrorMessage(error));
    } finally {
      setBusy('');
    }
  };

  const apply = () => {
    if (!preview || !previewMerge || busy) return;
    setBusy('apply');
    const result = mergeImportedData(data as any, preview.data);
    // ادغام فقط بخش‌های آموزشی همین ابزار را می‌گیرد؛ هیچ رکورد دیگری حذف نمی‌شود.
    update((current) => mergeImportedData(current as any, preview.data).data as any);
    const summary = `ادغام انجام شد: ${toFa(result.added)} رکورد تازه، ${toFa(result.updated)} رکورد هم‌شناسه به‌روزشده و ${toFa(result.skipped)} تکراریِ بدون تغییر. هیچ رکوردی حذف نشد.`;
    setBusy('');
    setPreview(null);
    setMessage('');
    onClose();
    onImported?.(summary);
  };

  return (
    <Sheet visible={visible} onClose={close} title={title}>
      <T size={12.5} color={theme.subtext} style={{ lineHeight: 21, marginBottom: 11 }}>
        فایل JSON، XLSX یا CSV را از دستگاه انتخاب کن. ابتدا فقط رکوردهای مرتبط با این بخش پیش‌نمایش می‌شوند؛ تا وقتی «تأیید و ادغام» را نزنی، داده‌ای تغییر نمی‌کند.
      </T>
      <Button
        label={busy === 'pick' ? 'در حال خواندن فایل…' : 'انتخاب فایل از دستگاه'}
        icon="document-attach-outline"
        variant="soft"
        disabled={!!busy}
        onPress={() => void pick()}
        style={{ marginBottom: 10 }}
      />
      {!!message && <T size={11.5} color={theme.warning} style={{ marginBottom: 10, lineHeight: 19 }}>{message}</T>}
      {!!preview && (
        <>
          <Card style={{ marginBottom: 10, backgroundColor: theme.primarySoft, borderColor: theme.primary + '35' }}>
            <T size={12} weight="800" color={theme.primary} style={{ marginBottom: 4 }}>پیش‌نمایش آماده است</T>
            <T size={11} color={theme.subtext} style={{ marginBottom: 7 }}>{fileName}</T>
            <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }}>
              {toFa(total)} رکورد در {toFa(preview.sections.length)} بخش آموزشی پیدا شد. فایل هیچ دادهٔ نامرتبطی را وارد نمی‌کند.
            </T>
          </Card>
          <Card style={{ marginBottom: 10 }}>
            {preview.sections.map((key, index) => (
              <View key={key} style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: index === preview.sections.length - 1 ? 0 : 1, borderBottomColor: theme.border }}>
                <T size={11.5} weight="700" color={theme.subtext}>{sectionMeta(key)?.label || key}</T>
                <T size={11.5} color={theme.muted}>{toFa(counts[key] || 0)} رکورد</T>
              </View>
            ))}
          </Card>
          {!!previewMerge && (
            <Card style={{ marginBottom: 10, backgroundColor: theme.cardAlt }}>
              <T size={11.2} color={theme.subtext} style={{ lineHeight: 19 }}>
                با تأیید: {toFa(previewMerge.added)} رکورد افزوده می‌شود، {toFa(previewMerge.updated)} رکورد دارای شناسهٔ یکسان به‌روزرسانی می‌شود و {toFa(previewMerge.skipped)} موردِ بدون تغییر نادیده می‌ماند. رکوردهای دیگر حفظ می‌شوند و چیزی حذف نمی‌شود.
              </T>
            </Card>
          )}
          {!!preview.warnings.length && (
            <Card style={{ marginBottom: 10, backgroundColor: theme.warning + '12', borderColor: theme.warning + '35' }}>
              {preview.warnings.map((warning, index) => <T key={index} size={10.8} color={theme.warning} style={{ lineHeight: 19 }}>{warning}</T>)}
            </Card>
          )}
          <Button
            label={busy === 'apply' ? 'در حال ادغام…' : 'تأیید و ادغام'}
            icon="checkmark-circle-outline"
            disabled={!!busy}
            onPress={apply}
            style={{ marginBottom: 8 }}
          />
          <Button label="لغو ورود" icon="close-outline" variant="ghost" disabled={!!busy} onPress={() => setPreview(null)} />
        </>
      )}
      <T size={10.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 12, lineHeight: 18 }}>
        PDF و Word (.docx) قالب خروجی‌اند و ساختار کامل‌شان در JSON/XLSX حفظ می‌شود؛ برای ورود، JSON/XLSX/CSV را انتخاب کن.
      </T>
    </Sheet>
  );
}
