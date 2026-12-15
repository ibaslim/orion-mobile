/**
 * A small markdown reader for report text, drawn by `components/ui/markdown.tsx`. What it doesn't
 * know stays as written, so plain text comes out as plain text. It differs from standard markdown
 * where exploit write-ups would lose something: single line breaks are kept (as on the web), HTML
 * tags are shown rather than removed, images become links (loading one would tell its site the
 * user's IP address), and lines indented by four spaces aren't code.
 */

/** A run of text with one look. */
export type Span = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  code?: boolean;
  /** Where it links to. */
  href?: string;
};

export type ListItem = { marker: string; /** A task's box; undefined when it isn't one. */ checked?: boolean; blocks: Block[] };

export type Block =
  | { kind: 'heading'; level: number; spans: Span[] }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'code'; code: string; language?: string }
  | { kind: 'quote'; blocks: Block[] }
  | { kind: 'list'; items: ListItem[] }
  | { kind: 'table'; header: Span[][]; rows: Span[][][] }
  | { kind: 'rule' };

type Look = Omit<Span, 'text'>;

/** Lists and quotes inside each other, and bold inside links, are followed this deep. */
const MAX_DEPTH = 6;
/** Long text and lists are split into pieces this size, so no single block is slow to draw. */
const PARAGRAPH_LINES = 30;
const LINE_LENGTH = 3_000;
const LIST_ITEMS = 30;
const HEADING_LENGTH = 300;
/** A link's label and its address are looked for this far. */
const LINK_LENGTH = 600;

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'", nbsp: ' ' };

const isWord = (char: string | undefined) => !!char && /[\p{L}\p{N}_]/u.test(char);
const isSpace = (char: string | undefined) => !char || /\s/.test(char);

/** The end of a link's "(address)" opening at `open`, following brackets inside the address. */
function closingBracket(text: string, open: number, left: string, right: string): number {
  let depth = 0;
  for (let i = open; i < text.length && i < open + LINK_LENGTH; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === left) depth++;
    else if (text[i] === right && --depth === 0) return i;
  }
  return -1;
}

/**
 * Where the emphasis opened by `mark` at `start` ends. `'symbol'` when nothing opens here, and
 * `'unclosed'` when no end follows, which then holds for every later `mark` in the text too.
 */
function closingMark(text: string, start: number, mark: string): number | 'symbol' | 'unclosed' {
  const inner = start + mark.length;
  if (isSpace(text[inner])) return 'symbol';
  // "my_file_name" and "a*b*c" are not emphasis.
  const strict = mark.length === 1 || mark[0] === '_';
  if (strict && isWord(text[start - 1])) return 'symbol';
  for (let at = text.indexOf(mark, inner + 1); at >= 0; at = text.indexOf(mark, at + 1)) {
    // In "**a *b***" the outer mark is the last two stars.
    while (mark.length === 2 && text[at + 2] === mark[0]) at++;
    const doubled = mark.length === 1 && (text[at + 1] === mark || text[at - 1] === mark);
    if (!doubled && !isSpace(text[at - 1]) && text[at - 1] !== '\\' && !(strict && isWord(text[at + mark.length])))
      return at;
  }
  return 'unclosed';
}

