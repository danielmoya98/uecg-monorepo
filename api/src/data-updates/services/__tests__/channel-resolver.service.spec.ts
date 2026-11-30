import {
  ChannelResolverService,
  buildWhatsAppLink,
  toWhatsAppNumber,
} from '../channel-resolver.service';

describe('toWhatsAppNumber', () => {
  it.each([
    ['71234567', '59171234567'],
    ['712 345 67', '59171234567'],
    ['+591 71234567', '59171234567'],
    ['59171234567', '59171234567'],
    ['', null],
    [null, null],
    ['123', null],
  ])('%p → %p', (input, expected) => {
    expect(toWhatsAppNumber(input as string | null)).toBe(expected);
  });

  it('no duplica el 591 (antes salía 591591…)', () => {
    expect(buildWhatsAppLink('+591 71234567', 'Hola')).toBe(
      'https://wa.me/59171234567?text=Hola',
    );
  });
});

describe('ChannelResolverService', () => {
  const resolver = new ChannelResolverService();
  const url = 'http://192.168.1.50:5173/actualizar-datos/abc';

  it('con la app instalada usa push', () => {
    const r = resolver.resolveChannels(
      { guardianId: 'g', fcmTokens: ['t1'], phone: '71234567' },
      ['PUSH_APP'] as any,
      'Ana Paz',
      url,
    );
    expect(r).toMatchObject({ sendPush: true, whatsappLink: null, isUnreachable: false });
  });

  it('sin app prepara el WhatsApp manual con el enlace RUDE', () => {
    const r = resolver.resolveChannels(
      { guardianId: 'g', fcmTokens: [], phone: '71234567' },
      ['PUSH_APP'] as any,
      'Ana Paz',
      url,
    );
    expect(r.sendPush).toBe(false);
    expect(r.whatsappLink).toMatch(/^https:\/\/wa\.me\/59171234567\?text=/);
    expect(decodeURIComponent(r.whatsappLink!)).toContain(url);
    expect(decodeURIComponent(r.whatsappLink!)).toContain('*Ana Paz*');
  });

  it('con ambos canales activos, push y WhatsApp a la vez', () => {
    const r = resolver.resolveChannels(
      { guardianId: 'g', fcmTokens: ['t1'], phone: '71234567' },
      ['PUSH_APP', 'WHATSAPP'] as any,
      'Ana',
      url,
    );
    expect(r.sendPush).toBe(true);
    expect(r.whatsappLink).not.toBeNull();
  });

  it('sin app ni teléfono queda sin contacto (el correo ya no es canal)', () => {
    const r = resolver.resolveChannels(
      { guardianId: 'g', fcmTokens: [], phone: null },
      ['PUSH_APP', 'WHATSAPP', 'EMAIL'] as any,
      'Ana',
      url,
    );
    expect(r).toMatchObject({ sendPush: false, whatsappLink: null, isUnreachable: true });
  });
});
