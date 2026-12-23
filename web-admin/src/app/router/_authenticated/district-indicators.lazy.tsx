import { createLazyFileRoute } from '@tanstack/react-router'
import { DistrictIndicatorsPage } from '@/features/district-indicators'

export const Route = createLazyFileRoute('/_authenticated/district-indicators')({
  component: DistrictIndicatorsPage,
})