export function parseInline(text: string, look: Look = {}, depth = 0): Span[] {
  const spans: Span[] = [];
  let plain = '';
  const flush = () => {
    if (plain) spans.push({ ...look, text: plain });
    plain = '';
  };
  const nest = (inner: string, extra: Look) => {
    flush();
    if (depth >= MAX_DEPTH) spans.push({ ...look, ...extra, text: inner });
    else spans.push(...parseInline(inner, { ...look, ...extra }, depth + 1));
  };
  // Marks already found to have no end, so a line full of them isn't searched again for each.
  const unclosed = new Set<string>();

  let i = 0;
  while (i < text.length) {
    const char = text[i];

    if (char === '\\' && /[!-/:-@[-`{-~]/.test(text[i + 1] ?? '')) {
      plain += text[i + 1];
      i += 2;
      continue;
    }

    if (char === '`') {
      const ticks = /^`+/.exec(text.slice(i, i + 20))?.[0] ?? '`';
      const end = unclosed.has(ticks) ? -1 : text.indexOf(ticks, i + ticks.length);
      if (end >= 0) {
        flush();
        const code = text.slice(i + ticks.length, end);
        // "`` `x` ``" is padded so it can hold backticks.
        spans.push({ ...look, code: true, text: /^ .*\S.* $/.test(code) ? code.slice(1, -1) : code });
        i = end + ticks.length;
      } else {
        unclosed.add(ticks);
        plain += ticks;
        i += ticks.length;
      }
      continue;
    }

    const image = char === '!' && text[i + 1] === '[';
    if ((char === '[' || image) && !look.href) {
      const open = image ? i + 1 : i;
      const close = closingBracket(text, open, '[', ']');
      const end = close >= 0 && text[close + 1] === '(' ? closingBracket(text, close + 1, '(', ')') : -1;
      if (end >= 0) {
        const label = text.slice(open + 1, close).trim();
        // The address, without <> around it or a "title" after it.
        const href = text.slice(close + 2, end).trim().split(/\s/)[0].replace(/^<|>$/g, '');
        if (href) {
          nest(image ? `Image: ${label || href}` : label || href, { href });
          i = end + 1;
          continue;
        }
      }
    }

    if ((char === 'h' || char === '<') && !look.href && !isWord(text[i - 1])) {
      const found = /^<?(https?:\/\/[^\s<>"'`|\\]+)>?/i.exec(text.slice(i, i + LINE_LENGTH));
      if (found) {
        let href = found[1];
        let length = found[0].length;
        if (char === 'h') {
          // The full stop or bracket after an address isn't part of it, unless the bracket opened in it.
          href = href.replace(/[.,;:!?*_~\]}]+$/, '');
          if (href.endsWith(')') && !href.includes('(')) href = href.replace(/[).,;:!?]+$/, '');
          length = href.length;
        }
        flush();
        spans.push({ ...look, text: href, href });
        i += length;
        continue;
      }
    }

    if (char === '*' || char === '_' || char === '~') {
      const double = text[i + 1] === char;
      const mark = double ? char + char : char;
      // One "~" means nothing ("~5 minutes").
      if (mark !== '~' && !unclosed.has(mark)) {
        const end = closingMark(text, i, mark);
        if (typeof end === 'number') {
          nest(
            text.slice(i + mark.length, end),
            char === '~' ? { strike: true } : double ? { bold: true } : { italic: true },
          );
          i = end + mark.length;
          continue;
        }
        if (end === 'unclosed') unclosed.add(mark);
      }
      plain += mark;
      i += mark.length;
      continue;
    }

    if (char === '<') {
      const lineBreak = /^<br ?\/?>\n?/i.exec(text.slice(i, i + 8));
      if (lineBreak) {
        plain += '\n';
        i += lineBreak[0].length;
        continue;
      }
    }

    if (char === '&') {
      const entity = /^&(lt|gt|amp|quot|#39|nbsp);/.exec(text.slice(i, i + 8));
      if (entity) {
        plain += ENTITIES[entity[1]];
        i += entity[0].length;
        continue;
      }
    }

    plain += char;
    i++;
  }
  flush();
  return spans;
}

const FENCE = /^\s*(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})\s+(\S.*)$/;
const RULE = /^ {0,3}([-*_])(?: *\1){2,} *$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])( +)(\S.*)$/;
const TABLE_RULE = /^ *\|?[ :|-]*-[ :|-]*$/;

const indentOf = (line: string) => line.length - line.trimStart().length;
const isBlank = (line: string | undefined) => line === undefined || line.trim() === '';

/** A table row's cells; "\|" is a bar inside a cell. */
function cells(line: string): Span[][] {
  const row = line.trim().replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1');
  return row.split(/(?<!\\)\|/).map((cell) => parseInline(cell.trim().replace(/\\\|/g, '|')));
}

const startsTable = (lines: string[], i: number) =>
  lines[i].includes('|') &&
  lines[i].length <= LINE_LENGTH &&
  lines[i + 1] !== undefined &&
  lines[i + 1].includes('|') &&
  TABLE_RULE.test(lines[i + 1]);

/**
 * A heading, unless the next or previous line starts the same way: a run of "# …" lines is a
 * script's comments (Exploit-DB entries open with one), not a stack of titles.
 */
function headingAt(lines: string[], i: number): RegExpExecArray | null {
  const found = lines[i].length <= HEADING_LENGTH ? HEADING.exec(lines[i]) : null;
  if (!found) return null;
  const same = (line: string | undefined) => line !== undefined && /^ {0,3}(#+)(?:\s|$)/.exec(line)?.[1] === found[1];
  return same(lines[i - 1]) || same(lines[i + 1]) ? null : found;
}

/** Whether a line ends the paragraph before it. */
function startsBlock(lines: string[], i: number): boolean {
  const line = lines[i];
  const item = ITEM.exec(line);
  return (
    FENCE.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    headingAt(lines, i) !== null ||
    startsTable(lines, i) ||
    // A line that only happens to start with a number ("2024. …") goes on as text.
    (item !== null && (!/\d/.test(item[2]) || /^1[.)]$/.test(item[2])))
  );
}

