import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { join, sep } from 'node:path';

/** Extracts selectable PDF text with page labels; scanned PDFs return no text. */
export async function extractSearchablePdfText(
  dataUrl: string,
  fileName: string,
  characterBudget: number,
): Promise<string> {
  if (characterBudget <= 0) return '';

  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const pdf = await getDocument({
    data: new Uint8Array(Buffer.from(base64, 'base64')),
    isEvalSupported: false,
    standardFontDataUrl: `${join(process.cwd(), 'node_modules', 'pdfjs-dist', 'standard_fonts')}${sep}`,
  }).promise;

  const extractedPages: string[] = [];
  let remaining = characterBudget;
  let lastPageRead = 0;

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages && remaining > 0; pageNumber++) {
      lastPageRead = pageNumber;
      const page = await pdf.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => 'str' in item ? item.str : '')
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (!pageText) continue;

      const pageLabel = `--- ${fileName}, page ${pageNumber} ---\n`;
      const available = Math.max(0, remaining - pageLabel.length);
      if (!available) break;
      const excerpt = pageText.slice(0, available);
      extractedPages.push(`${pageLabel}${excerpt}`);
      remaining -= pageLabel.length + excerpt.length;
    }

    if (lastPageRead < pdf.numPages && extractedPages.length) {
      extractedPages.push(`[Text extraction stopped at page ${lastPageRead} to fit the request limit; the full PDF is still attached for visual review.]`);
    }
    return extractedPages.join('\n\n');
  } finally {
    await pdf.destroy();
  }
}
