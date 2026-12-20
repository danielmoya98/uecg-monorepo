import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class QueryAuditDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @IsOptional()
  @IsIn(['POST', 'PUT', 'PATCH', 'DELETE'])
  method?: string;

  /** SUCCESS = 2xx/3xx, ERROR = 4xx/5xx */
  @IsOptional()
  @IsIn(['SUCCESS', 'ERROR'])
  result?: 'SUCCESS' | 'ERROR';

  /** «yes»: solo las acciones que cambiaron datos (modo auditor). */
  @IsOptional()
  @IsIn(['yes'])
  changes?: 'yes';

  @IsOptional()
  @IsString()
  @MaxLength(50)
  role?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}
