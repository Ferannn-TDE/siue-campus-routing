import { expect, test, type Page } from '@playwright/test';

/** Elements poking past the viewport edge, ignoring Leaflet's panes (tiles are meant to) and screen-reader-only text. */
async function overflowing(page: Page) {
  // Compare against the device width, not innerWidth: with mobile emulation a
  // too-wide element widens the layout viewport (the page zooms out to fit),
  // so innerWidth would grow to match and hide the overflow.
  const width = page.viewportSize()!.width;
  return page.evaluate((width) => {
    const bad: string[] = [];
    document.querySelectorAll('body *').forEach((el) => {
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') return;
      if (el.closest('.leaflet-pane, .leaflet-control-container, .sr-only')) return; // sr-only text sits off-screen on purpose
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > width + 0.5 || r.left < -0.5)) {
        bad.push(`${el.tagName.toLowerCase()} [${Math.round(r.left)}, ${Math.round(r.right)}]`);
      }
    });
    return { scrollWidth: document.documentElement.scrollWidth, width, bad };
  }, width);
}

async function expectNoOverflow(page: Page) {
  const r = await overflowing(page);
  expect(r.bad, `elements past the ${r.width}px edge`).toEqual([]);
  expect(r.scrollWidth).toBeLessThanOrEqual(r.width);
}

const sheet = (page: Page) => page.getByRole('region', { name: 'Route controls' });

/** The sheet's height once it has stopped animating between snap points. */
async function settledHeight(page: Page) {
  let last = -1;
  for (let i = 0; i < 20; i++) {
    const h = (await sheet(page).boundingBox())!.height;
    if (h === last) return h;
    last = h;
    await page.waitForTimeout(150);
  }
  throw new Error('bottom sheet never settled');
}
const handle = (page: Page) => page.getByRole('button', { name: /^Route controls:/ });

test.beforeEach(async ({ page }) => {
  // Skip the first-visit demo so each test starts from an empty map.
  await page.addInitScript(() => localStorage.setItem('intro-seen', '1'));
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'From' })).toBeVisible({ timeout: 30_000 });
});

test('the empty map fits at 375px', async ({ page }) => {
  await expectNoOverflow(page);
});

test('search, find a route, and resize the sheet', async ({ page }) => {
  const from = page.getByRole('combobox', { name: 'From' });
  await from.tap();
  await from.fill('Rendleman');
  await page.getByRole('option', { name: /Rendleman Hall/ }).first().tap();
  const to = page.getByRole('combobox', { name: 'To' });
  await to.tap();
  await to.fill('Engineering');
  await page.getByRole('option', { name: /Engineering Building/ }).first().tap();
  await page.getByRole('button', { name: 'Find route' }).tap();

  await expect(page.getByRole('region', { name: 'Step player' })).toBeVisible();
  await expectNoOverflow(page);

  // Dragging the handle up opens the sheet further.
  const before = await settledHeight(page);
  const h = (await handle(page).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + 10);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2, h.y - 200, { steps: 10 });
  await page.mouse.up();
  expect(await settledHeight(page)).toBeGreaterThan(before);
  await expectNoOverflow(page);
});

test('the state panel and race mode fit', async ({ page }) => {
  await page.goto('/?from=rendleman_hall&to=engineering_building&algo=dijkstra');
  await expect(page.getByRole('region', { name: 'Step player' })).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Show algorithm state' }).tap();
  await expect(page.getByRole('button', { name: 'Close algorithm state' })).toBeVisible();
  await expectNoOverflow(page);
  await page.getByRole('button', { name: 'Close algorithm state' }).tap();

  await page.goto('/?from=rendleman_hall&to=engineering_building&algo=race');
  await expect(page.getByRole('region', { name: 'Race controls' })).toBeVisible({ timeout: 30_000 });
  await expectNoOverflow(page);
});
