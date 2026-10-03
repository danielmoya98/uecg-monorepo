import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import logoSvg from '@/assets/logo.svg'

export interface AuthSlide {
  image: string
  tag: string
  text: string
}

interface AuthVisualPanelProps {
  title: string
  subtitle: string
  badgeText?: string
  slides: AuthSlide[]
  intervalMs?: number
}

export function AuthVisualPanel({
  title,
  subtitle,
  badgeText = 'UNIDAD EDUCATIVA FISCAL',
  slides,
  intervalMs = 6000,
}: AuthVisualPanelProps) {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  // Pre-cargar imágenes para evitar parpadeos
  useEffect(() => {
    slides.forEach((slide) => {
      const img = new Image()
      img.src = slide.image
    })
  }, [slides])

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % slides.length)
  }, [slides.length])

  // Temporizador para cambio de diapositivas con pausa al pasar el ratón
  useEffect(() => {
    if (isPaused || slides.length <= 1) return

    const timer = setInterval(() => {
      nextSlide()
    }, intervalMs)

    return () => clearInterval(timer)
  }, [isPaused, nextSlide, intervalMs, slides.length])

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative flex flex-col justify-between overflow-hidden bg-[#000060] text-white p-10 lg:w-[55%] lg:p-20 border-r border-uecg-line select-none"
    >
      {/* 1. SLIDER DE IMÁGENES DE FONDO (Con animación suave) */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <AnimatePresence mode="sync">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 0.28, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${slides[currentSlide].image})` }}
          />
        </AnimatePresence>

        {/* Degradado institucional azul superpuesto (garantiza alto contraste y tinte azul profundo) */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#000045]/90 via-[#000060]/75 to-[#000089]/60 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#000045]/90 via-transparent to-[#000050]/60" />
      </div>

      {/* 2. REJILLA ESTILO SUIZO */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none z-[1]" />

      {/* 3. ELEMENTOS GEOMÉTRICOS VECTORIALES DE MARCA */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8, rotate: 30 }}
        animate={{ opacity: 0.05, scale: 1, rotate: 45 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -left-24 top-32 w-96 h-96 border-[16px] border-white rotate-45 z-[1]"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 0.12, scale: 1 }}
        transition={{ duration: 1.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute right-10 bottom-10 w-48 h-48 bg-uecg-blue -rotate-12 z-[1]"
      />

      {/* 4. CABECERA Y LOGO OFICIAL (Z-10) */}
      <div className="relative z-10">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center gap-4 mb-10"
        >
          {/* Escudo Oficial en lugar del cuadrado con la U */}
          <div className="w-16 h-16 bg-white/10 border border-white/25 shadow-xl flex items-center justify-center p-2.5 backdrop-blur-xs">
            <img
              src={logoSvg}
              alt="Escudo Oficial UECG"
              className="w-full h-full object-contain filter invert brightness-200 contrast-125 drop-shadow"
            />
          </div>
          <div>
            <span className="text-[10px] font-mono tracking-[0.25em] uppercase text-blue-200 block font-semibold">
              SUCRE &bull; BOLIVIA
            </span>
            <span className="text-xs font-black tracking-wider uppercase text-white/90">
              {badgeText}
            </span>
          </div>
        </motion.div>

        <motion.span
          initial={{ opacity: 0, x: -15 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-300 block"
        >
          {subtitle}
        </motion.span>

        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mt-4 text-7xl lg:text-9xl font-black tracking-tighter leading-none relative text-white"
        >
          {title}
        </motion.h1>
      </div>

      {/* 5. TEXTO DINÁMICO SINCRONIZADO AL SLIDER Y CONTROLES (Z-10) */}
      <div className="relative z-10 space-y-5">
        <div className="min-h-[85px] flex flex-col justify-end">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="border-l-2 border-blue-400 pl-4"
            >
              <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-blue-300 font-bold mb-1.5">
                {slides[currentSlide].tag}
              </span>
              <p className="max-w-xl text-sm sm:text-base text-white/85 leading-relaxed font-normal">
                {slides[currentSlide].text}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Indicadores interactivos del slider */}
        <div className="flex items-center gap-3 pt-2">
          <div className="flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentSlide(idx)}
                className={`h-1.5 transition-all duration-500 cursor-pointer ${
                  currentSlide === idx
                    ? 'w-10 bg-white shadow-sm'
                    : 'w-2.5 bg-white/25 hover:bg-white/50'
                }`}
                title={`Ir a imagen ${idx + 1}`}
                aria-label={`Ir a imagen ${idx + 1}`}
              />
            ))}
          </div>
          <span className="text-[11px] font-mono font-medium text-white/50 tracking-wider">
            0{currentSlide + 1} / 0{slides.length}
          </span>
        </div>
      </div>
    </section>
  )
}
