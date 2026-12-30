# The run links protocol

Version 1. How a frontend knows whether the code of a link, in an output, can run
when it is clicked. This document is the contract between kernels and the
frontends that implement it, starting with this JupyterLab extension. They are
released separately.

The protocol knows no language: it is made of links, and of
[comm](https://jupyter-client.readthedocs.io/en/latest/messaging.html#custom-messages)
messages with JSON data. The R package
[jupyter.run](https://github.com/r-jupyter/jupyter.run) speaks it, and so does a
Python notebook with a few lines over `comm` (see the tests in `ui-tests/`).

## Principles

- **A click shows what runs.** The frontend puts the code in a new cell, and the
  notebook keeps it. The kernel never runs code because of a message of this
  protocol.
- **Only the links of this session run.** Outputs are saved and shared: a link can
  come from someone else's notebook. The kernel recognises the links it made, by a
  token. The code of any other link is only inserted, for the user to read and run.
- **How the code looks says nothing.** There is no list of safe functions.

## Links

A link is an `<a>` in an output, whose `href` is:

```
x-r-run:<code>
x-r-run:<code>#<token>
```

- `<code>` is the code, as is: escaped for HTML as any attribute, but not
  percent-encoded. The first form is the URL that the R package cli writes.
- `<token>` is 32 to 128 lowercase hexadecimal digits, after the last `#`. The
  kernel makes it for this code, in this session. It can't be guessed from
  another session's, and is gone when the kernel restarts.

A kernel writes links only for frontends that announced `r-jupyter.run`, with the
[frontend capabilities protocol](https://github.com/r-jupyter/hera/blob/main/PROTOCOL.md):
elsewhere, a browser doesn't know what to do with them.

## Links without a token

The kernel can make outputs whose links have no token, such as the data of an
error, which another extension shows. It then gives their tokens apart: while the
cell runs, it opens a comm to the target `r-jupyter.run`, which the frontend
registers, and closes it at once:

```json
{
  "version": 1,
  "links": [
    {
      "code": "rlang::last_trace()",
      "token": "0123456789abcdef0123456789abcdef"
    }
  ]
}
```

They are for links with exactly this code, in the outputs of the cell whose
request is the parent of the message. Those of several messages of the same run add
up, and a new run of the cell forgets them. The frontend doesn't save them: once
the page reloads, these links only insert.

## Links in text

Text has no links. The kernel can give them apart, in the same message, with their
`text` as the output has it, without its colours:

```json
{
  "code": "usethis::use_git()",
  "token": "0123456789abcdef0123456789abcdef",
  "text": "`usethis::use_git()`"
}
```

The frontend makes a link wherever the text outputs of the cell have this text:
standard output, standard error, and plain text results. The message can come before
the text or after it.

- Spaces and line breaks are the same, as the text may be wrapped.
- Backticks around the text aren't part of the link.
- A text that a run gives with several codes isn't a link.

The output doesn't change, so a saved notebook has the text alone: once the page
reloads, there is no link.

## A click

The frontend inserts the code in a new cell, below the output's. If the link has a
token, it opens a comm to the target `r-jupyter.run`, which the kernel registers,
with:

```json
{
  "version": 1,
  "code": "rlang::last_trace()",
  "token": "0123456789abcdef0123456789abcdef"
}
```

The kernel answers by closing the comm, with:

```json
{ "run": true }
```

if its session made a link with this token and exactly this code. The frontend
then runs the cell, unless the user changed it meanwhile. Otherwise:

```json
{ "run": false, "reason": "unknown-link" }
```

Anything but `"run": true` is a no. So is a comm closed without data, as kernels do
with a target they don't know: R hasn't loaded jupyter.run, for example.

A kernel that is busy answers once it is done, as it runs the cells that wait.

A frontend can ask before a click too, to show what it would do: asking changes
nothing.

In a console, there is no cell to insert: the code runs as if typed, or is put at
the prompt.

## Versions

A kernel that doesn't speak the version closes the comm with the versions it
speaks:

```json
{ "run": false, "reason": "unsupported-version", "versions": [1] }
```

Fields a side doesn't know are ignored, so adding an optional field doesn't need a
new version. A change that an older side would misunderstand does.
