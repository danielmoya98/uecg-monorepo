import { createPrivateKey, generateKeyPairSync } from 'node:crypto';
import { normalizePrivateKey } from '../firebase.service';

describe('normalizePrivateKey', () => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 1024,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const escaped = privateKey.trim().replace(/\n/g, '\\n');

  it.each([
    ['escapada como en el .env', escaped],
    ['con comillas dobles (pegada desde el .env en Render)', `"${escaped}"`],
    ['con comillas simples', `'${escaped}'`],
    ['con saltos reales', privateKey],
    ['con saltos de Windows', privateKey.replace(/\n/g, '\r\n')],
  ])('se puede leer la clave %s', (_caso, raw) => {
    expect(() => createPrivateKey(normalizePrivateKey(raw))).not.toThrow();
  });
});
