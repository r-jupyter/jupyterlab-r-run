# Changelog

<!-- <START NEW CHANGELOG ENTRY> -->

## 0.1.0

First release. Code in outputs becomes clickable, for any kernel that speaks version 1
of its [protocol](PROTOCOL.md): from R, with the package jupyter.run and xeus-r 1.0.0, or
from Python, with a few lines over `comm`.

- A click puts the code of a link in a new cell below, so that the notebook shows what
  ran, and keeps it. In a console, the code runs as if typed.
- The code runs only if the current session made the link. Links of saved or shared
  notebooks only insert the cell. When the pointer is on a link, it says which of the
  two a click does, with the code.
- The code that an error says to run is a link in the panels of jupyterlab-r-errors,
  from its version 0.2.0.
- The code that a message of cli says to run is a link in text outputs. The output is
  saved as text, without links.

<!-- <END NEW CHANGELOG ENTRY> -->
