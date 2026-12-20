import sharp from 'sharp';
import { WebsitePhotosService } from '../website-photos.service';

describe('WebsitePhotosService', () => {
  const prisma: any = { websitePhoto: { count: jest.fn(), create: jest.fn(), findUnique: jest.fn() } };
  const files: any = { store: jest.fn(), remove: jest.fn(), read: jest.fn() };
  const landing: any = { schedule: jest.fn() };
  const service = new WebsitePhotosService(prisma, files, landing);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.websitePhoto.count.mockResolvedValue(0);
    files.store.mockResolvedValue({ id: 'f1' });
  });

  it('reduce la foto, le quita la ubicación y guarda sus medidas', async () => {
    const input = await sharp({ create: { width: 4000, height: 2000, channels: 3, background: '#39c' } })
      .withExif({ IFD3: { GPSLatitude: '16/1 30/1 0/1' } })
      .jpeg()
      .toBuffer();
    await service.upload('  Fachada ', input, 'u1');
    const stored = files.store.mock.calls[0];
    expect(stored[0]).toBe('WEBSITE');
    expect((await sharp(stored[1].data).metadata()).exif).toBeUndefined();
    expect(prisma.websitePhoto.create.mock.calls[0][0].data).toEqual({ label: 'Fachada', width: 2000, height: 1000, fileId: 'f1' });
  });

  it('no acepta PDF ni otros archivos', async () => {
    await expect(service.upload('x', Buffer.from('%PDF-1.7'), 'u1')).rejects.toThrow('JPG, PNG o WebP');
    await expect(service.upload('x', undefined, 'u1')).rejects.toThrow('Elige una foto');
    expect(files.store).not.toHaveBeenCalled();
  });

  it('avisa al llegar al máximo', async () => {
    prisma.websitePhoto.count.mockResolvedValue(60);
    await expect(service.upload('x', Buffer.from('x'), 'u1')).rejects.toThrow('60 fotos');
  });

  it('al eliminar una foto, pide publicar de nuevo la landing', async () => {
    prisma.websitePhoto.findUnique.mockResolvedValue({ fileId: 'f1' });
    await service.remove('p1');
    expect(files.remove).toHaveBeenCalledWith('f1');
    expect(landing.schedule).toHaveBeenCalled();
  });

  it('una foto que no existe responde 404', async () => {
    prisma.websitePhoto.findUnique.mockResolvedValue(null);
    await expect(service.send('p1', {} as any)).rejects.toThrow('ya no existe');
  });
});
