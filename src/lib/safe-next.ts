// Post-sign-in destinations must stay on this site. Accepts only a same-origin absolute path with no
// control characters, backslashes or protocol-relative tricks. Browsers strip tab and newline from
// URLs, so "/\t/evil.example" would become "//evil.example": those characters are refused outright,
// and the result is re-checked by resolving it against a dummy origin.
const ORIGIN = "http://same.invalid";

export function safeNext(n: unknown, fallback = "/dashboard"): string {
  if (typeof n !== "string" || n.length > 512) return fallback;
  if (!/^\/[\w\-/?=&.%~+,:@]*$/.test(n) || n.startsWith("//") || /%(0[0-9a-f]|1[0-9a-f]|5c|2f%2f)/i.test(n)) return fallback;
  try {
    const u = new URL(n, ORIGIN);
    if (u.origin !== ORIGIN) return fallback;
    return u.pathname + u.search;
  } catch { return fallback; }
}
