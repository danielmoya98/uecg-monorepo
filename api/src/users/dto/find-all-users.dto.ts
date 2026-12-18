import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { UserStatus } from '../../../prisma/generated/client';

export class FindAllUsersDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filtrar por rol del sistema (ej. ADMIN, DOCENTE)',
  })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ enum: UserStatus, description: 'Cuentas activas o inactivas' })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
