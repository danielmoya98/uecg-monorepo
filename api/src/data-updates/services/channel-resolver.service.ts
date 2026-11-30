import { Injectable } from '@nestjs/common';
import { NotificationChannel } from '../../../prisma/generated/client';

export interface GuardianContactProfile {
  guardianId: string;
  fcmTokens: string[];
  phone?: string | null;
}

export interface TargetChannelResolution {
  sendPush: boolean;
  /** Enlace para que Dirección o Secretaría envíe el mensaje a mano por WhatsApp. */
  whatsappLink: string | null;
  targetTokens: string[];
  isUnreachable: boolean;
}

/**
 * Número en formato internacional de Bolivia para WhatsApp (591 + 8 dígitos).
 * Acepta el número con o sin 591, con espacios, guiones o "+".
 */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('591') && digits.length === 11) return digits;
  if (digits.length === 8) return `591${digits}`;
  // Otros largos (fijos con código de área, números extranjeros): se usan tal cual.
  return digits.length >= 8 ? digits : null;
}

export function buildWhatsAppLink(phone: string | null | undefined, text: string): string | null {
  const number = toWhatsAppNumber(phone);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : null;
}

/**
 * Canales de aviso: notificación push de la app y WhatsApp manual (sin la API de pago:
 * se arma el enlace con el mensaje y quien tenga el permiso decide si lo envía).
 */
@Injectable()
export class ChannelResolverService {
  /**
   * Resuelve qué canales usar con un tutor, respetando los que la institución habilitó.
   * Si ninguno lo alcanza, cae al que tenga: primero la app y luego WhatsApp.
   */
  resolveChannels(
    profile: GuardianContactProfile,
    enabledChannels: NotificationChannel[],
    studentName: string,
    updateUrl: string,
  ): TargetChannelResolution {
    const hasFcm = profile.fcmTokens && profile.fcmTokens.length > 0;
    const hasPhone = toWhatsAppNumber(profile.phone) !== null;

    let sendPush = enabledChannels.includes('PUSH_APP' as NotificationChannel) && hasFcm;
    let sendWhatsApp = enabledChannels.includes('WHATSAPP' as NotificationChannel) && hasPhone;

    if (!sendPush && !sendWhatsApp) {
      if (hasFcm) sendPush = true;
      else if (hasPhone) sendWhatsApp = true;
    }

    const textMessage = `Hola, la Unidad Educativa requiere la actualización del formulario RUDE oficial de *${studentName}*. Por favor, ingrese a este enlace seguro: ${updateUrl}`;
    const whatsappLink = sendWhatsApp ? buildWhatsAppLink(profile.phone, textMessage) : null;

    return {
      sendPush,
      whatsappLink,
      targetTokens: sendPush ? profile.fcmTokens : [],
      isUnreachable: !sendPush && !whatsappLink,
    };
  }
}
