# 🌐 UECG Landing — Portal Web Institucional

Portal público e informativo de la **Unidad Educativa Colegio Che Guevara (UECG)**.

---

## 🏗️ Tecnologías

- **Framework:** Astro v5
- **Estilos:** Tailwind CSS / CSS puro
- **Renderizado:** Static Site Generation (SSG) de alto rendimiento
- **Despliegue:** local (PC de la institución)

---

## 📄 Páginas y Secciones

- `index.astro`: Página principal, bienvenida y visión general.
- `nosotros.astro`: Historia, misión, visión y valores educativos.
- `academico.astro`: Niveles (Inicial, Primaria, Secundaria) y oferta pedagógica.
- `admisiones.astro`: Requisitos, cronograma y proceso de admisión.
- `noticias.astro`: Comunicados y eventos institucionales.
- `proyectos.astro`: Ferias científicas, proyectos socioproductivos y actividades.
- `contacto.astro`: Canales de comunicación, ubicación y formulario.

---

## 🖼️ Fotos

- Se cambian en el panel: **Sitio Web → Fotos**. La landing las descarga de la API al compilar.
- `src/assets/photos/` trae fotos de muestra para lo que el colegio aún no reemplazó.
- **Nunca** fotos ni videos donde se reconozca el rostro de estudiantes o familiares (ley de protección a menores).

---

## 🚀 Comandos

```bash
# Instalar dependencias
npm install

# Servidor de desarrollo
npm run dev

# Compilar para producción (carpeta dist/)
npm run build

# Previsualizar compilación local
npm run preview
```

---

## 🚢 Ejecución local

El sitio se sirve desde el PC de la institución (sin Netlify): `npm run build && npm run preview -- --host`.
