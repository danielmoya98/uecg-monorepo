import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export const HISTORY_KINDS = ['DATA', 'ENROLLMENT', 'GRADE', 'ATTENDANCE', 'DISCIPLINE', 'DEPARTURE'] as const;
export type HistoryKind = (typeof HISTORY_KINDS)[number];

export class QueryHistoryDto {
  @IsOptional()
  @IsIn(HISTORY_KINDS)
  kind?: HistoryKind;

  /** Último elemento recibido: «fecha|id». */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\|[0-9a-f-]{36}$/)
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
