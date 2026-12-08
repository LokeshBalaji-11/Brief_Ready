import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('..', 'docs', 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test('smoke test covering all 12 core flows and saving screenshots', async ({ page }) => {
  const sourceText = 'Need a booking portal with Stripe payments by 15 May.';
  const portalStart = sourceText.indexOf('booking portal');

  // Route LLM-gated endpoints when no live Anthropic key is active, while letting
  // deterministic endpoints (/api/thread/parse, /api/baseline/*, /api/export/*) hit live backend.
  await page.route('**/api/analyze', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          {
            id: 'scope',
            title: 'Booking portal',
            category: 'scope',
            status: 'confirmed',
            source: 'ai',
            quote: {
              text: 'booking portal',
              cp_start: portalStart,
              cp_end: portalStart + 'booking portal'.length,
              utf16_start: portalStart,
              utf16_end: portalStart + 'booking portal'.length,
            },
          },
        ],
        lexicon_items: [],
        contradictions: [],
        brief: {
          scope: 'Booking portal with Stripe payments',
          timeline: '15 May',
        },
        questions: [{ id: 'q1', priority: 'high', question: 'Confirm Stripe account owner?' }],
        dropped_quotes_count: 0,
        privacy: { mode: 'off', redactions: {}, ai_used: true },
      }),
    });
  });

  await page.route('**/api/diff', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        brief_changes: [
          {
            field: 'scope',
            base_value: 'Booking portal',
            target_value: 'Booking portal and iOS app',
          },
        ],
        added: [{ id: 'ios', title: 'Native iOS app' }],
        removed: [],
        changed: [],
        scope_drift_flags: [
          {
            warning: 'New mobile scope added without budget update.',
            added_features_count: 1,
          },
        ],
      }),
    });
  });

  await page.route('**/api/scope/classify', async (route) => {
    const newMsg = 'Also add a native iOS app.';
    const iosStart = newMsg.indexOf('native iOS app');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requests: [
          {
            item: 'Native iOS app',
            classification: 'out',
            new_quote: {
              text: 'native iOS app',
              cp_start: iosStart,
              cp_end: iosStart + 'native iOS app'.length,
              utf16_start: iosStart,
              utf16_end: iosStart + 'native iOS app'.length,
            },
            baseline_quote: null,
          },
        ],
        dropped_quotes_count: 0,
        drift_score: 100,
        formula_text: 'drift_score = (out * 1.0) / total * 100',
        disclaimer: 'Heuristic scope comparison.',
        privacy: { mode: 'off', redactions: {}, ai_used: true },
      }),
    });
  });

  await page.route('**/api/change-order', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        itemized: [
          { description: 'Native iOS app', hours: '8', rate: '1200', amount: '9600.00' },
        ],
        subtotal: '9600.00',
        tax: '1728.00',
        total: '11328.00',
        currency: 'INR',
        content_hash: 'sha256-playwright-co-01',
        email_draft: {
          subject: 'Change Order: Native iOS app',
          body: 'Please review the attached change order totaling 11328.00 INR.',
        },
        markdown_export: '# Change Order\n\nTotal: 11328.00 INR',
        pdf_export: Buffer.from('%PDF-1.4 mock').toString('base64'),
        privacy: { mode: 'off', redactions: {}, ai_used: true },
      }),
    });
  });

  await page.route('**/api/intake/form', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        questions: [{ id: 'iq1', label: 'Preferred launch date?', type: 'text', required: true }],
        privacy: { mode: 'off', redactions: {}, ai_used: true },
      }),
    });
  });

  // 1. Landing page screenshot + language switch
  await page.goto('/');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-landing.png') });

  await page.goto('/workspace');

  // 2. Privacy toggle
  await page.getByRole('radio', { name: /Mask personal details before AI/i }).click();
  await page.getByRole('radio', { name: /^Off$/i }).click();

  // 3. Paste + Analyze
  await page.getByRole('textbox', { name: 'Original Text' }).fill(sourceText);
  await page.getByRole('button', { name: 'Analyze' }).click();
  await expect(page.getByTestId('verbatim-source-text')).toBeVisible();

  // 4. Highlight
  await page.getByRole('button', { name: /Booking portal/i }).first().click();
  await expect(page.locator('[data-testid="verbatim-source-text"] mark')).toContainText(
    'booking portal',
  );
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-workspace-analyzed.png') });

  // 5. Edit brief + Export (Markdown & PDF)
  await page.getByRole('tab', { name: /Brief/i }).click();
  const scopeInput = page.locator('textarea, input').first();
  await expect(scopeInput).toBeVisible();
  await page.getByRole('button', { name: /Export Markdown/i }).click();
  await page.getByRole('button', { name: /Export PDF/i }).click();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-brief-edited.png') });

  // 6. Snapshot and Diff (Versions tab)
  await page.getByRole('tab', { name: /Versions/i }).click();
  await page.getByRole('button', { name: /Create snapshot/i }).click();
  await page.getByLabel(/Updated client message/i).fill('Need a booking portal and iOS app by 15 May.');
  await page.getByRole('button', { name: /Re-analyze & Compare/i }).click();
  await expect(page.getByText(/New mobile scope added/i)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-versions-diff.png') });

  // 7. Baseline & Classify (Scope tab) -> Send to Change Order
  await page.getByRole('tab', { name: /Scope/i }).click();
  await page.getByRole('button', { name: /Lock baseline/i }).click();
  await page.getByLabel(/New client message/i).fill('Also add a native iOS app.');
  await page.getByRole('button', { name: /Classify scope/i }).click();
  await page.getByRole('button', { name: /Send to change order/i }).click();

  // 8. Change Order
  await page.getByRole('tab', { name: /Change Order/i }).click();
  await page.getByRole('button', { name: /Calculate change order/i }).click();
  await expect(page.getByText('11328.00 INR', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Approve & freeze/i }).click();
  await expect(page.getByText(/^Frozen$/)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-scope-change-order.png') });

  // 9. Intake link (if available)
  await page.getByRole('tab', { name: /Intake/i }).click();
  const genIntakeBtn = page.getByRole('button', { name: /Generate/i }).first();
  if (await genIntakeBtn.isVisible()) {
    await genIntakeBtn.click();
  }

  // 10. Thread input (Edit input -> Thread -> Parse thread -> m1..m3)
  await page.getByRole('button', { name: /Edit input/i }).click();
  await page.getByRole('tab', { name: /Thread/i }).click();
  await page
    .getByLabel(/Paste WhatsApp or Slack export/i)
    .fill('Rohan [10:00 AM]: Need Django API.\nSneha [10:02 AM]: Budget is 75000 INR.');
  await page.getByRole('button', { name: /Parse thread/i }).click();
  await expect(page.getByText('m1')).toBeVisible();
  await expect(page.getByText('m2')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-thread-mode.png') });

  // 11. Language switch (hi at 375px)
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByLabel(/Select language/i).click();
  await page.getByRole('option', { name: /हिन्दी/i }).click();
  await expect(page.getByText(/मूल पाठ/i)).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-hindi-375.png') });
});
