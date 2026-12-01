import { expect, test, type Locator, type Page } from '@playwright/test';
import { getConceptById } from '../../src/data/curriculumIndex';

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

async function tabUntilTestIdFocused(page: Page, testId: string, maxTabs = 40) {
  for (let i = 0; i < maxTabs; i++) {
    const current = await page.evaluate(
      () => document.activeElement?.getAttribute('data-testid') ?? ''
    );
    if (current === testId) return;
    await page.keyboard.press('Tab');
  }
  const finalAttr = await page.evaluate(
    () =>
      document.activeElement?.getAttribute('data-testid') ??
      document.activeElement?.id ??
      document.activeElement?.tagName ??
      ''
  );
  expect(finalAttr, `Expected physical Tab focus to reach data-testid="${testId}"`).toBe(testId);
}

async function tabUntilIdFocused(page: Page, id: string, maxTabs = 40) {
  for (let i = 0; i < maxTabs; i++) {
    const current = await page.evaluate(() => document.activeElement?.id ?? '');
    if (current === id) return;
    await page.keyboard.press('Tab');
  }
  const finalId = await page.evaluate(() => document.activeElement?.id ?? '');
  expect(finalId, `Expected physical Tab focus to reach id="${id}"`).toBe(id);
}

async function assertCampaignGateBlocksIntegrals(
  page: Page,
  expectedUnmet: string[] = ['g12-derivatives', 'g11-sequences-series', 'g5-volume-coords']
) {
  const gate = page.getByTestId('campaign-gate');
  await expect(gate).toBeVisible();
  await expect(gate).toContainText('Riemann Sums, 3D Volumes & Integrals');
  await expect(page.getByTestId('gate-unmet-prereqs')).toBeVisible();
  for (const id of expectedUnmet) {
    await expect(page.getByTestId(`gate-unmet-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId('calc-function')).toHaveCount(0);
}

/**
 * Completes the currently open concept's 4. Play Quest strictly through real UI interactions.
 * Leaves the browser on the "Concept Quest Mastered!" screen so callers can assert
 * or activate Resume Goal / Return to Atlas.
 */
async function solveConceptQuestInUI(page: Page, conceptId: string) {
  const concept = getConceptById(conceptId);
  if (!concept) throw new Error(`Unknown conceptId: ${conceptId}`);

  await page.getByRole('button', { name: /4\. Play Quest/i }).click();

  const waveBadge = page.getByText(/^Wave \d+ \/ \d+$/);
  await expect(waveBadge).toBeVisible();
  const badgeText = await waveBadge.innerText();
  const totalMatch = badgeText.match(/Wave\s+\d+\s*\/\s*(\d+)/);
  const totalWaves = totalMatch ? Number(totalMatch[1]) : concept.challenges.length;

  for (let i = 0; i < totalWaves; i++) {
    if (i < concept.challenges.length) {
      const q = concept.challenges[i];
      if (q.type === 'mission_choice') {
        await page.getByTestId(`quest-option-${q.correctIndex}`).click();
      } else if (q.type === 'interactive_slider' && q.sliderConfig) {
        await setRangeValue(page.locator('#quest-slider'), q.sliderConfig.target);
      } else if (q.type === 'grid_builder' && q.gridConfig) {
        const { cols, targetCount, exactShape, mode } = q.gridConfig;
        if (mode === 'rectangle' && exactShape) {
          for (let r = 0; r < exactShape.rows; r++) {
            for (let c = 0; c < exactShape.cols; c++) {
              await page
                .getByRole('button', { name: `Grid cell ${r * cols + c + 1}`, exact: true })
                .click();
            }
          }
        } else {
          for (let idx = 1; idx <= targetCount; idx++) {
            await page.getByRole('button', { name: `Grid cell ${idx}`, exact: true }).click();
          }
        }
      }
    } else {
      // Procedural bonus wave (k-counting, g1-make-ten, g3-mult-division, g8-pythagoras, g12-derivatives)
      const promptText = await page.locator('h3').first().innerText();
      if (conceptId === 'k-counting') {
        const m = promptText.match(/exactly\s+(\d+)\s+fireflies/i);
        const n = m ? Number(m[1]) : 5;
        for (let idx = 1; idx <= n; idx++) {
          await page.getByRole('button', { name: `Grid cell ${idx}`, exact: true }).click();
        }
      } else if (conceptId === 'g1-make-ten') {
        await page.getByTestId('quest-option-1').click();
      } else if (conceptId === 'g3-mult-division') {
        const m = promptText.match(/(\d+)\s+rows\s*×\s*(\d+)\s+columns/i);
        const rows = m ? Number(m[1]) : 3;
        const colsTarget = m ? Number(m[2]) : 3;
        const gridCols = 8;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < colsTarget; c++) {
            await page
              .getByRole('button', { name: `Grid cell ${r * gridCols + c + 1}`, exact: true })
              .click();
          }
        }
      } else if (conceptId === 'g8-pythagoras') {
        const m = promptText.match(/Tower is (\d+) m tall and anchor is (\d+) m away/i);
        const a = m ? Number(m[1]) : 3;
        const b = m ? Number(m[2]) : 4;
        await setRangeValue(page.locator('#quest-slider'), Math.round(Math.hypot(a, b)));
      } else if (conceptId === 'g12-derivatives') {
        const m = promptText.match(/t\s*=\s*(\d+)/i);
        const tVal = m ? Number(m[1]) : 2;
        await setRangeValue(page.locator('#quest-slider'), 6 * tVal + 2);
      }
    }

    await page.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(page.getByTestId('assessment-outcome-badge')).toContainText(/Correct|Transfer/i);

    if (i < totalWaves - 1) {
      await page.getByRole('button', { name: /Next Challenge Wave/i }).click();
    } else {
      await page.getByRole('button', { name: /Claim Mastery Stars/i }).click();
    }
  }

  await expect(page.getByText(/Concept Quest Mastered!/i)).toBeVisible();
}

test.describe('NUMINA Campaign Goal Progression, Gating, Multi-Tab & Core Acceptance Paths', () => {
  test('P0: Grade 12 Riemann integration experiment matches DOM, boundaries, 4 methods, b=0, and keyboard focus', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    await page.getByRole('button', { name: '2D Dependency Map' }).click();
    const filterInput = page.getByLabel('Filter concepts');
    await filterInput.fill('riemann');

    await expect(page.getByRole('heading', { name: /Riemann Sums, 3D Volumes & Integrals/i })).toBeVisible();
    const launchBtn = page.getByTestId('matrix-launch-chamber');
    await expect(launchBtn).toContainText('Launch Chamber: Riemann Sums, 3D Volumes & Integrals');
    await launchBtn.click();

    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();

    const nSlider = page.getByLabel('Rectangles N');
    const bSlider = page.getByLabel('Upper Limit b');

    await expect(nSlider).toHaveAttribute('min', '4');
    await expect(nSlider).toHaveAttribute('max', '120');
    await expect(bSlider).toHaveAttribute('min', '0');
    await expect(bSlider).toHaveAttribute('max', '3.8');

    for (const m of ['Left', 'Midpoint', 'Right', 'Trapezoid']) {
      await expect(page.getByRole('button', { name: m, exact: true })).toBeVisible();
    }

    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Case A: b=3.8, N=8, Midpoint => 8.2767, 8.3017, 0.0250
    await setRangeValue(bSlider, 3.8);
    await setRangeValue(nSlider, 8);
    await page.getByRole('button', { name: 'Midpoint', exact: true }).click();
    await expect(page.getByTestId('calc-interval')).toHaveText('[0, 3.8]');
    await expect(page.getByTestId('calc-approx')).toHaveText('8.2767');
    await expect(page.getByTestId('calc-exact')).toHaveText('8.3017');
    await expect(page.getByTestId('calc-error')).toHaveText('0.0250');

    // Case B: b=3, N=6 across all 4 methods + exact 4.6500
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

    const atlasSelect = page.getByLabel('Select Atlas Topic');
    await atlasSelect.selectOption('g3-fractions-intro');
    await expect(page.getByTestId('atlas-selected-title')).toHaveText('Unit Fractions & Equivalence');
    const atlasLaunch = page.getByTestId('atlas-launch-chamber');
    await expect(atlasLaunch).toContainText('Launch Chamber: Unit Fractions & Equivalence');
    await atlasLaunch.click();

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

    await setRangeValue(page.getByLabel('Equivalence Multiplier', { exact: true }), 3);
    await expect(page.getByTestId('practice-explored-badge')).toContainText('sim2d');
    const xpAfterFirstExplore = await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('numina_k12_save_v1') || '{}');
      return saved.xp;
    });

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

    await page.getByRole('button', { name: /4\. Play Quest/i }).click();
    await page.getByRole('button', { name: /1\/6 holds more/i }).click();
    await page.getByRole('button', { name: /Verify Answer/i }).click();

    await expect(page.getByTestId('assessment-outcome-badge')).toContainText('Misconception Flagged');
    await expect(page.getByTestId('quest-feedback-box')).toContainText('Equal-Sharing Misconception');
    await expect(page.getByRole('button', { name: /Review G2 Foundation/i })).toBeVisible();
    await expect(page.getByTestId('assessment-outcome-status')).toContainText('Misconception Flagged');

    await page.getByRole('button', { name: /1\/3 holds more/i }).click();
    await page.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(page.getByTestId('assessment-outcome-badge')).toContainText('Assisted Correction (Practice)');
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');

    await page.reload();
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');
    await expect(page.getByTestId('fresh-transfer-pill')).toBeVisible();
    await expect(page.getByRole('heading', { name: /School Garden Carpentry|cedar planter box/i })).toBeVisible();

    await page.getByRole('button', { name: /1\/4 of the planter gives more room/i }).click();
    await page.getByRole('button', { name: /Verify Answer/i }).click();
    await expect(page.getByTestId('assessment-outcome-badge')).toContainText('Independent Transfer Verified (+50 XP)');
    await expect(page.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(page.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');

    await page.reload();
    await expect(page.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(page.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');

    const secondTab = await context.newPage();
    await secondTab.goto('/?concept=g3-fractions-intro&tab=quest');
    await expect(secondTab.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(secondTab.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await expect(secondTab.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');
    await secondTab.close();
  });

  test('Criterion 1: Full real-learner Campaign route from 0/87 through prerequisite quests, reload & nav, unlocking g12-integrals on sim2d', async ({
    page,
  }) => {
    await page.goto('/');
    await dismissWelcomeIfPresent(page);
    await expect(page.getByTestId('hud-stars')).toHaveText('0/87');

    // Switch Progression Mode to Campaign and stay in Campaign for the entire 24-quest journey
    const modeBtn = page.getByTestId('progression-mode-toggle');
    await expect(modeBtn).toContainText('Open K–12');
    await modeBtn.click();
    await expect(modeBtn).toContainText('Campaign');

    // Open exact target URL
    await page.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await assertCampaignGateBlocksIntegrals(page);

    const completedRoute: string[] = [];

    for (let step = 0; step < 26; step++) {
      const gateVisible = await page.getByTestId('campaign-gate').isVisible();
      if (!gateVisible) break;

      const startBtn = page.locator('[data-testid^="gate-start-"]').first();
      await expect(startBtn).toBeVisible();
      const testIdAttr = (await startBtn.getAttribute('data-testid')) ?? '';
      const prereqId = testIdAttr.replace('gate-start-', '');

      await startBtn.click();

      // Verify goal is retained while inside the prerequisite chamber
      await expect(page.getByTestId('goal-bar')).toBeVisible();
      await expect(page.getByTestId('goal-bar')).toContainText('Riemann Sums, 3D Volumes & Integrals');
      await expect(page.getByTestId('goal-bar')).toContainText('2D Animation Lab');

      // Complete the prerequisite quest strictly through the normal UI
      await solveConceptQuestInUI(page, prereqId);
      completedRoute.push(prereqId);

      // Click the explicit post-quest Resume Campaign Goal button to re-evaluate the gate
      await page.getByTestId('quest-resume-goal').click();

      if (completedRoute.length === 1) {
        // Verify completed requirement appears on gate, then REFRESH and continue on same goal & mode
        await expect(page.getByTestId('gate-completed-reqs')).toBeVisible();
        await expect(page.getByTestId(`gate-completed-${prereqId}`)).toBeVisible();
        await expect(page.getByTestId('gate-goal-active')).toBeVisible();

        await page.reload();

        await expect(page.getByTestId('campaign-gate')).toBeVisible();
        await expect(page.getByTestId('gate-goal-active')).toBeVisible();
        await expect(page.getByTestId(`gate-completed-${prereqId}`)).toBeVisible();
        const savedAfterReload = await page.evaluate(() =>
          JSON.parse(localStorage.getItem('numina_k12_save_v1') || '{}')
        );
        expect(savedAfterReload.unlockAllMode).toBe(false);
        expect(savedAfterReload.campaignGoal?.targetConceptId).toBe('g12-integrals');
        expect(savedAfterReload.campaignGoal?.requestedTab).toBe('sim2d');
      } else if (completedRoute.length === 2) {
        // After 2nd successive quest, verify ordinary navigation preserves goal & Resume returns to gate
        await expect(page.getByTestId(`gate-completed-${prereqId}`)).toBeVisible();
        await page.getByTestId('gate-return-btn').click();
        await expect(page.getByTestId('progression-mode-toggle')).toContainText('Campaign');
        await page.getByRole('button', { name: '3D Galaxy' }).click();
        await expect(page.getByTestId('goal-bar')).toBeVisible();
        await page.getByTestId('goal-bar-resume').click();
        await expect(page.getByTestId('campaign-gate')).toBeVisible();
      }
    }

    // Final integral chamber must now be open directly on the originally requested 2D Animation Lab (sim2d)!
    await expect(page.getByTestId('campaign-gate')).toHaveCount(0);
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');
    await expect(page.getByTestId('goal-bar-reached')).toContainText(
      'Riemann Sums, 3D Volumes & Integrals'
    );

    // Verify full route & all three assessed declared prerequisites earned purely in Campaign
    expect(completedRoute).toHaveLength(24);
    expect(completedRoute).toContain('g5-volume-coords');
    expect(completedRoute).toContain('g11-sequences-series');
    expect(completedRoute).toContain('g12-derivatives');

    const finalSaved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('numina_k12_save_v1') || '{}')
    );
    expect(finalSaved.unlockAllMode).toBe(false);
    expect(finalSaved.starsByConcept['g5-volume-coords']).toBeGreaterThan(0);
    expect(finalSaved.starsByConcept['g11-sequences-series']).toBeGreaterThan(0);
    expect(finalSaved.starsByConcept['g12-derivatives']).toBeGreaterThan(0);

    // Return to Atlas and verify 72/87 stars and Campaign still active
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await expect(page.getByTestId('hud-stars')).toHaveText('72/87');
    await expect(page.getByTestId('progression-mode-toggle')).toContainText('Campaign');

    console.log('CAMPAIGN_FULL_ROUTE=' + JSON.stringify(completedRoute));
  });

  test('Criterion 2: With 2/3 declared prerequisites met, exploration-only cannot satisfy gate across all 5 entry paths; completing 3rd opens all 5', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    // Seed focused negative-test fixture: Campaign mode, 2 of 3 declared prerequisites met
    // (g5-volume-coords, g11-sequences-series), plus g12-derivatives's own prerequisites so it can be explored & played
    await page.evaluate(() => {
      const fixture = {
        starsByConcept: {
          'g5-volume-coords': 3,
          'g11-sequences-series': 3,
          'g8-linear-functions': 3,
          'g9-quadratics': 3,
          'g11-unit-circle-waves': 3,
        },
        xp: 1025,
        insightShards: 30,
        currentStreak: 0,
        bestStreak: 4,
        exploredDimensions: {},
        conceptEvidence: {},
        bossClearedByStage: {},
        campaignGoal: {
          targetConceptId: 'g12-integrals',
          requestedTab: 'sim2d',
          originView: 'matrix2d',
          updatedAt: Date.now(),
        },
        goalUpdatedAt: Date.now(),
        unlockAllMode: false,
        modeUpdatedAt: Date.now(),
        soundEnabled: true,
        soundUpdatedAt: 0,
        hasSeenWelcome: true,
      };
      localStorage.setItem('numina_k12_save_v1', JSON.stringify(fixture));
    });
    await page.reload();
    await expect(page.getByTestId('progression-mode-toggle')).toContainText('Campaign');

    // Complete exploration-only actions on the 3rd prerequisite (g12-derivatives) without finishing 4. Play Quest
    await page.getByLabel('Select Atlas Topic').selectOption('g12-derivatives');
    await page.getByTestId('atlas-launch-chamber').click();
    await expect(page.getByTestId('practice-explored-badge')).toContainText('lens');
    await page.getByRole('button', { name: /2\. 2D Animation Lab/i }).click();
    await page.getByRole('button', { name: /Drag Step h from 1\.5 down to 0\.02/i }).click();
    await expect(page.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await page.getByRole('button', { name: /3\. 3D Model Studio/i }).click();
    await expect(page.getByTestId('practice-explored-badge')).toContainText('model3d');

    // Entry Path 1 (while inside g12-derivatives): In-lesson link -> MUST STILL BLOCK showing g12-derivatives missing
    await page.getByRole('button', { name: /1\. Lenses & Real-Life/i }).click();
    await page.getByTestId('lesson-link-g12-integrals').last().click();
    await assertCampaignGateBlocksIntegrals(page, ['g12-derivatives']);
    await expect(page.getByTestId('gate-unmet-g5-volume-coords')).toHaveCount(0);
    await expect(page.getByTestId('gate-unmet-g11-sequences-series')).toHaveCount(0);
    await expect(page.getByTestId('gate-completed-g5-volume-coords')).toBeVisible();
    await expect(page.getByTestId('gate-completed-g11-sequences-series')).toBeVisible();
    await page.getByTestId('gate-return-btn').click();

    // Entry Path 2: Ordinary Atlas -> STILL BLOCKED
    await page.getByRole('button', { name: '3D Galaxy' }).click();
    await page.getByLabel('Select Atlas Topic').selectOption('g12-integrals');
    await page.getByTestId('atlas-launch-chamber').click();
    await assertCampaignGateBlocksIntegrals(page, ['g12-derivatives']);
    await page.getByTestId('gate-return-btn').click();

    // Entry Path 3: 2D Dependency Map -> STILL BLOCKED
    await page.getByRole('button', { name: '2D Dependency Map' }).click();
    await page.getByLabel('Filter concepts').fill('riemann');
    await page.getByTestId('matrix-launch-chamber').click();
    await assertCampaignGateBlocksIntegrals(page, ['g12-derivatives']);
    await page.getByTestId('gate-return-btn').click();

    // Entry Path 4: Resume Goal control -> STILL BLOCKED
    await page.getByTestId('goal-bar-resume').click();
    await assertCampaignGateBlocksIntegrals(page, ['g12-derivatives']);

    // Entry Path 5: Shared URL in a second tab -> STILL BLOCKED
    const sharedTab = await context.newPage();
    await sharedTab.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await assertCampaignGateBlocksIntegrals(sharedTab, ['g12-derivatives']);
    await sharedTab.close();

    // Now earn assessed quest stars on the 3rd prerequisite (g12-derivatives) directly from the gate
    await page.getByTestId('gate-start-g12-derivatives').click();
    await solveConceptQuestInUI(page, 'g12-derivatives');

    // Path 1 (Resume Goal): opens g12-integrals directly on sim2d!
    await page.getByTestId('quest-resume-goal').click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Path 2 (Ordinary Atlas): opens g12-integrals!
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: '3D Galaxy' }).click();
    await page.getByLabel('Select Atlas Topic').selectOption('g12-integrals');
    await page.getByTestId('atlas-launch-chamber').click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Path 3 (2D Dependency Map): opens g12-integrals!
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: '2D Dependency Map' }).click();
    await page.getByLabel('Filter concepts').fill('riemann');
    await page.getByTestId('matrix-launch-chamber').click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Path 4 (In-lesson link from g12-derivatives): opens g12-integrals!
    await page.getByRole('button', { name: /Astral Atlas/i }).click();
    await page.getByRole('button', { name: '3D Galaxy' }).click();
    await page.getByLabel('Select Atlas Topic').selectOption('g12-derivatives');
    await page.getByTestId('atlas-launch-chamber').click();
    await page.getByTestId('lesson-link-g12-integrals').last().click();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    // Path 5 (Shared URL): opens g12-integrals on sim2d while preserving Campaign!
    const unlockedTab = await context.newPage();
    await unlockedTab.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await expect(unlockedTab.getByTestId('calc-function')).toContainText('0.35x² + 0.5');
    await unlockedTab.getByRole('button', { name: /Astral Atlas/i }).click();
    await expect(unlockedTab.getByTestId('progression-mode-toggle')).toContainText('Campaign');
    await unlockedTab.close();
  });

  test('Shared URL preserves saved mode across reload & second tab, and live Campaign switch transitions open chamber immediately', async ({
    page,
    context,
  }) => {
    await page.goto('/?view=matrix2d&concept=g12-integrals&tab=sim2d');
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');
    await page.reload();
    await expect(page.getByTestId('calc-function')).toContainText('0.35x² + 0.5');

    const controlTab = await context.newPage();
    await controlTab.goto('/');
    await dismissWelcomeIfPresent(controlTab);
    const controlToggle = controlTab.getByTestId('progression-mode-toggle');
    await expect(controlToggle).toContainText('Open K–12');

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

    await tab1.close();
    await tab2.close();

    const coldTab = await context.newPage();
    await coldTab.goto('/');
    await dismissWelcomeIfPresent(coldTab);

    await expect(coldTab.getByTestId('hud-xp')).toHaveText('150 XP');

    await coldTab.getByLabel('Select Atlas Topic').selectOption('k-counting');
    await coldTab.getByTestId('atlas-launch-chamber').click();
    await expect(coldTab.getByTestId('practice-explored-badge')).toContainText('lens');
    await expect(coldTab.getByTestId('practice-explored-badge')).toContainText('sim2d');

    await coldTab.getByRole('button', { name: /Astral Atlas/i }).click();
    await coldTab.getByLabel('Select Atlas Topic').selectOption('g3-fractions-intro');
    await coldTab.getByTestId('atlas-launch-chamber').click();
    await expect(coldTab.getByTestId('assessment-outcome-status')).toContainText('Verified Transfer');
    await expect(coldTab.getByTestId('practice-assisted-badge')).toContainText('Assisted Corrections (Practice): 1');
    await expect(coldTab.getByTestId('practice-explored-badge')).toContainText('sim2d');
    await coldTab.close();
  });

  test('Criterion 3: At 390x844, Tab & Enter completes goal, prerequisite, resume, replace, and exit controls alongside Grade 3/12 keyboard discovery', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await dismissWelcomeIfPresent(page);

    await expect(page.getByRole('button', { name: 'All K–12 (29)' })).toBeVisible();

    // Reach Progression Mode toggle via Tab + Enter to switch to Campaign at 390x844
    await tabUntilTestIdFocused(page, 'progression-mode-toggle');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('progression-mode-toggle')).toContainText('Campaign');

    // Continue with Tab to Ordinary Atlas topic selector (no .focus() or .selectOption())
    await tabUntilIdFocused(page, 'atlas-topic-select');
    await expect(page.getByLabel('Select Atlas Topic')).toBeFocused();

    // Discover Grade 3 & Grade 12 with physical keyboard arrows / Home / End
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
    await expect(page.getByTestId('atlas-launch-chamber')).toBeInViewport();

    await page.keyboard.press('End');
    await expect(page.getByTestId('atlas-selected-title')).toHaveText(
      'Riemann Sums, 3D Volumes & Integrals (∫)'
    );

    // Tab to Launch Chamber and activate with Enter -> opens Campaign Gate
    await tabUntilTestIdFocused(page, 'atlas-launch-chamber');
    await page.keyboard.press('Enter');
    await assertCampaignGateBlocksIntegrals(page);

    // Inside Campaign Gate at 390x844: Tab + Enter on Set Campaign Goal
    await tabUntilTestIdFocused(page, 'gate-set-goal');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('gate-goal-active')).toBeVisible();

    // Inside Campaign Gate at 390x844: Tab + Enter on Start Available Prerequisite (k-shapes)
    await tabUntilTestIdFocused(page, 'gate-start-k-shapes');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: /2D & 3D Shapes in Space/i })).toBeVisible();
    await expect(page.getByTestId('goal-bar')).toBeVisible();

    // Complete k-shapes 4-wave quest at 390x844, then use Tab + Enter on Resume Campaign Goal
    await solveConceptQuestInUI(page, 'k-shapes');
    await tabUntilTestIdFocused(page, 'quest-resume-goal');
    await page.keyboard.press('Enter');

    await expect(page.getByTestId('campaign-gate')).toBeVisible();
    await expect(page.getByTestId('gate-completed-k-shapes')).toBeVisible();

    // Tab + Enter on Return to Atlas, then test Replace Goal & Exit Goal via Tab + Enter
    await tabUntilTestIdFocused(page, 'gate-return-btn');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('goal-bar')).toBeVisible();

    await page.getByLabel('Select Atlas Topic').selectOption('g8-pythagoras');
    await tabUntilTestIdFocused(page, 'atlas-launch-chamber');
    await page.keyboard.press('Enter');
    await tabUntilTestIdFocused(page, 'gate-replace-goal');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('gate-goal-active')).toBeVisible();

    await tabUntilTestIdFocused(page, 'gate-clear-goal');
    await page.keyboard.press('Enter');
    await tabUntilTestIdFocused(page, 'gate-return-btn');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('goal-bar')).toHaveCount(0);

    // Verify filtered 2D Dependency Map offers the same Grade 3 & Grade 12 topics, plus Pathfinder & Boss Trial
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

    await page.getByRole('button', { name: 'Pathfinder', exact: true }).click();
    await expect(page.getByText(/Logical Progression Chain/i)).toBeVisible();

    await page.getByRole('button', { name: 'Boss Trial' }).click();
    await expect(page.getByText(/Boss Trial: The Firefly Lantern Festival/i)).toBeVisible();
  });
});
