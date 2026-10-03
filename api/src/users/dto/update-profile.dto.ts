import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, MinLength, Matches } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    example: 'Carlos Mendoza Morales',
    description: 'Nombre completo del usuario (sin números)',
  })
  @IsOptional()
  @IsString({ message: 'El nombre debe ser un texto' })
  @IsNotEmpty({ message: 'El nombre no puede estar vacío si se proporciona' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  @Matches(/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s\.\'-]+$/, {
    message: 'El nombre completo solo debe contener letras y espacios (sin números)',
  })
  fullName?: string;

  @ApiPropertyOptional({
    example: '1234567 CH',
    description: 'Cédula de Identidad boliviana con expedición opcional',
  })
  @IsOptional()
  @IsString({ message: 'El C.I. debe ser una cadena de texto' })
  @Matches(/^(\d{4,10})(\s(CH|LP|CB|OR|PT|TJ|SC|BE|BN|PD|PA))?$/, {
    message: 'El documento C.I. debe contener entre 4 y 10 dígitos numéricos y expedición válida',
  })
  ci?: string;

  @ApiPropertyOptional({
    example: '+591 70012345',
    description: 'Teléfono o Celular con código de país',
  })
  @IsOptional()
  @IsString({ message: 'El teléfono debe ser una cadena de texto' })
  @Matches(/^(\+\d{1,4}\s?)?\d{6,12}$/, {
    message: 'El teléfono celular debe contener únicamente números con código de país opcional',
  })
  phone?: string;

  @ApiPropertyOptional({
    example: 'Calle Junín #456, Zona Central',
    description: 'Dirección de domicilio',
  })
  @IsOptional()
  @IsString({ message: 'La dirección debe ser un texto' })
  address?: string;

  @ApiPropertyOptional({
    example: 'Ciencias Exactas',
    description: 'Especialidad profesional',
  })
  @IsOptional()
  @IsString({ message: 'La especialidad debe ser un texto' })
  specialty?: string;
}
