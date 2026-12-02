import { createLazyFileRoute } from '@tanstack/react-router'
import { WebsitePage } from '@/features/website'

export const Route = createLazyFileRoute('/_authenticated/website')({
  component: WebsitePage,
})
