// html5-qrcode pesa ~370 KB: se descarga al encender la cámara, no al abrir Asistencia.
// La promesa se reutiliza para que los tres escáneres compartan una sola descarga.
let pending: Promise<typeof import('html5-qrcode').Html5Qrcode> | null = null

export function loadHtml5Qrcode() {
  pending ??= import('html5-qrcode')
    .then((m) => m.Html5Qrcode)
    .catch((err) => {
      pending = null // permitir reintentar si falló la red
      throw err
    })
  return pending
}
