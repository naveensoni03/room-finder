const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));

  try {
    await page.goto('http://localhost:8081', { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('Search rooms, PGs or areas').waitFor({ timeout: 20000 });
    console.log('PASS home and search rendered');

    await page.getByText('Royal Guest House').first().waitFor({ timeout: 20000 });
    console.log('PASS room listings rendered');

    await page.getByPlaceholder('Search rooms, PGs or areas').fill('no-room-matches-98765');
    await page.getByText('No rooms found. Try another search or filter.').waitFor();
    console.log('PASS search empty state');
    await page.getByLabel('Clear search').click();

    await page.getByText('Lowest rent').click();
    await page.getByText('Available now').click();
    console.log('PASS quick filters toggle');

    await page.getByRole('button', { name: /View Royal Guest House/ }).click();
    await page.waitForURL(/\/room\/\d+/, { timeout: 15000 });
    await page.getByText('Rent Splitter').waitFor({ timeout: 15000 });
    console.log('PASS room card navigation and detail');

    await page.getByLabel('Save room').click();
    await page.getByLabel('Remove saved room').waitFor();
    await page.getByLabel('Back to rooms').click();
    await page.getByText('Saved', { exact: true }).last().click();
    await page.getByText('Royal Guest House').last().waitFor({ timeout: 15000 });
    console.log('PASS save room and wishlist navigation');

    await page.getByText('Profile', { exact: true }).last().click();
    await page.getByText('My Profile').waitFor({ timeout: 15000 });
    console.log('PASS profile navigation');

    if (failures.length) throw new Error(`Browser errors: ${failures.join(' | ')}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
