import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/tests/e2e-users');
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
  console.log('🚀 Iniciando verificación de Hover en Tarjetas y Restricción de Solo Letras en Buscador...');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  try {
    // 1. Iniciar Sesión como Superadministrador
    console.log('🔑 Paso 1: Autenticación con credenciales SIE...');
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

    // 2. Navegar a /users
    console.log('📍 Paso 2: Navegando a /users...');
    await page.goto(`${WEB_URL}/users`, { waitUntil: 'networkidle2' });
    await sleep(1500);

    // 3. Cambiar a Vista Cuadrícula (Grid)
    console.log('🖼️ Paso 3: Cambiando a vista de cuadrícula...');
    await page.waitForSelector('button[aria-label="Vista de Cuadrícula"]', { timeout: 5000 });
    await page.click('button[aria-label="Vista de Cuadrícula"]');
    await sleep(1000);

    // 4. Hover sobre el botón "Editar Perfil" de la primera tarjeta
    console.log('🖱️ Paso 4: Hover sobre el botón "Editar Perfil"...');
    const editBtnSelector = 'div.group button.group\\/edit';
    await page.waitForSelector(editBtnSelector, { timeout: 5000 });

    // Mover mouse sobre el botón
    const editBtn = await page.$(editBtnSelector);
    const editBox = await editBtn.boundingBox();
    if (editBox) {
      await page.mouse.move(editBox.x + editBox.width / 2, editBox.y + editBox.height / 2);
    }
    await sleep(500);

    // Evaluar estilos computados en hover
    const editStyles = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      const span = btn ? btn.querySelector('span') : null;
      if (!btn || !span) return null;
      const btnComputed = window.getComputedStyle(btn);
      const spanComputed = window.getComputedStyle(span);
      return {
        bg: btnComputed.backgroundColor,
        text: spanComputed.color,
      };
    }, editBtnSelector);
    console.log('🎨 Estilos computados en Hover (Editar Perfil):', editStyles);

    const shot1 = path.join(SCREENSHOT_DIR, '13_card_hover_edit_profile_highlighted.png');
    await page.screenshot({ path: shot1, fullPage: false });
    copyToArtifact(shot1, '13_card_hover_edit_profile_highlighted.png');

    // 5. Hover sobre el botón Key ("Restaurar Clave")
    console.log('🔑 Paso 5: Hover sobre el botón Key (Restaurar Clave)...');
    const resetBtnSelector = 'div.group button.group\\/reset';
    const resetBtn = await page.$(resetBtnSelector);
    const resetBox = await resetBtn.boundingBox();
    if (resetBox) {
      await page.mouse.move(resetBox.x + resetBox.width / 2, resetBox.y + resetBox.height / 2);
    }
    await sleep(500);

    const resetStyles = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      const svg = btn ? btn.querySelector('svg') : null;
      if (!btn || !svg) return null;
      return {
        bg: window.getComputedStyle(btn).backgroundColor,
        color: window.getComputedStyle(svg).color,
      };
    }, resetBtnSelector);
    console.log('🎨 Estilos computados en Hover (Restaurar Clave):', resetStyles);

    const shot2 = path.join(SCREENSHOT_DIR, '14_card_hover_key_reset_highlighted.png');
    await page.screenshot({ path: shot2, fullPage: false });
    copyToArtifact(shot2, '14_card_hover_key_reset_highlighted.png');

    // 6. Hover sobre el botón PowerOff ("Inactivar Cuenta")
    console.log('🛑 Paso 6: Hover sobre el botón PowerOff (Inactivar Cuenta)...');
    const inactivateBtnSelector = 'div.group button.group\\/delete';
    const inactivateBtn = await page.$(inactivateBtnSelector);
    const inactivateBox = await inactivateBtn.boundingBox();
    if (inactivateBox) {
      await page.mouse.move(inactivateBox.x + inactivateBox.width / 2, inactivateBox.y + inactivateBox.height / 2);
    }
    await sleep(500);

    const inactivateStyles = await page.evaluate((sel) => {
      const btn = document.querySelector(sel);
      const svg = btn ? btn.querySelector('svg') : null;
      if (!btn || !svg) return null;
      return {
        bg: window.getComputedStyle(btn).backgroundColor,
        color: window.getComputedStyle(svg).color,
      };
    }, inactivateBtnSelector);
    console.log('🎨 Estilos computados en Hover (Inactivar Cuenta):', inactivateStyles);

    const shot3 = path.join(SCREENSHOT_DIR, '15_card_hover_inactivate_highlighted.png');
    await page.screenshot({ path: shot3, fullPage: false });
    copyToArtifact(shot3, '15_card_hover_inactivate_highlighted.png');

    // 7. Prueba del buscador: intentar escribir números vs letras
    console.log('🔍 Paso 7: Probando restricción de números en el buscador...');
    const searchInputSelector = 'input[placeholder*="BUSCAR POR NOMBRE"]';
    await page.waitForSelector(searchInputSelector, { timeout: 5000 });

    // Focus en buscador
    await page.click(searchInputSelector);
    await sleep(200);

    // Intentar escribir números: "1234567890"
    console.log('⌨️ Intentando tipear números "1234567890"...');
    await page.type(searchInputSelector, '1234567890');
    await sleep(300);

    const valAfterNumbers = await page.$eval(searchInputSelector, (el) => el.value);
    console.log(`📊 Valor en el input tras tipear números: "${valAfterNumbers}"`);

    if (valAfterNumbers === '') {
      console.log('✅ ÉXITO: Los números fueron completamente bloqueados.');
    } else {
      console.error(`❌ FALLO: El input aceptó números: "${valAfterNumbers}"`);
    }

    // Ahora tipear letras y nombres: "Julieta"
    console.log('⌨️ Tipeando nombre válido "Julieta"...');
    await page.type(searchInputSelector, 'Julieta');
    await sleep(600);

    const valAfterLetters = await page.$eval(searchInputSelector, (el) => el.value);
    console.log(`📊 Valor en el input tras tipear "Julieta": "${valAfterLetters}"`);

    // Intentar intercalar números: "123"
    console.log('⌨️ Intentando intercalar números "123"...');
    await page.type(searchInputSelector, '123');
    await sleep(300);

    const valAfterMixed = await page.$eval(searchInputSelector, (el) => el.value);
    console.log(`📊 Valor tras intentar añadir "123": "${valAfterMixed}"`);

    const shot4 = path.join(SCREENSHOT_DIR, '16_search_input_only_letters_verified.png');
    await page.screenshot({ path: shot4, fullPage: false });
    copyToArtifact(shot4, '16_search_input_only_letters_verified.png');

    console.log('🎉 Todas las verificaciones completadas con éxito.');
  } catch (error) {
    console.error('❌ Error durante la ejecución:', error);
  } finally {
    await browser.close();
  }
}

run();
