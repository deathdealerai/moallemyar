import { Packer, Document, Paragraph, TextRun, AlignmentType } from 'docx';
const { docxToText } = await import('../server/ai/docx.ts');
const doc = new Document({
  sections: [{ children: [
    new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'فهرست دانش‌آموزان کلاس هفتم الف', bold: true })] }),
    new Paragraph({ bidirectional: true, children: [new TextRun({ text: 'ردیف\tنام و نام خانوادگی\tشمارهٔ دانش‌آموزی' })] }),
    new Paragraph({ bidirectional: true, children: [new TextRun({ text: '۱\tزهرا محمدی\t۴۵۲۱۳' })] }),
  ] }],
});
const buf = await Packer.toBuffer(doc);
const res = docxToText(new Uint8Array(buf));
console.log('ok:', res.ok);
console.log(res.ok ? res.text : res.code);
