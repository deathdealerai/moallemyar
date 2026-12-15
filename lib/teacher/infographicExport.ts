/**
 * Cross-platform infographic/image transfer. Capture the rendered output as PNG so
 * copy, save and share always move the artwork itself (never its caption text).
 */
import { Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { base64FromPngDataUri, infographicFileName, svgDimensions } from './infographicExportUtils';

export type VisualTransferMode = 'copy' | 'share' | 'save';
export type VisualTransferResult = 'copied' | 'shared' | 'saved' | 'downloaded' | 'cancelled' | 'unsupported' | 'failed';

export type VisualTransferInput = {
  ref?: any;
  /** For vector infographics, used to rasterize at the original 900px SVG width on web. */
  svg?: string;
  title: string;
};

function blobFromDataUri(dataUri: string): Blob | null {
  const match = dataUri.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const g = globalThis as any;
  const binary = g.atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new g.Blob([bytes], { type: match[1] });
}

async function rasterizeSvgOnWeb(svg: string): Promise<string> {
  const g = globalThis as any;
  const dimensions = svgDimensions(svg);
  if (!dimensions || !g.document || !g.URL?.createObjectURL || !g.Image) throw new Error('svg-rasterize-unavailable');
  const blob = new g.Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = g.URL.createObjectURL(blob);
  try {
    if (g.document.fonts?.ready) await g.document.fonts.ready;
    const image = new g.Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('svg-image-load-failed'));
      image.src = objectUrl;
    });
    const canvas = g.document.createElement('canvas');
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas-context-unavailable');
    context.drawImage(image, 0, 0, dimensions.width, dimensions.height);
    return canvas.toDataURL('image/png');
  } finally {
    g.URL.revokeObjectURL(objectUrl);
  }
}

async function capturePng(input: VisualTransferInput): Promise<string> {
  if (Platform.OS === 'web' && input.svg) {
    try { return await rasterizeSvgOnWeb(input.svg); }
    catch { /* Capture the mounted view below as a compatibility fallback. */ }
  }
  if (!input.ref) throw new Error('visual-output-not-mounted');
  return captureRef(input.ref, { format: 'png', quality: 1, result: 'tmpfile' });
}

function downloadDataUri(uri: string, fileName: string): boolean {
  try {
    const g = globalThis as any;
    if (!g.document || !uri) return false;
    const anchor = g.document.createElement('a');
    anchor.href = uri;
    anchor.download = fileName;
    anchor.rel = 'noopener';
    g.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } catch {
    return false;
  }
}

async function shareNativeFile(uri: string, title: string): Promise<VisualTransferResult> {
  if (!(await Sharing.isAvailableAsync())) return 'unsupported';
  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: `اشتراک‌گذاری ${title || 'اینفوگرافیک'}`,
  });
  return 'shared';
}

async function transferWeb(uri: string, fileName: string, title: string, mode: VisualTransferMode): Promise<VisualTransferResult> {
  const g = globalThis as any;
  if (mode === 'save') return downloadDataUri(uri, fileName) ? 'saved' : 'failed';

  const blob = blobFromDataUri(uri);
  if (!blob) return 'failed';
  const nav = g.navigator;
  if (mode === 'copy') {
    if (!nav?.clipboard?.write || !g.ClipboardItem) return 'unsupported';
    await nav.clipboard.write([new g.ClipboardItem({ 'image/png': blob })]);
    return 'copied';
  }

  if (nav?.share && g.File) {
    const file = new g.File([blob], fileName, { type: 'image/png' });
    const canShare = typeof nav.canShare !== 'function' || nav.canShare({ files: [file] });
    if (canShare) {
      await nav.share({ title: title || 'اینفوگرافیک معلم‌یار', files: [file] });
      return 'shared';
    }
  }
  // Browsers without file sharing still get the actual PNG, ready to attach manually.
  return downloadDataUri(uri, fileName) ? 'downloaded' : 'unsupported';
}

async function saveNativeFile(uri: string, fileName: string, title: string): Promise<VisualTransferResult> {
  if (Platform.OS === 'android') {
    const SAF = (FileSystem as any).StorageAccessFramework;
    if (SAF?.requestDirectoryPermissionsAsync) {
      const permission = await SAF.requestDirectoryPermissionsAsync();
      if (!permission?.granted || !permission.directoryUri) return 'cancelled';
      const base64 = base64FromPngDataUri(uri) || await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      const target = await SAF.createFileAsync(permission.directoryUri, fileName, 'image/png');
      await FileSystem.writeAsStringAsync(target, base64, { encoding: FileSystem.EncodingType.Base64 });
      return 'saved';
    }
  }

  if (Platform.OS === 'ios') {
    // Keep this native-only module out of the initial web bundle: it requires ExpoMediaLibraryNext.
    const MediaLibrary: any = await import('expo-media-library');
    const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    if (permission.granted) {
      await MediaLibrary.Asset.create(uri);
      return 'saved';
    }
    // If Photos permission is declined, offer the standard Files/share sheet instead.
    return shareNativeFile(uri, title);
  }

  return shareNativeFile(uri, title);
}

export async function transferVisual(
  input: VisualTransferInput,
  mode: VisualTransferMode,
): Promise<VisualTransferResult> {
  try {
    const fileName = infographicFileName(input.title, 'png');
    const uri = await capturePng(input);
    if (!uri) return 'failed';
    if (Platform.OS === 'web') return await transferWeb(uri, fileName, input.title, mode);
    if (mode === 'copy') {
      const base64 = base64FromPngDataUri(uri) || await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      await Clipboard.setImageAsync(base64);
      return 'copied';
    }
    if (mode === 'share') return await shareNativeFile(uri, input.title);
    return await saveNativeFile(uri, fileName, input.title);
  } catch (error: any) {
    if (error?.name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}
