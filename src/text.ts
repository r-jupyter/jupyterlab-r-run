import { SCHEME } from './protocol';

/** The class of the outputs that JupyterLab shows as text. */
const TEXT = '.jp-RenderedText pre';

/** How a text reads, wherever its lines break. */
export function normalize(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Finds these texts, wherever their lines break. The longest come first. */
function finder(texts: Iterable<string>): RegExp {
  const patterns = Array.from(texts)
    .sort((a, b) => b.length - a.length)
    .map(text =>
      text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')
    );
  return new RegExp(patterns.join('|'), 'g');
}

function findAll(find: RegExp, text: string): RegExpExecArray[] {
  const matches: RegExpExecArray[] = [];
  find.lastIndex = 0;
  for (let match = find.exec(text); match; match = find.exec(text)) {
    matches.push(match);
  }
  return matches;
}

interface IPiece {
  node: Text;
  start: number;
  end: number;
}

function textNodes(root: Element): IPiece[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const pieces: IPiece[] = [];
  let start = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    pieces.push({ node, start, end: start + node.length });
    start += node.length;
  }
  return pieces;
}

/** Puts a link around a part of a text node. What is before stays in it. */
function wrap(node: Text, from: number, to: number, code: string): void {
  const part = from > 0 ? node.splitText(from) : node;
  if (to - from < part.length) {
    part.splitText(to - from);
  }
  const anchor = document.createElement('a');
  anchor.setAttribute('href', `${SCHEME}${code}`);
  part.replaceWith(anchor);
  anchor.append(part);
}

/**
 * Puts links around texts, in the text outputs of a cell. `codes` has the code
 * of each text, normalized. The backticks around a text stay out of its link.
 *
 * Colours split a text over several nodes: each gets its link, as moving them
 * into one would break how JupyterLab adds to an output. Texts that are in a
 * link already are left as they are, so this can be called again.
 */
export function linkTexts(
  root: Element,
  codes: ReadonlyMap<string, string>
): void {
  if (codes.size === 0) {
    return;
  }
  const find = finder(codes.keys());
  for (const pre of Array.from(root.querySelectorAll(TEXT))) {
    const matches = findAll(find, pre.textContent ?? '');
    if (matches.length === 0) {
      continue;
    }
    const pieces = textNodes(pre);
    // From the end, so that what comes before doesn't move.
    let last = pieces.length - 1;
    for (const match of matches.reverse()) {
      const code = codes.get(normalize(match[0]));
      const ticks = /^(`+\s?)[^]*?(\s?`+)$/.exec(match[0]);
      const from = match.index + (ticks?.[1].length ?? 0);
      const to = match.index + match[0].length - (ticks?.[2].length ?? 0);
      while (last > 0 && pieces[last].start >= to) {
        last--;
      }
      let first = last;
      while (first > 0 && pieces[first].start > from) {
        first--;
      }
      const inside = pieces.slice(first, last + 1);
      if (
        code === undefined ||
        inside.some(({ node }) => node.parentElement?.closest('a'))
      ) {
        continue;
      }
      for (const { node, start, end } of inside.reverse()) {
        const [a, b] = [Math.max(from, start), Math.min(to, end)];
        // Not the line breaks and indentation between two parts.
        if (node.data.slice(a - start, b - start).trim()) {
          wrap(node, a - start, b - start, code);
        }
      }
    }
  }
}

/** The shortest time between two updates, in milliseconds. */
const DELAY = 50;

/**
 * Calls `update` now, and after the content of a node changes, until it returns
 * false. Its own changes don't count. It never takes more than a small part of
 * the time, however long the output.
 */
export class Watcher {
  constructor(node: Node, update: () => boolean) {
    this._node = node;
    this._update = update;
    this._observer = new MutationObserver(() => this._schedule(this._delay));
    this._schedule(0);
  }

  private _schedule(delay: number): void {
    if (!this._pending) {
      this._pending = true;
      window.setTimeout(() => this._run(), delay);
    }
  }

  private _run(): void {
    this._pending = false;
    this._observer.disconnect();
    const start = performance.now();
    if (this._update()) {
      this._observer.observe(this._node, {
        childList: true,
        characterData: true,
        subtree: true
      });
    }
    this._delay = Math.max(DELAY, 10 * (performance.now() - start));
  }

  private _pending = false;
  private _delay = DELAY;
  private readonly _node: Node;
  private readonly _update: () => boolean;
  private readonly _observer: MutationObserver;
}
