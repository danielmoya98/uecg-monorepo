import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class QueryDelegationsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ['current', 'history'], description: 'Vigentes y programadas, o terminadas' })
  @IsOptional()
  @IsIn(['current', 'history'])
  scope?: 'current' | 'history';
}
