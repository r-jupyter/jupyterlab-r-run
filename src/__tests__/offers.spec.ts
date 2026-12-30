import type { ICellModel } from '@jupyterlab/cells';

import { Offers } from '../offers';

const cell = {} as ICellModel;
const other = {} as ICellModel;
const bare = { code: 'f()', token: null };

describe('Offers', () => {
  it('gives a link the token of its code, in its cell only', () => {
    const offers = new Offers();
    offers.set(cell, [{ code: 'f()', token: 'a' }]);
    expect(offers.complete(cell, bare).token).toBe('a');
    expect(offers.complete(other, bare).token).toBeNull();
    expect(offers.complete(undefined, bare).token).toBeNull();
    expect(offers.complete(cell, { code: 'g()', token: null }).token).toBe(
      null
    );
  });

  it("leaves a link's own token", () => {
    const offers = new Offers();
    offers.set(cell, [{ code: 'f()', token: 'a' }]);
    expect(offers.complete(cell, { code: 'f()', token: 'b' }).token).toBe('b');
  });

  it('forgets those of the previous run', () => {
    const offers = new Offers();
    offers.set(cell, [{ code: 'f()', token: 'a' }]);
    offers.set(cell, [{ code: 'g()', token: 'b' }]);
    expect(offers.complete(cell, bare).token).toBeNull();
  });
});
