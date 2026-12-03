import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';

export const SETUP_GUIDE_STATES = ['COMPLETED', 'DISMISSED'] as const;
export type SetupGuideState = (typeof SETUP_GUIDE_STATES)[number];
export type SetupGuideMap = Record<string, SetupGuideState>;

/** Guía sin gestión creada todavía (primer arranque del colegio). */
export const SETUP_GUIDE_INITIAL_KEY = 'initial-setup';
/** Guía de bienvenida por rol (vista una vez por cuenta, no por navegador). */
export const SETUP_GUIDE_WELCOME_KEY = 'welcome-tour';

export class SetSetupGuideDto {
  @ApiProperty({
    description: 'Id de la gestión, «initial-setup» si aún no hay ninguna, o «welcome-tour»',
  })
  @Matches(/^(initial-setup|welcome-tour|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i, {
    message: 'Guía desconocida.',
  })
  key: string;

  @ApiProperty({ enum: SETUP_GUIDE_STATES, nullable: true, description: 'null vuelve a ofrecer la guía' })
  @IsOptional()
  @IsIn(SETUP_GUIDE_STATES)
  state: SetupGuideState | null;
}
