import { Watcher, linkTexts, normalize } from '../text';

const output = (html: string): HTMLElement => {
  const node = document.createElement('div');
  node.innerHTML = `<div class="jp-RenderedText"><pre>${html}</pre></div>`;
  return node;
};

const links = (node: HTMLElement) =>
  Array.from(node.querySelectorAll('a')).map(a => [
    a.getAttribute('href'),
    a.textContent
  ]);

const codes = (...pairs: [string, string][]) =>
  new Map(pairs.map(([text, code]) => [normalize(text), code]));

describe('linkTexts', () => {
  it('makes a link of each text, and leaves the output as it reads', () => {
    const node = output('Run `f()` or `g("a", 1)`, then `f()`.');
    const before = node.textContent;
    linkTexts(node, codes(['`f()`', 'pkg::f()'], ['`g("a", 1)`', 'g("a", 1)']));
    expect(links(node)).toEqual([
      ['x-r-run:pkg::f()', 'f()'],
      ['x-r-run:g("a", 1)', 'g("a", 1)'],
      ['x-r-run:pkg::f()', 'f()']
    ]);
    expect(node.textContent).toBe(before);
  });

  it('can be called again, with more text', () => {
    const node = output('Run `f()`.');
    const all = codes(['`f()`', 'f()']);
    linkTexts(node, all);
    node.querySelector('pre')!.append('Or `f()`.');
    linkTexts(node, all);
    linkTexts(node, all);
    expect(links(node).length).toBe(2);
    expect(node.textContent).toBe('Run `f()`.Or `f()`.');
  });

  it('finds a text over several lines, or with colours', () => {
    const node = output(
      'Run `f(a =\n  1)` or `<span>g(</span><b>1</b>)`<i>!</i>'
    );
    const before = node.textContent;
    linkTexts(node, codes(['`f(a = 1)`', 'f(a = 1)'], ['`g(1)`', 'g(1)']));
    expect(links(node)).toEqual([
      ['x-r-run:f(a = 1)', 'f(a =\n  1)'],
      ['x-r-run:g(1)', 'g('],
      ['x-r-run:g(1)', '1'],
      ['x-r-run:g(1)', ')']
    ]);
    expect(node.textContent).toBe(before);
  });

  it('prefers the longest, and keeps backticks of the code', () => {
    const node = output('see this place, see, `` f(`a`) ``');
    linkTexts(
      node,
      codes(['see', 'a()'], ['see this place', 'b()'], ['`` f(`a`) ``', 'c()'])
    );
    expect(links(node)).toEqual([
      ['x-r-run:b()', 'see this place'],
      ['x-r-run:a()', 'see'],
      ['x-r-run:c()', 'f(`a`)']
    ]);
  });

  it('leaves other links and other outputs', () => {
    const node = output('<a href="https://a.b">`f()`</a>');
    node.append('`f()`');
    linkTexts(node, codes(['`f()`', 'f()']));
    linkTexts(node, new Map());
    expect(links(node)).toEqual([['https://a.b', '`f()`']]);
  });
});

describe('Watcher', () => {
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  it('updates when the content changes, until told to stop', async () => {
    const node = document.createElement('div');
    let calls = 0;
    new Watcher(node, () => {
      calls++;
      // Its own change isn't one.
      node.append('mine');
      return calls < 2;
    });
    await wait(150);
    expect(calls).toBe(1);
    node.append('a');
    node.append('b');
    await wait(200);
    expect(calls).toBe(2);
    node.append('c');
    await wait(200);
    expect(calls).toBe(2);
  });
});
