import { IsEmail, MaxLength } from 'class-validator';

export class EmailCheckDto {
  @IsEmail({}, { message: 'El correo no es válido' })
  @MaxLength(120)
  email: string;
}
