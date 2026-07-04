/**
 * Lightweight random id generator — avoids pulling in a UUID polyfill just
 * for locally-scoped primary keys. Not cryptographically secure, which is
 * fine: these ids never leave the device.
 */
export function randomId(): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 10);
  return `${time}-${rand}${rand2}`;
}
