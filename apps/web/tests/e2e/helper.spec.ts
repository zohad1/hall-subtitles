import { expect, test } from '@playwright/test';
import { fakeSpeech, isFine, log, openHall, phone, speak } from './helpers.ts';

test('a helper speaks Urdu into their own phone', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const code = await openHall(page);
  const reader = await phone(browser, code, 'اردو Urdu');
  await expect(reader.getByText('ابھی کوئی آپ کی زبان میں ترجمہ نہیں کر رہا۔')).toBeVisible();
  await expect(page.getByText('Nobody translates')).toBeVisible();
  await page.getByRole('button', { name: 'Ask a helper' }).click();
  await isFine(page);
  await page.getByRole('button', { name: 'Copy the link' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.getByRole('button', { name: 'Done' }).click();

  const own = await browser.newContext({ reducedMotion: 'reduce' });
  const helper = await own.newPage();
  await fakeSpeech(helper);
  await helper.goto(link);
  await expect(helper.getByRole('heading', { name: 'You help in Urdu' })).toBeVisible();
  await isFine(helper);
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await speak(page, 'Good evening everybody');
  await expect(helper.getByText('Good evening everybody')).toBeVisible();

  await helper.getByRole('textbox').fill('سب کو شام بخیر');
  await helper.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('A helper translates')).toBeVisible();
  await expect(log(reader)).toHaveText(['سب کو شام بخیر']);
  await helper.getByRole('button', { name: 'Start to speak' }).click();
  await speak(helper, 'پانی زیادہ پیا کریں');
  await expect(log(reader)).toHaveText(['سب کو شام بخیر', 'پانی زیادہ پیا کریں']);
  await isFine(helper);
  await isFine(reader);

  await page.getByRole('button', { name: 'Helper', exact: true }).click();
  await page.getByRole('button', { name: 'Take the link back' }).click();
  await expect(helper.getByText('The speaker has taken this link back.')).toBeVisible();
  await expect(reader.getByText('پانی زیادہ پیا کریں')).toBeHidden();
});
