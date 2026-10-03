import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AuthVisualPanel, type AuthSlide } from '../components/auth-visual-panel'

const LOGIN_SLIDES: AuthSlide[] = [
  {
    image: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1600&q=80',
    tag: 'GESTIÓN EDUCATIVA LEY 070',
    text: 'Plataforma administrativa y pedagógica centralizada para la gestión escolar y evaluación sociocomunitaria.',
  },
  {
    image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1600&q=80',
    tag: 'CONTROL DE ASISTENCIA & QR',
    text: 'Registro ágil en aula y entrega segura de estudiantes a tutores legales mediante credenciales QR institucionales.',
  },
  {
    image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1600&q=80',
    tag: 'COMUNIDAD EDUCATIVA ACTIVA',
    text: 'Comunicación continua y oportuna entre dirección, plantel docente y familias para el desarrollo estudiantil.',
  },
]

interface Props {
  children: ReactNode
}

export function AuthLayout({
  children,
}: Props) {
  return (
    <main className="flex min-h-screen flex-col bg-white lg:flex-row selection:bg-uecg-blue selection:text-white">
      <AuthVisualPanel
        title="U.E.C.G."
        subtitle="Sistema de Gestión Escolar"
        badgeText="UNIDAD EDUCATIVA FISCAL"
        slides={LOGIN_SLIDES}
      />

      <section className="relative flex items-center justify-center p-8 lg:w-[45%] lg:p-16 bg-gray-50">
        <div className="absolute top-0 left-0 w-full h-2 bg-uecg-blue" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, type: "spring", stiffness: 100, damping: 15 }}
          className="w-full max-w-sm bg-white p-8 md:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-uecg-line relative"
        >
          {children}
        </motion.div>
      </section>
    </main>
  )
}
