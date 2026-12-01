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

async function assertCampaignGateBlocksIntegrals(page: Page) {
  const gate = page.getByTestId('campaign-gate');
  await expect(gate).toBeVisible();
  await expect(gate).toContainText('Riemann Sums, 3D Volumes & Integrals');
  await expect(page.getByTestId('gate-unmet-prereqs')).toBeVisible();
  await expect(page.getByTestId('gate-unmet-g12-derivatives')).toBeVisible();
  await expect(page.getByTestId('gate-unmet-g11-sequences-series')).toBeVisible();
  await expect(page.getByTestId('gate-unmet-g5-volume-coords')).toBeVisible();
  await expect(page.getByTestId('calc-function')).toHaveCount(0);
}

async function completeQuestThroughUI(
  page: Page,
  steps: Array<
    | { kind: 'choice'; pattern: RegExp }
    | { kind: 'slider'; target: number }
    | { kind: 'procedural_derivative_slider' }
  >
) {
  await page.getByRole('button', { name: /4\. Play Quest/i }).click();
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.kind === 'choice') {
      await page.getByRole('button', { name: step.pattern }).click();
    } else if (step.kind === 'slider') {
      await setRangeValue(page.locator('#quest-slider'), step.target);
    } else {
      const promptText = await page.locator('h3').first().innerText();
      const match = promptText.match(/t\s*=\s*(\d+)/);
      const tVal = match ? Number(match[1]) : 2;
      await setRangeValue(page.locator('#quest-slider'), 6 * tVal + 2);
    }

    await page.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(page.getByTestId('assessment-outcome-badge')).toContainText(/Correct|Transfer/i);

    if (i < steps.length - 1) {
      await page.getByRole('button', { name: /Next Challenge Wave/i }).click();
    } else {
      await page.getByRole('button', { name: /Claim Mastery Stars/i }).click();
    }
  }
  await expect(page.getByText(/Concept Quest Mastered!/i)).toBeVisible();
  await page.getByRole('button', { name: /Return to K–12 Astral Atlas/i }).click();
}

