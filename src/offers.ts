import type { ICellModel } from '@jupyterlab/cells';

import type { IOfferedLink, IRunLink } from './protocol';
import { normalize } from './text';

interface IOffer {
  /** The request that ran the cell. */
  run: string;
  /** The token of each code. */
  tokens: Map<string, string | null>;
  /** The code of each text, or null when it has several. */
  texts: Map<string, string | null>;
}

/**
 * What the kernel gave for the outputs of a cell: the tokens of links which have
 * none, such as those of an error's panel, and the texts to make links of. They
 * are kept with the cell, in this page only: they don't cover the same code in
 * another cell's output, and are gone once the page reloads.
 */
export class Offers {
  /** Adds links for a run of the cell, and forgets those of its previous run. */
  add(cell: ICellModel, run: string, links: IOfferedLink[]): void {
    let offer = this._offers.get(cell);
    if (offer?.run !== run) {
      offer = { run, tokens: new Map(), texts: new Map() };
      this._offers.set(cell, offer);
    }
    for (const { code, token, text } of links) {
      offer.tokens.set(code, token);
      if (text !== undefined) {
        const key = normalize(text);
        const other = offer.texts.get(key);
        offer.texts.set(
          key,
          other === undefined || other === code ? code : null
        );
      }
    }
  }

  /** The link, with the token that the kernel gave for it in this cell. */
  complete(cell: ICellModel | undefined, link: IRunLink): IRunLink {
    if (link.token !== null || cell === undefined) {
      return link;
    }
    const token = this._offers.get(cell)?.tokens.get(link.code) ?? null;
    return { code: link.code, token };
  }

  /**
   * The code of each text to make a link of, for a run of the cell. A text with
   * several codes isn't one: nothing says which is which.
   */
  texts(cell: ICellModel, run: string): Map<string, string> {
    const codes = new Map<string, string>();
    const offer = this._offers.get(cell);
    if (offer?.run === run) {
      offer.texts.forEach((code, text) => {
        if (code !== null) {
          codes.set(text, code);
        }
      });
    }
    return codes;
  }

  private readonly _offers = new WeakMap<ICellModel, IOffer>();
}
