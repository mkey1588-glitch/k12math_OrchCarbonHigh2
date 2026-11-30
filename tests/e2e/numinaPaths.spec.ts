import { expect, test, type Locator, type Page } from '@playwright/test';

async function setRangeValue(slider: Locator, value: number) {
  await slider.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    )?.set;
    setter?.call(input, String(v));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

async function dismissWelcomeIfPresent(page: Page) {
  const enterBtn = page.getByRole('button', { name: 'Enter 3D Astral Atlas' });
  if (await enterBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
    await enterBtn.click();
  }
}

test.describe('NUMINA P0/P1 Acceptance Paths', () => {
  test('P0: Grade 12 Riemann integration experiment matches DOM, boundaries, 4 methods, b=0, and keyboard focus', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    // Switch to 2D Dependency Map, filter for riemann
    await page.getByRole('button', { name: '2D Dependency Map' }).click();
    const filterInput = page.getByLabel('Filter concepts');
    await filterInput.fill('riemann');

    // Title & Launch button must agree
    await expect(page.getByRole('heading', { name: /Riemann Sums, 3D Volumes & Integrals/i })).toBeVisible();
    const launchBtn = page.getByTestId('matrix-launch-chamber');
    await expect(launchBtn).toContainText('Launch Chamber: Riemann Sums, 3D Volumes & Integrals');
    await launchBtn.click();

    // Open 2D Animation Lab
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();

    const nSlider = page.getByLabel('Rectangles N');
    const bSlider = page.getByLabel('Upper Limit b');

    // Verify documented range 4-120
    await expect(nSlider).toHaveAttribute('min', '4');
    await expect(nSlider).toHaveAttribute('max', '120');
    await expect(bSlider).toHaveAttribute('min', '0');
    await expect(bSlider).toHaveAttribute('max', '3.8');

    // Verify all 4 methods exist
    for (const m of ['Left', 'Midpoint', 'Right', 'Trapezoid']) {
      await expect(page.getByRole('button', { name: m, exact: true })).toBeVisible();
    }

    // Verify DOM exposes function 0.35x² + 0.5
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Case A: b=3.8, N=8, Midpoint => 8.2767, 8.3017, 0.0250
    await setRangeValue(bSlider, 3.8);
    await setRangeValue(nSlider, 8);
    await page.getByRole('button', { name: 'Midpoint', exact: true }).click();
    await expect(page.getByTestId('calc-interval')).toHaveText('[0, 3.8]');
    await expect(page.getByTestId('calc-approx')).toHaveText('8.2767');
    await expect(page.getByTestId('calc-exact')).toHaveText('8.3017');
    await expect(page.getByTestId('calc-error')).toHaveText('0.0250');

    // Case B: b=3, N=6 across all 4 methods
    await setRangeValue(bSlider, 3);
    await setRangeValue(nSlider, 6);
    await expect(page.getByTestId('calc-interval')).toHaveText('[0, 3]');
    await expect(page.getByTestId('calc-exact')).toHaveText('4.6500');

    await page.getByRole('button', { name: 'Left', exact: true }).click();
    await expect(page.getByTestId('calc-approx')).toHaveText('3.9063');

    await page.getByRole('button', { name: 'Midpoint', exact: true }).click();
    await expect(page.getByTestId('calc-approx')).toHaveText('4.6281');

    await page.getByRole('button', { name: 'Right', exact: true }).click();
    await expect(page.getByTestId('calc-approx')).toHaveText('5.4813');

    await page.getByRole('button', { name: 'Trapezoid', exact: true }).click();
    await expect(page.getByTestId('calc-approx')).toHaveText('4.6938');

    // Keyboard focus preservation on N slider & reachability to N=4 and N=120
    await setRangeValue(nSlider, 4);
    await expect(nSlider).toHaveValue('4');
    await nSlider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(nSlider).toBeFocused();
    await expect(nSlider).toHaveValue('5');

    await setRangeValue(nSlider, 120);
    await expect(nSlider).toHaveValue('120');

    // Case C: b=0 returns zero across all four methods with valid canvas
    await setRangeValue(bSlider, 0);
    await expect(page.getByTestId('calc-interval')).toHaveText('[0, 0]');
    for (const m of ['Left', 'Midpoint', 'Right', 'Trapezoid']) {
      await page.getByRole('button', { name: m, exact: true }).click();
      await expect(page.getByTestId('calc-approx')).toHaveText('0.0000');
      await expect(page.getByTestId('calc-exact')).toHaveText('0.0000');
      await expect(page.getByTestId('calc-error')).toHaveText('0.0000');
    }

    const canvas = page.locator('canvas').first();
    const box = await canvas.boundingBox();
    expect(box?.width).toBeGreaterThan(200);
    expect(box?.height).toBeGreaterThan(150);
    expect(consoleErrors).toEqual([]);
  });

  test('P1: Grade 3 Fraction equivalence, 3-outcome transfer, non-duplicate exploration XP, reload, and second tab sync', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    // Select Grade 3 Fractions via Ordinary Atlas topic selector
    const atlasSelect = page.getByLabel('Select Atlas Topic');
    await atlasSelect.selectOption('g3-fractions-intro');
    await expect(page.getByTestId('atlas-selected-title')).toHaveText('Unit Fractions & Equivalence');
    const atlasLaunch = page.getByTestId('atlas-launch-chamber');
    await expect(atlasLaunch).toContainText('Launch Chamber: Unit Fractions & Equivalence');
    await atlasLaunch.click();

    // Open 2D Lab: verify stable accessible slider names & identical whole/shaded width for 1/2 and 2/4
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(page.getByLabel('Numerator', { exact: true })).toHaveValue('1');
    await expect(page.getByLabel('Denominator', { exact: true })).toHaveValue('2');
    await expect(page.getByLabel('Equivalence Multiplier', { exact: true })).toHaveValue('2');

    const baseWhole = await page.getByTestId('equiv-whole-base').boundingBox();
    const scaledWhole = await page.getByTestId('equiv-whole-scaled').boundingBox();
    const baseShaded = await page.getByTestId('equiv-shaded-base').boundingBox();
    const scaledShaded = await page.getByTestId('equiv-shaded-scaled').boundingBox();
    expect(Math.abs((baseWhole?.width ?? 0) - (scaledWhole?.width ?? 0))).toBeLessThan(1);
    expect(Math.abs((baseShaded?.width ?? 0) - (scaledShaded?.width ?? 0))).toBeLessThan(1);
    expect(Math.abs((baseShaded?.width ?? 0) - (baseWhole?.width ?? 0) * 0.5)).toBeLessThan(2);

    // Interact once (records sim2d exploration +25 XP) and revisit -> must not duplicate XP
    await setRangeValue(page.getByLabel('Equivalence Multiplier', { exact: true }), 3);
    await expect(page.getByTestId('practice-explored-badge')).toContainText('sim2d');
    const xpAfterFirstExplore = await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('numina_k12_save_v1') || '{}');
      return saved.xp;
    });

    // Leave to Atlas and re-enter 2D Lab -> XP must stay identical
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByTestId('atlas-launch-chamber').click();
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await setRangeValue(page.getByLabel('Equivalence Multiplier', { exact: true }), 2);
    await expect(page.getByTestId('sim2d-exploration-status')).toContainText('No Duplicate XP');
    const xpAfterRevisit = await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('numina_k12_save_v1') || '{}');
      return saved.xp;
    });
    expect(xpAfterRevisit).toBe(xpAfterFirstExplore);

    // 4. Play Quest: Outcome 1 -> Intentionally answer 1/6 holds more
    await page.getByRole('button', { name: /4\. Play Quest/i }).click();
    await page.getByRole('button', { name: /1\/6 holds more/i }).click();
    await page.getByRole('button', { name: /Verify Answer/i }).click();

    await expect(page.getByTestId('assessment-outcome-badge')).toContainText('Misconception Flagged');
    await expect(page.getByTestId('quest-feedback-box')).toContainText('Equal-Sharing Misconception');
    await expect(page.getByRole('button', { name: /Review G2 Foundation/i })).toBeVisible();
    await expect(page.getByTestId('assessment-outcome-status')).toContainText('Misconception Flagged');

    // Outcome 2 -> Fix misconception -> Assisted Correction (Practice)
    await page.getByRole('button', { name: /1\/3 holds more/i }).click();
    await page.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(page.getByTestId('assessment-outcome-badge')).toContainText('Assisted Correction (Practice)');
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');

    // Reload mid-flow and verify Assisted Correction practice + pending fresh transfer survives!
    await page.reload();
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');
    await expect(page.getByTestId('fresh-transfer-pill')).toBeVisible();
    await expect(page.getByRole('heading', { name: /School Garden Carpentry|cedar planter box/i })).toBeVisible();

    // Outcome 3 -> Answer fresh transfer item (1/4 vs 1/8) unaided on first attempt
    await page.getByRole('button', { name: /1\/4 of the planter gives more room/i }).click();
    await page.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(page.getByTestId('assessment-outcome-badge')).toContainText('Independent Transfer Verified (+50 XP)');
    await expect(page.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    // Practice exploration & assisted correction remain visible alongside verified transfer
    await expect(page.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');

    // Reload and verify persistence
    await page.reload();
    await expect(page.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');

    // Second tab verification: same origin shares persisted evidence & exploration
    const secondTab = await context.newPage();
    await secondTab.goto('/?concept=g3-fractions-intro&tab=quest');
    await expect(secondTab.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(secondTab.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await expect(secondTab.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');
    await secondTab.close();
  });

  test('P1: 390x844 mobile keyboard reachability, preserved 29 concepts, Pathfinder, and Boss Trial', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    // Preserved 29 concepts badge
    await expect(page.getByRole('button', { name: 'All K–12 (29)' })).toBeVisible();

    // Keyboard navigation on Ordinary Atlas to Grade 3 & Grade 12
    const atlasSelect = page.getByLabel('Select Atlas Topic');
    await atlasSelect.focus();
    await atlasSelect.selectOption('g3-fractions-intro');
    await expect(page.getByTestId('atlas-selected-title')).toHaveText('Unit Fractions & Equivalence');
    await expect(page.getByTestId('atlas-launch-chamber')).toBeInViewport();

    await atlasSelect.selectOption('g12-integrals');
    await expect(page.getByTestId('atlas-selected-title')).toHaveText(
      'Riemann Sums, 3D Volumes & Integrals (∫)'
    );
    await page.getByTestId('atlas-launch-chamber').focus();
    await page.keyboard.press('Enter');

    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(page.getByTestId('calc-function')).toBeInViewport();
    await expect(page.getByTestId('calc-approx')).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Trapezoid', exact: true })).toBeInViewport();

    // Return and verify Pathfinder & Boss Trial remain preserved at 390x844
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: 'Pathfinder' }).click();
    await expect(page.getByText(/Logical Progression Chain/i)).toBeVisible();

    await page.getByRole('button', { name: 'Boss Trial' }).click();
    await expect(page.getByText(/Boss Trial: The Firefly Lantern Festival/i)).toBeVisible();
  });
});
