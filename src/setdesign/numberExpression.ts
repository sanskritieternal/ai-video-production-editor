/**
 * Simple arithmetic for typed number fields ("1,2*2", "(3+4)/2", "-0.5e1"). A small parser instead
 * of `Function(...)`: the app's content security policy (script-src 'self') blocks code evaluation,
 * so evaluating the text as code never worked in the running app (APP-850).
 * Supports + - * / ^ (power), brackets, unary minus and plus, a comma or a dot as the decimal mark.
 * Returns null for anything else, a division by zero, or a result that is not a finite number.
 */
export const evaluateNumberExpression = (text: string): number | null => {
  const source = String(text).replace(/,/g, '.').replace(/\s+/g, '');
  if (!source) return null;
  let pos = 0;
  const fail = () => { throw new Error('bad expression'); };
  const peek = () => source[pos];

  const number = (): number => {
    const match = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(source.slice(pos));
    if (!match) return fail();
    pos += match[0].length;
    return Number(match[0]);
  };
  const factor = (): number => {
    const c = peek();
    if (c === '-') { pos += 1; return -factor(); }
    if (c === '+') { pos += 1; return factor(); }
    if (c === '(') {
      pos += 1;
      const value = sum();
      if (peek() !== ')') return fail();
      pos += 1;
      return value;
    }
    return number();
  };
  const power = (): number => {
    const base = factor();
    if (peek() === '^') { pos += 1; return base ** power(); }
    return base;
  };
  const product = (): number => {
    let value = power();
    while (peek() === '*' || peek() === '/') {
      const op = source[pos];
      pos += 1;
      const right = power();
      if (op === '/' && right === 0) return fail();
      value = op === '*' ? value * right : value / right;
    }
    return value;
  };
  function sum(): number {
    let value = product();
    while (peek() === '+' || peek() === '-') {
      const op = source[pos];
      pos += 1;
      const right = product();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }
  try {
    const value = sum();
    if (pos !== source.length) return null;
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
};
