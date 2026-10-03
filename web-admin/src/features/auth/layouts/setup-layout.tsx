import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AuthVisualPanel, type AuthSlide } from '../components/auth-visual-panel'

const SETUP_SLIDES: AuthSlide[] = [
  {
    image: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1600&q=80',
    tag: 'SEGURIDAD & ACREDITACIÓN',
    text: 'Actualización obligatoria de clave institucional para la protección del expediente académico y registros oficiales.',
  },
  {
    image: 'https://images.unsplash.com/photo-1555421689-491a97ff2040?auto=format&fit=crop&w=1600&q=80',
    tag: 'CONFIDENCIALIDAD DE DATOS',
    text: 'Cifrado de extremo a extremo y auditoría de accesos conforme a la normativa de resguardo educativo boliviano.',
  },
  {
    image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1600&q=80',
    tag: 'IDENTIDAD DIGITAL UECG',
    text: 'Acceso seguro y verificado para la dirección, plantel docente y personal acreditado de la Unidad Educativa.',
  },
]

interface Props {
  children: ReactNode
}

export function SetupLayout({
  children,
}: Props) {
  return (
    <main className="flex min-h-screen flex-col bg-white lg:flex-row selection:bg-uecg-blue selection:text-white">
      <AuthVisualPanel
        title="PROTOCOLO"
        subtitle="Seguridad Requerida"
        badgeText="PRIMER ACCESO INSTITUCIONAL"
        slides={SETUP_SLIDES}
      />

      <section className="relative flex items-center justify-center p-8 lg:w-[45%] lg:p-16 bg-gray-50">
        <div className="absolute top-0 left-0 w-full h-2 bg-uecg-blue" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, type: "spring", stiffness: 100, damping: 15 }}
          className="w-full max-w-md bg-white p-8 md:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-uecg-line relative"
        >
          {children}
        </motion.div>
      </section>
    </main>
  )
}
