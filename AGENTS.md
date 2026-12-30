# AGENTS.md

Instructions for coding agents and contributors.

## What this is

The JupyterLab extension `@r-jupyter/jupyterlab-run` (Python package
`jupyterlab_r_run`): puts the code of links in outputs in a new cell, and runs it
if the kernel's session made the link. The R package
[jupyter.run](https://github.com/r-jupyter/jupyter.run) makes the links, and
speaks the protocol of [PROTOCOL.md](PROTOCOL.md). Created from the JupyterLab
extension template (`.copier-answers.yml`), through jupyterlab-r-variables.

- `src/protocol.ts`: the parsing of links and of the kernel's answer.
- `src/clicks.ts`: the clicks on links in outputs, and what shows on hover, with
  listeners on the page.
- `src/offers.ts`: what the kernel gives by cell: the tokens of links that have none,
  and the texts to make links of.
- `src/text.ts`: makes links in text outputs, each time JupyterLab writes them.
- `src/ask.ts`: asks the kernel whether it made a link.
- `src/insert.ts`: the new cell of a notebook, or the prompt of a console.
- `src/capabilities.ts`: tells kernels that the frontend speaks the protocol. The
  same file in all of r-jupyter's extensions.
- `src/index.ts`: the plugin.

## Build and check

With [pixi](https://pixi.sh): `pixi run build`, `pixi run test` (Jest),
`pixi run lint`, and `pixi run ui-test` (Playwright, `ui-tests/`), which runs
with the Python kernel playing the R package's part, or with R through
`RUN_KERNEL=xr` (see `CONTRIBUTING.md`). Releases: `RELEASE.md`.

## Invariants

- Code runs only in a cell, or at a console's prompt, where the user sees it, and
  only when the kernel answered `"run": true`.
- The cell is inserted at once, without waiting for the kernel. It doesn't run if
  it changed before the answer.
- The browser never follows a run link.
- Links in text change the page, never the output's model: what is saved has none.
- Read the `href` attribute, not the property, which the browser rewrites.
- The protocol is PROTOCOL.md, here: a change that an older side would
  misunderstand gets a new version (`PROTOCOL_VERSIONS` in `src/protocol.ts`), and
  PROTOCOL.md changes first, with jupyter.run.
- It works with JupyterLab 4.0: `NotebookActions.runCells()` is only in 4.2.
