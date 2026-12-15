/**
 * دفترچهٔ «اهداف آموزش» — اجزای رابط خودشان را با شناسه ثبت می‌کنند تا
 * راهنمای اولین اجرا بتواند دقیقاً روی همان دکمه/کارت نورافکن بگذارد.
 * اگر هدفی پیدا نشد، کارت آموزش وسط صفحه نمایش داده می‌شود (بدون شکستن آموزش).
 */
import { useCallback } from 'react';
import { Dimensions } from 'react-native';

export type TourRect = { x: number; y: number; width: number; height: number };
type TourTarget = { node: any; beforeMeasure?: () => void };

const targets = new Map<string, TourTarget>();

export function setTourTarget(id: string, node: any, beforeMeasure?: () => void) {
  if (node) targets.set(id, { node, beforeMeasure });
  else targets.delete(id);
}

/**
 * می‌توان beforeMeasure را داد تا صفحهٔ میزبان پیش از اندازه‌گیری، هدف را
 * (مثلاً در ScrollView بومی) به داخل پنجره بیاورد.
 */
export function useTourTarget(id: string, beforeMeasure?: () => void) {
  return useCallback((node: any) => setTourTarget(id, node, beforeMeasure), [id, beforeMeasure]);
}

/** اندازه/جای عنصر روی صفحه — هم در وب و هم در دستگاه */
export function measureTourTarget(id: string): Promise<TourRect | null> {
  const target = targets.get(id);
  if (!target) return Promise.resolve(null);
  const { node } = target;
  // ابتدا فرصت می‌دهیم ScrollView بومی، هدفِ پایین صفحه را به دید بیاورد.
  try { target.beforeMeasure?.(); } catch { /* بدون اسکرول هم اندازه می‌گیریم */ }
  // در وب، خود DOM هدف را وسط پنجره می‌آورد.
  try {
    if (typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
    }
  } catch {
    // بدون اسکرول هم اندازه‌گیری انجام می‌شود
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: TourRect | null) => {
      if (done) return;
      done = true;
      if (!r || r.width <= 4 || r.height <= 4) { resolve(null); return; }
      // هدفی که بیرون کادر گوشی/صفحه است هرگز نورافکن کاذب نگیرد؛
      // فقط بخش قابل‌دید را نورانی می‌کنیم و هدفِ دورافتاده به کارت مرکزی برمی‌گردد.
      const viewport = Dimensions.get('window');
      if (viewport.width > 0 && viewport.height > 0) {
        const left = Math.max(0, r.x);
        const top = Math.max(0, r.y);
        const right = Math.min(viewport.width, r.x + r.width);
        const bottom = Math.min(viewport.height, r.y + r.height);
        const width = Math.max(0, right - left);
        const height = Math.max(0, bottom - top);
        if (width / r.width < 0.5 || height / r.height < 0.5) { resolve(null); return; }
        r = { x: left, y: top, width, height };
      }
      resolve(r);
    };
    const run = () => {
      try {
        if (typeof node.measureInWindow === 'function') {
          node.measureInWindow((x: number, y: number, width: number, height: number) => finish({ x, y, width, height }));
          setTimeout(() => finish(null), 500);
          return;
        }
        if (typeof node.getBoundingClientRect === 'function') {
          const r = node.getBoundingClientRect();
          finish({ x: r.left, y: r.top, width: r.width, height: r.height });
          return;
        }
      } catch {
        // پایین‌تر: بدون نورافکن
      }
      finish(null);
    };
    // یک فریم صبر می‌کنیم تا اسکرول/چیدمان تمام شود
    setTimeout(run, 120);
  });
}
