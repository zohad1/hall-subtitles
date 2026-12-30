import AxeBuilder from '@axe-core/playwright';
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    /** Lets the fake speech recognition say something. */
    hear(text: string): boolean;
  }
}

/** Speech recognition, microphone and translator are not the same on every computer. */
export async function fakeSpeech(target: Page | BrowserContext) {
  await target.addInitScript(() => {
    const active = new Set<Fake>();
    class Fake extends EventTarget {
      text = '';
      start() {
        active.add(this);
        setTimeout(() => this.dispatchEvent(new Event('start')));
      }
      stop() {
        if (active.delete(this)) setTimeout(() => this.dispatchEvent(new Event('end')), 20);
      }
      abort() {
        this.stop();
      }
      say(text: string) {
        this.text = `${this.text} ${text}`.trim();
        const event = Object.assign(new Event('result'), {
          results: [[{ transcript: this.text }]],
        });
        this.dispatchEvent(event);
      }
    }
    window.hear = (text) => {
      if (!active.size) return false;
      for (const one of active) one.say(text);
      return true;
    };
    const translator = {
      availability: async () => 'downloadable',
      create: async ({ targetLanguage }: { targetLanguage: string }) => ({
        translate: async (text: string) => (text ? `${targetLanguage}: ${text}` : ''),
        destroy() {},
      }),
    };
    Object.assign(window, {
      SpeechRecognition: Fake,
      webkitSpeechRecognition: Fake,
      Translator: translator,
    });
    navigator.mediaDevices.getUserMedia = async () =>
      new AudioContext().createMediaStreamDestination().stream;
  });
}

/** Opens a hall and returns its code. */
export async function openHall(page: Page, title = 'Clean water') {
  await fakeSpeech(page);
  await page.goto('/#/stage');
  await page.getByLabel('What is it about?').fill(title);
  await page.getByLabel('Which language does the speaker speak?').selectOption('en');
  await page.getByRole('button', { name: 'Open the hall' }).click();
  return codeOn(page);
}

export async function codeOn(page: Page) {
  const wall = page.getByRole('link', { name: 'Show on the wall' });
  return ((await wall.getAttribute('href')) ?? '').split('/').at(-1) as string;
}

export async function speak(page: Page, text: string) {
  await expect.poll(() => page.evaluate((words) => window.hear(words), text)).toBe(true);
}

/** Another person with their own phone. */
export async function phone(browser: Browser, code: string, language: string) {
  const context = await browser.newContext({ reducedMotion: 'reduce', locale: 'en-US' });
  const page = await context.newPage();
  await page.goto(`/#/h/${code}`);
  await page.getByRole('button', { name: language, exact: true }).click();
  return page;
}

export const log = (page: Page) => page.getByRole('log').locator('p');

export async function isFine(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
  const tooWide = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;
  expect(await page.evaluate(tooWide)).toBeLessThanOrEqual(0);
}
