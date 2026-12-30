import { expect, test } from '@jupyterlab/galata';
import type { IJupyterLabPageFixture } from '@jupyterlab/galata';

/**
 * The extension follows the protocol, not R. These tests run with R and
 * jupyter.run, in the xeus-r kernel:
 *
 *   RUN_KERNEL=xr jlpm playwright test
 *
 * and, by default, with the Python kernel, which JupyterLab installs, and plays
 * the R package's part with a few lines over `comm`.
 */
const KERNEL = process.env.RUN_KERNEL ?? 'python3';

const SAVED = 'f'.repeat(32);

/** The same cells, in each language. */
const CODE: Record<string, Record<string, string>> = {
  python3: {
    setup: [
      'import html, uuid',
      'from IPython.display import HTML',
      '_links = {}',
      'def link(code):',
      '    token = uuid.uuid4().hex',
      '    _links[token] = code',
      '    code = html.escape(code)',
      '    return HTML(f\'<a href="x-r-run:{code}#{token}">{code}</a>\')',
      'def _on_open(comm, msg):',
      '    data = msg["content"]["data"]',
      '    comm.close({"run": _links.get(data["token"]) == data["code"]})',
      'get_ipython().kernel.comm_manager.register_target(',
      '    "r-jupyter.run", _on_open)'
    ].join('\n'),
    link: 'link("print(\'ran\', 6 * 7)")',
    slow: 'import time; time.sleep(3)',
    saved: `HTML('<a href="x-r-run:print(6 * 7)#${SAVED}">saved</a>')`,
    cli: 'HTML(\'<a href="x-r-run:print(6 * 7)">cli</a>\')',
    offer: [
      'from comm import create_comm',
      '_links["a" * 32] = "print(6 * 7)"',
      'create_comm(target_name="r-jupyter.run", data={"version": 1,',
      '    "links": [{"code": "print(6 * 7)", "token": "a" * 32}]}).close()',
      'HTML(\'<a href="x-r-run:print(6 * 7)">offer</a>\')'
    ].join('\n')
  },
  xr: {
    setup: [
      'library(jupyter.run)',
      'html <- function(x) hera::display_data(list("text/html" = x))'
    ].join('\n'),
    link: 'run_link("cat(\'ran\', 6 * 7)")',
    slow: 'Sys.sleep(3)',
    saved: `html('<a href="x-r-run:print(6 * 7)#${SAVED}">saved</a>')`,
    cli: 'html(\'<a href="x-r-run:print(6 * 7)">cli</a>\')',
    offer: [
      'comm <- hera::comm_new("r-jupyter.run")',
      'comm$open(list(version = 1L, links = list(list(code = "print(6 * 7)",',
      '  token = jupyter.run:::link_token("print(6 * 7)")))))',
      'comm$close()',
      'html(\'<a href="x-r-run:print(6 * 7)">offer</a>\')'
    ].join('\n')
  }
};
const code = CODE[KERNEL];

/**
 * Sets the code of a cell. Galata types it, and the editor's own indentation
 * then changes code of several lines.
 */
const setSource = (page: IJupyterLabPageFixture, index: number, code: string) =>
  page.evaluate(
    ({ index, code }) => {
      const panel = window.jupyterapp.shell.currentWidget as any;
      panel.content.widgets[index].model.sharedModel.setSource(code);
    },
    { index, code }
  );

/** A notebook with these cells, which ran. */
async function notebook(
  page: IJupyterLabPageFixture,
  ...cells: string[]
): Promise<void> {
  await page.notebook.createNew(undefined, { kernel: KERNEL });
  await setSource(page, 0, code.setup);
  await page.notebook.runCell(0, true);
  for (const [i, cell] of cells.entries()) {
    await page.notebook.addCell('code', '');
    await setSource(page, i + 1, cell);
    await page.notebook.runCell(i + 1, true);
  }
}

const links = (page: IJupyterLabPageFixture) =>
  page.locator('.jp-NotebookPanel .jp-OutputArea a[href^="x-r-run:"]');

const cellTexts = (page: IJupyterLabPageFixture) =>
  page.evaluate(() => {
    const panel = window.jupyterapp.shell.currentWidget as any;
    return panel.content.widgets.map((cell: any) => ({
      source: cell.model.sharedModel.getSource() as string,
      count: (cell.model.executionCount ?? null) as number | null
    }));
  });

