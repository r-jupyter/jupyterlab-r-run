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
import { Watcher, linkTexts } from './text';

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
    // For the cell that runs, the kernel gives tokens to links that have none, and
    // texts to make links of.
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
        const run = parent.msg_id;
        const cell = run ? running(run) : undefined;
        if (run && links && cell) {
          offers.add(cell.model, run, links);
          if (links.some(link => link.text !== undefined)) {
            showTexts(cell, run);
          }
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
    const running = (request: string): CodeCell | undefined =>
      cells().find(
        cell =>
          cell.model.type === 'code' && runOf(cell as CodeCell) === request
      ) as CodeCell | undefined;

    /** The request that ran a cell last. */
    const runOf = (cell: CodeCell): string | undefined =>
      cell.outputArea.future?.msg.header.msg_id;

    // The text can come before or after its link, and JupyterLab writes it again
    // when more comes: links are made each time, until the cell runs again.
    const watched = new WeakMap<Cell, string>();
    const showTexts = (cell: CodeCell, run: string) => {
      const { node } = cell.outputArea;
      const update = () => {
        if (cell.isDisposed || runOf(cell) !== run) {
          return false;
        }
        linkTexts(node, offers.texts(cell.model, run));
        return true;
      };
      if (watched.get(cell) !== run) {
        watched.set(cell, run);
        new Watcher(node, update);
      } else {
        update();
      }
    };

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
