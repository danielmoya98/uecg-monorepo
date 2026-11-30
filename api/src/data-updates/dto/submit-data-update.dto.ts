import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Lo que la familia propone en el formulario público de actualización RUDE.
 * Todo es opcional: el servidor compara contra el expediente (data-updates.mapper)
 * y solo guarda lo que cambió. Los campos coinciden con `FIELDS` y `GUARDIAN_FIELDS`.
 */

/** Sí/No llega como booleano (casillas) o como texto SI/NO. */
const BOOL_VALUES = [true, false, 'SI', 'NO', 'true', 'false', ''];

export class GuardianUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  relationship?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  kinship?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  names?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastNamePaterno?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastNameMaterno?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) ci?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5)
  complement?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5)
  expedition?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  language?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  occupation?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  educationLevel?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  birthDate?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  jobTitle?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  institution?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  registeredAt?: string;
}

const Text = (max = 120) => [
  ApiPropertyOptional(),
  IsOptional(),
  IsString(),
  MaxLength(max),
];
const List = () => [
  ApiPropertyOptional({ type: [String] }),
  IsOptional(),
  IsArray(),
  IsString({ each: true }),
];
const Bool = () => [
  ApiPropertyOptional({ enum: BOOL_VALUES }),
  IsOptional(),
  IsIn(BOOL_VALUES),
];
const apply =
  (decorators: PropertyDecorator[]): PropertyDecorator =>
  (target, key) =>
    decorators.forEach((d) => d(target, key));

export class SubmitDataUpdateDto {
  // II. Datos del estudiante
  @apply(Text()) names?: string;
  @apply(Text(80)) lastNamePaterno?: string;
  @apply(Text(80)) lastNameMaterno?: string;
  @apply(Text(30)) documentType?: string;
  @apply(Text(20)) ci?: string;
  @apply(Text(5)) complement?: string;
  @apply(Text(5)) expedition?: string;
  @apply(Text(30)) birthDate?: string;
  @apply(Text(20)) gender?: string;
  @apply(Text(60)) birthCountry?: string;
  @apply(Text(60)) birthDepartment?: string;
  @apply(Text(80)) birthProvince?: string;
  @apply(Text(80)) birthLocality?: string;
  @apply(Text(20)) certOficialia?: string;
  @apply(Text(20)) certLibro?: string;
  @apply(Text(20)) certPartida?: string;
  @apply(Text(20)) certFolio?: string;

  @apply(Bool()) hasDisability?: boolean | string;
  @apply(Text(30)) disabilityRegistry?: string;
  @apply(Text(40)) disabilityCode?: string;
  @apply(Text(40)) disabilityType?: string;
  @apply(Text(40)) disabilityDegree?: string;
  @apply(Text(40)) disabilityOrigin?: string;
  @apply(Bool()) hasAutism?: boolean | string;
  @apply(Text(20)) autismType?: string;
  @apply(Text(30)) learningDisabilityStatus?: string;
  @apply(List()) learningDisabilityTypes?: string[];
  @apply(List()) learningSupportLocation?: string[];
  @apply(Text()) learningSupportOther?: string;
  @apply(Bool()) hasExtraordinaryTalent?: boolean | string;
  @apply(Text(40)) talentType?: string;
  @apply(List()) talentSpecifics?: string[];
  @apply(Text(10)) talentIQ?: string;
  @apply(List()) talentModality?: string[];

  // III. Dirección
  @apply(Text(60)) department?: string;
  @apply(Text(80)) province?: string;
  @apply(Text(80)) municipality?: string;
  @apply(Text(80)) locality?: string;
  @apply(Text(80)) zone?: string;
  @apply(Text()) street?: string;
  @apply(Text(20)) houseNumber?: string;
  @apply(Text(20)) phone?: string;
  @apply(Text(20)) cellphone?: string;

  // IV. Socioeconómico
  @apply(Text(60)) nativeLanguage?: string;
  /** Texto separado por comas o lista. */
  @ApiPropertyOptional() @IsOptional() frequentLanguages?: string | string[];
  @apply(Text(60)) culturalIdentity?: string;
  @apply(Bool()) nearestHealthCenter?: boolean | string;
  @apply(List()) healthCareLocations?: string[];
  @apply(Text(20)) healthCenterVisits?: string;
  @apply(Bool()) healthInsurance?: boolean | string;
  @apply(Bool()) water?: boolean | string;
  @apply(Bool()) bathroom?: boolean | string;
  @apply(Bool()) sewage?: boolean | string;
  @apply(Bool()) electricity?: boolean | string;
  @apply(Bool()) garbage?: boolean | string;
  @apply(Text(30)) housingType?: string;
  @apply(List()) internetAccess?: string[];
  @apply(Text(30)) internetFrequency?: string;
  @apply(Text(10)) didWork?: string;
  @apply(List()) workedMonths?: string[];
  @apply(Text(40)) workType?: string;
  @apply(Text()) workTypeOther?: string;
  @apply(List()) workShift?: string[];
  @apply(Text(30)) workFrequency?: string;
  @apply(Text(20)) gotPaid?: string;
  @apply(Text(30)) transportType?: string;
  @apply(Text()) transportOther?: string;
  @apply(Text(30)) transportTime?: string;
  @apply(Bool()) abandonedLastYear?: boolean | string;
  @apply(List()) abandonReasons?: string[];
  @apply(Text()) abandonOther?: string;

  // V. 5.1
  @apply(Text(30)) livesWith?: string;
  @apply(Text()) fosterCenterName?: string;

  @ApiPropertyOptional({ type: [GuardianUpdateDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GuardianUpdateDto)
  guardians?: GuardianUpdateDto[];
}
