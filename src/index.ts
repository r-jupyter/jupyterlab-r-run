import type {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';
import type { ISessionContext } from '@jupyterlab/apputils';
import type { Cell, CodeCell } from '@jupyterlab/cells';
import { IConsoleTracker } from '@jupyterlab/console';
import { INotebookTracker } from '@jupyterlab/notebook';
import type { Kernel } from '@jupyterlab/services';

import { ask } from './ask';
import { CapabilityAnnouncer } from './capabilities';
import { onLinkClick, onLinkHover } from './clicks';
import { insertInConsole, insertInNotebook } from './insert';
import { Offers } from './offers';
import type { IRunLink } from './protocol';
import { COMM_TARGET, PROTOCOL_VERSIONS, parseOffer } from './protocol';

const plugin: JupyterFrontEndPlugin<void> = {
  id: '@r-jupyter/jupyterlab-run:plugin',
  description: 'Runs the code of links in outputs, in a new cell',
  autoStart: true,
  optional: [INotebookTracker, IConsoleTracker],
  activate: (
    _: JupyterFrontEnd,
    notebooks: INotebookTracker | null,
    consoles: IConsoleTracker | null
  ) => {
    const announcer = new CapabilityAnnouncer({
      [COMM_TARGET]: { protocols: PROTOCOL_VERSIONS }
    });
    // The kernel gives tokens to links that have none, for the cell that runs.
    const offers = new Offers();
    const registered = new WeakSet<Kernel.IKernelConnection>();
    const register = (sessionContext: ISessionContext) => {
      const kernel = sessionContext.session?.kernel;
      if (!kernel?.handleComms || registered.has(kernel)) {
        return;
      }
      registered.add(kernel);
      kernel.registerCommTarget(COMM_TARGET, (_, msg) => {
        const links = parseOffer(msg.content.data);
        const parent = msg.parent_header as { msg_id?: string };
        const cell = parent.msg_id ? running(parent.msg_id) : undefined;
        if (links && cell) {
          offers.set(cell.model, links);
        }
      });
    };

    // The comm target first: the kernel may open a comm as soon as it hears.
    const follow = (sessionContext: ISessionContext) => {
      register(sessionContext);
      sessionContext.kernelChanged.connect(register);
      announcer.watch(sessionContext);
    };
    for (const tracker of [notebooks, consoles]) {
      tracker?.forEach(panel => follow(panel.sessionContext));
      tracker?.widgetAdded.connect((_, panel) => follow(panel.sessionContext));
    }

    /** Every cell of the page, in notebooks and consoles. */
    const cells = (): Cell[] => {
      const all: Cell[] = [];
      notebooks?.forEach(panel => all.push(...panel.content.widgets));
      consoles?.forEach(panel => all.push(...panel.console.cells));
      return all;
    };

    /** The cell whose code runs as this request. */
    const running = (request: string): Cell | undefined =>
      cells().find(
        cell =>
          cell.model.type === 'code' &&
          (cell as CodeCell).outputArea.future?.msg.header.msg_id === request
      );

    // In a page, one connection per kernel handles comms: a console opened on a
    // notebook's kernel asks through the notebook's.
    const connection = (
      kernel: Kernel.IKernelConnection | null | undefined
    ): Kernel.IKernelConnection | null => {
      if (!kernel || kernel.handleComms) {
        return kernel ?? null;
      }
      for (const tracker of [notebooks, consoles]) {
        const panel = tracker?.find(({ sessionContext }) => {
          const other = sessionContext.session?.kernel;
          return other?.id === kernel.id && other.handleComms;
        });
        if (panel) {
          return panel.sessionContext.session?.kernel ?? null;
        }
      }
      return null;
    };

    /** Where a link is, and whether the kernel says that a click runs it. */
    const locate = (anchor: HTMLAnchorElement, link: IRunLink) => {
      const notebook = notebooks?.find(panel =>
        panel.content.node.contains(anchor)
      );
      const console = consoles?.find(panel => panel.node.contains(anchor));
      const panel = notebook ?? console;
      if (!panel) {
        return null;
      }
      const cell = cells().find(cell => cell.node.contains(anchor));
      const allowed = ask(
        connection(panel.sessionContext.session?.kernel),
        offers.complete(cell?.model, link)
      );
      return { notebook, console, allowed };
    };

    onLinkClick(document, (anchor, link) => {
      const place = locate(anchor, link);
      if (place?.notebook) {
        void insertInNotebook(place.notebook, anchor, link.code, place.allowed);
      } else if (place?.console) {
        void insertInConsole(place.console, link.code, place.allowed);
      }
    });

    onLinkHover(document, async (anchor, link) => {
      const place = locate(anchor, link);
      const runs = (await place?.allowed) ?? false;
      if (place?.console && !place.notebook) {
        return runs ? 'Run:' : 'Put at the prompt, without running:';
      }
      return runs
        ? 'Run in a new cell:'
        : 'Insert in a new cell, without running:';
    });
  }
};

export default plugin;
