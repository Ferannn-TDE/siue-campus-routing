import { expect, test } from '@playwright/test';

// Leaflet's default stroke. Seeing it on our paths means our classes never reached them.
const LEAFLET_BLUE = 'rgb(51, 136, 255)';

test('map paths get their classes and colours', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('intro-seen', '1'));
  await page.goto('/?from=woodland_residence_hall&to=lovejoy_library&algo=dijkstra');
  const route = page.locator('.leaflet-overlay-pane path.route-line');
  await expect(route).toHaveCount(1, { timeout: 30_000 });

  const styles = await page.evaluate(() => {
    const stroke = (sel: string) => {
      const el = document.querySelector(`.leaflet-overlay-pane ${sel}`);
      return el ? getComputedStyle(el).stroke : null;
    };
    const route = getComputedStyle(document.documentElement).getPropertyValue('--route').trim();
    const probe = document.createElement('div');
    probe.style.color = route;
    document.body.append(probe);
    const routeColour = getComputedStyle(probe).color;
    probe.remove();
    return { route: stroke('path.route-line'), edge: stroke('path.graph-edge'), node: stroke('path.node'), routeColour };
  });

  expect(styles.route).toBe(styles.routeColour);
  for (const [name, value] of Object.entries(styles)) {
    expect(value, `${name} stroke`).not.toBeNull();
    expect(value, `${name} stroke`).not.toBe(LEAFLET_BLUE);
  }
});
