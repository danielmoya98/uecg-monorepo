import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class RemindTeachersDto {
  @ApiPropertyOptional({ description: 'Gestión a cerrar (por defecto, la activa)' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Docentes a avisar (por defecto, todos los que deben notas)', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  teacherIds?: string[];
}

export class UpdateClosureSettingsDto {
  @ApiPropertyOptional({ description: 'Examen de diciembre (solo con instructivo distrital)' })
  @IsOptional()
  @IsBoolean()
  enableDecemberExam?: boolean;
}
