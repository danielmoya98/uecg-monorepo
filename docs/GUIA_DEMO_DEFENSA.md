# Guía de la demostración (defensa)

Estado de la base Neon al 16-dic-2026, preparada para mostrar la gestión 2026 completa y cerrarla en vivo.

## Qué hay en la base

| Área | Datos |
|---|---|
| Gestión 2026 | Activa, del 02-feb al 31-dic (extendida para poder pasar lista en vivo) |
| Estudiantes | 361 inscritos en 12 cursos (6 de Primaria, 6 de Secundaria); ninguno en revisión SIE |
| Notas | 3 trimestres completos: 1.º y 2.º cerrados, **3.º publicado y abierto** (10 728 notas) |
| Asistencia | 02-feb al 11-dic: presentes, atrasos, faltas y licencias en todos los meses |
| Justificaciones | 23 aprobadas, **3 pendientes** (para aprobar en vivo), 2 rechazadas |
| Control de salida | 3783 salidas del 23-nov al 11-dic: recojo por tutor, salida autónoma, pase temporal y salida anticipada; 29 pases QR; 24 controles de pasillo |
| Citaciones | Las del 1.º y 2.º trimestre ya atendidas; 18 del 3.º atendidas y **3 pendientes para el 18-dic** |

## Familia de la demostración (cuenta de padre `familia.flores.104@uecg.edu.bo`)

| Hijo/a | Curso | Qué mostrar |
|---|---|---|
| Abigail Flores | 2.º A Primaria | Licencia aprobada (varicela, 13 al 15-oct); recojos diarios por Gonzalo Flores; un pase vencido y uno cancelado |
| Joaquín Flores | 6.º A Primaria | Falta del 10-dic con **justificación pendiente** (aprobarla en vivo desde el panel); algunos atrasos |
| Luciana Flores | 4.º A Secundaria | Salida autónoma diaria; falta del 20-nov con justificación **rechazada**; un control de pasillo con permiso. También tiene cuenta propia: `luciana.flores.121@uecg.edu.bo` |

Otras justificaciones pendientes: Abigail Ramos (1.º A Primaria, 08-dic) y Paula Calvimontes (1.º A Primaria, 09-dic).

## Reportes y en qué rangos generarlos

Todo sale en PDF desde el panel web (Director o Secretaría).

| Reporte | Dónde | Qué elegir |
|---|---|---|
| Asistencia de un mes | Asistencia → Exportar PDF → **Mes** | Cualquier fecha de **sep, oct o nov** (meses completos del 3.º trimestre); **dic** llega solo hasta el 11 |
| Asistencia de una semana | Exportar PDF → **Semana** | Por ejemplo 07-dic (semana del 07 al 11-dic) |
| Asistencia de un día | Exportar PDF → **Un día** | 10-dic (incluye la falta de Joaquín) |
| Asistencia por rango | Exportar PDF → **Rango** | Máximo 42 días, por ejemplo 01-sep al 12-oct |
| Sábana trimestral | Notas → **Exportar PDF → Sábana del trimestre** | Cualquier curso y trimestre; para impresionar: 3.º A Secundaria, 3.er trimestre |
| Notas para el SIE (Pre-SIE) | Notas → vista **Matriz Espejo Pre-SIE** | Curso + trimestre; muestra si el curso está conforme para cargar al SIE |
| Resumen anual | Notas → **Exportar PDF → Resumen anual**, o Cierre → sábana del curso | Funciona con los 3 trimestres; los promedios oficiales salen después de "Calcular promedios anuales" |
| Boletín de notas / Boletín anual | Estudiantes → botones **Boletín de notas** y **Boletín anual** de la fila (el anual, tras el dictamen) | Cualquier estudiante; el oficial sigue siendo el del SIE |
| Kárdex y expediente RUDE | Estudiantes → **Ver Historial / RUDE** | Cualquier estudiante |
| Horarios | Horarios → PDF por curso o ZIP de todos | — |
| Carnets | Identidad → exportación masiva (ZIP) | Se descarga en el momento (Render borra los archivos al reiniciar) |

Fechas sin datos: del 12-dic en adelante (salvo lo que registres en vivo) y los feriados (02-nov, etc.).

## Cierre de gestión: orden de clics

Panel → **Cierre de gestión**. Todo lo previo ya está en "hecho":

1. Notas de los tres trimestres: **hecho**.
2. Solicitudes por resolver: **hecho**.
3. Estudiantes por regularizar: **hecho**.
4. **Cerrar el 3.er trimestre** (bloquea las notas).
5. **Calcular promedios anuales** (avisa que hay materias con promedio menor a 51).
6. Examen de diciembre: desactivado (norma 2026).
7. **Emitir dictamen**: resultado esperado de **350 promovidos y 11 retenidos**:
   - Secundaria: **11 retenidos** (1.º A y 3.º A Secundaria, en Matemática, Comunicación, Física y Química).
   - Primaria: **10 promovidos con refuerzo** (Matemática en 3.º, 4.º y 6.º A), por la promoción automática de Primaria.
8. **Crear gestión 2027**.
9. **Quién continúa**: revisar y confirmar la lista.
10. **Cursos y paralelos 2027**: aprobar la propuesta.
11. **Paso de curso**.
12. **Activar 2027**: 2026 queda cerrada. No se puede deshacer desde el asistente.

Hacer el cierre **al final**: con el 3.er trimestre cerrado ya no se puede pasar lista.

## Respaldos para ensayar

En `D:\PROYECTOS\LAB-CONTROL\backups\`:

- `neon-listo-para-cierre-2026-12-16.dump`: **el estado de esta guía**. Restaurarlo después de cada ensayo.
- `neon-pre-datos-t3-2026-12-16.dump` y `neon-pre-defensa-2026-12-16.dump`: estados anteriores.

Restaurar (borra lo que haya en Neon y deja el respaldo):

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" --clean --if-exists --no-owner --no-acl -d "<DIRECT_URL de api/.env.neon>" "D:\PROYECTOS\LAB-CONTROL\backups\neon-listo-para-cierre-2026-12-16.dump"
```

## Cuidados el día de la defensa

- Abrir `https://uecg-api.onrender.com/api/v1` unos 2 minutos antes: Render Free tarda hasta 1 minuto en despertar.
- A las 14:00 (hora de Bolivia), si ese día se pasó lista a algún curso, el sistema marca falta automática a los demás estudiantes. Si la defensa es de mañana, después restaurar el respaldo.
- Con un solo celular: el login permite 5 intentos por minuto; orden sugerido de cuentas: Padre → Docente → Padre → Portero.
