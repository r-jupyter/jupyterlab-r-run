import type { ConsolePanel } from '@jupyterlab/console';
import type { NotebookPanel } from '@jupyterlab/notebook';
import { NotebookActions } from '@jupyterlab/notebook';

/**
 * Puts the code of a link in a new cell, below the one whose output has the
 * link, and runs it if `allowed` says so. The cell is there at once: `allowed`
 * can take as long as the cell that runs. If it was edited, moved to another
 * kernel or deleted meanwhile, it doesn't run.
 */
export async function insertInNotebook(
  panel: NotebookPanel,
  anchor: Element,
  code: string,
  allowed: Promise<boolean>
): Promise<void> {
  const notebook = panel.content;
  const index = notebook.widgets.findIndex(cell => cell.node.contains(anchor));
  if (!notebook.model || notebook.model.readOnly || index < 0) {
    return;
  }
  const kernelId = panel.sessionContext.session?.kernel?.id;
  notebook.model.sharedModel.insertCell(index + 1, {
    cell_type: 'code',
    source: code,
    // As JupyterLab's own new cells: it has no output yet.
    metadata: { trusted: true }
  });
  const cell = notebook.widgets[index + 1];
  notebook.deselectAll();
  notebook.activeCellIndex = index + 1;
  notebook.mode = 'command';
  notebook.activate();
  void notebook.scrollToItem(index + 1).catch(() => undefined);

  if (!(await allowed) || cell.isDisposed) {
    return;
  }
  const position = notebook.widgets.indexOf(cell);
  if (
    position < 0 ||
    cell.model.sharedModel.getSource() !== code ||
    panel.sessionContext.session?.kernel?.id !== kernelId
  ) {
    return;
  }
  notebook.deselectAll();
  notebook.activeCellIndex = position;
  await NotebookActions.run(notebook, panel.sessionContext);
}

/**
 * Runs the code of a link in a console, as if typed, or puts it at the prompt,
 * after what is there.
 */
export async function insertInConsole(
  panel: ConsolePanel,
  code: string,
  allowed: Promise<boolean>
): Promise<void> {
  if (await allowed) {
    await panel.console.inject(code);
    return;
  }
  const prompt = panel.console.promptCell?.model.sharedModel;
  if (prompt) {
    const source = prompt.getSource();
    prompt.setSource(source ? `${source}\n${code}` : code);
    panel.console.activate();
  }
}
