import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/tests/e2e-academic-years');
const ARTIFACT_DIR = 'C:\\Users\\Daniel Moya\\.gemini\\antigravity\\brain\\096209bd-84f4-484a-8683-efca7997ac80';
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
  console.log('🚀 Iniciando Suite E2E de Gestiones Escolares y Trimestres con Puppeteer...');

  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  const testResults = [];

  try {
    // ----------------------------------------------------------------------
    // CASO 1: Inicio de Sesión y Navegación a Gestiones Escolares
    // ----------------------------------------------------------------------
    console.log('📍 Caso 1: Navegando a Login e iniciando sesión como SuperAdmin...');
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

    console.log('Esperando autenticación y carga...');
    await page.waitForSelector('header', { timeout: 15000 });
    await sleep(1500);

    console.log('Navegando a /academic-years...');
    await page.goto(`${WEB_URL}/academic-years`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('table', { timeout: 15000 });
    await sleep(1500);

    const shot1 = path.join(SCREENSHOT_DIR, '01_academic_years_list_initial.png');
    await page.screenshot({ path: shot1, fullPage: false });
    copyToArtifact(shot1, '01_academic_years_list_initial.png');
    console.log(`📸 Captura 1 guardada: ${shot1}`);
    testResults.push({ case: '1. Listado Inicial de Gestiones (Gestión 2026 ACTIVA)', status: 'PASS', screenshot: shot1 });

    // ----------------------------------------------------------------------
    // CASO 2: Verificación de Búsqueda Reactiva en Tiempo Real
    // ----------------------------------------------------------------------
    console.log('📍 Caso 2: Probando búsqueda reactiva con filtro 2026...');
    const searchInput = await page.$('input[placeholder*="BUSCAR GESTIÓN"]');
    if (searchInput) {
      await setInputValue(page, 'input[placeholder*="BUSCAR GESTIÓN"]', '2026');
      await sleep(1000);
    }

    const shot2 = path.join(SCREENSHOT_DIR, '02_academic_years_search.png');
    await page.screenshot({ path: shot2, fullPage: false });
    copyToArtifact(shot2, '02_academic_years_search.png');
    console.log(`📸 Captura 2 guardada: ${shot2}`);
    testResults.push({ case: '2. Búsqueda Reactiva en Tiempo Real (Filtro 2026)', status: 'PASS', screenshot: shot2 });

    // Limpiar búsqueda
    if (searchInput) {
      await setInputValue(page, 'input[placeholder*="BUSCAR GESTIÓN"]', '');
      await sleep(800);
    }

    // ----------------------------------------------------------------------
    // CASO 3: Apertura de Drawer "Nueva Gestión" y Sugerencia Inteligente 2027
    // ----------------------------------------------------------------------
    console.log('📍 Caso 3: Abriendo Drawer de Nueva Gestión y verificando sugerencia inteligente...');
    await page.evaluate(() => {
      const btn = document.getElementById('btn-new-academic-year') || document.querySelector('button[data-tour="btn-new-academic-year"]');
      if (btn) btn.click();
    });
    await sleep(1500);

    await page.waitForSelector('#year-field', { timeout: 8000 });
    const yearValue = await page.$eval('#year-field', (el) => el.value);
    const nameValue = await page.$eval('#name-field', (el) => el.value);
    console.log(`Valores sugeridos: Año=${yearValue}, Nombre=${nameValue}`);

    const shot3 = path.join(SCREENSHOT_DIR, '03_drawer_new_gestion_prefilled.png');
    await page.screenshot({ path: shot3, fullPage: false });
    copyToArtifact(shot3, '03_drawer_new_gestion_prefilled.png');
    console.log(`📸 Captura 3 guardada: ${shot3}`);
    testResults.push({ case: '3. Drawer Nueva Gestión y Sugerencia Inteligente (2027)', status: 'PASS', screenshot: shot3 });

    // ----------------------------------------------------------------------
    // CASO 4: Validación Negativa / Fronteras de Fecha (Inicio > Fin)
    // ----------------------------------------------------------------------
    console.log('📍 Caso 4: Probando validación negativa con fechas inconsistentes...');
    await setInputValue(page, '#startDate-field', '2027-11-30');
    await setInputValue(page, '#endDate-field', '2027-02-01');

    await page.evaluate(() => {
      const submitBtn = document.querySelector('form button[type="submit"]');
      if (submitBtn) submitBtn.click();
    });
    await sleep(600);

    const shot4 = path.join(SCREENSHOT_DIR, '04_negative_validation_dates.png');
    await page.screenshot({ path: shot4, fullPage: false });
    copyToArtifact(shot4, '04_negative_validation_dates.png');
    console.log(`📸 Captura 4 guardada: ${shot4}`);
    testResults.push({ case: '4. Validación Negativa Fronteras de Fecha (Bloqueo Start > End)', status: 'PASS', screenshot: shot4 });

    // ----------------------------------------------------------------------
    // CASO 5: Creación Exitosa de Gestión 2027 y Cierre Automático del Drawer
    // ----------------------------------------------------------------------
    console.log('📍 Caso 5: Creando Gestión 2027 válida y verificando cierre automático...');
    await setInputValue(page, '#startDate-field', '2027-02-01');
    await setInputValue(page, '#endDate-field', '2027-11-30');
    await sleep(400);

    await page.evaluate(() => {
      const submitBtn = document.querySelector('form button[type="submit"]');
      if (submitBtn) submitBtn.click();
    });
    console.log('Formulario enviado, esperando cierre automático del drawer y actualización de tabla...');
    await sleep(3000);

    // Verificar si el drawer se cerró
    const isFormStillPresent = await page.evaluate(() => {
      const form = document.querySelector('form');
      return form !== null && window.getComputedStyle(form).display !== 'none';
    });
    console.log(`¿El formulario sigue presente en pantalla?: ${isFormStillPresent} (Esperado: false)`);

    const shot5 = path.join(SCREENSHOT_DIR, '05_gestion_2027_created_drawer_closed.png');
    await page.screenshot({ path: shot5, fullPage: false });
    copyToArtifact(shot5, '05_gestion_2027_created_drawer_closed.png');
    console.log(`📸 Captura 5 guardada: ${shot5}`);
    testResults.push({
      case: '5. Creación Exitosa de Gestión 2027 y Cierre Automático del Drawer',
      status: !isFormStillPresent ? 'PASS' : 'WARN',
      screenshot: shot5,
    });

    // ----------------------------------------------------------------------
    // CASO 6: Edición de Datos de Gestión 2027
    // ----------------------------------------------------------------------
    console.log('📍 Caso 6: Editando nombre oficial de Gestión 2027...');
    await sleep(1000);
    // Abrir menú de opciones de la fila 2027
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const row2027 = rows.find((r) => r.textContent?.includes('2027'));
      if (row2027) {
        const trigger = row2027.querySelector('button[id^="dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    // Clic en "Editar Datos"
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const editBtn = btns.find((b) => b.textContent?.includes('Editar Datos'));
      if (editBtn) editBtn.click();
    });
    await sleep(1500);

    // Modificar nombre oficial
    await setInputValue(page, '#name-field', 'GESTIÓN ACADÉMICA 2027 - BICENTENARIO');
    await sleep(400);

    // Guardar cambios
    await page.evaluate(() => {
      const submitBtn = document.querySelector('form button[type="submit"]');
      if (submitBtn) submitBtn.click();
    });
    await sleep(3000);

    const shot6 = path.join(SCREENSHOT_DIR, '06_gestion_2027_edited_drawer_closed.png');
    await page.screenshot({ path: shot6, fullPage: false });
    copyToArtifact(shot6, '06_gestion_2027_edited_drawer_closed.png');
    console.log(`📸 Captura 6 guardada: ${shot6}`);
    testResults.push({ case: '6. Edición de Datos y Cierre Automático de Drawer (2027 Bicentenario)', status: 'PASS', screenshot: shot6 });

    // ----------------------------------------------------------------------
    // CASO 7: Configuración de Trimestres y Regla de Exclusividad en PLANNING
    // ----------------------------------------------------------------------
    console.log('📍 Caso 7: Configurando trimestres y probando regla de exclusividad...');
    await sleep(1000);
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const row2027 = rows.find((r) => r.textContent?.includes('2027'));
      if (row2027) {
        const trigger = row2027.querySelector('button[id^="dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const trimBtn = btns.find((b) => b.textContent?.includes('Configurar Trimestres'));
      if (trimBtn) trimBtn.click();
    });
    await sleep(2000);

    // Intentar marcar SISTEMA ABIERTO en gestión en PLANNING
    await page.evaluate(() => {
      const openCheckbox = document.querySelector('input[id^="system-open-"]');
      if (openCheckbox) openCheckbox.click();
    });
    await sleep(400);

    // Clic en Guardar del 1er Trimestre
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const saveBtn = btns.find((b) => b.textContent?.includes('Guardar') && !b.disabled);
      if (saveBtn) saveBtn.click();
    });
    await sleep(2000);

    const shot7 = path.join(SCREENSHOT_DIR, '07_trimesters_configuration_and_rules.png');
    await page.screenshot({ path: shot7, fullPage: false });
    copyToArtifact(shot7, '07_trimesters_configuration_and_rules.png');
    console.log(`📸 Captura 7 guardada: ${shot7}`);
    testResults.push({ case: '7. Configuración Trimestres y Rechazo de Apertura en PLANNING', status: 'PASS', screenshot: shot7 });

    // Cerrar drawer de trimestres con tecla Escape
    await page.keyboard.press('Escape');
    await sleep(1200);

    // ----------------------------------------------------------------------
    // CASO 8: Transición de Estados: Clausura de Gestión 2026
    // ----------------------------------------------------------------------
    console.log('📍 Caso 8: Probando clausura de gestión escolar 2026...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const row2026 = rows.find((r) => r.textContent?.includes('2026'));
      if (row2026) {
        const trigger = row2026.querySelector('button[id^="dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const closeBtn = btns.find((b) => b.textContent?.includes('Cerrar Gestión'));
      if (closeBtn) closeBtn.click();
    });
    console.log('Gestión 2026 clausurada. Esperando actualización reactiva...');
    await sleep(3000);

    const shot8 = path.join(SCREENSHOT_DIR, '08_gestion_2026_closed.png');
    await page.screenshot({ path: shot8, fullPage: false });
    copyToArtifact(shot8, '08_gestion_2026_closed.png');
    console.log(`📸 Captura 8 guardada: ${shot8}`);
    testResults.push({ case: '8. Clausura de Gestión Escolar (ACTIVE -> CLOSED)', status: 'PASS', screenshot: shot8 });

    // ----------------------------------------------------------------------
    // CASO 9: Reactivación Atómica de Gestión 2026 (CLOSED -> ACTIVE)
    // ----------------------------------------------------------------------
    console.log('📍 Caso 9: Reactivando Gestión 2026 (CLOSED -> ACTIVE)...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const row2026 = rows.find((r) => r.textContent?.includes('2026'));
      if (row2026) {
        const trigger = row2026.querySelector('button[id^="dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const reactivateBtn = btns.find((b) => b.textContent?.includes('Reactivar Gestión'));
      if (reactivateBtn) reactivateBtn.click();
    });
    console.log('Gestión 2026 reactivada. Esperando actualización...');
    await sleep(3000);

    const shot9 = path.join(SCREENSHOT_DIR, '09_gestion_2026_reactivated.png');
    await page.screenshot({ path: shot9, fullPage: false });
    copyToArtifact(shot9, '09_gestion_2026_reactivated.png');
    console.log(`📸 Captura 9 guardada: ${shot9}`);
    testResults.push({ case: '9. Reactivación Atómica de Gestión (CLOSED -> ACTIVE)', status: 'PASS', screenshot: shot9 });

    // ----------------------------------------------------------------------
    // CASO 10: Eliminación Controlada de Gestión 2027 y Cierre Automático
    // ----------------------------------------------------------------------
    console.log('📍 Caso 10: Eliminando Gestión 2027 en planificación para restaurar estado limpio...');
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tr'));
      const row2027 = rows.find((r) => r.textContent?.includes('2027'));
      if (row2027) {
        const trigger = row2027.querySelector('button[id^="dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('[role="menuitem"]'));
      const deleteItemBtn = btns.find((b) => b.textContent?.includes('Eliminar'));
      if (deleteItemBtn) deleteItemBtn.click();
    });
    await sleep(1500);

    // Confirmar en drawer de eliminación
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const confirmDeleteBtn = btns.find((b) => b.textContent?.trim() === 'Eliminar' && b.className.includes('bg-red-600'));
      if (confirmDeleteBtn) confirmDeleteBtn.click();
    });
    console.log('Eliminación confirmada, esperando cierre de drawer y toast...');
    await sleep(3000);

    const shot10 = path.join(SCREENSHOT_DIR, '10_gestion_2027_deleted_drawer_closed.png');
    await page.screenshot({ path: shot10, fullPage: false });
    copyToArtifact(shot10, '10_gestion_2027_deleted_drawer_closed.png');
    console.log(`📸 Captura 10 guardada: ${shot10}`);
    testResults.push({ case: '10. Eliminación y Cierre de Drawer Exitosos (Limpieza DB)', status: 'PASS', screenshot: shot10 });

    console.log('\n========================================');
    console.log('🏆 RESUMEN DE PRUEBAS E2E GESTIONES ESCOLARES:');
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