/** A list from line `start`: its items, and the line after it. */
function readList(lines: string[], start: number, depth: number): { items: ListItem[]; next: number } {
  const first = ITEM.exec(lines[start])!;
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items: ListItem[] = [];
  let i = start;

  while (i < lines.length) {
    const found = ITEM.exec(lines[i]);
    if (!found || RULE.test(lines[i]) || /\d/.test(found[2]) !== ordered) break;
    if (Math.abs(found[1].length - base) > 1) break;

    const inside = found[1].length + found[2].length + 1;
    const task = /^\[([ xX])\]\s+(.*)$/.exec(found[4]);
    const own = [task ? task[2] : found[4]];
    i++;
    while (i < lines.length) {
      if (isBlank(lines[i])) {
        // A blank line belongs to the item only when indented text follows it.
        let after = i;
        while (after < lines.length && isBlank(lines[after])) after++;
        if (after >= lines.length || indentOf(lines[after]) < Math.min(inside, base + 2)) break;
        own.push('');
        i = after;
      } else if (indentOf(lines[i]) > base + 1) {
        own.push(lines[i].slice(Math.min(indentOf(lines[i]), inside)));
        i++;
      } else break;
    }
    items.push({
      // Numbers count on from the first, as many lists are written "1. 1. 1.".
      marker: ordered ? `${parseInt(first[2], 10) + items.length}.` : '•',
      checked: task ? task[1] !== ' ' : undefined,
      blocks: depth >= MAX_DEPTH ? [{ kind: 'paragraph', spans: [{ text: own.join('\n') }] }] : parse(own, depth + 1),
    });

    // Items may have blank lines between them.
    let after = i;
    while (after < lines.length && isBlank(lines[after])) after++;
    if (after < lines.length && ITEM.test(lines[after])) i = after;
  }
  return { items, next: i };
}

function parse(lines: string[], depth: number): Block[] {
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const indent = indentOf(line);
      const code: string[] = [];
      i++;
      // One never closed runs to the end, as a cut-off record leaves it.
      while (i < lines.length && !(lines[i].trim().startsWith(fence[1]) && /^[`~]+$/.test(lines[i].trim()))) {
        code.push(lines[i].slice(Math.min(indentOf(lines[i]), indent)));
        i++;
      }
      i++;
      if (code.some((row) => !isBlank(row)))
        blocks.push({ kind: 'code', code: code.join('\n'), language: fence[2] || undefined });
      continue;
    }

    const heading = headingAt(lines, i);
    if (heading) {
      blocks.push({ kind: 'heading', level: heading[1].length, spans: parseInline(heading[2].replace(/\s#+\s*$/, '').trim()) });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ kind: 'rule' });
      i++;
      continue;
    }

    if (QUOTE.test(line) && depth < MAX_DEPTH) {
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(lines[i++].replace(QUOTE, ''));
      blocks.push({ kind: 'quote', blocks: parse(quoted, depth + 1) });
      continue;
    }

    if (startsTable(lines, i)) {
      const header = cells(line);
      const rows: Span[][][] = [];
      i += 2;
      while (i < lines.length && !isBlank(lines[i]) && lines[i].includes('|')) rows.push(cells(lines[i++]));
      blocks.push({ kind: 'table', header, rows });
      continue;
    }

    if (ITEM.test(line)) {
      const { items, next } = readList(lines, i, depth);
      for (let at = 0; at < items.length; at += LIST_ITEMS)
        blocks.push({ kind: 'list', items: items.slice(at, at + LIST_ITEMS) });
      i = next;
      continue;
    }

    const text: string[] = [];
    let length = 0;
    let underline: string | undefined;
    do {
      text.push(lines[i++].trimEnd());
      length += text[text.length - 1].length;
      // "Title" over "=====" or "-----" is a heading.
      if (text.length === 1 && text[0].length <= HEADING_LENGTH && /^ {0,3}(={3,}|-{3,})\s*$/.test(lines[i] ?? ''))
        underline = lines[i++].trim();
    } while (
      !underline &&
      i < lines.length &&
      text.length < PARAGRAPH_LINES &&
      length < LINE_LENGTH &&
      !isBlank(lines[i]) &&
      !startsBlock(lines, i)
    );
    if (underline) blocks.push({ kind: 'heading', level: underline[0] === '=' ? 1 : 2, spans: parseInline(text[0].trim()) });
    else blocks.push({ kind: 'paragraph', spans: parseInline(text.join('\n')) });
  }
  return blocks;
}

/** Markdown as blocks to draw, top to bottom. */
export function parseMarkdown(source: string): Block[] {
  const lines = source
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .split('\n')
    .flatMap((line) =>
      line.length > LINE_LENGTH ? (line.match(new RegExp(`[^]{1,${LINE_LENGTH}}`, 'g')) ?? [line]) : [line],
    );
  return parse(lines, 0);
}
