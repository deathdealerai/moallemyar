import { AlignmentType, Document, HeadingLevel, Paragraph, TextRun } from 'docx';
import type { EducationalDocument } from './educationalDocuments';

export function makeEducationalDocx(source: EducationalDocument): Document {
  const children = source.blocks.flatMap((block) => {
    const lines = block.kind === 'body' ? block.text.split(/\r?\n/) : [block.text];
    return lines.map((line, lineIndex) => {
      const title = block.kind === 'title';
      const section = block.kind === 'section';
      const muted = block.kind === 'meta';
      const run = new TextRun({
        text: line || ' ',
        bold: title || section || block.kind === 'question' || block.kind === 'answer',
        size: title ? 34 : section ? 28 : muted ? 20 : 24,
        color: title || section ? '284B55' : muted ? '64748B' : '202739',
        font: 'Arial',
      });
      return new Paragraph({
        children: [run],
        alignment: AlignmentType.RIGHT,
        bidirectional: true,
        ...(title ? { heading: HeadingLevel.TITLE } : section ? { heading: HeadingLevel.HEADING_1 } : {}),
        ...(block.pageBreakBefore && lineIndex === 0 ? { pageBreakBefore: true } : {}),
        spacing: { before: section ? 240 : 0, after: title ? 160 : 100, line: 340 },
      });
    });
  });
  return new Document({
    creator: 'معلم‌یار',
    title: source.title,
    sections: [{
      properties: { page: { margin: { top: 1000, right: 950, bottom: 1000, left: 950 } } },
      children,
    }],
  });
}
