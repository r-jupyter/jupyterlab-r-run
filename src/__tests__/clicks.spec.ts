import { onLinkClick } from '../clicks';

const run = jest.fn();
onLinkClick(document, run);

function click(selector: string, type = 'click', detail = 1): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    detail
  });
  document.querySelector(selector)!.dispatchEvent(event);
  return event;
}

describe('onLinkClick', () => {
  beforeEach(() => {
    run.mockClear();
    document.body.innerHTML = `
      <div class="jp-OutputArea">
        <a id="run" href="x-r-run:f(1, &quot;a&quot;)"><code>f</code></a>
        <a id="empty" href="x-r-run:">f</a>
        <a id="web" href="#there">f</a>
      </div>
      <a id="outside" href="x-r-run:f()">f</a>`;
  });

  it('calls with the code of a link, clicked on what it holds', () => {
    expect(click('#run code').defaultPrevented).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][1]).toEqual({ code: 'f(1, "a")', token: null });
  });

  it('takes a double click for one', () => {
    click('#run');
    click('#run', 'click', 2);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('never lets the browser follow a run link', () => {
    expect(click('#run', 'auxclick').defaultPrevented).toBe(true);
    expect(click('#empty').defaultPrevented).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it('leaves other links alone', () => {
    expect(click('#web').defaultPrevented).toBe(false);
    expect(click('#outside').defaultPrevented).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });
});
