import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class QueryAdminSessionsDto extends PaginationDto {
  @IsOptional()
  @IsIn(['WEB', 'MOBILE'])
  deviceType?: 'WEB' | 'MOBILE';

  @IsOptional()
  @IsUUID()
  userId?: string;
}
