import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationCategory, SystemNotificationType } from '../../../prisma/generated/client';

export class CreateSystemNotificationDto {
  @ApiPropertyOptional({ enum: SystemNotificationType, default: 'INFO' })
  @IsEnum(SystemNotificationType)
  @IsOptional()
  type?: SystemNotificationType;

  @ApiPropertyOptional({ enum: NotificationCategory, description: 'Si se omite, se deduce de la clase o del enlace' })
  @IsEnum(NotificationCategory)
  @IsOptional()
  category?: NotificationCategory;

  @ApiProperty({ description: 'Título de la notificación', example: 'Nueva solicitud de cambio de nota' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'Mensaje descriptivo', example: 'El docente ha solicitado rectificar una calificación.' })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiPropertyOptional({ description: 'Enlace de redirección interna', example: '/grades?tab=requests' })
  @IsString()
  @IsOptional()
  link?: string;

  @ApiPropertyOptional({ description: 'Metadatos adicionales en formato JSON' })
  @IsOptional()
  metadata?: any;
}
