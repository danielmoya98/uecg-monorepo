/** Formatos que comparten los formularios y la API. */

/** CI con complemento o expedición opcionales: «1234567», «1234567-1A LP» (igual que la API). */
export const CI_PATTERN = /^[0-9A-Za-z][0-9A-Za-z\- ]{3,19}$/
export const CI_MESSAGE = 'Revisa el número: de 4 a 20 letras o números'

/** Celular o fijo, con o sin código de país: «76543210», «+591 4 6451234». */
export const PHONE_PATTERN = /^\+?[\d][\d\s-]{5,17}$/
export const PHONE_MESSAGE = 'Escribe un teléfono válido (solo números)'

export const PERSON_NAME_PATTERN = /^[\p{L}\s.'’-]+$/u
export const PERSON_NAME_MESSAGE = 'Solo letras y espacios'
