import type { Kernel } from '@jupyterlab/services';

import type { IRunLink } from './protocol';
import { COMM_TARGET, PROTOCOL_VERSION, parseAnswer } from './protocol';

/** What asking needs of a comm: JupyterLab's, or a fake in tests. */
export type IAskComm = Pick<Kernel.IComm, 'open' | 'onClose'>;

/** What asking needs of a kernel connection. */
export interface IAskKernel {
  createComm(target: string): IAskComm;
}

/**
 * Asks the kernel whether its session made a link. A link without a token isn't
 * asked about: no session can recognise it. A kernel without the target closes
 * the comm without an answer, which is a no.
 *
 * The kernel answers between cells: while one runs, the promise waits. It never
 * settles if the kernel restarts first, and the code doesn't run.
 */
export function ask(
  kernel: IAskKernel | null,
  link: IRunLink
): Promise<boolean> {
  if (kernel === null || link.token === null) {
    return Promise.resolve(false);
  }
  const { code, token } = link;
  return new Promise(resolve => {
    try {
      const comm = kernel.createComm(COMM_TARGET);
      comm.onClose = msg => resolve(parseAnswer(msg.content.data));
      comm.open({ version: PROTOCOL_VERSION, code, token });
    } catch {
      // A kernel without comms, or a connection that doesn't handle them.
      resolve(false);
    }
  });
}
