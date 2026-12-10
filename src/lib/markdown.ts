/**
 * Simple markdown renderer utility.
 * Converts a subset of markdown to HTML without external libraries.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderInline(text: string): string {
  let result = text;

  // Inline code (must be before bold/italic to avoid conflicts)
  result = result.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

  // Bold **text**
  result = result.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Italic *text* (but not inside bold)
  result = result.replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, '<em>$1</em>');

  return result;
}

function mermaidEdge(line: string): { source: string; target: string } | null {
  const node = String.raw`[A-Za-z_][\w-]*(?:\s*(?:\[[^\]]*\]|\([^)]*\)|\{[^}]*\}))?`;
  const edge = String.raw`(?:-->|-\.->|==>|--o|--x|<-->|---)`;
  const regular = line.match(new RegExp(String.raw`^\s*(${node})\s*${edge}\s*(?:\|[^|]*\|\s*)?(${node})\s*$`));
  const labeled = line.match(/^\s*([A-Za-z_][\w-]*)(?:\s*\[[^\]]*\])?\s+--\s+[^-]+-->\s*([A-Za-z_][\w-]*)(?:\s*\[[^\]]*\])?\s*$/);
  const match = regular ?? labeled;
  if (!match) return null;
  const identifier = (value: string) => value.trim().match(/^[A-Za-z_][\w-]*/)?.[0] ?? '';
  const source = identifier(match[1]);
  const target = identifier(match[2]);
  return source && target ? { source, target } : null;
}

/**
 * Models sometimes return Mermaid edge lines without a code fence or graph
 * declaration. Turn those clearly diagram-like lines into renderable blocks.
 */
function normalizeBareMermaid(text: string): string {
  const output: string[] = [];
  let edges: string[] = [];
  let nodeIds = new Set<string>();
  let pendingBlankLines: string[] = [];
  let inFence = false;

  const flushEdges = () => {
    if (edges.length) {
      output.push('```mermaid', 'graph TD', ...edges, '```');
      edges = [];
      nodeIds = new Set<string>();
    }
  };

  for (const line of text.split('\n')) {
    if (line.trimStart().startsWith('```')) {
      flushEdges();
      output.push(...pendingBlankLines, line);
      pendingBlankLines = [];
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      output.push(...pendingBlankLines, line);
      pendingBlankLines = [];
      continue;
    }

    const parsedEdge = mermaidEdge(line);
    if (parsedEdge) {
      if (pendingBlankLines.length && edges.length && !nodeIds.has(parsedEdge.source)) {
        flushEdges();
        output.push(...pendingBlankLines);
      } else if (pendingBlankLines.length) {
        edges.push(...pendingBlankLines);
      }
      pendingBlankLines = [];
      edges.push(line.trim());
      nodeIds.add(parsedEdge.source);
      nodeIds.add(parsedEdge.target);
      continue;
    }

    if (line.trim() === '' && edges.length) {
      pendingBlankLines.push(line);
      continue;
    }

    flushEdges();
    output.push(...pendingBlankLines, line);
    pendingBlankLines = [];
  }

  flushEdges();
  output.push(...pendingBlankLines);
  return output.join('\n');
}

export function renderMarkdown(text: string): string {
  if (!text) return '';

  // Escape HTML in the raw input
  const escaped = escapeHtml(normalizeBareMermaid(text));

  // Split into lines
  const lines = escaped.split('\n');
  const htmlParts: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Code blocks ```
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      const langAttr = lang ? ` data-lang="${escapeHtml(lang)}"` : '';
      htmlParts.push(
        `<pre class="code-block"${langAttr}><code>${codeLines.join('\n')}</code></pre>`
      );
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      htmlParts.push(`<h3>${renderInline(line.slice(4))}</h3>`);
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      htmlParts.push(`<h2>${renderInline(line.slice(3))}</h2>`);
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      htmlParts.push(`<h1>${renderInline(line.slice(2))}</h1>`);
      i++;
      continue;
    }

    // Unordered list
    if (/^(\s*)[-*]\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length) {
        if (lines[i].trim() === '' && /^(\s*)[-*]\s+/.test(lines[i + 1] ?? '')) {
          i++;
          continue;
        }
        if (!/^(\s*)[-*]\s+/.test(lines[i])) break;
        const match = lines[i].match(/^(\s*)[-*]\s+(.*)/);
        if (match) {
          listItems.push(`<li>${renderInline(match[2])}</li>`);
        }
        i++;
      }
      htmlParts.push(`<ul>${listItems.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length) {
        if (lines[i].trim() === '' && /^\d+\.\s+/.test(lines[i + 1] ?? '')) {
          i++;
          continue;
        }
        if (!/^\d+\.\s+/.test(lines[i])) break;
        const match = lines[i].match(/^\d+\.\s+(.*)/);
        if (match) {
          listItems.push(`<li>${renderInline(match[1])}</li>`);
        }
        i++;
      }
      htmlParts.push(`<ol>${listItems.join('')}</ol>`);
      continue;
    }

    // Blank line — paragraph separator
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Regular paragraph (collect consecutive non-special lines)
    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('# ') &&
      !lines[i].startsWith('## ') &&
      !lines[i].startsWith('### ') &&
      !/^(\s*)[-*]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith('```')
    ) {
      paragraphLines.push(lines[i]);
      i++;
    }
    if (paragraphLines.length > 0) {
      htmlParts.push(`<p>${renderInline(paragraphLines.join('<br />'))}</p>`);
    }
  }

  return htmlParts.join('\n');
}
