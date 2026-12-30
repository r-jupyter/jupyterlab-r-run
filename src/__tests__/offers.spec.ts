import type { ICellModel } from '@jupyterlab/cells';

import { Offers } from '../offers';

const cell = {} as ICellModel;
const other = {} as ICellModel;
const bare = { code: 'f()', token: null };

describe('Offers', () => {
  it('gives a link the token of its code, in its cell only', () => {
    const offers = new Offers();
    offers.add(cell, 'run 1', [{ code: 'f()', token: 'a' }]);
    expect(offers.complete(cell, bare).token).toBe('a');
    expect(offers.complete(other, bare).token).toBeNull();
    expect(offers.complete(undefined, bare).token).toBeNull();
    expect(offers.complete(cell, { code: 'g()', token: null }).token).toBe(
      null
    );
  });

  it("leaves a link's own token", () => {
    const offers = new Offers();
    offers.add(cell, 'run 1', [{ code: 'f()', token: 'a' }]);
    expect(offers.complete(cell, { code: 'f()', token: 'b' }).token).toBe('b');
  });

  it('forgets those of the previous run', () => {
    const offers = new Offers();
    offers.add(cell, 'run 1', [{ code: 'f()', token: 'a' }]);
    offers.add(cell, 'run 2', [{ code: 'g()', token: 'b' }]);
    expect(offers.complete(cell, bare).token).toBeNull();
  });

  it('adds those of the same run', () => {
    const offers = new Offers();
    offers.add(cell, 'run 1', [{ code: 'f()', token: 'a' }]);
    offers.add(cell, 'run 1', [{ code: 'g()', token: 'b' }]);
    expect(offers.complete(cell, bare).token).toBe('a');
  });

  it('has the texts of a run, but those with several codes', () => {
    const offers = new Offers();
    offers.add(cell, 'run 1', [
      { code: 'f()', token: 'a', text: '`do\n  this`' },
      { code: 'f()', token: 'a', text: '`do this`' },
      { code: 'f()', token: 'a', text: '`here`' },
      { code: 'g()', token: 'b', text: '`here`' },
      { code: 'f()', token: 'a', text: '`here`' },
      { code: 'h()', token: 'c' }
    ]);
    expect(offers.texts(cell, 'run 1')).toEqual(
      new Map([['`do this`', 'f()']])
    );
    expect(offers.texts(cell, 'run 2').size).toBe(0);
    expect(offers.texts(other, 'run 1').size).toBe(0);
  });
});
