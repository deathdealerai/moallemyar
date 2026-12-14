import { Platform, Share } from 'react-native';

/** اشتراک‌گذاری متن در شبکه‌های اجتماعی (وب: Web Share API، بومی: منوی اشتراک) */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const nav: any = typeof navigator !== 'undefined' ? navigator : null;
      if (nav?.share) {
        await nav.share({ title, text });
        return 'shared';
      }
      try {
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(text);
          return 'copied';
        }
      } catch { /* اجازهٔ کلیپ‌بورد نداشتیم — روش قدیمی را امتحان می‌کنیم */ }
      // روش جایگزین برای مرورگرهایی که Clipboard API را محدود کرده‌اند
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return ok ? 'copied' : 'failed';
    }
    await Share.share({ title, message: text });
    return 'shared';
  } catch {
    return 'failed';
  }
}
