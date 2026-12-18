/** Icono de éxito para las notificaciones: círculo que aparece y check que se dibuja. */
export function SuccessCheck({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 text-uecg-success animate-[uecg-check-pop_0.35s_var(--ease-uecg)_both] ${className}`}
    >
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path
        d="M5.8 10.4l2.8 2.8 5.6-6"
        fill="none"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeDasharray="24"
        className="animate-[uecg-check-draw_0.4s_0.12s_var(--ease-uecg)_both]"
      />
    </svg>
  )
}
