/** Icono de éxito para las notificaciones: círculo que aparece y check que se dibuja. */
export function SuccessCheck() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      aria-hidden="true"
      className="text-uecg-success animate-[uecg-check-pop_0.35s_var(--ease-uecg)_both]"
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
