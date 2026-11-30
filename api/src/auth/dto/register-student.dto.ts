import {
  IsNotEmpty,
  IsString,
  MinLength,
  IsDateString,
  IsEmail,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterStudentDto {
  @ApiProperty({ description: 'Carnet de Identidad del alumno' })
  @IsString()
  @IsNotEmpty()
  ci: string;

  @ApiProperty({ description: 'Fecha de nacimiento (YYYY-MM-DD)' })
  @IsDateString()
  @IsNotEmpty()
  birthDate: string;

  @ApiProperty({ description: 'Contraseña elegida por el alumno' })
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
