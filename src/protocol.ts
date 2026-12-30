/**
 * The run links protocol: see PROTOCOL.md.
 */

/** The comm target the kernel registers, and the versions spoken here. */
export const COMM_TARGET = 'r-jupyter.run';
export const PROTOCOL_VERSION = 1;
export const PROTOCOL_VERSIONS = [PROTOCOL_VERSION];

/** The start of a link's URL, which is cli's. */
export const SCHEME = 'x-r-run:';

const TOKEN = /^[0-9a-f]{32,128}$/;

/** The code of a link, and the token of the session that made it, if any. */
export interface IRunLink {
  code: string;
  token: string | null;
}

/** A link that the kernel gives apart from the output. */
export interface IOfferedLink extends IRunLink {
  /** The text to make a link of. Without it, the output has the link. */
  text?: string;
}

/**
 * Reads the URL of a link: `x-r-run:<code>`, as cli writes it, or
 * `x-r-run:<code>#<token>`. The code is as is, not percent-encoded, and can
 * have a `#`: the token is what follows the last one, if it looks like one.
 */
export function parseLink(href: string): IRunLink | null {
  if (!href.startsWith(SCHEME)) {
    return null;
  }
  const rest = href.slice(SCHEME.length);
  const token = /#([0-9a-f]{32,128})$/.exec(rest);
  const code = token ? rest.slice(0, token.index) : rest;
  return code.trim() ? { code, token: token ? token[1] : null } : null;
}

/** Whether the kernel says to run the code, in the data it closes with. */
export function parseAnswer(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { run?: unknown }).run === true
  );
}

/**
 * The links of a comm that the kernel opens, with their tokens, or null when it
 * isn't one that this frontend reads.
 */
export function parseOffer(data: unknown): IOfferedLink[] | null {
  const offer = data as { version?: unknown; links?: unknown } | null;
  if (offer?.version !== PROTOCOL_VERSION || !Array.isArray(offer.links)) {
    return null;
  }
  return offer.links
    .filter(
      link =>
        typeof link?.code === 'string' &&
        typeof link.token === 'string' &&
        TOKEN.test(link.token)
    )
    .map(({ code, token, text }) =>
      typeof text === 'string' && text.trim()
        ? { code, token, text }
        : { code, token }
    );
}
