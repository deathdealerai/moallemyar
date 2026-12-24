const { decodePersianText } = await import('../lib/textEncoding.ts');
const sample = 'نام و نام خانوادگی,کلاس,نمره\nزهرا محمدی,هفتم الف,۱۹\nعلی رضایی,هفتم الف,۱۸';
// ساخت نمونهٔ ویندوز-۱۲۵۶ با Node
const d = new TextDecoder('windows-1256');
const table: string[] = [];
for (let i = 0x80; i <= 0xff; i++) table.push(new TextDecoder('windows-1256').decode(new Uint8Array([i])));
const bytes = Uint8Array.from([...Buffer.from(sample, 'utf8')].map((_, i) => 0)); // placeholder
const out: number[] = [];
for (const ch of sample) {
  if (ch.charCodeAt(0) < 0x80) { out.push(ch.charCodeAt(0)); continue; }
  const idx = table.indexOf(ch);
  out.push(idx >= 0 ? 0x80 + idx : 0x3f);
}
console.log('1256 →', JSON.stringify(decodePersianText(new Uint8Array(out)).slice(0, 55)));
console.log('utf8 →', JSON.stringify(decodePersianText(new Uint8Array(Buffer.from(sample, 'utf8'))).slice(0, 55)));
console.log('utf16BOM →', JSON.stringify(decodePersianText(new Uint8Array(Buffer.from('\ufeff' + sample, 'utf16le'))).slice(0, 35)));
console.log('utf16-noBOM →', JSON.stringify(decodePersianText(new Uint8Array(Buffer.from(sample + ' ABC', 'utf16le'))).slice(0, 35)));
