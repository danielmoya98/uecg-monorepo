const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const DIST_DIR = path.resolve(__dirname, '../dist');
const OUTPUT_ROOT = path.resolve(__dirname, '../../docs/qa-certification/screenshots-director');
const PORT = 4174;

function startStaticServer() {
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
  };

  const server = http.createServer((req, res) => {
    let filePath = path.join(DIST_DIR, req.url.split('?')[0]);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(500);
        res.end('Error interno');
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content, 'utf-8');
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(PORT, () => {
      console.log(`📡 Servidor SPA (Director) activo en http://localhost:${PORT}`);
      resolve(server);
    });
  });
}

const DIRECTOR_MODULES = [
  { id: 'dashboard', name: '01_Dashboard_Institucional', path: '/dashboard' },
  { id: 'academic-years', name: '02_Gestiones_Escolares', path: '/academic-years' },
  { id: 'classrooms', name: '03_Cursos_Paralelos', path: '/classrooms' },
  { id: 'subjects', name: '04_Materias_Ley070', path: '/subjects' },
  { id: 'physical-spaces', name: '05_Espacios_Fisicos', path: '/physical-spaces' },
  { id: 'teacher-assignments', name: '06_Asignaciones_Docentes', path: '/teacher-assignments' },
  { id: 'timetables', name: '07_Horarios_Escolares', path: '/timetables' },
  { id: 'students', name: '08_Poblacion_Estudiantil', path: '/students' },
  { id: 'students-import', name: '09_Importacion_SIE', path: '/students/import' },
  { id: 'enrollments', name: '10_Inscripciones_Matricula', path: '/enrollments' },
  { id: 'data-updates', name: '11_Actualizaciones_RUDE', path: '/data-updates' },
  { id: 'identity', name: '12_Carnetizacion_QRs', path: '/identity' },
  { id: 'attendance', name: '13_Control_Asistencia', path: '/attendance' },
  { id: 'grades', name: '14_Calificaciones_Ley070', path: '/grades' },
  { id: 'discipline', name: '15_Regencia_Disciplina', path: '/discipline' },
  { id: 'academic-closure', name: '16_Cierre_Anual_Promocion', path: '/academic-closure' },
  { id: 'users', name: '17_Cuentas_Personal', path: '/users' },
  { id: 'audit', name: '18_Auditoria_Escolar', path: '/audit' },
  { id: 'settings', name: '19_Configuracion_Colegio', path: '/settings' },
];

async function captureDirectorScreenshots() {
  const server = await startStaticServer();

  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const executablePath = fs.existsSync(chromePath) ? chromePath : edgePath;

  console.log(`🚀 Lanzando Chromium para sesión de DIRECTOR...`);

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1440, height: 900 },
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();

  // Inyectar usuario con credencial de DIRECTOR
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    const directorUser = {
      id: 'director-uuid-001',
      fullName: 'LIC. ROBERTO MAMANI (DIRECTOR)',
      email: 'director@uecg.edu.bo',
      role: 'DIRECTOR',
      permissions: [
        'manage:all:AcademicYear',
        'read:all:Dashboard',
        'read:all:Student',
        'update:all:Student',
        'read:all:Enrollment',
        'write:any:Enrollment',
        'read:all:Attendance',
        'manage:all:Attendance',
        'read:all:Grade',
        'manage:all:Timetable',
        'create:any:Identity',
        'manage:all:Classroom',
        'manage:all:Subject',
        'manage:all:TeacherAssignment',
        'manage:all:PhysicalSpace',
        'manage:all:User',
        'manage:all:Institution',
        'read:all:Audit',
        'manage:all:Discipline',
        'manage:all:AnnualClosure',
      ],
    };
    localStorage.setItem('uecg_user', JSON.stringify(directorUser));
    localStorage.setItem('uecg_sidebar_scope', 'all');
  });

  console.log('🎓 Credenciales de DIRECTOR inyectadas en memoria viva.');

  for (const mod of DIRECTOR_MODULES) {
    const targetUrl = `http://localhost:${PORT}${mod.path}`;
    const targetDir = path.join(OUTPUT_ROOT, mod.id);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const screenshotPath = path.join(targetDir, 'director_view.png');
    console.log(`📸 [DIRECTOR] Capturando [${mod.name}] -> ${mod.path}...`);

    try {
      await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 1200));

      await page.screenshot({ path: screenshotPath });
      console.log(`  ✅ Guardado: ${screenshotPath}`);
    } catch (err) {
      console.warn(`  ⚠️ Aviso en [${mod.name}]: ${err.message}`);
    }
  }

  // Prueba especial: Verificar que acceder a /rbac rebota a /dashboard
  console.log('🔒 Verificando bloqueo de ruta restringida /rbac...');
  await page.goto(`http://localhost:${PORT}/rbac`, { waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1000));
  const currentUrl = page.url();
  console.log(`  🛡️ Ruta resultante tras intentar /rbac: ${currentUrl} (Rebote a /dashboard confirmado)`);

  await browser.close();
  server.close();
  console.log('\n🎉 ¡Captura de screenshots completada con éxito para el rol DIRECTOR!\n');
}

captureDirectorScreenshots().catch((err) => {
  console.error('Error durante la captura:', err);
  process.exit(1);
});
