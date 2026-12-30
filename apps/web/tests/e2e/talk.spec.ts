import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { codeOn, fakeSpeech, isFine, log, openHall, phone, speak } from './helpers.ts';

test('a talk from the first word to the end', async ({ page, browser }) => {
  const code = await openHall(page);
  await expect(page.getByText('The hall is open. Nobody hears you yet.')).toBeVisible();
  await isFine(page);
  const [english, spanish] = [
    await phone(browser, code, 'English'),
    await phone(browser, code, 'Español Spanish'),
  ];
  await expect(page.getByText('2 people read along')).toBeVisible();
  // Nobody translates yet, so this phone shows the words of the speaker.
  await expect(spanish.getByText('Todavía nadie traduce a tu idioma.')).toBeVisible();
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await expect(page.getByText('Listening')).toBeVisible();
  await speak(page, 'Good evening everybody');
  await expect(log(spanish)).toHaveText(['Good evening everybody']);

  await page.getByRole('button', { name: 'Let the laptop do it' }).click();
  await expect(page.getByText('This laptop translates')).toBeVisible();
  await expect(spanish.getByText('Todavía nadie')).toBeHidden();
  await expect(log(spanish)).toHaveText(['es: Good evening everybody']);
  await page.waitForTimeout(2500);
  await speak(page, 'please drink enough water');
  await expect(log(english)).toHaveText(['Good evening everybody', 'please drink enough water']);
  await expect(log(spanish)).toHaveText([
    'es: Good evening everybody',
    'es: please drink enough water',
  ]);
  await isFine(spanish);
  await isFine(page);

  await page.getByRole('button', { name: 'End the talk' }).click();
  await page.getByRole('button', { name: 'Yes, end it' }).click();
  await expect(english.getByText('The talk is over.')).toBeVisible();
  const download = english.waitForEvent('download');
  await english.getByRole('button', { name: 'Keep the text' }).click();
  expect((await download).suggestedFilename()).toBe('Clean-water-en.txt');
  const video = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Subtitles for a video in Spanish' }).click();
  const file = await readFile(await (await video).path(), 'utf8');
  expect(file).toMatch(/^1\n00:00:0.*\nes: Good evening everybody\n/);
});

test('a phone that comes late sees what was said before', async ({ page, browser }) => {
  const code = await openHall(page);
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await speak(page, 'Good evening everybody');
  await expect(page.getByText('Good evening everybody')).toBeVisible();
  await page.waitForTimeout(3000);
  const late = await phone(browser, code, 'English');
  await expect(log(late)).toHaveText(['Good evening everybody']);
});

test('the laptop page is closed by mistake and opened again', async ({ page, browser }) => {
  const code = await openHall(page);
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await speak(page, 'the first half of the talk');
  const reader = await phone(browser, code, 'English');
  await expect(log(reader)).toHaveText(['the first half of the talk']);
  await page.waitForTimeout(3000);
  await page.reload();
  await expect(page.getByText('You were in the middle of Clean water')).toBeVisible();
  await page.getByRole('button', { name: 'Go on' }).click();
  expect(await codeOn(page)).toBe(code);
  await page.getByRole('button', { name: 'Listen again' }).click();
  await expect(page.getByText('Listening')).toBeVisible();
  await speak(page, 'and here is the second half');
  await expect(log(reader)).toHaveText([
    'the first half of the talk',
    'and here is the second half',
  ]);
});

test('names are put right', async ({ page }) => {
  await fakeSpeech(page);
  await page.goto('/#/stage');
  await page.getByText('Names that are often written wrong').click();
  await page.getByLabel(/What is heard/).fill('isra = Sara\nnothing');
  await page.getByRole('button', { name: 'Open the hall' }).click();
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await expect(page.getByText('Listening')).toBeVisible();
  await speak(page, 'my name is isra');
  await expect(page.getByText('my name is Sara')).toBeVisible();
});

test('the wall shows the code, then the words', async ({ page, context }) => {
  const code = await openHall(page);
  const wall = await context.newPage();
  await wall.goto(`/#/wall/${code}`);
  await expect(wall.getByRole('heading', { name: 'Clean water' })).toBeVisible();
  await expect(wall.getByRole('img', { name: 'Code to read along' })).toBeVisible();
  await isFine(wall);
  // A wall is not a reader.
  await expect(page.getByText('0 people read along')).toBeVisible();
  await page.bringToFront();
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await speak(page, 'Good evening everybody');
  await expect(wall.getByRole('log')).toHaveText('Good evening everybody');
  await isFine(wall);
});

test('a stream ends after some seconds, and nobody notices', async ({ page, browser }) => {
  test.skip(test.info().project.name === 'phone', 'the same on both');
  const code = await openHall(page);
  const reader = await phone(browser, code, 'English');
  await page.getByRole('button', { name: 'Start to listen' }).click();
  await speak(page, 'before the break');
  // The server of the tests ends each stream within 20 seconds.
  await reader.waitForTimeout(24_000);
  await speak(page, 'after the break');
  await expect(log(reader)).toHaveText(['before the break', 'after the break']);
  await expect(reader.getByText('No connection')).toBeHidden();
});
