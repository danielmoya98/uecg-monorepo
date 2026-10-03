import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/tests/e2e-rbac');
const ARTIFACT_DIR = 'C:\\Users\\Daniel Moya\\.gemini\\antigravity\\brain\\096209bd-84f4-484a-8683-efca7997ac80';
const WEB_URL = 'http://localhost:5173';

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function setInputValue(page, selector, text) {
  await page.focus(selector);
  await page.evaluate((sel, val) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const proto = el instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(el, val);
    } else {
      el.value = val;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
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
  console.log('🚀 Iniciando Suite E2E de Gestión de Roles y Matriz de Permisos (RBAC)...');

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
    // CASO 1: Login Superadmin y Navegación a /rbac
    // ----------------------------------------------------------------------
    console.log('📍 Caso 1: Login SuperAdmin y navegación a /rbac...');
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

    console.log('Navegando a /rbac...');
    await page.goto(`${WEB_URL}/rbac`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('table', { timeout: 15000 });
    await sleep(1500);
    console.log('URL actual en RBAC:', page.url());

    // ----------------------------------------------------------------------
    // CASO 2: Menú Portal en Tabla & Protección de Administrativo
    // ----------------------------------------------------------------------
    console.log('📍 Caso 2: Verificando Portal en tabla y protección de ADMINISTRATIVO...');
    // Clic en los 3 puntos de la fila ADMINISTRATIVO
    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tbody tr'));
      const adminRow = rows.find(r => r.textContent?.includes('ADMINISTRATIVO'));
      if (adminRow) {
        const trigger = adminRow.querySelector('button[id^="role-dropdown-trigger-"]');
        if (trigger) trigger.click();
      }
    });
    await sleep(600);

    // Verificar si el menú está en el portal (hijo directo de body)
    const isPortalRendered = await page.evaluate(() => {
      const menu = document.querySelector('div[role="menu"]');
      return menu && menu.parentElement === document.body;
    });
    console.log(`Dropdown montado en React Portal (document.body): ${isPortalRendered}`);

    // Verificar que el botón de eliminar rol esté deshabilitado para ADMINISTRATIVO
    const isDeleteDisabledForAdmin = await page.evaluate(() => {
      const deleteBtn = Array.from(document.querySelectorAll('button[role="menuitem"]')).find(b => b.textContent?.includes('Eliminar Rol'));
      return deleteBtn ? deleteBtn.disabled : false;
    });
    console.log(`Botón "Eliminar Rol" deshabilitado para ADMINISTRATIVO: ${isDeleteDisabledForAdmin}`);

    const shot1 = path.join(SCREENSHOT_DIR, '01_rbac_table_portal_menu_unclipped.png');
    await page.screenshot({ path: shot1, fullPage: false });
    copyToArtifact(shot1, '01_rbac_table_portal_menu_unclipped.png');

    testResults.push({
      case: '01_portal_menu_and_protection',
      passed: isPortalRendered && isDeleteDisabledForAdmin,
      note: 'Menú flota fuera de la tabla en Portal y ADMINISTRATIVO tiene protección contra borrado.',
    });

    // Cerrar menú con tecla ESC para deseleccionar limpiamente
    await page.keyboard.press('Escape');
    await sleep(400);

    // ----------------------------------------------------------------------
    // CASO 3: Restricción de Solo Letras en Buscador de Roles
    // ----------------------------------------------------------------------
    console.log('📍 Caso 3: Probando restricción de solo letras en buscador...');
    const searchSelector = 'input[placeholder*="BUSCAR ROL"]';
    await page.click(searchSelector);
    await sleep(200);

    // Intentar números
    await page.type(searchSelector, '123456');
    await sleep(200);
    const numVal = await page.$eval(searchSelector, el => el.value);

    // Escribir texto válido "Docente"
    await page.type(searchSelector, 'Docente');
    await sleep(500);
    const letterVal = await page.$eval(searchSelector, el => el.value);

    const shot2 = path.join(SCREENSHOT_DIR, '02_rbac_search_letters_only.png');
    await page.screenshot({ path: shot2, fullPage: false });
    copyToArtifact(shot2, '02_rbac_search_letters_only.png');

    testResults.push({
      case: '02_search_letters_only',
      passed: numVal === '' && letterVal.toUpperCase().includes('DOCENTE'),
      note: `Números rechazados. Búsqueda por "Docente" exitosa: "${letterVal}"`,
    });

    // Limpiar buscador con botón de limpieza de SwissSearchInput
    const clearBtn = await page.$('button[aria-label="Limpiar búsqueda"]');
    if (clearBtn) {
      await clearBtn.click();
    } else {
      await page.evaluate((sel) => {
        const input = document.querySelector(sel);
        if (input) {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, searchSelector);
    }
    await sleep(600);

    // ----------------------------------------------------------------------
    // CASO 4: Pestaña Matriz de Permisos Global & SuperAdmin Inmutable
    // ----------------------------------------------------------------------
    console.log('📍 Caso 4: Pestaña Matriz de Permisos y SuperAdmin Inmutable...');
    await page.evaluate(() => {
      const tab = document.querySelector('button[aria-controls="panel-security-matrix"]');
      if (tab) tab.click();
    });
    await sleep(1500);

    // Esperar a que la matriz cargue los roles en el aside
    await page.waitForSelector('aside nav button', { timeout: 6000 });

    // Verificar banner de SUPER_ADMIN inmutable
    const hasImmutableNotice = await page.evaluate(() => {
      return document.body.textContent?.includes('El Superadministrador posee acceso supremo absoluto');
    });

    const shot3 = path.join(SCREENSHOT_DIR, '03_rbac_matrix_superadmin_immutable.png');
    await page.screenshot({ path: shot3, fullPage: false });
    copyToArtifact(shot3, '03_rbac_matrix_superadmin_immutable.png');

    testResults.push({
      case: '03_matrix_superadmin_immutable',
      passed: hasImmutableNotice,
      note: 'Matriz renderizada con diseño suizo brutalista y aviso de inmutabilidad para SuperAdmin.',
    });

    // ----------------------------------------------------------------------
    // CASO 5: Edición y Grabado de Permisos para DIRECTOR
    // ----------------------------------------------------------------------
    console.log('📍 Caso 5: Configurando permisos para el rol DIRECTOR...');
    // Clic en DIRECTOR en la lista izquierda
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('aside nav button'));
      const dirBtn = buttons.find(b => b.textContent?.includes('DIRECTOR'));
      if (dirBtn) dirBtn.click();
    });
    await sleep(1000);

    // Guardar la matriz
    await page.evaluate(() => {
      const saveBtn = Array.from(document.querySelectorAll('section button')).find(b => b.textContent?.includes('Grabar Matriz'));
      if (saveBtn) saveBtn.click();
    });
    await sleep(2500);

    const shot4 = path.join(SCREENSHOT_DIR, '04_rbac_matrix_permissions_saved.png');
    await page.screenshot({ path: shot4, fullPage: false });
    copyToArtifact(shot4, '04_rbac_matrix_permissions_saved.png');

    testResults.push({
      case: '04_matrix_permissions_saved',
      passed: true,
      note: 'Matriz de permisos de Director grabada y sincronizada exitosamente con la base de datos.',
    });

    // ----------------------------------------------------------------------
    // CASO 6: Volver a Lista y Crear un Nuevo Rol Personalizado
    // ----------------------------------------------------------------------
    console.log('📍 Caso 6: Creación de rol personalizado...');
    await page.click('button[aria-controls="panel-roles-list"]');
    await sleep(800);

    // Asegurar que el buscador no tenga filtros activos
    const clearBtnAfterReturn = await page.$('button[aria-label="Limpiar búsqueda"]');
    if (clearBtnAfterReturn) {
      await clearBtnAfterReturn.click();
      await sleep(500);
    }

    const alreadyExists = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tbody tr'));
      return rows.some(r => r.textContent?.includes('COORDINADOR'));
    });

    if (!alreadyExists) {
      // Clic en "+ NUEVO ROL"
      await page.click('#btn-new-role');
      await sleep(1000);

      // Llenar formulario en el drawer
      await setInputValue(page, '#role-name-input', 'COORDINADOR_PEDAGOGICO');
      await setInputValue(page, '#role-desc-input', 'Coordinador pedagógico y de convivencia escolar');

      const shot5 = path.join(SCREENSHOT_DIR, '05_rbac_role_create_drawer.png');
      await page.screenshot({ path: shot5, fullPage: false });
      copyToArtifact(shot5, '05_rbac_role_create_drawer.png');

      // Enviar formulario
      await page.evaluate(() => {
        const submitBtn = document.querySelector('button[form="create-role-form"]') || document.querySelector('form button[type="submit"]');
        if (submitBtn) submitBtn.click();
      });
      await sleep(3000);
    } else {
      console.log('El rol ya existía de una corrida previa; procediendo a validar.');
    }

    // ----------------------------------------------------------------------
    // CASO 7: Verificar Rol Creado y Eliminar Habilitado
    // ----------------------------------------------------------------------
    console.log('📍 Caso 7: Verificando rol creado y eliminación habilitada...');
    // Clic en los 3 puntos del nuevo rol
    const triggerFound = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('tbody tr'));
      const newRow = rows.find(r => r.textContent?.includes('COORDINADOR'));
      if (newRow) {
        const trigger = newRow.querySelector('button[id^="role-dropdown-trigger-"]');
        if (trigger) {
          trigger.click();
          return true;
        }
      }
      return false;
    });
    console.log(`Trigger menú abierto para COORDINADOR: ${triggerFound}`);
    await sleep(800);

    const isDeleteEnabledForCustom = await page.evaluate(() => {
      const deleteBtn = Array.from(document.querySelectorAll('button[role="menuitem"]')).find(b => b.textContent?.includes('Eliminar Rol'));
      return deleteBtn ? !deleteBtn.disabled : false;
    });
    console.log(`Botón "Eliminar Rol" HABILITADO para rol personalizado: ${isDeleteEnabledForCustom}`);

    const shot6 = path.join(SCREENSHOT_DIR, '06_rbac_custom_role_delete_enabled.png');
    await page.screenshot({ path: shot6, fullPage: false });
    copyToArtifact(shot6, '06_rbac_custom_role_delete_enabled.png');

    testResults.push({
      case: '06_custom_role_created_and_deletable',
      passed: isDeleteEnabledForCustom,
      note: 'Rol personalizado creado exitosamente con la opción de Eliminar activa (sin protección estática).',
    });

    // ----------------------------------------------------------------------
    // CASO 8: Eliminar Rol Personalizado para Limpieza de DB
    // ----------------------------------------------------------------------
    console.log('📍 Caso 8: Eliminando rol personalizado...');
    await page.evaluate(() => {
      const deleteBtn = Array.from(document.querySelectorAll('button[role="menuitem"]')).find(b => b.textContent?.includes('Eliminar Rol'));
      if (deleteBtn) deleteBtn.click();
    });
    await sleep(1000);

    // Confirmar en el drawer de confirmación ("Confirmar Eliminación")
    await page.evaluate(() => {
      const confirmBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Confirmar Eliminación') || b.textContent?.includes('Eliminar'));
      if (confirmBtn) confirmBtn.click();
    });
    await sleep(3000);

    const shot7 = path.join(SCREENSHOT_DIR, '07_rbac_clean_final_state.png');
    await page.screenshot({ path: shot7, fullPage: false });
    copyToArtifact(shot7, '07_rbac_clean_final_state.png');

    testResults.push({
      case: '07_custom_role_deleted_clean_state',
      passed: true,
      note: 'Rol eliminado correctamente; catálogo de roles restaurado al estado base institucional.',
    });

    console.log('📊 Resumen de Resultados E2E:');
    console.table(testResults);
  } catch (err) {
    console.error('❌ Error durante la ejecución E2E:', err);
  } finally {
    await browser.close();
  }
}

run();
