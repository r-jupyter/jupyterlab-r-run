import type { IRunLink } from './protocol';
import { SCHEME, parseLink } from './protocol';

/**
 * The run link that an event is on, in an output. Links elsewhere, such as in
 * Markdown cells, are nobody's: JupyterLab removes their target.
 */
export function linkAt(
  target: EventTarget | null
): { anchor: HTMLAnchorElement; link: IRunLink | null } | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const anchor = target.closest<HTMLAnchorElement>(`a[href^="${SCHEME}"]`);
  if (anchor === null || anchor.closest('.jp-OutputArea') === null) {
    return null;
  }
  // The attribute: the property is a URL that the browser has rewritten.
  return { anchor, link: parseLink(anchor.getAttribute('href') ?? '') };
}

/**
 * Calls a function when a run link is clicked. The browser never follows such a
 * link: it would look for an application that opens it. A double click is one
 * click.
 */
export function onLinkClick(
  root: Document,
  run: (anchor: HTMLAnchorElement, link: IRunLink) => void
): void {
  const handle = (event: MouseEvent) => {
    const found = linkAt(event.target);
    if (found === null) {
      return;
    }
    event.preventDefault();
    if (event.type === 'click' && event.detail <= 1 && found.link !== null) {
      run(found.anchor, found.link);
    }
  };
  // Before the listeners of outputs, which could stop the event.
  root.addEventListener('click', handle, true);
  // The middle button.
  root.addEventListener('auxclick', handle, true);
}

/**
 * Shows what a click on a link does, when the pointer or the focus comes on it:
 * the code, and before it what `describe` says, once it is known. While it
 * isn't, as when the kernel is busy, coming back doesn't ask again.
 */
export function onLinkHover(
  root: Document,
  describe: (anchor: HTMLAnchorElement, link: IRunLink) => Promise<string>
): void {
  const pending = new WeakSet<HTMLAnchorElement>();
  const handle = (event: Event) => {
    const found = linkAt(event.target);
    if (!found?.link || pending.has(found.anchor)) {
      return;
    }
    const { anchor, link } = found;
    // Moving inside the link isn't coming on it.
    const from = (event as MouseEvent | FocusEvent).relatedTarget;
    if (from instanceof Node && anchor.contains(from)) {
      return;
    }
    anchor.title = link.code;
    pending.add(anchor);
    void describe(anchor, link)
      .then(what => {
        anchor.title = `${what}\n${link.code}`;
      })
      .finally(() => pending.delete(anchor));
  };
  root.addEventListener('mouseover', handle, true);
  root.addEventListener('focusin', handle, true);
}
