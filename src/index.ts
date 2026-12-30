import type {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';
import { IConsoleTracker } from '@jupyterlab/console';
import { INotebookTracker } from '@jupyterlab/notebook';
import type { Kernel } from '@jupyterlab/services';

import { ask } from './ask';
import { CapabilityAnnouncer } from './capabilities';
import { onLinkClick } from './clicks';
import { insertInConsole, insertInNotebook } from './insert';
import { COMM_TARGET, PROTOCOL_VERSIONS } from './protocol';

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
    for (const tracker of [notebooks, consoles]) {
      tracker?.forEach(panel => announcer.watch(panel.sessionContext));
      tracker?.widgetAdded.connect((_, panel) =>
        announcer.watch(panel.sessionContext)
      );
    }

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

    onLinkClick(document, (anchor, link) => {
      const notebook = notebooks?.find(panel =>
        panel.content.node.contains(anchor)
      );
      const console = consoles?.find(panel => panel.node.contains(anchor));
      const panel = notebook ?? console;
      if (!panel) {
        return;
      }
      const allowed = ask(
        connection(panel.sessionContext.session?.kernel),
        link
      );
      if (notebook) {
        void insertInNotebook(notebook, anchor, link.code, allowed);
      } else if (console) {
        void insertInConsole(console, link.code, allowed);
      }
    });
  }
};

export default plugin;
