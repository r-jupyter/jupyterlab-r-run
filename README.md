# jupyterlab-r-run

A JupyterLab extension that makes code in outputs clickable, starting with R in
the [xeus-r](https://github.com/jupyter-xeus/xeus-r) kernel. A click puts the code
in a new cell below, so that the notebook shows what ran, and keeps it.

## Use

With the R package [jupyter.run](https://github.com/r-jupyter/jupyter.run):

```r
library(jupyter.run)
run_link("summary(cars)")
```

- **A link that this R session made runs** when it is clicked.
- **Any other link only inserts the cell**, such as one in a notebook that was
  saved, or that someone else shared: read the code, then run it yourself.

When the pointer is on a link, it says which of the two a click does, with the code.

In a console, the code runs as if typed, or is put at the prompt.

The code that an error says to run, such as `{.run usethis::create_project()}` with
cli, is a link too, in the panels of
[jupyterlab-r-errors](https://github.com/r-jupyter/jupyterlab-r-errors) 0.2.0 or later.

So is the code of cli's messages, such as
`cli::cli_inform("Run {.run usethis::use_git()}.")`. The output is only text, and is
saved as such: once the page reloads, it has no link until the cell runs again.

## Install

From conda-forge, which brings the xeus-r kernel with it. With
[Pixi](https://pixi.sh), in a project that uses conda-forge:

```sh
pixi add jupyterlab jupyterlab-r-run
```

or with conda or mamba:

```sh
conda install -c conda-forge jupyterlab jupyterlab-r-run
```

It needs JupyterLab 4, and xeus-r 1.0.0 or later. From R, the links come from the R
package [jupyter.run](https://github.com/r-jupyter/jupyter.run), which is installed
separately: `r-jupyter.run` on conda-forge. To install the extension from source, see
[CONTRIBUTING.md](CONTRIBUTING.md).

## Other kernels

The extension knows nothing of R but the name of cli's links, `x-r-run:`. Any
kernel can speak the protocol of [PROTOCOL.md](PROTOCOL.md): the tests in
`ui-tests/` do it in Python, with a few lines over `comm`.

## License

BSD 3-Clause, see [LICENSE](LICENSE).
