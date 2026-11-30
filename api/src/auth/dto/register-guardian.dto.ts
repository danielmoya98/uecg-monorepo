import {
  IsNotEmpty,
  IsString,
  MinLength,
  IsEmail,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterGuardianDto {
  @ApiProperty({
    description: 'Carnet de Identidad exacto registrado en el colegio',
  })
  @IsString()
  @IsNotEmpty()
  ci: string;

  @ApiProperty({ description: 'Contraseña para la App (Mínimo 6 caracteres)' })
  @IsString()
  @IsNotEmpty({ message: 'La contraseña no puede estar vacía' })
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password: string;

  @ApiPropertyOptional({
    description:
      'Correo personal de contacto (opcional). Ya no se usa para recuperar la cuenta: la clave la restablece Dirección.',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Debe ser un correo electrónico válido' })
  recoveryEmail?: string;
}