test.describe('NUMINA P0/P1 & Campaign/Multi-Tab Acceptance Paths', () => {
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

  test('Campaign gate blocks g12-integrals at 0/87 across all paths, shows missing prerequisites + available start, and unlocks once declared prerequisites complete', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    await expect(page.getByTestId('hud-stars')).toHaveText('0/87');

    // Switch Progression Mode to Campaign
    const modeBtn = page.getByTestId('progression-mode-toggle');
    await expect(modeBtn).toContainText('Open K–12');
    await modeBtn.click();
    await expect(modeBtn).toContainText('Campaign');

    // Path 1: Ordinary Atlas -> g12-integrals -> Launch Chamber (blocked)
    await page.getByLabel('Select Atlas Topic').selectOption('g12-integrals');
    await expect(page.getByTestId('atlas-locked-badge')).toBeVisible();
    await expect(page.getByTestId('atlas-selected-title')).toHaveText(
      'Riemann Sums, 3D Volumes & Integrals (∫)'
    );
    await page.getByTestId('atlas-launch-chamber').click();
    await assertCampaignGateBlocksIntegrals(page);
    await expect(page.getByTestId('gate-start-k-counting')).toBeVisible();
    await page.getByTestId('gate-return-btn').click();
    await expect(modeBtn).toContainText('Campaign');

    // Path 2: 2D Dependency Map -> filter 'riemann' -> Launch Chamber (blocked with identical missing prerequisites)
    await page.getByRole('button', { name: '2D Dependency Map' }).click();
    await page.getByLabel('Filter concepts').fill('riemann');
    await expect(page.getByTestId('matrix-locked-badge')).toBeVisible();
    await page.getByTestId('matrix-launch-chamber').click();
    await assertCampaignGateBlocksIntegrals(page);

    // Path 3: Start available prerequisite from gate -> inside Kindergarten chamber click in-lesson link to g12-integrals
    await page.getByTestId('gate-start-k-counting').click();
    await expect(
      page.getByRole('heading', { name: /Counting, Cardinality & Subitizing/i })
    ).toBeVisible();
    await page.getByTestId('lesson-link-g12-integrals').click();
    await assertCampaignGateBlocksIntegrals(page);
    await page.getByTestId('gate-return-btn').click();
    await expect(modeBtn).toContainText('Campaign');

    // Path 4: Direct deep link in another tab while Campaign mode is active -> blocked, and return keeps Campaign
    const deepTab = await context.newPage();
    await deepTab.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await assertCampaignGateBlocksIntegrals(deepTab);
    await deepTab.getByTestId('gate-return-btn').click();
    await expect(deepTab.getByTestId('progression-mode-toggle')).toContainText('Campaign');
    await deepTab.close();

    // Complete all 3 declared prerequisites of g12-integrals (g5-volume-coords, g11-sequences-series, g12-derivatives)
    await modeBtn.click();
    await expect(modeBtn).toContainText('Open K–12');
    await page.getByRole('button', { name: '3D Galaxy' }).click();

    await page.getByLabel('Select Atlas Topic').selectOption('g5-volume-coords');
    await page.getByTestId('atlas-launch-chamber').click();
    await completeQuestThroughUI(page, [
      { kind: 'slider', target: 30 },
      { kind: 'choice', pattern: /\(4, 7\)/ },
      { kind: 'choice', pattern: /\bB\s*4 m\b/ },
      { kind: 'choice', pattern: /8× bigger/ },
    ]);

    await page.getByLabel('Select Atlas Topic').selectOption('g11-sequences-series');
    await page.getByTestId('atlas-launch-chamber').click();
    await completeQuestThroughUI(page, [
      { kind: 'slider', target: 2 },
      { kind: 'choice', pattern: /9 \+ 3 \+ 1/ },
      { kind: 'choice', pattern: /12, 4, 4\/3/ },
      { kind: 'slider', target: 20 },
    ]);

    // Verify partial progress (2/3 prerequisites met) still blocks g12-integrals in Campaign with only g12-derivatives unmet
    await modeBtn.click();
    await expect(modeBtn).toContainText('Campaign');
    await page.getByLabel('Select Atlas Topic').selectOption('g12-integrals');
    await page.getByTestId('atlas-launch-chamber').click();
    await expect(page.getByTestId('gate-unmet-g12-derivatives')).toBeVisible();
    await expect(page.getByTestId('gate-unmet-g5-volume-coords')).toHaveCount(0);
    await expect(page.getByTestId('gate-unmet-g11-sequences-series')).toHaveCount(0);
    await page.getByTestId('gate-return-btn').click();

    // Complete the 3rd declared prerequisite: g12-derivatives (includes procedural wave)
    await modeBtn.click();
    await expect(modeBtn).toContainText('Open K–12');
    await page.getByLabel('Select Atlas Topic').selectOption('g12-derivatives');
    await page.getByTestId('atlas-launch-chamber').click();
    await completeQuestThroughUI(page, [
      { kind: 'slider', target: 12 },
      { kind: 'choice', pattern: /maximum peak height/i },
      { kind: 'choice', pattern: /lim\(sin h \/ h\).*radians/i },
      { kind: 'slider', target: 5 },
      { kind: 'procedural_derivative_slider' },
    ]);

    // Switch back to Campaign mode (9/87 stars) -> g12-integrals NOW opens across every entry path!
    await expect(page.getByTestId('hud-stars')).toHaveText('9/87');
    await modeBtn.click();
    await expect(modeBtn).toContainText('Campaign');

    // 1) Ordinary Atlas
    await page.getByLabel('Select Atlas Topic').selectOption('g12-integrals');
    await expect(page.getByTestId('atlas-locked-badge')).toHaveCount(0);
    await page.getByTestId('atlas-launch-chamber').click();
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // 2) 2D Dependency Map
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: '2D Dependency Map' }).click();
    await page.getByLabel('Filter concepts').fill('riemann');
    await expect(page.getByTestId('matrix-locked-badge')).toHaveCount(0);
    await page.getByTestId('matrix-launch-chamber').click();
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // 3) In-lesson link
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: '3D Galaxy' }).click();
    await page.getByLabel('Select Atlas Topic').selectOption('k-counting');
    await page.getByTestId('atlas-launch-chamber').click();
    await page.getByTestId('lesson-link-g12-integrals').click();
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // 4) Direct deep link preserves Campaign mode & opens chamber
    const unlockedDeepTab = await context.newPage();
    await unlockedDeepTab.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await expect(unlockedDeepTab.getByTestId('calc-function')).toContainText('0.35x² + 0.5');
    await unlockedDeepTab.getByRole('button', { name: /Astral Atlas/i }).click();
    await expect(unlockedDeepTab.getByTestId('progression-mode-toggle')).toContainText('Campaign');
    await unlockedDeepTab.close();
  });

  test('Shared URL preserves saved mode across reload & second tab, and live Campaign switch transitions open chamber immediately', async ({
    page,
    context,
  }) => {
    // Open K-12 default enters any topic directly across reload & second tab
    await page.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');
    await page.reload();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Open Tab 1 on Atlas (still Open K-12) while Tab 2 holds g12-integrals lab open
    const controlTab = await context.newPage();
    await controlTab.goto('/');
    await dismissWelcomeIfPresent(controlTab);
    const controlToggle = controlTab.getByTestId('progression-mode-toggle');
    await expect(controlToggle).toContainText('Open K–12');

    // Switch Tab 1 to Campaign -> Tab 2 must immediately lock the open g12-integrals chamber
    await controlToggle.click();
    await expect(controlToggle).toContainText('Campaign');

    await assertCampaignGateBlocksIntegrals(page);
    await page.reload();
    await assertCampaignGateBlocksIntegrals(page);
    await controlTab.close();
  });

  test('Isolated multi-tab actions in parallel tabs survive closing both tabs and cold reopen without duplicate rewards', async ({
    context,
  }) => {
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();

    await tab1.goto('/');
    await dismissWelcomeIfPresent(tab1);
    await tab2.goto('/');
    await dismissWelcomeIfPresent(tab2);

    // Tab 1 action: explore Grade 3 Fractions (+25 lens, +25 sim2d) + unaided transfer (+50 XP)
    await tab1.getByLabel('Select Atlas Topic').selectOption('g3-fractions-intro');
    await tab1.getByTestId('atlas-launch-chamber').click();
    await tab1.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await setRangeValue(tab1.getByLabel('Equivalence Multiplier', { exact: true }), 3);
    await expect(tab1.getByTestId('practice-explored-badge')).toContainText('sim2d');

    await tab1.getByRole('button', { name: /4\. Play Quest/i }).click();
    await tab1.getByRole('button', { name: /1\/6 holds more/i }).click();
    await tab1.getByRole('button', { name: /Verify Answer/i }).click();
    await tab1.getByRole('button', { name: /1\/3 holds more/i }).click();
    await tab1.getByRole('button', { name: /Verify Answer/i }).click();
    await tab1.getByRole('button', { name: /Next Wave: Fresh Transfer Check/i }).click();
    await tab1.getByRole('button', { name: /1\/4 of the planter gives more room/i }).click();
    await tab1.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(tab1.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');

    // Tab 2 action: explore Kindergarten Counting (+25 lens, +25 sim2d via discovery experiment) & revisit Grade 3 sim2d (must NOT duplicate +25)
    await tab2.getByLabel('Select Atlas Topic').selectOption('k-counting');
    await tab2.getByTestId('atlas-launch-chamber').click();
    await expect(tab2.getByTestId('practice-explored-badge')).toContainText('lens');
    await tab2.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await tab2.getByRole('button', { name: /Make 6 fireflies/i }).click();
    await expect(tab2.getByTestId('practice-explored-badge')).toContainText('sim2d');

    await tab2.getByRole('button', { name: /Astral Atlas/i }).click();
    await tab2.getByLabel('Select Atlas Topic').selectOption('g3-fractions-intro');
    await tab2.getByTestId('atlas-launch-chamber').click();
    await tab2.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(tab2.getByTestId('sim2d-exploration-status')).toContainText('No Duplicate XP');

    // Close BOTH existing tabs before opening cold Tab 3
    await tab1.close();
    await tab2.close();

    const coldTab = await context.newPage();
    await coldTab.goto('/');
    await dismissWelcomeIfPresent(coldTab);

    // Exact de-duplicated XP: (25+25+50 for g3-fractions-intro) + (25+25 for k-counting) = 150 XP
    await expect(coldTab.getByTestId('hud-xp')).toHaveText('150 XP');

    // Verify Tab 2's Kindergarten record survived
    await coldTab.getByLabel('Select Atlas Topic').selectOption('k-counting');
    await coldTab.getByTestId('atlas-launch-chamber').click();
    await expect(coldTab.getByTestId('practice-explored-badge')).toContainText('lens');
    await expect(coldTab.getByTestId('practice-explored-badge')).toContainText('sim2d');

    // Verify Tab 1's Grade 3 exploration & assessed transfer record survived
    await coldTab.getByRole('button', { name: /Astral Atlas/i }).click();
    await coldTab.getByLabel('Select Atlas Topic').selectOption('g3-fractions-intro');
    await coldTab.getByTestId('atlas-launch-chamber').click();
    await expect(coldTab.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(coldTab.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');
    await expect(coldTab.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await coldTab.close();
  });

  test('390x844 pointer + physical keyboard Tab & arrow selection reaches Grade 3 & Grade 12, filtered map matches, and core features preserved', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    // Preserved 29 concepts badge
    await expect(page.getByRole('button', { name: 'All K–12 (29)' })).toBeVisible();

    // Reach Ordinary Atlas topic selector purely via physical keyboard Tab (no .focus() or .selectOption())
    let reachedTopicSelect = false;
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const activeId = await page.evaluate(() => document.activeElement?.id ?? '');
      if (activeId === 'atlas-topic-select') {
        reachedTopicSelect = true;
        break;
      }
    }
    expect(reachedTopicSelect).toBe(true);
    await expect(page.getByLabel('Select Atlas Topic')).toBeFocused();

    // Move across selections using physical keyboard keys (End -> Grade 12, ArrowUp -> earlier topic, Home + ArrowDown -> Grade 3 Fractions)
    await page.keyboard.press('End');
    await expect(page.getByTestId('atlas-selected-title')).toHaveText(
      'Riemann Sums, 3D Volumes & Integrals (∫)'
    );
    await expect(page.getByTestId('atlas-launch-chamber')).toContainText(
      'Launch Chamber: Riemann Sums, 3D Volumes & Integrals'
    );
    await expect(page.getByTestId('atlas-launch-chamber')).toBeInViewport();

    await page.keyboard.press('Home');
    let foundGrade3 = false;
    for (let step = 0; step < 29; step++) {
      const title = await page.getByTestId('atlas-selected-title').innerText();
      if (title.includes('Unit Fractions & Equivalence')) {
        foundGrade3 = true;
        break;
      }
      await page.keyboard.press('ArrowDown');
    }
    expect(foundGrade3).toBe(true);
    await expect(page.getByTestId('atlas-launch-chamber')).toContainText(
      'Launch Chamber: Unit Fractions & Equivalence'
    );
    await expect(page.getByTestId('atlas-launch-chamber')).toBeInViewport();

    // Pointer selection on Ordinary Atlas & Enter to launch Grade 12
    await page.keyboard.press('End');
    await page.getByTestId('atlas-launch-chamber').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await expect(page.getByTestId('calc-function')).toBeInViewport();
    await expect(page.getByTestId('calc-approx')).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Trapezoid', exact: true })).toBeInViewport();

    // Return and verify filtered 2D Dependency Map offers the same reachable Grade 3 & Grade 12 topics by pointer at 390x844
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: '2D Dependency Map' }).click();

    await page.getByLabel('Filter concepts').fill('fraction');
    await page.getByRole('button', { name: /G3 · Unit Fractions & Equivalence/i }).click();
    await expect(page.getByTestId('matrix-launch-chamber')).toContainText(
      'Launch Chamber: Unit Fractions & Equivalence'
    );

    await page.getByLabel('Filter concepts').fill('riemann');
    await expect(page.getByTestId('matrix-launch-chamber')).toContainText(
      'Launch Chamber: Riemann Sums, 3D Volumes & Integrals'
    );

    // Verify Pathfinder & Boss Trial remain preserved at 390x844
    await page.getByRole('button', { name: 'Pathfinder', exact: true }).click();
    await expect(page.getByText(/Logical Progression Chain/i)).toBeVisible();

    await page.getByRole('button', { name: 'Boss Trial' }).click();
    await expect(page.getByText(/Boss Trial: The Firefly Lantern Festival/i)).toBeVisible();
  });
});
