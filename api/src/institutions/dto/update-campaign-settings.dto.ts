import {
  IsBoolean,
  IsNumber,
  IsArray,
  Min,
  Max,
  IsOptional,
  IsIn,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationChannel } from '../../../prisma/generated/client';

/** Canales disponibles: notificación de la app y WhatsApp manual (el correo se retiró). */
export const AVAILABLE_CHANNELS = ['PUSH_APP', 'WHATSAPP'] as const;

export class UpdateCampaignSettingsDto {
  @ApiPropertyOptional({
    description: 'Activa o desactiva la recepción de datos web',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  enableDigitalRudeUpdates?: boolean;

  @ApiPropertyOptional({
    description: 'Límite de solicitudes por estudiante',
    minimum: 1,
    maximum: 5,
    example: 2,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  maxRudeUpdatesPerYear?: number;

  @ApiPropertyOptional({
    enum: AVAILABLE_CHANNELS,
    isArray: true,
    description: 'Canales activos para notificar',
    example: ['PUSH_APP'],
  })
  @IsOptional()
  @IsArray()
  @IsIn(AVAILABLE_CHANNELS, {
    each: true,
    message: 'Canal no disponible: solo App (notificación push) y WhatsApp.',
  })
  activeNotificationChannels?: NotificationChannel[];
}
