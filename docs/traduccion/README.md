# Traducir la app al quechua

La app ya está preparada. Falta que una persona que hable quechua escriba los textos en
[`quechua.csv`](quechua.csv). No se usa traducción automática.

## Para quien traduce

1. Abre `quechua.csv` con Excel o con Google Sheets.
2. Escribe solo en la columna **Quechua**. En **Comentarios** puedes anotar dudas.
3. No cambies la columna **Español**: con ella la app sabe qué texto es.
4. Copia igual lo que está entre llaves, como `{nombre}` o `{fecha}`: la app pone ahí el dato.
   Puedes moverlo de lugar en la frase.
5. ` // ` marca un cambio de línea en los títulos grandes. Usa líneas cortas; pueden ser más o menos.
6. Si el texto está en MAYÚSCULAS, tradúcelo en mayúsculas. En los botones conviene ser breve.
7. Lo que dejes vacío se verá en español. Se puede avanzar por partes: empieza por *Bienvenida*,
   *Ingreso*, *Inicio del tutor* y *Asistencia*.
8. Al terminar, guarda como **CSV UTF-8** (en Google Sheets: Archivo → Descargar → CSV).

Usen una sola variante y una sola forma de escribir en toda la lista. Otra persona que hable
quechua debería revisarla antes de activarla.

## Para cargarla en la app

Desde `mobile/`, con el archivo ya guardado en `docs/traduccion/quechua.csv`:

```powershell
dart run tool/translations.dart importar
```

Avisa si falta algún dato entre llaves o si hay letras dañadas. El idioma sigue oculto. Cuando la
lista esté revisada, este comando lo activa y aparece el selector de idioma:

```powershell
dart run tool/translations.dart importar --revisado
```

Después hay que volver a compilar e instalar la app.

## Si cambian los textos de la app

```powershell
dart run tool/translations.dart exportar
```

Vuelve a generar la lista y conserva lo ya traducido. En el código, un texto nuevo se escribe
`tr('Hola, {nombre}', {'nombre': nombre})`; las listas y enums constantes se marcan con `@translatable`.

## Qué no se traduce

Lo que escribe el colegio (comunicados, tareas, observaciones), los avisos que llegan del servidor,
los nombres de materias y los documentos oficiales. Tampoco, por ahora, las pantallas de docentes,
Portería y Dirección, ni varias de las propias del estudiante.