test.describe.configure({ mode: 'parallel' });

test.describe('run links', () => {
  test('a link of this session runs in a new cell below', async ({ page }) => {
    await notebook(page, code.link);
    await page.notebook.addCell('code', 'last');
    await links(page).first().click();
    const output = page.locator('.jp-Cell').nth(2).locator('.jp-OutputArea');
    await expect(output).toContainText('ran 42');
    const cells = await cellTexts(page);
    expect(cells.length).toBe(4);
    expect(cells[2].source).toMatch(/'ran', 6 \* 7\)$/);
    expect(cells[3].source).toBe('last');
  });

  for (const kind of ['saved', 'cli']) {
    test(`a link that this session didn't make only inserts (${kind})`, async ({
      page
    }) => {
      await notebook(page, code[kind]);
      await links(page).first().click();
      await expect.poll(async () => (await cellTexts(page)).length).toBe(3);
      // Long enough for an answer, which would be a no.
      await page.waitForTimeout(1500);
      expect((await cellTexts(page))[2]).toEqual({
        source: 'print(6 * 7)',
        count: null
      });
    });
  }

  test('the cell is there while another runs, and runs after it', async ({
    page
  }) => {
    await notebook(page, code.link);
    await page.notebook.addCell('code', code.slow);
    await page.notebook.selectCells(2);
    await page.keyboard.press('Control+Enter');
    await links(page).first().click();
    await expect
      .poll(async () => (await cellTexts(page)).length, { timeout: 1500 })
      .toBe(4);
    expect((await cellTexts(page))[2].count).toBeNull();
    const output = page.locator('.jp-Cell').nth(2).locator('.jp-OutputArea');
    await expect(output).toContainText('ran 42');
  });

  test('a link made before a restart only inserts', async ({ page }) => {
    await notebook(page, code.link);
    // Galata answers requests about kernels itself, and a restart fails.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.evaluate(async () => {
      const panel = window.jupyterapp.shell.currentWidget as any;
      await panel.sessionContext.session.kernel.restart();
    });
    await page.notebook.runCell(0, true);
    await links(page).first().click();
    await expect.poll(async () => (await cellTexts(page)).length).toBe(3);
    await page.waitForTimeout(1500);
    expect((await cellTexts(page))[2].count).toBeNull();
  });

  test('in a console, the code runs, or waits at the prompt', async ({
    page
  }) => {
    await page.evaluate(async name => {
      await window.jupyterapp.commands.execute('console:create', {
        kernelPreference: { name },
        activate: true
      });
    }, KERNEL);
    const panel = page.locator('.jp-ConsolePanel');
    await expect(panel.locator('.jp-CodeConsole-promptCell')).toBeVisible();
    const inject = (source: string) =>
      page.evaluate(async source => {
        const panel = window.jupyterapp.shell.currentWidget as any;
        await panel.sessionContext.ready;
        await panel.console.inject(source);
      }, source);
    const link = panel.locator('.jp-OutputArea a[href^="x-r-run:"]');
    await inject(code.setup);
    await inject(code.link);
    await link.first().click();
    await expect(panel.locator('.jp-CodeConsole-content')).toContainText(
      'ran 42'
    );
    await inject(code.cli);
    await link.last().click();
    await expect(panel.locator('.jp-CodeConsole-promptCell')).toContainText(
      'print(6 * 7)'
    );
  });

  test('the kernel gives a token to the links of one cell', async ({
    page
  }) => {
    // The same code in another cell's output has none.
    await notebook(page, code.offer, code.cli);
    await links(page).last().hover();
    await expect(links(page).last()).toHaveAttribute(
      'title',
      'Insert in a new cell, without running:\nprint(6 * 7)'
    );
    await links(page).first().hover();
    await expect(links(page).first()).toHaveAttribute(
      'title',
      'Run in a new cell:\nprint(6 * 7)'
    );
    expect((await cellTexts(page)).length).toBe(3);
    await links(page).first().click();
    await expect(
      page.locator('.jp-Cell').nth(2).locator('.jp-OutputArea')
    ).toContainText('42');
  });
});
