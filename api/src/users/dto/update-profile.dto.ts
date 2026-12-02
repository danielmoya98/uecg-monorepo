import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, Matches, MaxLength } from 'class-validator';

/**
 * Lo que cada usuario corrige de sí mismo. El nombre y el C.I. salen en
 * planillas, libretas y el SIE: solo los cambia Secretaría desde Usuarios.
 */
export class UpdateProfileDto {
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
  @MaxLength(200)
  address?: string;

  @ApiPropertyOptional({
    example: 'Ciencias Exactas',
    description: 'Especialidad profesional',
  })
  @IsOptional()
  @IsString({ message: 'La especialidad debe ser un texto' })
  @MaxLength(100)
  specialty?: string;
}
