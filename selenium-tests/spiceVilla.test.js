// selenium-tests/spiceVilla.test.js
// Automated End-to-End & Negative Test Suite for Spice Villa using Selenium WebDriver

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { Builder, By, until, Key } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');

const BASE_URL = process.env.APP_URL || 'http://localhost:5173';
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function saveScreenshot(driver, filename) {
  const data = await driver.takeScreenshot();
  const fullPath = path.join(SCREENSHOT_DIR, filename);
  fs.writeFileSync(fullPath, data, 'base64');
  return fullPath;
}

async function setInputValue(driver, locator, value) {
  const el = await driver.wait(until.elementLocated(locator), 10000);
  await driver.wait(until.elementIsVisible(el), 10000);
  await el.click();
  await el.sendKeys(Key.CONTROL, 'a');
  await el.sendKeys(Key.BACK_SPACE);
  await el.sendKeys(value);
  return el;
}

async function runTests() {
  ensureDir(SCREENSHOT_DIR);

  const options = new chrome.Options();
  options.addArguments('--headless=new', '--window-size=1280,900', '--disable-gpu', '--no-sandbox');

  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  const results = [];

  try {
    // ---------------------------------------------------------
    // TC-SEL-01 (Positive): Browse Menu -> Add to Cart -> Checkout Order
    // ---------------------------------------------------------
    try {
      await driver.get(`${BASE_URL}/menu`);
      const addBtn = await driver.wait(
        until.elementLocated(By.xpath("//button[normalize-space()='Add' and not(@disabled)]")),
        10000
      );
      await driver.executeScript("arguments[0].scrollIntoView({ block: 'center' });", addBtn);
      await driver.wait(until.elementIsVisible(addBtn), 5000);
      await driver.wait(until.elementIsEnabled(addBtn), 5000);
      await addBtn.click();

      const cartBtn = await driver.wait(
        until.elementLocated(By.xpath("//button[contains(., 'Cart (') and not(contains(., 'Cart (0)'))]")),
        10000
      );
      const cartText = await cartBtn.getText();
      assert.ok(!cartText.includes('Cart (0)'), `Expected cart count to increase, got "${cartText}"`);
      await cartBtn.click();

      const checkoutBtn = await driver.wait(
        until.elementLocated(By.xpath("//button[contains(., 'Proceed to Checkout')]")),
        10000
      );
      await driver.wait(until.elementIsVisible(checkoutBtn), 5000);
      await checkoutBtn.click();

      await driver.wait(until.urlContains('/checkout'), 10000);
      await setInputValue(driver, By.id('checkoutName'), 'Selenium Customer');
      await setInputValue(driver, By.id('checkoutPhone'), '03007778899');

      const submitOrderBtn = await driver.findElement(
        By.xpath("//button[@type='submit' and contains(., 'Place Order')]")
      );
      await submitOrderBtn.click();

      const confirmation = await driver.wait(
        until.elementLocated(By.xpath("//*[contains(text(), 'Order Received')]")),
        10000
      );
      assert.ok(await confirmation.isDisplayed(), 'Order Received badge should be visible');
      await saveScreenshot(driver, '01-order-confirmation.png');
      results.push({ id: 'TC-SEL-01', type: 'Positive', status: 'PASS', note: 'Order placed & confirmed' });
    } catch (err) {
      await saveScreenshot(driver, '01-order-confirmation-FAIL.png').catch(() => {});
      results.push({ id: 'TC-SEL-01', type: 'Positive', status: 'FAIL', note: err.message });
    }

    // ---------------------------------------------------------
    // TC-SEL-02 (Negative): Reservation rejects booking < 30 mins in advance
    // ---------------------------------------------------------
    try {
      await driver.get(`${BASE_URL}/reserve`);
      const today = new Date().toLocaleDateString('en-CA');
      const dateInput = await driver.wait(until.elementLocated(By.id('avDate')), 10000);
      await driver.executeScript(
        `const el = arguments[0];
         const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
         setter.call(el, arguments[1]);
         el.dispatchEvent(new Event('input', { bubbles: true }));
         el.dispatchEvent(new Event('change', { bubbles: true }));`,
        dateInput,
        today
      );

      const timeInput = await driver.findElement(By.id('avTime'));
      await driver.executeScript(
        `const el = arguments[0];
         const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
         setter.call(el, '00:05');
         el.dispatchEvent(new Event('input', { bubbles: true }));
         el.dispatchEvent(new Event('change', { bubbles: true }));`,
        timeInput
      );

      const checkBtn = await driver.findElement(By.xpath("//button[@type='submit']"));
      await checkBtn.click();

      const feedback = await driver.wait(
        until.elementLocated(
          By.xpath("//*[contains(text(), 'at least 30 minutes ahead')]")
        ),
        5000
      );
      assert.ok(await feedback.isDisplayed(), '30-minute lead-time validation message expected');
      await saveScreenshot(driver, '02-reservation-negative.png');
      results.push({
        id: 'TC-SEL-02',
        type: 'Negative',
        status: 'PASS',
        note: 'Rejected reservation < 30 minutes ahead',
      });
    } catch (err) {
      await saveScreenshot(driver, '02-reservation-negative-FAIL.png').catch(() => {});
      results.push({ id: 'TC-SEL-02', type: 'Negative', status: 'FAIL', note: err.message });
    }

    // ---------------------------------------------------------
    // TC-SEL-03 (Positive): Check Availability & Confirm Table Reservation
    // ---------------------------------------------------------
    try {
      await driver.get(`${BASE_URL}/reserve`);
      const future = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toLocaleDateString('en-CA');
      const dateInput = await driver.wait(until.elementLocated(By.id('avDate')), 10000);
      await driver.executeScript(
        `const el = arguments[0];
         const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
         setter.call(el, arguments[1]);
         el.dispatchEvent(new Event('input', { bubbles: true }));
         el.dispatchEvent(new Event('change', { bubbles: true }));`,
        dateInput,
        future
      );

      const checkBtn = await driver.findElement(By.xpath("//button[@type='submit']"));
      await checkBtn.click();

      await driver.wait(until.elementLocated(By.id('resName')), 10000);
      await setInputValue(driver, By.id('resName'), 'Selenium Diner');
      await setInputValue(driver, By.id('resPhone'), '03005551234');

      const confirmBtn = await driver.wait(
        until.elementLocated(By.xpath("//button[@type='submit' and contains(., 'Confirm & Pay')]")),
        10000
      );
      await driver.executeScript("arguments[0].scrollIntoView({ block: 'center' });", confirmBtn);
      await driver.wait(until.elementIsVisible(confirmBtn), 5000);
      await driver.wait(until.elementIsEnabled(confirmBtn), 5000);
      await confirmBtn.click();

      const bookingRefEl = await driver.wait(
        until.elementLocated(By.xpath("//h4[contains(text(), 'SV-')]")),
        10000
      );
      const refText = await bookingRefEl.getText();
      assert.ok(refText.startsWith('SV-'), `Expected SV- booking ref, got ${refText}`);
      await saveScreenshot(driver, '03-reservation-confirmed.png');
      results.push({
        id: 'TC-SEL-03',
        type: 'Positive',
        status: 'PASS',
        note: `Booking confirmed (${refText})`,
      });
    } catch (err) {
      await saveScreenshot(driver, '03-reservation-confirmed-FAIL.png').catch(() => {});
      results.push({ id: 'TC-SEL-03', type: 'Positive', status: 'FAIL', note: err.message });
    }

    // ---------------------------------------------------------
    // TC-SEL-04 (Negative): Staff Login rejects invalid password
    // ---------------------------------------------------------
    try {
      await driver.get(`${BASE_URL}/login`);
      await setInputValue(driver, By.id('staffEmail'), 'malyka@spicevilla.pk');
      await setInputValue(driver, By.id('staffPassword'), 'wrongpassword');

      const loginBtn = await driver.findElement(By.xpath("//button[@type='submit']"));
      await loginBtn.click();

      const errAlert = await driver.wait(
        until.elementLocated(By.css('.alert.alert-danger')),
        10000
      );
      const errText = await errAlert.getText();
      assert.ok(errText.length > 0, 'Expected invalid login error message');
      await saveScreenshot(driver, '04-staff-login-negative.png');
      results.push({
        id: 'TC-SEL-04',
        type: 'Negative',
        status: 'PASS',
        note: `Rejected invalid login: "${errText}"`,
      });
    } catch (err) {
      await saveScreenshot(driver, '04-staff-login-negative-FAIL.png').catch(() => {});
      results.push({ id: 'TC-SEL-04', type: 'Negative', status: 'FAIL', note: err.message });
    }

    // ---------------------------------------------------------
    // TC-SEL-05 (Positive): Staff Login succeeds & Dashboard KPIs load
    // ---------------------------------------------------------
    try {
      await driver.get(`${BASE_URL}/login`);
      await setInputValue(driver, By.id('staffEmail'), 'malyka@spicevilla.pk');
      await setInputValue(driver, By.id('staffPassword'), 'password123');

      const loginBtn = await driver.findElement(By.xpath("//button[@type='submit']"));
      await loginBtn.click();

      await driver.wait(until.urlContains('/staff/dashboard'), 10000);
      await driver.wait(
        until.elementLocated(By.xpath("//*[contains(text(), 'Active Orders')]")),
        10000
      );
      await driver.sleep(800);
      await saveScreenshot(driver, '05-staff-dashboard.png');
      results.push({
        id: 'TC-SEL-05',
        type: 'Positive',
        status: 'PASS',
        note: 'Staff login & live Dashboard KPIs verified',
      });
    } catch (err) {
      await saveScreenshot(driver, '05-staff-dashboard-FAIL.png').catch(() => {});
      results.push({ id: 'TC-SEL-05', type: 'Positive', status: 'FAIL', note: err.message });
    }
  } finally {
    await driver.quit();
  }

  console.table(results);
  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

runTests();
