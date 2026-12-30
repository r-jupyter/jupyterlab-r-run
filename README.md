# jupyterlab-r-run

A JupyterLab extension that makes code in outputs clickable, starting with R in
the [xeus-r](https://github.com/jupyter-xeus/xeus-r) kernel. A click puts the code
in a new cell below, so that the notebook shows what ran, and keeps it.

> [!NOTE]
> An experiment, discussed in
> [r-jupyter/roadmap#16](https://github.com/r-jupyter/roadmap/issues/16).

## Use

With the R package [jupyter.run](https://github.com/r-jupyter/jupyter.run):

```r
library(jupyter.run)
run_link("summary(cars)")
```

- **A link that this R session made runs** when it is clicked.
- **Any other link only inserts the cell**, such as one in a notebook that was
  saved, or that someone else shared: read the code, then run it yourself.

In a console, the code runs as if typed, or is put at the prompt.

Links are in HTML outputs. cli's `{.run}` links, in text, are not turned on:
JupyterLab, and what reads saved notebooks, would show their escape codes.

## Install

It is not released yet. See [CONTRIBUTING.md](CONTRIBUTING.md) to build it. It
needs JupyterLab 4, and xeus-r 1.0.0 or later.

## Other kernels

The extension knows nothing of R but the name of cli's links, `x-r-run:`. Any
kernel can speak the protocol of [PROTOCOL.md](PROTOCOL.md): the tests in
`ui-tests/` do it in Python, with a few lines over `comm`.

## License

BSD 3-Clause, see [LICENSE](LICENSE).
