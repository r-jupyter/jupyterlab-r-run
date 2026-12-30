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
