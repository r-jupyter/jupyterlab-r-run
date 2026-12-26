# jupyterlab-r-run

A JupyterLab extension that makes code in outputs clickable, for R in the
[xeus-r](https://github.com/jupyter-xeus/xeus-r) kernel. It handles clicks
on cli's `x-r-run:` links, such as `jupyter_sitrep()` in the startup message
of [`library(jupyter)`](https://github.com/r-jupyter/jupyter), or
`rlang::last_trace()` in rlang's errors.

> [!NOTE]
> This repository holds the anticipated design. There is no code yet. The
> design and its open options are in
> [r-jupyter/roadmap#16](https://github.com/r-jupyter/roadmap/issues/16).

You need both:

- **jupyterlab-r-run**, this extension, where JupyterLab runs;
- [**jupyter.run**](https://github.com/r-jupyter/jupyter.run), the R
  package, where the kernel runs.

## Anticipated design

- **Announce `r-jupyter.run`** to kernels, by the
  [frontend capabilities protocol](https://github.com/r-jupyter/hera/blob/main/PROTOCOL.md),
  so that R turns on cli's run links only when something handles them.
- **Show what runs.** In a notebook, a click puts the code in a new cell
  below, so that the notebook records it. Whether that cell runs, or is only
  inserted, depends on trust.
- **Leave the decision to the user,** rather than fix rules as RStudio and
  Positron do. How trust is asked and remembered is still open: a dialog,
  what "always" covers (functions or exact calls), and where the memory
  lives. See the options in
  [r-jupyter/roadmap#16](https://github.com/r-jupyter/roadmap/issues/16).
- **Serve other extensions.**
  [jupyterlab-r-errors](https://github.com/r-jupyter/jupyterlab-r-errors)
  would call its command for the `run` spans in errors. It could also open
  `x-r-help:` and `x-r-vignette:` links, which run no code.

JupyterLab already removes links of unknown schemes, such as `x-r-run:`,
from the outputs it doesn't trust.

## Naming

As other r-jupyter extensions: the repository and PyPI package
`jupyterlab-r-run`, and the npm package `@r-jupyter/jupyterlab-run`.

## License

BSD 3-Clause, see [LICENSE](LICENSE).
