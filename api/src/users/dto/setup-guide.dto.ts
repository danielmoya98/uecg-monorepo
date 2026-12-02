import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';

export const SETUP_GUIDE_STATES = ['COMPLETED', 'DISMISSED'] as const;
export type SetupGuideState = (typeof SETUP_GUIDE_STATES)[number];
export type SetupGuideMap = Record<string, SetupGuideState>;

/** Guía sin gestión creada todavía (primer arranque del colegio). */
export const SETUP_GUIDE_INITIAL_KEY = 'initial-setup';

export class SetSetupGuideDto {
  @ApiProperty({ description: 'Id de la gestión, o «initial-setup» si aún no hay ninguna' })
  @Matches(/^(initial-setup|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i, {
    message: 'La guía se guarda por gestión.',
  })
  key: string;

  @ApiProperty({ enum: SETUP_GUIDE_STATES, nullable: true, description: 'null vuelve a ofrecer la guía' })
  @IsOptional()
  @IsIn(SETUP_GUIDE_STATES)
  state: SetupGuideState | null;
}
