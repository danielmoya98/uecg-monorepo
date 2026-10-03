import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class StudentQrLoginDto {
  @IsNotEmpty({ message: 'El token del carnet QR es obligatorio.' })
  @IsString()
  qrToken: string;

  @IsOptional()
  @IsString()
  deviceType?: string; // "MOBILE_ANDROID" | "MOBILE_IOS" | "WEB"

  @IsOptional()
  @IsString()
  deviceName?: string;

  @IsOptional()
  @IsString()
  fcmToken?: string;
}
