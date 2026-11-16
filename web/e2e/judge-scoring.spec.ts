import { test, expect } from '@playwright/test';

test.describe('Judge Scoring Flow', () => {
  const MOCK_USER = {
    id: 'judge-uuid-03',
    app_metadata: { role: 'judge', must_change_password: false },
    user_metadata: { judge_code: 'J-03', display_name: 'Dr. Aris Vance' },
  };

  const MOCK_JUDGE_PROFILE = {
    id: 'judge-uuid-03',
    judge_code: 'J-03',
    display_name: 'Dr. Aris Vance',
  };

  const MOCK_ROUND = {
    id: 'round-uuid-1',
    name: 'Round 1: Preliminary Pitch',
    seq: 1,
  };

  const MOCK_ASSIGNED_TEAM = {
    id: 'team-uuid-101',
    name: 'CyberKnight',
    room: 'Lab 101',
    track: 'AI & Machine Learning',
  };

  const MOCK_CRITERIA = [
    {
      id: 'crit-1',
      name: 'Technical Feasibility',
      max_points: 10,
      weight: 1.5,
      seq: 1,
    },
    {
      id: 'crit-2',
      name: 'UI/UX Polish',
      max_points: 10,
      weight: 1.0,
      seq: 2,
    },
  ];

  test.beforeEach(async ({ page }) => {
    // Intercept Supabase Auth & REST calls with mock judge session
    await page.route('**/auth/v1/user', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_USER),
      });
    });

    await page.route('**/rest/v1/judges*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_JUDGE_PROFILE),
      });
    });

    await page.route('**/rest/v1/rounds*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([MOCK_ROUND]),
      });
    });

    await page.route('**/rest/v1/criteria*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_CRITERIA),
      });
    });
  });

  test('1. A judge cannot open an unassigned team (access denied)', async ({
    page,
  }) => {
    // Assignments only include team-uuid-101
    await page.route('**/rest/v1/judge_assignments*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            team_id: MOCK_ASSIGNED_TEAM.id,
            teams: MOCK_ASSIGNED_TEAM,
          },
        ]),
      });
    });

    // Attempt to open unassigned team
    await page.goto('/judge/team/unassigned-team-999');

    // Should display Access Denied banner
    await expect(page.locator('text=Access Denied')).toBeVisible();
    await expect(
      page.locator('text=You are not assigned to evaluate this team')
    ).toBeVisible();

    // Verify button to return to assigned teams
    const returnBtn = page.getByRole('button', {
      name: /Return to Assigned Teams/i,
    });
    await expect(returnBtn).toBeVisible();
  });

  test('2. Scores autosave when sliders or steppers are modified', async ({
    page,
  }) => {
    await page.route('**/rest/v1/judge_assignments*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            team_id: MOCK_ASSIGNED_TEAM.id,
            teams: MOCK_ASSIGNED_TEAM,
          },
        ]),
      });
    });

    await page.route('**/rest/v1/submissions*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'draft', submitted_at: null }),
        });
      } else {
        await route.fulfill({ status: 200, body: JSON.stringify({}) });
      }
    });

    await page.route('**/rest/v1/scores*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([]),
        });
      } else {
        // Upsert handler
        await route.fulfill({ status: 200, body: JSON.stringify({}) });
      }
    });

    await page.goto(`/judge/team/${MOCK_ASSIGNED_TEAM.id}`);

    // Wait for criteria cards to render
    await expect(page.locator('text=Technical Feasibility')).toBeVisible();

    // Click plus stepper on the first criterion to increase score
    const plusButton = page.getByRole('button', { name: 'Increase score' }).first();
    await plusButton.click();

    // Autosave indicator should flash "Saving draft..." then "Draft saved just now"
    await expect(page.locator('text=Draft saved just now')).toBeVisible({
      timeout: 3000,
    });

    // Score should reflect updated live total
    await expect(page.locator('text=Live Evaluation Total')).toBeVisible();
  });

  test('3. Submit locks the form and disables all inputs', async ({ page }) => {
    await page.route('**/rest/v1/judge_assignments*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            team_id: MOCK_ASSIGNED_TEAM.id,
            teams: MOCK_ASSIGNED_TEAM,
          },
        ]),
      });
    });

    await page.route('**/rest/v1/submissions*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'draft', submitted_at: null }),
        });
      } else {
        await route.fulfill({ status: 200, body: JSON.stringify({}) });
      }
    });

    await page.route('**/rest/v1/scores*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    });

    await page.goto(`/judge/team/${MOCK_ASSIGNED_TEAM.id}`);

    await expect(page.locator('text=Technical Feasibility')).toBeVisible();

    // Click Submit Scores
    const submitBtn = page.getByRole('button', { name: /Submit Scores/i });
    await submitBtn.click();

    // Confirmation modal should appear
    await expect(
      page.locator('text=Confirm Evaluation Submission')
    ).toBeVisible();

    // Confirm submission
    const confirmBtn = page.getByRole('button', { name: /Confirm & Submit/i });
    await confirmBtn.click();

    // Verify locked state banner is shown
    await expect(page.locator('text=Evaluation Locked')).toBeVisible();
    await expect(
      page.locator('text=All inputs are locked to preserve scoring integrity')
    ).toBeVisible();

    // All range inputs should be disabled
    const sliders = page.locator('input[type="range"]');
    const count = await sliders.count();
    for (let i = 0; i < count; i++) {
      await expect(sliders.nth(i)).toBeDisabled();
    }

    // Submit button should change to "Scores Submitted" and be disabled
    await expect(
      page.getByRole('button', { name: /Scores Submitted/i })
    ).toBeDisabled();
  });

  test('4. An unlocked submission becomes editable again', async ({
    page,
  }) => {
    await page.route('**/rest/v1/judge_assignments*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            team_id: MOCK_ASSIGNED_TEAM.id,
            teams: MOCK_ASSIGNED_TEAM,
          },
        ]),
      });
    });

    // Return status: 'draft' simulating admin unlocking the submission
    await page.route('**/rest/v1/submissions*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'draft', submitted_at: null }),
      });
    });

    await page.route('**/rest/v1/scores*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { criterion_id: 'crit-1', value: 8, comment: 'Strong architecture' },
          { criterion_id: 'crit-2', value: 9, comment: 'Very intuitive UI' },
        ]),
      });
    });

    await page.goto(`/judge/team/${MOCK_ASSIGNED_TEAM.id}`);

    await expect(page.locator('text=Technical Feasibility')).toBeVisible();

    // The inputs should NOT be disabled
    const sliders = page.locator('input[type="range"]');
    await expect(sliders.first()).toBeEnabled();

    // Submit button should be enabled and allow submitting
    const submitBtn = page.getByRole('button', { name: /Submit Scores/i });
    await expect(submitBtn).toBeEnabled();
  });
});
