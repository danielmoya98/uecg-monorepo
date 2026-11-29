import { EncryptionService } from '../encryption.service';

describe('Índice del carnet (CI)', () => {
  const service = new EncryptionService();

  it('quita solo el sufijo de expedición', () => {
    expect(EncryptionService.normalizeCi('1234567 CH')).toBe('1234567');
    expect(EncryptionService.normalizeCi(' 1234567 lp ')).toBe('1234567');
    expect(EncryptionService.normalizeCi('1234567-1A')).toBe('1234567-1A');
    expect(EncryptionService.normalizeCi('1234567')).toBe('1234567');
  });

  it('«1234567 CH» y «1234567» generan el mismo índice', () => {
    expect(service.generateCiIndex('1234567 CH')).toBe(service.generateCiIndex('1234567'));
  });

  it('la búsqueda incluye la forma literal (registros antiguos con expedición)', () => {
    const hashes = service.ciSearchHashes('1234567 CH');
    expect(hashes).toContain(service.generateBlindIndex('1234567 CH'));
    expect(hashes).toContain(service.generateBlindIndex('1234567'));
    expect(service.ciSearchHashes('1234567')).toHaveLength(1);
  });
});
