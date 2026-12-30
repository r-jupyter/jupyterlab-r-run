import { parseAnswer, parseLink, parseOffer } from '../protocol';

const TOKEN = '0123456789abcdef0123456789abcdef';

describe('parseLink', () => {
  it("reads cli's links, which have no token", () => {
    expect(parseLink('x-r-run:rlang::last_trace()')).toEqual({
      code: 'rlang::last_trace()',
      token: null
    });
  });

  it('reads the token', () => {
    expect(parseLink(`x-r-run:f(1)#${TOKEN}`)).toEqual({
      code: 'f(1)',
      token: TOKEN
    });
  });

  it('leaves the code as it is', () => {
    expect(parseLink('x-r-run:f("#a") %in% x # b')).toEqual({
      code: 'f("#a") %in% x # b',
      token: null
    });
    expect(parseLink(`x-r-run:f("#a%20")\ng()#${TOKEN}`)).toEqual({
      code: 'f("#a%20")\ng()',
      token: TOKEN
    });
  });

  it('ignores other links, and links without code', () => {
    expect(parseLink('https://example.com')).toBeNull();
    expect(parseLink('x-r-run:')).toBeNull();
    expect(parseLink(`x-r-run:#${TOKEN}`)).toBeNull();
  });
});

describe('parseAnswer', () => {
  it('is a yes only when the kernel says so', () => {
    expect(parseAnswer({ run: true })).toBe(true);
    for (const data of [undefined, null, {}, { run: false }, { run: 'yes' }]) {
      expect(parseAnswer(data)).toBe(false);
    }
  });
});

describe('parseOffer', () => {
  it('reads links that have a token', () => {
    const link = { code: 'f()', token: TOKEN };
    expect(
      parseOffer({ version: 1, links: [link, { code: 'g()' }, null, 1] })
    ).toEqual([link]);
  });

  it('reads the text of a link, if any', () => {
    const link = { code: 'f()', token: TOKEN };
    expect(
      parseOffer({
        version: 1,
        links: [
          { ...link, text: 'run' },
          { ...link, text: ' ' },
          { ...link, text: 1 }
        ]
      })
    ).toEqual([{ ...link, text: 'run' }, link, link]);
  });

  it('ignores other data', () => {
    for (const data of [undefined, null, {}, { version: 2, links: [] }]) {
      expect(parseOffer(data)).toBeNull();
    }
  });
});
