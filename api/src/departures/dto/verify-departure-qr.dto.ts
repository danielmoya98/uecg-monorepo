import { IsNotEmpty, IsString } from 'class-validator';

export class VerifyDepartureQrDto {
  @IsNotEmpty({ message: 'El token QR es obligatorio.' })
  @IsString()
  qrToken: string;
}
