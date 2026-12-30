import type { IAskComm } from '../ask';
import { ask } from '../ask';

const LINK = { code: 'f()', token: '0123456789abcdef0123456789abcdef' };

class FakeComm implements IAskComm {
  open(data?: unknown): never {
    this.opened = data;
    return undefined as never;
  }
  onClose: IAskComm['onClose'] = () => undefined;
  opened: unknown = null;
}

describe('ask', () => {
  it('sends the code and its token, and waits for the answer', async () => {
    const comm = new FakeComm();
    const targets: string[] = [];
    const kernel = {
      createComm: (target: string) => {
        targets.push(target);
        return comm;
      }
    };
    const yes = ask(kernel, LINK);
    expect(targets).toEqual(['r-jupyter.run']);
    expect(comm.opened).toEqual({ version: 1, ...LINK });
    void comm.onClose({ content: { data: { run: true } } } as never);
    expect(await yes).toBe(true);
  });

  it('takes a comm closed without an answer for a no', async () => {
    const comm = new FakeComm();
    const no = ask({ createComm: () => comm }, LINK);
    void comm.onClose({ content: {} } as never);
    expect(await no).toBe(false);
  });

  it("doesn't ask about a link without a token", async () => {
    const createComm = jest.fn();
    expect(await ask({ createComm }, { code: 'f()', token: null })).toBe(false);
    expect(createComm).not.toHaveBeenCalled();
  });

  it('is a no without a kernel, or one without comms', async () => {
    expect(await ask(null, LINK)).toBe(false);
    const createComm = () => {
      throw new Error('Comms are disabled on this kernel connection');
    };
    expect(await ask({ createComm }, LINK)).toBe(false);
  });
});
