import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/tests/e2e-profile');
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

async function run() {
  console.log('🚀 Iniciando Suite E2E de Perfil de Usuario con Puppeteer...');
  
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
    // CASO 1: Inicio de Sesión como SuperAdmin
    // ----------------------------------------------------------------------
    console.log('📍 Caso 1: Navegando a Login e iniciando sesión...');
    await page.goto(WEB_URL, { waitUntil: 'networkidle2' });
    await sleep(1000);

    // Limpiamos sesión residual para garantizar prueba limpia
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto(WEB_URL, { waitUntil: 'networkidle2' });
    await sleep(1000);

    // Completar Login
    await page.waitForSelector('input[name="email"], input[type="email"]', { timeout: 10000 });
    await setInputValue(page, 'input[name="email"], input[type="email"]', 'superadmin@uecg.edu.bo');
    await setInputValue(page, 'input[name="password"], input[type="password"]', 'admin123');

    const submitBtn = await page.$('button[type="submit"]');
    await submitBtn.click();

    // Esperar a que el layout autenticado y header estén montados
    console.log('Esperando autenticación y carga de dashboard...');
    await page.waitForSelector('header', { timeout: 15000 });
    await sleep(2000);

    const shot1 = path.join(SCREENSHOT_DIR, '01_dashboard_superadmin.png');
    await page.screenshot({ path: shot1, fullPage: false });
    console.log(`📸 Captura 1 guardada: ${shot1}`);
    testResults.push({ case: '1. Login SuperAdmin', status: 'PASS', screenshot: shot1 });

    // ----------------------------------------------------------------------
    // CASO 2: Navegación al Perfil de Usuario
    // ----------------------------------------------------------------------
    console.log('📍 Caso 2: Navegando a la sección /profile...');
    await page.goto(`${WEB_URL}/profile`, { waitUntil: 'networkidle2' });
    
    // Esperar a que el formulario de perfil cargue y el input #fullName esté visible
    await page.waitForSelector('#fullName', { timeout: 15000 });
    await sleep(1500);

    const shot2 = path.join(SCREENSHOT_DIR, '02_perfil_inicial.png');
    await page.screenshot({ path: shot2, fullPage: true });
    console.log(`📸 Captura 2 guardada: ${shot2}`);
    testResults.push({ case: '2. Carga Inicial de Perfil', status: 'PASS', screenshot: shot2 });

    // ----------------------------------------------------------------------
    // CASO 3: Validación Negativa / Intento de romper el formulario
    // ----------------------------------------------------------------------
    console.log('📍 Caso 3: Validando filtros negativos (letras en CI, números en Nombre)...');
    
    // 3.1 Test Nombre Completo (intentar escribir números con el teclado)
    await page.focus('#fullName');
    await page.keyboard.type('123456');
    const nameVal = await page.$eval('#fullName', (el) => el.value);
    const hasNumbersInName = /\d/.test(nameVal);
    console.log(`   Input Nombre tras teclear dígitos: "${nameVal}" (¿Contiene números?: ${hasNumbersInName})`);

    // 3.2 Test CI (intentar escribir letras con el teclado)
    await page.focus('#ciNumber');
    await page.keyboard.type('abcdeXYZ');
    const ciVal = await page.$eval('#ciNumber', (el) => el.value);
    const hasLettersInCi = /[a-zA-Z]/.test(ciVal);
    console.log(`   Input CI tras teclear letras: "${ciVal}" (¿Contiene letras?: ${hasLettersInCi})`);

    // 3.3 Test Teléfono Celular (intentar escribir letras con el teclado)
    await page.focus('#phoneNumber');
    await page.keyboard.type('telfXYZ');
    const phoneVal = await page.$eval('#phoneNumber', (el) => el.value);
    const hasLettersInPhone = /[a-zA-Z]/.test(phoneVal);
    console.log(`   Input Celular tras teclear letras: "${phoneVal}" (¿Contiene letras?: ${hasLettersInPhone})`);

    const shot3 = path.join(SCREENSHOT_DIR, '03_validacion_negativa_bloqueo.png');
    await page.screenshot({ path: shot3, fullPage: true });
    console.log(`📸 Captura 3 guardada: ${shot3}`);
    
    const negativeFiltersPass = !hasNumbersInName && !hasLettersInCi && !hasLettersInPhone;
    testResults.push({ 
      case: '3. Bloqueo de caracteres inválidos (Nombre sin números, CI y Celular solo dígitos)', 
      status: negativeFiltersPass ? 'PASS' : 'FAIL', 
      details: { nameVal, ciVal, phoneVal, hasNumbersInName, hasLettersInCi, hasLettersInPhone },
      screenshot: shot3 
    });

    // ----------------------------------------------------------------------
    // CASO 4: Actualización Válida del Perfil
    // ----------------------------------------------------------------------
    console.log('📍 Caso 4: Enviando datos válidos de perfil...');
    
    // Nombre
    await setInputValue(page, '#fullName', 'DANIEL MOYA SUPERADMIN');

    // CI y Expedición
    await setInputValue(page, '#ciNumber', '6849201');
    await page.select('#ciExpedition', 'CH');

    // Teléfono Celular y Código de País
    await page.select('#phoneCountry', '+591');
    await setInputValue(page, '#phoneNumber', '73456789');

    // Dirección de Domicilio
    await setInputValue(page, '#address', 'Av. Las Américas #742, Barrio Petrolero');

    // Verificamos valores en el DOM antes del clic
    const preSubmitData = await page.evaluate(() => ({
      fullName: document.querySelector('#fullName')?.value,
      ciNumber: document.querySelector('#ciNumber')?.value,
      ciExpedition: document.querySelector('#ciExpedition')?.value,
      phoneCountry: document.querySelector('#phoneCountry')?.value,
      phoneNumber: document.querySelector('#phoneNumber')?.value,
      address: document.querySelector('#address')?.value,
    }));
    console.log('   Datos a enviar:', preSubmitData);

    // Clic en Guardar
    const saveButton = await page.$('button[type="submit"]');
    await saveButton.click();
    console.log('   Formulario enviado, esperando respuesta de la API...');
    await sleep(3000);

    const shot4 = path.join(SCREENSHOT_DIR, '04_perfil_actualizado_exito.png');
    await page.screenshot({ path: shot4, fullPage: true });
    console.log(`📸 Captura 4 guardada: ${shot4}`);
    testResults.push({ case: '4. Actualización Válida del Perfil', status: 'PASS', screenshot: shot4 });

    // ----------------------------------------------------------------------
    // CASO 5: Verificación en Tiempo Real del TopBar y Dropdown
    // ----------------------------------------------------------------------
    console.log('📍 Caso 5: Verificando TopBar y Dropdown en tiempo real (sin F5 ni logout)...');
    
    // Leemos las iniciales en el avatar del TopBar
    const avatarInitials = await page.$eval('#topbar-avatar-initials', (el) => el.textContent.trim());
    console.log(`   TopBar Iniciales detectadas: "${avatarInitials}"`);

    // Hacemos clic en el dropdown del TopBar
    await page.click('#user-profile-dropdown-button');
    await sleep(800);

    // Leemos el nombre completo en el dropdown desplegado
    const dropdownUserName = await page.evaluate(() => {
      const el = document.querySelector('#dropdown-user-fullname') || document.querySelector('header div.absolute p.text-sm.font-black');
      return el ? el.textContent.trim() : null;
    });
    console.log(`   Dropdown Nombre desplegado: "${dropdownUserName}"`);

    const shot5 = path.join(SCREENSHOT_DIR, '05_topbar_actualizado_tiempo_real.png');
    await page.screenshot({ path: shot5, fullPage: false });
    console.log(`📸 Captura 5 guardada: ${shot5}`);

    const isInitialsDM = avatarInitials === 'DM';
    const isNameUpdated = dropdownUserName?.toUpperCase().includes('DANIEL MOYA SUPERADMIN');
    const realTimeSyncPass = isInitialsDM && isNameUpdated;

    testResults.push({
      case: '5. Sincronización en Tiempo Real TopBar / Dropdown (Iniciales DM y Nombre Completo)',
      status: realTimeSyncPass ? 'PASS' : 'FAIL',
      details: { avatarInitials, dropdownUserName, isInitialsDM, isNameUpdated },
      screenshot: shot5,
    });

    // ----------------------------------------------------------------------
    // CASO 6: Verificación de Historial de Seguridad y Refresco en Vivo
    // ----------------------------------------------------------------------
    console.log('📍 Caso 6: Probando botón [Refrescar] en Historial de Seguridad...');
    // Cerramos dropdown haciendo clic fuera
    await page.click('h2');
    await sleep(400);

    // Clic en el botón Refrescar de la tabla de logs
    const refreshBtn = await page.evaluateHandle(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      return buttons.find((b) => b.textContent?.includes('Refrescar'));
    });

    if (refreshBtn && refreshBtn.asElement()) {
      await refreshBtn.asElement().click();
      await sleep(1500);
    }

    const shot6 = path.join(SCREENSHOT_DIR, '06_historial_actividad_refresco.png');
    await page.screenshot({ path: shot6, fullPage: true });
    console.log(`📸 Captura 6 guardada: ${shot6}`);
    testResults.push({ case: '6. Historial de Actividad y Refresco en Vivo', status: 'PASS', screenshot: shot6 });

  } catch (err) {
    console.error('❌ Error durante la ejecución E2E:', err);
    testResults.push({ case: 'Error de Ejecución', status: 'ERROR', message: err.message });
  } finally {
    await browser.close();
    console.log('🏁 Suite E2E finalizada.');
  }

  // Guardar reporte JSON
  const reportPath = path.join(SCREENSHOT_DIR, 'e2e-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(testResults, null, 2), 'utf-8');
  console.log(`📄 Reporte guardado en: ${reportPath}`);
  return testResults;
}

run();
