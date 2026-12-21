/** Opciones cada media hora, desde `from`:00 hasta las 20:30 (lo que acepta la API). */
export const halfHours = (from: number) =>
  Array.from({ length: (21 - from) * 2 }, (_, i) => {
    const time = `${from + Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`;
    return { value: time, label: time };
  });
