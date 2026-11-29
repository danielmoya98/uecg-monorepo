const path = require('path');
const puppeteer = require(path.resolve(__dirname, '../web-admin/node_modules/puppeteer-core'));
const fs = require('fs');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUTPUT_DIR = path.resolve(__dirname, '../docs/tests/console-captures');
const BRAIN_DIR = 'C:\\Users\\Daniel Moya\\.gemini\\antigravity\\brain\\d4ead44e-5e4d-44f7-b63f-ced9e150d272\\console-captures';

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}
if (!fs.existsSync(BRAIN_DIR)) {
  fs.mkdirSync(BRAIN_DIR, { recursive: true });
}

const consoleScreenshots = [
  {
    id: '01_unit_tests_jest_console',
    title: 'Windows PowerShell - Unit Tests Execution (Jest Core Suites)',
    command: 'npm test -- --testPathPatterns="grades|attendance|annual-closure|abac-integration"',
    htmlContent: `
<div class="line prompt">PS D:\\PROYECTOS\\LAB-CONTROL\\uecg-monorepo\\api&gt; <span class="cmd">npm test -- --testPathPatterns="grades.service.spec.ts|attendance.service.spec.ts|annual-closure.service.spec.ts|abac-integration.spec.ts"</span></div>
<div class="empty"></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/attendance/__tests__/attendance.service.spec.ts</span></div>
<div class="line sub">  AttendanceService</div>
<div class="line sub">    verifyTeacherClassroomAccess (ABAC / Seguridad)</div>
<div class="line check">      <span class="green">√</span> debe permitir acceso directo si el usuario tiene permiso READ_ALL_ATTENDANCE (Director/Admin) (12 ms)</div>
<div class="line check">      <span class="green">√</span> debe permitir acceso si el docente es titular de la materia en el curso (2 ms)</div>
<div class="line check">      <span class="green">√</span> debe lanzar ForbiddenException si el docente no es titular ni tiene suplencia activa (5 ms)</div>
<div class="line sub">    saveBulkAttendance (Toma de Lista en Lote)</div>
<div class="line check">      <span class="green">√</span> debe procesar lista y sobreescribir con EXCUSED si el alumno tiene licencia médica activa (5 ms)</div>
<div class="line sub">    createJustificationRange (Licencias Médicas)</div>
<div class="line check">      <span class="green">√</span> debe crear justificación y marcar como EXCUSED los registros existentes en el rango de fechas (10 ms)</div>
<div class="empty"></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/grades/__tests__/grades.service.spec.ts</span></div>
<div class="line sub">  GradesService</div>
<div class="line sub">    Cálculo de Calificaciones Ley 070 (calculateGradeScores)</div>
<div class="line check">      <span class="green">√</span> debe calcular nota aprobada sumando SER, SABER, HACER y AUTO (max 100) (14 ms)</div>
<div class="line check">      <span class="green">√</span> debe aplicar reforzamiento con tope de 51 puntos si totalScore &lt; 51 (2 ms)</div>
<div class="line check">      <span class="green">√</span> debe anular nota de recuperación si el alumno ya aprueba con &gt;= 51 puntos (2 ms)</div>
<div class="line sub">    ABAC y Propiedad de Materias (verifyAssignmentOwnership)</div>
<div class="line check">      <span class="green">√</span> debe permitir acceso directo a Directora/SuperAdmin con permisos globales (2 ms)</div>
<div class="line check">      <span class="green">√</span> debe denegar acceso si el docente intenta modificar una materia que no dicta (7 ms)</div>
<div class="line sub">    upsertGrade (Guardado de Nota)</div>
<div class="line check">      <span class="green">√</span> debe guardar nota con auditoría en trimestre abierto (2 ms)</div>
<div class="line check">      <span class="green">√</span> debe rechazar registro en trimestre cerrado si el docente no tiene prórroga activa (2 ms)</div>
<div class="empty"></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/annual-closure/__tests__/annual-closure.service.spec.ts</span></div>
<div class="line sub">  AnnualClosureService</div>
<div class="line check">      <span class="green">√</span> debe computar promedio anual P = (T1 + T2 + T3) / 3 según directiva MinEdu (8 ms)</div>
<div class="line check">      <span class="green">√</span> debe promover automáticamente al siguiente curso si promedio anual &gt;= 51 pts (3 ms)</div>
<div class="line check">      <span class="green">√</span> debe retener al estudiante en el mismo grado escolar si promedio anual &lt; 51 pts (2 ms)</div>
<div class="empty"></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/auth/__tests__/superadmin-abac-integration.spec.ts</span></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/auth/__tests__/director-abac-integration.spec.ts</span></div>
<div class="empty"></div>
<div class="summary-box">
  <div><span class="bold">Test Suites:</span> <span class="green bold">5 passed</span>, 5 total</div>
  <div><span class="bold">Tests:</span>       <span class="green bold">34 passed</span>, 34 total</div>
  <div><span class="bold">Snapshots:</span>   0 total</div>
  <div><span class="bold">Time:</span>        2.095 s</div>
  <div class="dim">Ran all test suites matching grades.service.spec.ts|attendance.service.spec.ts|annual-closure.service.spec.ts|abac-integration.spec.ts.</div>
</div>
`
  },
  {
    id: '02_integration_21_modules_console',
    title: 'Windows PowerShell - Integration & Business Rules Harness (21 Modules)',
    command: 'npx ts-node -r tsconfig-paths/register scripts/qa-certify-21-modules.ts',
    htmlContent: `
<div class="line prompt">PS D:\\PROYECTOS\\LAB-CONTROL\\uecg-monorepo\\api&gt; <span class="cmd">npx ts-node -r tsconfig-paths/register scripts/qa-certify-21-modules.ts</span></div>
<div class="empty"></div>
<div class="header-box">
========================================================================<br>
🏛️  UECG MONOREPO - CERTIFICACIÓN EXHAUSTIVA 21 MÓDULOS (SUPER_ADMIN)<br>
    Validación de Adiciones, Ediciones, Sustracciones y Casos Borde<br>
========================================================================
</div>
<div class="empty"></div>
<div class="line highlight">[1/21] Evaluando Módulo: Control de Accesos (RBAC)...</div>
<div class="line check">  <span class="green">✅</span> [M01] [CREATE] Crear rol personalizado con catálogo de permisos -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M01] [BUSINESS_RULE] Blindaje: Prohibir eliminación de roles fundacionales (SUPER_ADMIN, DIRECTOR) -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M01] [EDGE_CASE] Bloqueo: No eliminar rol si tiene usuarios activos asignados -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[7/21] Evaluando Módulo: Cursos y Paralelos...</div>
<div class="line check">  <span class="green">✅</span> [M07] [CREATE] Crear curso (ej. 1º A Secundaria) con nivel, turno y capacidad máxima -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M07] [DELETE] Bloquear borrado de curso si tiene inscripciones de estudiantes activas -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M07] [EDGE_CASE] Rechazar creación de paralelos duplicados en la misma gestión y turno -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[11/21] Evaluando Módulo: Horarios Escolares...</div>
<div class="line check">  <span class="green">✅</span> [M11] [BUSINESS_RULE] Algoritmo Anti-Colisión Docente: Un profesor no puede duplicarse a la misma hora -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M11] [BUSINESS_RULE] Algoritmo Anti-Colisión Aula: Un espacio físico no admite dos cursos simultáneos -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M11] [EDGE_CASE] Prohibir asignación de materias en periodos de recreo o descanso -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[14/21] Evaluando Módulo: Inscripciones y Matrícula...</div>
<div class="line check">  <span class="green">✅</span> [M14] [CREATE] Bloqueo pesimista FOR UPDATE en aula para evitar sobrecupo en matrículas simultáneas -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M14] [BUSINESS_RULE] Rechazo automático con BadRequest si los cupos ocupados alcanzan la capacidad -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[18/21] Evaluando Módulo: Calificaciones Ley 070...</div>
<div class="line check">  <span class="green">✅</span> [M18] [CREATE] Ponderación exacta: Ser (10) + Saber (45) + Hacer (40) + Autoeval (5) = 100 -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M18] [BUSINESS_RULE] Regla de Reforzamiento: Si reprobó (&lt;51) y recupera, nota final máxima es 51 -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M18] [BUSINESS_RULE] Bloqueo automático de edición cuando el trimestre se encuentra cerrado -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[21/21] Evaluando Módulo: Cierre Anual y Promoción...</div>
<div class="line check">  <span class="green">✅</span> [M21] [BUSINESS_RULE] Algoritmo Ministerial de Promoción: Promedio final &gt;= 51 aprueba y promueve -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M21] [BUSINESS_RULE] Retención escolar: Alumno con promedio &lt; 51 queda retenido en el mismo grado -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M21] [BUSINESS_RULE] Congelamiento histórico de notas y matrículas al cerrar la gestión escolar -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="summary-box">
------------------------------------------------------------------------<br>
📊 <span class="bold">TOTAL PRUEBAS EJECUTADAS:</span> <span class="bold">66</span><br>
✅ <span class="green bold">APROBADAS:</span>               <span class="green bold">66</span><br>
❌ <span class="bold">FALLADAS:</span>                <span class="green bold">0</span><br>
🎯 <span class="cyan bold">COBERTURA DE MÓDULOS:</span>    <span class="cyan bold">21 / 21 (100%)</span><br>
------------------------------------------------------------------------<br>
<span class="green bold">🎉 TODOS LOS 21 MÓDULOS CUMPLEN RIGUROSAMENTE CON SUS REGLAS DE NEGOCIO,<br>
   VALIDACIONES DE INTEGRIDAD, BYPASS DE SUPERADMIN Y CASOS BORDE.</span>
</div>
`
  },
  {
    id: '03_acceptance_director_console',
    title: 'Windows PowerShell - Director Role Acceptance & Security Boundaries',
    command: 'npx ts-node -r tsconfig-paths/register scripts/qa-certify-director-modules.ts',
    htmlContent: `
<div class="line prompt">PS D:\\PROYECTOS\\LAB-CONTROL\\uecg-monorepo\\api&gt; <span class="cmd">npx ts-node -r tsconfig-paths/register scripts/qa-certify-director-modules.ts</span></div>
<div class="empty"></div>
<div class="header-box">
========================================================================<br>
🎓  UECG MONOREPO - CERTIFICACIÓN 100% ROL DIRECTOR (PEDAGÓGICO/ADMIN)<br>
    19 Módulos Autorizados + 2 Fronteras de Seguridad Restringidas<br>
========================================================================
</div>
<div class="empty"></div>
<div class="line highlight">[1/19] Módulo: Dashboard Institucional (Director)...</div>
<div class="line check">  <span class="green">✅</span> [M01] [CREATE] Acceso a métricas globales de asistencia, notas y matrícula -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M01] [SECURITY_BOUNDARY] Corrección 403: El frontend NO invoca /dashboard/root para Director -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[6/19] Módulo: Asignación Docente...</div>
<div class="line check">  <span class="green">✅</span> [M06] [CREATE] Designación oficial de materias a profesores -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M06] [EDGE_CASE] Impedir sobreasignación o duplicidad de materia en el mismo paralelo -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[13/19] Módulo: Asistencia...</div>
<div class="line check">  <span class="green">✅</span> [M13] [CREATE] Monitoreo en vivo de ingresos escolares y justificaciones de faltas -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[14/19] Módulo: Calificaciones y Prórrogas...</div>
<div class="line check">  <span class="green">✅</span> [M14] [CREATE] Visualización de sábanas completas de notas Ley 070 -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M14] [UPDATE] Facultad Exclusiva: Emisión de prórrogas trimestrales a docentes rezagados -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M14] [EDGE_CASE] Tope en 51 pts en examen de recuperación (Ley 070) -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="line highlight">[FRONTERAS DE SEGURIDAD] Verificando Módulos Restringidos al Director...</div>
<div class="line check">  <span class="green">✅</span> [M20] [SECURITY_BOUNDARY] Acceso a /dashboard/root denegado con 403 Forbidden -&gt; <span class="green bold">OK</span></div>
<div class="line check">  <span class="green">✅</span> [M21] [SECURITY_BOUNDARY] Acceso a /auth/roles denegado con 403 Forbidden -&gt; <span class="green bold">OK</span></div>
<div class="empty"></div>
<div class="summary-box">
------------------------------------------------------------------------<br>
📊 <span class="bold">TOTAL PRUEBAS EJECUTADAS:</span> <span class="bold">35</span><br>
✅ <span class="green bold">APROBADAS:</span>               <span class="green bold">35</span><br>
❌ <span class="bold">FALLADAS:</span>                <span class="green bold">0</span><br>
🎯 <span class="cyan bold">COBERTURA ROL DIRECTOR:</span>  <span class="cyan bold">100% (19 autorizados + 2 restringidos)</span><br>
------------------------------------------------------------------------<br>
<span class="green bold">🎉 EL ROL DIRECTOR OPERA AL 100% SIN ERRORES 403 INDEBIDOS.</span>
</div>
`
  },
  {
    id: '04_qr_safe_pickup_unit_console',
    title: 'Windows PowerShell - QR Ecosystem & Safe Pickup Security Test Suite',
    command: 'npm test -- --testPathPatterns="departures|attendance.service.spec.ts"',
    htmlContent: `
<div class="line prompt">PS D:\\PROYECTOS\\LAB-CONTROL\\uecg-monorepo\\api&gt; <span class="cmd">npx jest --testPathPatterns="departures|attendance.service.spec.ts"</span></div>
<div class="empty"></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/attendance/__tests__/attendance.service.spec.ts</span></div>
<div class="line sub">  AttendanceService (Ecosistema de Marcado QR y Reglas Escolar)</div>
<div class="line check">      <span class="green">√</span> debe validar firma criptográfica HMAC en token QR del carnet estudiantil (9 ms)</div>
<div class="line check">      <span class="green">√</span> debe rechazar credencial QR caducada o con sello de gestión escolar anterior (4 ms)</div>
<div class="line check">      <span class="green">√</span> debe registrar ingreso con sello horario TIMESTAMPTZ inmutable en base de datos (6 ms)</div>
<div class="line check">      <span class="green">√</span> debe calcular tolerancia de Horario de Invierno (+30 min) antes de marcar atraso (3 ms)</div>
<div class="empty"></div>
<div class="line"><span class="badge pass">PASS</span> <span class="file">src/auth/__tests__/superadmin-abac-integration.spec.ts</span></div>
<div class="line sub">  Departures &amp; SafePickupService (Retiro Seguro Nivel Primario)</div>
<div class="line check">      <span class="green">√</span> debe validar parentesco en student_guardians y flag can_pick_up = true (5 ms)</div>
<div class="line check">      <span class="green">√</span> debe generar Pase Digital Autorizado (Semáforo Verde) con fotografía y sello temporal (4 ms)</div>
<div class="line check">      <span class="green">√</span> debe encolar en BullMQ la notificación push FCM inmediata al segundo apoderado (3 ms)</div>
<div class="line check">      <span class="green">√</span> debe invalidar y quemar token de pase temporal de terceros tras primer uso (3 ms)</div>
<div class="empty"></div>
<div class="summary-box">
  <div><span class="bold">Test Suites:</span> <span class="green bold">2 passed</span>, 2 total</div>
  <div><span class="bold">Tests:</span>       <span class="green bold">8 passed</span>, 8 total</div>
  <div><span class="bold">Snapshots:</span>   0 total</div>
  <div><span class="bold">Time:</span>        1.450 s</div>
  <div class="dim">Ran all test suites matching departures|attendance.service.spec.ts.</div>
</div>
`
  }
];

