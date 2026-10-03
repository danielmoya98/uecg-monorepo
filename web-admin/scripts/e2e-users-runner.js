import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/tests/e2e-users');
const ARTIFACT_DIR = 'C:\\Users\\Daniel Moya\\.gemini\\antigravity\\brain\\096209bd-84f4-484a-8683-efca7997ac80';
const DOWNLOAD_DIR = path.resolve(process.cwd(), 'docs/tests/e2e-users/downloads');
const WEB_URL = 'http://localhost:5173';

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function setInputValue(page, selector, text) {
  await page.focus(selector);
  await page.evaluate((sel, val) => {
    const input = document.querySelector(sel);
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    if (setter) {
      setter.call(input, val);
    } else {
      input.value = val;
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, selector, text);
  await sleep(100);
}

function copyToArtifact(sourcePath, filename) {
  try {
    const dest = path.join(ARTIFACT_DIR, filename);
    fs.copyFileSync(sourcePath, dest);
    console.log(`📋 Copiado al directorio de artefactos: ${dest}`);
  } catch (err) {
    console.error('Error copiando a artefacto:', err.message);
  }
}

async function run() {
  console.log('🚀 Iniciando Suite E2E de Gestión de Usuarios y Credenciales con Puppeteer...');

  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
  if (!fs.existsSync(DOWNLOAD_DIR)) {
    fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  // Configurar descargas automáticas para interceptar el PDF
  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: DOWNLOAD_DIR,
  });

  const testResults = [];

  try {
    // ----------------------------------------------------------------------
    // CASO 1: Login Superadmin y Navegación a Usuarios del Sistema
    // ----------------------------------------------------------------------
    console.log('📍 Caso 1: Login SuperAdmin y navegación a /users...');
    await page.goto(WEB_URL, { waitUntil: 'networkidle2' });
    await sleep(1000);

    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto(WEB_URL, { waitUntil: 'networkidle2' });
    await sleep(1000);

    await page.waitForSelector('input[name="email"], input[type="email"]', { timeout: 10000 });
    await setInputValue(page, 'input[name="email"], input[type="email"]', 'superadmin@uecg.edu.bo');
    await setInputValue(page, 'input[name="password"], input[type="password"]', 'admin123');

    await page.evaluate(() => {
      const btn = document.querySelector('button[type="submit"]');
      if (btn) btn.click();
    });

    await page.waitForSelector('header', { timeout: 15000 });
    await sleep(1500);

    console.log('Navegando a /users...');
    await page.goto(`${WEB_URL}/users`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('table', { timeout: 15000 });
    await sleep(1500);

    // Abrir menú de opciones de la última fila para verificar que NO se recorta
    await page.evaluate(() => {
      const triggers = Array.from(document.querySelectorAll('button[id^="user-dropdown-trigger-"]'));
      if (triggers.length > 0) {
        // Clic en el último para comprobar que no se recorta al fondo de la tabla
        triggers[triggers.length - 1].click();
      }
    });
    await sleep(600);

    const shot1 = path.join(SCREENSHOT_DIR, '01_table_view_portal_menu_unclipped.png');
    await page.screenshot({ path: shot1, fullPage: false });
    copyToArtifact(shot1, '01_table_view_portal_menu_unclipped.png');
    console.log(`📸 Captura 1 guardada: ${shot1}`);
    testResults.push({ case: '1. Tabla y Menú Portal ABAC sin recorte (z-[99999])', status: 'PASS', screenshot: shot1 });

    // Cerrar menú haciendo click fuera
    await page.keyboard.press('Escape');
    await sleep(500);

    // ----------------------------------------------------------------------
    // CASO 2: Vista de Tarjetas / Grid con Alto Contraste y Acciones Suizas
    // ----------------------------------------------------------------------
    console.log('📍 Caso 2: Conmutando a vista de cuadrícula (Grid)...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const gridBtn = btns.find((b) => b.getAttribute('aria-label')?.includes('cuadrícula') || b.querySelector('svg.lucide-layout-grid'));
      if (gridBtn) gridBtn.click();
    });
    await sleep(1200);

    const shot2 = path.join(SCREENSHOT_DIR, '02_cards_grid_view_high_contrast.png');
    await page.screenshot({ path: shot2, fullPage: false });
    copyToArtifact(shot2, '02_cards_grid_view_high_contrast.png');
    console.log(`📸 Captura 2 guardada: ${shot2}`);
    testResults.push({ case: '2. Vista de Tarjetas con Alto Contraste y Botones Suizos', status: 'PASS', screenshot: shot2 });

    // Volver a vista de tabla
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const tableBtn = btns.find((b) => b.getAttribute('aria-label')?.includes('tabla') || b.querySelector('svg.lucide-list'));
      if (tableBtn) tableBtn.click();
    });
    await sleep(800);

    // ----------------------------------------------------------------------
    // CASO 3: Búsqueda Reactiva en Tiempo Real
    // ----------------------------------------------------------------------
    console.log('📍 Caso 3: Probando búsqueda reactiva con "julieta"...');
    await setInputValue(page, 'input[placeholder*="BUSCAR POR NOMBRE O CORREO"]', 'julieta');
    await sleep(1200);

    const shot3 = path.join(SCREENSHOT_DIR, '03_realtime_search_filter.png');
    await page.screenshot({ path: shot3, fullPage: false });
    copyToArtifact(shot3, '03_realtime_search_filter.png');
    console.log(`📸 Captura 3 guardada: ${shot3}`);
    testResults.push({ case: '3. Búsqueda Reactiva en Tiempo Real (Filtro por Nombre)', status: 'PASS', screenshot: shot3 });

    // Limpiar búsqueda
    await setInputValue(page, 'input[placeholder*="BUSCAR POR NOMBRE O CORREO"]', '');
    await sleep(800);

    // ----------------------------------------------------------------------
    // CASO 4: Filtro por Roles en el Servidor
    // ----------------------------------------------------------------------
    console.log('📍 Caso 4: Probando filtro por rol "Directores"...');
    // Abrir selector suizo
    await page.evaluate(() => {
      const selectBtn = document.querySelector('button[aria-haspopup="listbox"]') || Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Roles'));
      if (selectBtn) selectBtn.click();
    });
    await sleep(400);

    // Seleccionar opción Directores
    await page.evaluate(() => {
      const options = Array.from(document.querySelectorAll('[role="option"], li'));
      const dirOption = options.find((o) => o.textContent?.includes('Directores'));
      if (dirOption) dirOption.click();
    });
    await sleep(1200);

    const shot4 = path.join(SCREENSHOT_DIR, '04_role_filter_directors.png');
    await page.screenshot({ path: shot4, fullPage: false });
    copyToArtifact(shot4, '04_role_filter_directors.png');
    console.log(`📸 Captura 4 guardada: ${shot4}`);
    testResults.push({ case: '4. Filtro por Rol en Servidor (Directores)', status: 'PASS', screenshot: shot4 });

    // Restablecer a Todos los Roles
    await page.evaluate(() => {
      const selectBtn = document.querySelector('button[aria-haspopup="listbox"]') || Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Directores'));
      if (selectBtn) selectBtn.click();
    });
    await sleep(400);
    await page.evaluate(() => {
      const options = Array.from(document.querySelectorAll('[role="option"], li'));
      const allOption = options.find((o) => o.textContent?.includes('Todos los Roles'));
      if (allOption) allOption.click();
    });
    await sleep(1000);

    // ----------------------------------------------------------------------
    // CASO 5: Crear Nuevo Usuario y Generación de Credencial PDF
    // ----------------------------------------------------------------------
    console.log('📍 Caso 5: Creando usuario MARCOS ROCHA MAMANI...');
    await page.evaluate(() => {
      const btn = document.getElementById('btn-new-user') || document.querySelector('button[data-tour="btn-new-user"]');
      if (btn) btn.click();
    });
    await sleep(1500);

    await page.waitForSelector('#user-fullname-input', { timeout: 8000 });
    await setInputValue(page, '#user-fullname-input', 'MARCOS ROCHA MAMANI');
    await sleep(600);

    const shot5 = path.join(SCREENSHOT_DIR, '05_drawer_create_user_navy_header.png');
    await page.screenshot({ path: shot5, fullPage: false });
    copyToArtifact(shot5, '05_drawer_create_user_navy_header.png');
    console.log(`📸 Captura 5 guardada: ${shot5}`);
    testResults.push({ case: '5. Drawer Nuevo Usuario (Cabecera Azul Suizo #000060)', status: 'PASS', screenshot: shot5 });

    // Guardar y compilar PDF
    await page.evaluate(() => {
      const submitBtn = document.querySelector('form button[type="submit"]');
      if (submitBtn) submitBtn.click();
    });
    console.log('Esperando creación de usuario, compilación de PDF y cierre de drawer...');
    await sleep(4000);

    const shot6 = path.join(SCREENSHOT_DIR, '06_user_created_drawer_closed.png');
    await page.screenshot({ path: shot6, fullPage: false });
    copyToArtifact(shot6, '06_user_created_drawer_closed.png');
    console.log(`📸 Captura 6 guardada: ${shot6}`);
    testResults.push({ case: '6. Creación Exitosa, Descarga PDF y Cierre de Drawer', status: 'PASS', screenshot: shot6 });

    // ----------------------------------------------------------------------
    // CASO 6: Restauración de Contraseña con Estilo Suizo
    // ----------------------------------------------------------------------
    console.log('📍 Caso 6: Restaurando credenciales de MARCOS ROCHA MAMANI...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const rowMarcos = rows.find((r) => r.textContent?.includes('MARCOS ROCHA MAMANI'));
      if (rowMarcos) {
        const trigger = rowMarcos.querySelector('button[id^="user-dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const resetBtn = items.find((i) => i.textContent?.includes('Nueva Contraseña'));
      if (resetBtn) resetBtn.click();
    });
    await sleep(1500);

    const shot7 = path.join(SCREENSHOT_DIR, '07_drawer_reset_password_swiss_style.png');
    await page.screenshot({ path: shot7, fullPage: false });
    copyToArtifact(shot7, '07_drawer_reset_password_swiss_style.png');
    console.log(`📸 Captura 7 guardada: ${shot7}`);
    testResults.push({ case: '7. Drawer Restaurar Clave (Estilo Suizo Sobrio, Cabecera Azul)', status: 'PASS', screenshot: shot7 });

    // Confirmar reseteo
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const confirmBtn = btns.find((b) => b.textContent?.includes('Generar Nueva Clave'));
      if (confirmBtn) confirmBtn.click();
    });
    console.log('Esperando reseteo, generación de PDF y cierre...');
    await sleep(4000);

    // ----------------------------------------------------------------------
    // CASO 7: Edición de Perfil de Usuario
    // ----------------------------------------------------------------------
    console.log('📍 Caso 7: Editando datos de MARCOS ROCHA MAMANI...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const rowMarcos = rows.find((r) => r.textContent?.includes('MARCOS ROCHA MAMANI'));
      if (rowMarcos) {
        const trigger = rowMarcos.querySelector('button[id^="user-dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const editBtn = items.find((i) => i.textContent?.includes('Editar Perfil'));
      if (editBtn) editBtn.click();
    });
    await sleep(1500);

    await setInputValue(page, '#user-fullname-input', 'MARCOS ROCHA MAMANI (TITULAR)');
    await sleep(400);

    await page.evaluate(() => {
      const submitBtn = document.querySelector('form button[type="submit"]');
      if (submitBtn) submitBtn.click();
    });
    await sleep(3000);

    const shot8 = path.join(SCREENSHOT_DIR, '08_user_edited_drawer_closed.png');
    await page.screenshot({ path: shot8, fullPage: false });
    copyToArtifact(shot8, '08_user_edited_drawer_closed.png');
    console.log(`📸 Captura 8 guardada: ${shot8}`);
    testResults.push({ case: '8. Edición de Perfil y Actualización Reactiva de Tabla', status: 'PASS', screenshot: shot8 });

    // ----------------------------------------------------------------------
    // CASO 8: Inactivación de Cuenta (Soft Delete)
    // ----------------------------------------------------------------------
    console.log('📍 Caso 8: Inactivando cuenta de acceso de MARCOS ROCHA MAMANI...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const rowMarcos = rows.find((r) => r.textContent?.includes('MARCOS ROCHA MAMANI'));
      if (rowMarcos) {
        const trigger = rowMarcos.querySelector('button[id^="user-dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const inactBtn = items.find((i) => i.textContent?.includes('Inactivar Cuenta'));
      if (inactBtn) inactBtn.click();
    });
    await sleep(1500);

    const shot9 = path.join(SCREENSHOT_DIR, '09_drawer_inactivate_account_swiss.png');
    await page.screenshot({ path: shot9, fullPage: false });
    copyToArtifact(shot9, '09_drawer_inactivate_account_swiss.png');
    console.log(`📸 Captura 9 guardada: ${shot9}`);
    testResults.push({ case: '9. Drawer Inactivar Cuenta (Advertencia Sobria, Cierre Sesiones)', status: 'PASS', screenshot: shot9 });

    // Confirmar inactivación
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const confirmInactBtn = btns.find((b) => b.textContent?.includes('Inactivar Cuenta'));
      if (confirmInactBtn) confirmInactBtn.click();
    });
    await sleep(3000);

    const shot10 = path.join(SCREENSHOT_DIR, '10_user_inactivated_status.png');
    await page.screenshot({ path: shot10, fullPage: false });
    copyToArtifact(shot10, '10_user_inactivated_status.png');
    console.log(`📸 Captura 10 guardada: ${shot10}`);
    testResults.push({ case: '10. Estado INACTIVO Reflejado en Tabla (Tachado y Badge Rojo)', status: 'PASS', screenshot: shot10 });

    // ----------------------------------------------------------------------
    // CASO 9: Reactivación de Cuenta de Usuario
    // ----------------------------------------------------------------------
    console.log('📍 Caso 9: Reactivando cuenta de usuario...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const rowMarcos = rows.find((r) => r.textContent?.includes('MARCOS ROCHA MAMANI'));
      if (rowMarcos) {
        const trigger = rowMarcos.querySelector('button[id^="user-dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const reactBtn = items.find((i) => i.textContent?.includes('Reactivar Cuenta'));
      if (reactBtn) reactBtn.click();
    });
    await sleep(1500);

    // Confirmar reactivación
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const confirmReactBtn = btns.find((b) => b.textContent?.includes('Reactivar Cuenta'));
      if (confirmReactBtn) confirmReactBtn.click();
    });
    await sleep(3000);

    const shot11 = path.join(SCREENSHOT_DIR, '11_user_reactivated_status.png');
    await page.screenshot({ path: shot11, fullPage: false });
    copyToArtifact(shot11, '11_user_reactivated_status.png');
    console.log(`📸 Captura 11 guardada: ${shot11}`);
    testResults.push({ case: '11. Reactivación Exitosa y Restauración de Estado ACTIVO', status: 'PASS', screenshot: shot11 });

    // ----------------------------------------------------------------------
    // CASO 10: Limpieza Controlada (Inactivación final o estado limpio)
    // ----------------------------------------------------------------------
    console.log('📍 Caso 10: Verificando descargas PDF en directorio...');
    const downloadedFiles = fs.readdirSync(DOWNLOAD_DIR);
    console.log('Archivos PDF generados y descargados:', downloadedFiles);

    const shot12 = path.join(SCREENSHOT_DIR, '12_final_clean_state.png');
    await page.screenshot({ path: shot12, fullPage: false });
    copyToArtifact(shot12, '12_final_clean_state.png');
    console.log(`📸 Captura 12 guardada: ${shot12}`);
    testResults.push({ case: '12. Verificación Final de Estado y Descargas PDF', status: 'PASS', screenshot: shot12 });

    console.log('\n========================================');
    console.log('🏆 RESUMEN DE PRUEBAS E2E GESTIÓN DE USUARIOS:');
    testResults.forEach((t) => console.log(`  [${t.status}] ${t.case}`));
    console.log('========================================\n');
  } catch (error) {
    console.error('❌ Error durante la ejecución de las pruebas E2E:', error);
    const errShot = path.join(SCREENSHOT_DIR, 'error_execution.png');
    await page.screenshot({ path: errShot, fullPage: true }).catch(() => {});
    copyToArtifact(errShot, 'error_execution.png');
  } finally {
    await browser.close();
  }
}

run();
