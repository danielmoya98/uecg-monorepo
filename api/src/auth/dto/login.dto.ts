import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'admin@uecg.edu.bo',
    description: 'Correo institucional asignado o Carnet de Identidad (CI)',
  })
  @IsString({ message: 'El correo o Carnet de Identidad debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El correo electrónico o Carnet de Identidad es obligatorio' })
  email: string;

  @ApiProperty({
    example: 'miPasswordSeguro123',
    description: 'Contraseña de acceso',
  })
  @IsString({ message: 'La contraseña debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  @MinLength(6, {
    message: 'La contraseña debe tener al menos 6 caracteres por seguridad',
  })
  password: string;
}