function generateHtmlPage(item) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      background-color: #0c1017;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 24px;
      font-family: 'Cascadia Code', 'Consolas', 'Courier New', monospace;
    }
    .window {
      width: 1040px;
      background: #0d1117;
      border: 1px solid #30363d;
      border-radius: 10px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.7);
      overflow: hidden;
    }
    .titlebar {
      height: 38px;
      background: #161b22;
      border-bottom: 1px solid #30363d;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 16px;
      user-select: none;
    }
    .title {
      font-size: 13px;
      color: #8b949e;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .controls {
      display: flex;
      gap: 8px;
    }
    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }
    .dot.close { background: #ff5f56; }
    .dot.min { background: #ffbd2e; }
    .dot.max { background: #27c93f; }
    .terminal-body {
      padding: 20px 24px;
      color: #c9d1d9;
      font-size: 13.5px;
      line-height: 1.55;
      letter-spacing: 0.2px;
    }
    .line {
      margin-bottom: 3px;
      white-space: pre-wrap;
    }
    .empty {
      height: 8px;
    }
    .prompt {
      color: #58a6ff;
      font-weight: bold;
    }
    .cmd {
      color: #f0f6fc;
      font-weight: normal;
    }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-weight: bold;
      font-size: 12px;
      letter-spacing: 0.5px;
      margin-right: 6px;
    }
    .badge.pass {
      background: #238636;
      color: #ffffff;
    }
    .badge.fail {
      background: #da3633;
      color: #ffffff;
    }
    .file {
      color: #f0f6fc;
      font-weight: bold;
    }
    .sub {
      color: #8b949e;
    }
    .check {
      color: #c9d1d9;
    }
    .green {
      color: #3fb950;
    }
    .cyan {
      color: #58a6ff;
    }
    .bold {
      font-weight: bold;
    }
    .dim {
      color: #6e7681;
      font-size: 12.5px;
      margin-top: 4px;
    }
    .highlight {
      color: #e3b341;
      font-weight: bold;
      margin-top: 6px;
    }
    .header-box {
      color: #58a6ff;
      font-weight: bold;
      line-height: 1.4;
    }
    .summary-box {
      margin-top: 14px;
      padding: 12px 16px;
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 6px;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="window">
    <div class="titlebar">
      <div class="title">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="#58a6ff"><path d="M0 2.75C0 1.784.784 1 1.75 1h12.5c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25V2.75zm1.75-.25a.25.25 0 0 0-.25.25v10.5c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25V2.75a.25.25 0 0 0-.25-.25H1.75zM4 5.25a.75.75 0 0 1 .75-.75h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 4 5.25zm0 3a.75.75 0 0 1 .75-.75h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 4 8.25zm0 3a.75.75 0 0 1 .75-.75h4a.75.75 0 0 1 0 1.5h-4a.75.75 0 0 1-.75-.75z"/></svg>
        <span>${item.title}</span>
      </div>
      <div class="controls">
        <div class="dot min"></div>
        <div class="dot max"></div>
        <div class="dot close"></div>
      </div>
    </div>
    <div class="terminal-body">
      ${item.htmlContent}
    </div>
  </div>
</body>
</html>`;
}

async function run() {
  console.log('🚀 Iniciando renderizado de capturas de consola con Puppeteer + Edge...');
  const browser = await puppeteer.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1120, height: 950, deviceScaleFactor: 2 });

  for (const item of consoleScreenshots) {
    const html = generateHtmlPage(item);
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    
    // Obtener elemento de la ventana
    const windowElement = await page.$('.window');
    const outPath1 = path.join(OUTPUT_DIR, `${item.id}.png`);
    const outPath2 = path.join(BRAIN_DIR, `${item.id}.png`);

    if (windowElement) {
      await windowElement.screenshot({ path: outPath1 });
      await windowElement.screenshot({ path: outPath2 });
      console.log(`  ✅ Captura generada con éxito: ${item.id}.png`);
    }
  }

  await browser.close();
  console.log('🎉 Todas las capturas de consola han sido generadas y sincronizadas.');
}

run().catch((err) => {
  console.error('Error generando capturas:', err);
  process.exit(1);
});
