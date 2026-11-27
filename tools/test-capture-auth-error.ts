import puppeteer from 'puppeteer-core';
import path from 'path';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DOCS_SCREENS = path.resolve('docs/screens');

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    defaultViewport: { width: 1366, height: 768 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 1000));

  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

  await page.focus('#signin-email');
  await page.keyboard.type('tester.prompt5@example.com');

  await page.focus('#signin-password');
  await page.keyboard.type('wrongpassword123');

  const formValues = await page.evaluate(() => {
    const em = (document.getElementById('signin-email') as HTMLInputElement)?.value;
    const pw = (document.getElementById('signin-password') as HTMLInputElement)?.value;
    return { em, pw };
  });
  console.log('Form values before click:', formValues);

  console.log('Clicking #auth-submit-btn...');
  await page.click('#auth-submit-btn');

  // Wait 3 seconds
  await new Promise(r => setTimeout(r, 3000));

  const errorBannerHtml = await page.evaluate(() => {
    const b = document.getElementById('auth-error-banner');
    return b ? b.outerHTML : 'NOT_FOUND';
  });
  console.log('Error banner HTML:', errorBannerHtml);

  await page.screenshot({ path: path.join(DOCS_SCREENS, 'auth_error_details.png') });
  console.log('📸 Saved auth_error_details.png');
  await browser.close();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
