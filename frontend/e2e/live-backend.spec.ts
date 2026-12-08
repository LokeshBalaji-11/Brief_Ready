import { expect, test } from '@playwright/test';

test('live backend via vite preview proxy works end-to-end in No-AI mode (no HTTP_404)', async ({
  page,
}) => {
  await page.goto('/workspace');

  await page.getByRole('radio', { name: /No-AI mode/i }).click();

  const text =
    'Need a modern portfolio + booking site quickly, maybe Stripe for payments? Budget around $500 or maybe $5000 if scope grows. Contact me at test@example.com.';
  await page.getByRole('textbox', { name: 'Original Text' }).fill(text);
  await page.getByRole('button', { name: 'Analyze' }).click();

  await expect(page.getByTestId('verbatim-source-text')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/HTTP_404/i)).toHaveCount(0);

  // Verify Vague terms detected by real backend
  await page.getByRole('tab', { name: /Vague terms/i }).click();
  await expect(page.getByText(/“modern”/i)).toBeVisible();
  await expect(page.getByText(/“quickly”/i)).toBeVisible();

  // Verify Contradictions detected by real backend
  await page.getByRole('tab', { name: /Contradictions/i }).click();
  await expect(page.getByText(/\$500/i).first()).toBeVisible();

  // Verify Risk tab works against real backend
  await page.getByRole('tab', { name: /Risk/i }).click();
  await page.getByRole('button', { name: /Run risk check/i }).click();
  await expect(page.getByText(/This scores the request, not the person\./i)).toBeVisible();
  await expect(page.getByText(/Risk dimensions/i)).toBeVisible({ timeout: 15000 });

  // Verify AI-gated Feasibility returns structured LLM_UNAVAILABLE (503) instead of HTTP_500 when no valid API key is present
  await page.getByRole('radio', { name: /Mask personal details before AI/i }).click();
  await page.getByRole('tab', { name: /Feasibility/i }).click();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText(/LLM_UNAVAILABLE/i)).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/HTTP_500/i)).toHaveCount(0);
});
