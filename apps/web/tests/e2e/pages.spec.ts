import { expect, test } from '@playwright/test';
import { fakeSpeech, isFine, openHall, phone, speak } from './helpers.ts';

test('start page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('One speaks. Everybody reads.');
  await isFine(page);
  await page.getByLabel(/Are you in the hall/).fill('abc');
  await page.getByRole('button', { name: 'Read along' }).click();
  await expect(page.getByRole('alert')).toHaveText(/This code is not complete/);
  await page.getByLabel(/Are you in the hall/).fill('ABCD efgh jkmn pqrs');
  await page.getByRole('button', { name: 'Read along' }).click();
  await expect(page).toHaveURL(/#\/h\/abcdefghjkmnpqrs$/);
  await expect(page.getByRole('heading', { name: 'Your language' })).toBeVisible();
  await isFine(page);
});

test('a phone remembers language, size and brightness', async ({ page, browser }) => {
  const code = await openHall(page);
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await speak(page, 'Good evening everybody');
  const reader = await phone(browser, code, 'English');
  const line = reader.getByText('Good evening everybody');
  await expect(line).toBeVisible();
  const size = () => line.evaluate((one) => Number.parseFloat(getComputedStyle(one).fontSize));
  const before = await size();
  await reader.getByRole('button', { name: 'Larger' }).click();
  await reader.getByRole('button', { name: 'Larger' }).click();
  expect(await size()).toBeGreaterThan(before * 1.5);
  await reader.getByRole('button', { name: 'Bright page' }).click();
  await isFine(reader);
  await page.waitForTimeout(3000);
  await reader.reload();
  await expect(line).toBeVisible();
  expect(await size()).toBeGreaterThan(before * 1.5);
  await expect(reader.getByRole('button', { name: 'Bright page' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a browser that cannot listen says so', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined });
  });
  await page.goto('/#/stage');
  await expect(page.getByRole('alert')).toHaveText(/Open this page in Chrome/);
  await isFine(page);
});

test('a microphone that is not allowed', async ({ page }) => {
  test.skip(test.info().project.name === 'phone', 'phones ask in another way');
  await fakeSpeech(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no'));
  });
  await page.goto('/#/stage');
  await page.getByRole('button', { name: 'Open the hall' }).click();
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await expect(page.getByRole('alert')).toHaveText(/The microphone does not work/);
  await expect(page.getByRole('button', { name: 'Start to listen' })).toBeVisible();
});

test('the server is gone for a moment', async ({ page, browser }) => {
  const code = await openHall(page);
  const reader = await phone(browser, code, 'English');
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await page.route('**/notes', (route) => route.abort());
  await speak(page, 'nobody can read this yet');
  await expect(page.getByRole('alert')).toHaveText(/The phones get nothing at the moment/);
  await page.unroute('**/notes');
  await expect(reader.getByText('nobody can read this yet')).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});
