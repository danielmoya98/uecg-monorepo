import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const GUARDIAN_RELATIONSHIPS = ['PADRE', 'MADRE', 'TUTOR'] as const;

export class CreateGuardianLinkDto {
  @IsUUID()
  guardianId: string;

  @IsIn(GUARDIAN_RELATIONSHIPS)
  relationship: string;

  @IsOptional()
  @IsBoolean()
  canPickUp?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  pickupNotes?: string;
}

export class UpdateGuardianLinkDto {
  @IsOptional()
  @IsIn(GUARDIAN_RELATIONSHIPS)
  relationship?: string;

  @IsOptional()
  @IsBoolean()
  canPickUp?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  pickupNotes?: string;
}
