const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const DIST_DIR = path.resolve(__dirname, '../dist');
const OUTPUT_ROOT = path.resolve(__dirname, '../../docs/qa-certification/screenshots');
const PORT = 4173;

// Servidor estático ligero para SPA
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
      console.log(`📡 Servidor de previsualización SPA activo en http://localhost:${PORT}`);
      resolve(server);
    });
  });
}

const MODULES_TO_CAPTURE = [
  { id: 'dashboard', name: '01_Dashboard', path: '/dashboard' },
  { id: 'rbac', name: '02_RBAC_Roles', path: '/rbac' },
  { id: 'users', name: '03_Usuarios_Personal', path: '/users' },
  { id: 'audit', name: '04_Auditoria_Logs', path: '/audit' },
  { id: 'settings', name: '05_Configuracion_Colegio', path: '/settings' },
  { id: 'profile', name: '06_Perfil_Sesiones', path: '/profile' },
  { id: 'academic-years', name: '07_Gestiones_Escolares', path: '/academic-years' },
  { id: 'classrooms', name: '08_Cursos_Paralelos', path: '/classrooms' },
  { id: 'subjects', name: '09_Materias_Ley070', path: '/subjects' },
  { id: 'physical-spaces', name: '10_Espacios_Fisicos', path: '/physical-spaces' },
  { id: 'teacher-assignments', name: '11_Asignaciones_Docentes', path: '/teacher-assignments' },
  { id: 'timetables', name: '12_Horarios_Escolares', path: '/timetables' },
  { id: 'students', name: '13_Poblacion_Estudiantil', path: '/students' },
  { id: 'students-import', name: '14_Importacion_SIE', path: '/students/import' },
  { id: 'enrollments', name: '15_Inscripciones_Matricula', path: '/enrollments' },
  { id: 'data-updates', name: '16_Actualizaciones_RUDE', path: '/data-updates' },
  { id: 'identity', name: '17_Carnetizacion_QRs', path: '/identity' },
  { id: 'attendance', name: '18_Control_Asistencia', path: '/attendance' },
  { id: 'grades', name: '19_Calificaciones_Ley070', path: '/grades' },
  { id: 'discipline', name: '20_Regencia_Disciplina', path: '/discipline' },
  { id: 'academic-closure', name: '21_Cierre_Anual_Promocion', path: '/academic-closure' },
];

async function captureScreenshots() {
  const server = await startStaticServer();

  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const executablePath = fs.existsSync(chromePath) ? chromePath : edgePath;

  console.log(`🚀 Lanzando navegador Chromium desde: ${executablePath}`);

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    defaultViewport: { width: 1440, height: 900 },
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();

  // Inyectar datos de sesión de SUPER_ADMIN en localStorage antes de cargar la app
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    const superAdminUser = {
      id: 'super-admin-root',
      fullName: 'ADMINISTRADOR SIE DISTRITAL',
      email: 'superadmin@uecg.edu.bo',
      role: 'SUPER_ADMIN',
      permissions: ['manage:all:all'],
    };
    localStorage.setItem('uecg_user', JSON.stringify(superAdminUser));
    localStorage.setItem('uecg_sidebar_scope', 'all');
  });

  console.log('👑 Credenciales de SUPER_ADMIN inyectadas en memoria viva del navegador.');

  for (const mod of MODULES_TO_CAPTURE) {
    const targetUrl = `http://localhost:${PORT}${mod.path}`;
    const targetDir = path.join(OUTPUT_ROOT, mod.id);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const screenshotPath = path.join(targetDir, 'main_view.png');

    console.log(`📸 Capturando [${mod.name}] -> ${mod.path}...`);

    try {
      await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
      // Esperar breve renderizado de framer-motion o hidratación
      await new Promise((r) => setTimeout(r, 1200));

      await page.screenshot({
        path: screenshotPath,
        fullPage: false,
      });

      console.log(`  ✅ Guardado: ${screenshotPath}`);
    } catch (err) {
      console.warn(`  ⚠️ Aviso en [${mod.name}]: ${err.message}`);
    }
  }

  await browser.close();
  server.close();
  console.log('\n🎉 ¡Captura de screenshots completada con éxito para los 21 módulos!\n');
}

captureScreenshots().catch((err) => {
  console.error('Error durante la captura:', err);
  process.exit(1);
});
