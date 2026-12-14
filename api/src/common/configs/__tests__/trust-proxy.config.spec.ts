import { parseTrustProxy } from '../trust-proxy.config';

describe('parseTrustProxy', () => {
  it('local: vacío, 0 o false no confían en ningún proxy', () => {
    expect(parseTrustProxy(undefined)).toBeUndefined();
    expect(parseTrustProxy('')).toBeUndefined();
    expect(parseTrustProxy('0')).toBeUndefined();
    expect(parseTrustProxy('false')).toBeUndefined();
  });

  it('"true" es un booleano, no una IP (Express no arrancaba)', () => {
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy(' TRUE ')).toBe(true);
  });

  it('un número son saltos de proxy y otro texto se pasa tal cual', () => {
    expect(parseTrustProxy('2')).toBe(2);
    expect(parseTrustProxy('loopback, 10.0.0.0/8')).toBe('loopback, 10.0.0.0/8');
  });
});
