# 🌿 Reglas y Flujo de Git & GitHub — UECG Monorepo

Este documento define el protocolo estricto e inmutable de control de versiones con Git y GitHub para cualquier desarrollador o agente que trabaje en este monorepo. **Cada paso debe cumplirse rigurosamente antes de subir cambios a GitHub (`git push`).**

---

## 📌 1. Estructura de Ramas y Jerarquía

1. **`main`**:
   - Rama exclusiva para código estable en producción.
   - Protegida contra push directo de features.
   - Solo recibe merges desde `develop` (o `release/*` / `hotfix/*`).
2. **`develop`**:
   - Rama base de integración continua.
   - Todo trabajo de desarrollo activo se desprende y se integra aquí.
3. **`feature/<scope>-<nombre-descriptivo-kebab-case>`**:
   - Ramas temporales de desarrollo para tareas o funcionalidades.
   - Ejemplos válidos:
     - `feature/grades-module-hardening-and-mobile-integration`
     - `feature/web-admin-accordion-sidebar`
     - `feature/api-auth-hardening-audit-fixes`
4. **`hotfix/<nombre-descriptivo>`**:
   - Parches críticos directos de producción. Nacen de `main` y se fusionan en `main` y `develop`.

---

## 🛡️ 2. Regla de Oro: Preservación Histórica de Ramas

> [!IMPORTANT]
> **PROHIBIDO ELIMINAR RAMAS `feature/*` TRAS EL MERGE**:
> - Jamás ejecutar `git branch -d` o `git branch -D` sobre ramas feature integradas.
> - Jamás eliminar ramas remotas en GitHub (`git push origin --delete feature/...`).
> - Todas las ramas `feature/*` deben permanecer intactas en local y en GitHub para garantizar la auditoría y trazabilidad histórica completa del proyecto.

---

## 📝 3. Convención de Commits (Conventional Commits)

El formato obligatorio para todos los commits es:

```text
<tipo>(<scope>): <descripción concisa en imperativo>

[cuerpo explicativo opcional si el cambio tiene impacto arquitectónico]
```

### Tipos Permitidos:
- **`feat`**: Nueva funcionalidad (para usuario o sistema).
- **`fix`**: Corrección de bug, regresión o fallo.
- **`style`**: Ajustes de estilo visual, animaciones, espaciado o CSS sin impacto en lógica.
- **`refactor`**: Reestructuración de código sin alterar su comportamiento externo.
- **`perf`**: Optimización de rendimiento o consumo de recursos.
- **`docs`**: Modificaciones exclusivas en documentación o comentarios.
- **`chore`**: Tareas de configuración, mantenimiento o release (ej. `chore(release): merge develop into main`).
- **`revert`**: Reversión de un commit previo.

### Scopes Válidos:
- **Por proyecto**: `(api)`, `(web-admin)`, `(mobile)`, `(landing)`, `(monorepo)`.
- **Por dominio funcional**: `(grades)`, `(attendance)`, `(auth)`, `(classrooms)`, `(subjects)`, `(users)`, `(data-updates)`, etc.

---

## 🔄 4. Verificación Cruzada Full-Stack (Backend ↔ Clientes)

> [!CAUTION]
> Cualquier cambio en la capa backend (`/api`) que afecte:
> - Rutas o contratos de endpoints (`REST`, `SSE`).
> - DTOs de request o response.
> - Esquemas de Prisma o migraciones de base de datos.
> - Reglas de autorización ABAC o roles.
> 
> **DEBE verificarse e implementarse de forma coordinada tanto para `web-admin` como para `mobile` en la misma feature** antes de dar la tarea por completada.

---

## 🧹 5. Control de Archivos Autogenerados (Working Tree Limpio)

Antes de fusionar o subir código:
1. Si se actualizó el esquema de base de datos (`schema.prisma`), ejecutar `npx prisma generate` y asegurar que los artefactos generados en `api/prisma/generated/` queden commiteados junto a los cambios.
2. Si se crearon o modificaron rutas en `web-admin`, asegurar que `web-admin/src/routeTree.gen.ts` esté actualizado y commiteado.
3. El comando `git status` **debe reportar un working directory limpio** sin archivos "fantasmas" o modificaciones no rastreadas.

---

## 🚀 6. Checklist Obligatorio Pre-Push a GitHub

Antes de ejecutar `git push`, validar cada uno de los siguientes puntos:

- [ ] **1. Rama correcta**: El trabajo se realizó en una rama `feature/<scope>-<nombre>`, nunca directamente en `develop` ni `main`.
- [ ] **2. Working tree limpio**: No hay archivos residuales o modificaciones olvidadas en `git status`.
- [ ] **3. Formato de commits**: Todos los commits siguen `<tipo>(<scope>): <descripción>`.
- [ ] **4. Build & Typecheck**: El código compila sin errores de TypeScript (`api`, `web-admin`, `landing`) ni errores estáticos en Dart/Flutter (`mobile`).
- [ ] **5. Verificación cruzada**: Si la API cambió, los clientes `web-admin` y `mobile` han sido probados y sincronizados.
- [ ] **6. Merge con `--no-ff`**: La integración hacia `develop` se realiza con commit explícito de fusión (`--no-ff`).
- [ ] **7. Preservación**: La rama `feature/*` **NO** se borra.

---

## 💻 7. Flujo de Comandos de Terminal Paso a Paso

### Paso 1: Iniciar Feature desde `develop`
```powershell
git checkout develop
git pull origin develop
git checkout -b feature/<scope>-<nombre-kebab-case>
```

### Paso 2: Desarrollar, Probar y Commitear
```powershell
git status
git add <archivos-modificados>
git commit -m "<tipo>(<scope>): <descripcion clara>"
```

### Paso 3: Subir Rama Feature a GitHub
```powershell
git push -u origin feature/<scope>-<nombre-kebab-case>
```

### Paso 4: Integrar en `develop` (Merge Explícito sin borrado)
```powershell
git checkout develop
git pull origin develop
git merge feature/<scope>-<nombre-kebab-case> --no-ff -m "merge: feature/<nombre-kebab-case> into develop"
git push origin develop
```
*(Nota: La rama `feature/<scope>-<nombre-kebab-case>` se deja intacta en local y remoto).*

### Paso 5: Promoción a Producción (Cuando corresponda liberar versión)
```powershell
git checkout main
git pull origin main
git merge develop --no-ff -m "merge: develop into main (<resumen de la entrega>)"
# Opcional pero recomendado: etiquetar versión
# git tag -a vX.Y.Z -m "Release vX.Y.Z: <resumen>"
# git push origin --tags
git push origin main
git checkout develop
```
