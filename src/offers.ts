import type { ICellModel } from '@jupyterlab/cells';

import type { IRunLink } from './protocol';

/**
 * The tokens that the kernel gave for links in the outputs of a cell which have
 * none, such as those of an error's panel. They are kept with the cell, in this
 * page only: they don't cover the same code in another cell's output, and are
 * gone once the page reloads.
 */
export class Offers {
  /** Replaces what the kernel gave for the cell's previous run. */
  set(cell: ICellModel, links: IRunLink[]): void {
    this._tokens.set(cell, new Map(links.map(link => [link.code, link.token])));
  }

  /** The link, with the token that the kernel gave for it in this cell. */
  complete(cell: ICellModel | undefined, link: IRunLink): IRunLink {
    if (link.token !== null || cell === undefined) {
      return link;
    }
    const token = this._tokens.get(cell)?.get(link.code) ?? null;
    return { code: link.code, token };
  }

  private readonly _tokens = new WeakMap<
    ICellModel,
    Map<string, string | null>
  >();
}
