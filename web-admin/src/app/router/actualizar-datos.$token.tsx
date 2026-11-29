import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

// Formulario público (enlace enviado al tutor): se descarga solo al abrir el enlace.
export const Route = createFileRoute('/actualizar-datos/$token')({
  component: lazyRouteComponent(
    () => import('@/features/data-updates/components/public-rude-form-page'),
    'PublicRudeFormPage',
  ),
});
