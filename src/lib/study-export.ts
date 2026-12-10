type ContentLine = {
  text: string;
  kind: 'paragraph' | 'heading' | 'bullet' | 'numbered' | 'blank';
  level?: number;
};

function parseContentLines(content: string): ContentLine[] {
  return content.replace(/\r\n/g, '\n').split('\n').map((rawLine) => {
    const line = rawLine.trim();
    if (!line) return { text: '', kind: 'blank' };

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) return { text: heading[2], kind: 'heading', level: heading[1].length };

    const numbered = line.match(/^(\d+[.)])\s+(.*)$/);
    if (numbered) return { text: `${numbered[1]} ${numbered[2]}`, kind: 'numbered' };

    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (bullet) return { text: bullet[1], kind: 'bullet' };

    return { text: line, kind: 'paragraph' };
  });
}

function stripInlineMarkdown(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, '$1').replace(/`([^`]+)`/g, '$1');
}

function safeFilename(text: string): string {
  return text.normalize('NFKD').replace(/[<>:"/\\|?*\u0000-\u001F]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 80) || 'NotesNest-study-result';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadStudyPdf(title: string, content: string, filename: string) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const bodyWidth = pageWidth - margin * 2;
  let y = 52;

  pdf.setProperties({ title, subject: 'NotesNest study material' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  const titleLines = pdf.splitTextToSize(title, bodyWidth);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 23 + 18;

  for (const line of parseContentLines(content)) {
    if (line.kind === 'blank') {
      y += 7;
      continue;
    }

    const isHeading = line.kind === 'heading';
    const isList = line.kind === 'bullet' || line.kind === 'numbered';
    const indent = isList ? 20 : 0;
    const text = line.kind === 'bullet' ? `-  ${stripInlineMarkdown(line.text)}` : stripInlineMarkdown(line.text);
    const fontSize = isHeading ? (line.level === 1 ? 15 : 13) : 11;
    const lineHeight = isHeading ? 19 : 16;
    pdf.setFont('helvetica', isHeading ? 'bold' : 'normal');
    pdf.setFontSize(fontSize);
    const wrapped = pdf.splitTextToSize(text, bodyWidth - indent);
    const blockHeight = wrapped.length * lineHeight + (isList ? 7 : 5);

    if (y + blockHeight > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
    pdf.text(wrapped, margin + indent, y);
    y += blockHeight;
  }

  triggerDownload(pdf.output('blob'), filename);
}

function makeTextRuns(text: string, TextRun: typeof import('docx').TextRun) {
  const runs: InstanceType<typeof TextRun>[] = [];
  const pattern = /\*\*(.+?)\*\*|(?<!\*)\*([^*]+?)\*(?!\*)|`([^`]+)`/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) runs.push(new TextRun(text.slice(cursor, match.index)));
    if (match[1]) runs.push(new TextRun({ text: match[1], bold: true }));
    else if (match[2]) runs.push(new TextRun({ text: match[2], italics: true }));
    else if (match[3]) runs.push(new TextRun({ text: match[3], font: 'Consolas' }));
    cursor = pattern.lastIndex;
  }
  if (cursor < text.length) runs.push(new TextRun(text.slice(cursor)));
  if (runs.length === 0) runs.push(new TextRun(''));
  return runs;
}

export async function downloadStudyDocx(title: string, content: string, filename: string) {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
  const paragraphs = [
    new Paragraph({ text: title, heading: HeadingLevel.TITLE, spacing: { after: 320 } }),
    ...parseContentLines(content).map((line) => {
      if (line.kind === 'blank') return new Paragraph({ text: '', spacing: { after: 120 } });
      if (line.kind === 'heading') {
        const heading = line.level === 1 ? HeadingLevel.HEADING_1 : line.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
        return new Paragraph({ children: makeTextRuns(line.text, TextRun), heading, spacing: { before: 180, after: 100 } });
      }
      return new Paragraph({
        children: makeTextRuns(line.kind === 'bullet' ? line.text : line.text, TextRun),
        ...(line.kind === 'bullet' ? { bullet: { level: 0 } } : line.kind === 'numbered' ? { indent: { left: 360 } } : {}),
        spacing: { after: line.kind === 'bullet' || line.kind === 'numbered' ? 180 : 130 },
      });
    }),
  ];
  const document = new Document({ sections: [{ children: paragraphs }] });
  const blob = await Packer.toBlob(document);
  triggerDownload(blob, filename);
}

export function studyExportFilename(title: string, extension: 'pdf' | 'docx'): string {
  return `${safeFilename(title)}.${extension}`;
}
