import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { acceptBrowserDecision, verifyPublicBrowser } from '../src/lib/bot-protection';

const originalEnv = { ...process.env };
afterEach(() => {
  process.env = { ...originalEnv };
});
const human = { isHuman: true, isBot: false, isVerifiedBot: false, bypassed: false };

test('publieke formuliercontrole accepteert geen bots, omzeiling of onvolledig resultaat', () => {
  assert.equal(acceptBrowserDecision(human), true);
  for (const decision of [
    {},
    { ...human, isHuman: false },
    { ...human, isBot: true },
    { ...human, isVerifiedBot: true },
    { ...human, bypassed: true },
  ])
    assert.equal(acceptBrowserDecision(decision), false);
});

test('BotID is buiten expliciete productie niet als geslaagde browsercontrole bruikbaar', async () => {
  Object.assign(process.env, {
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    ENQUIRY_MODE: 'production',
    BOT_PROTECTION: 'botid-basic',
    NEXT_PUBLIC_BOT_PROTECTION: 'botid-basic',
  });
  let called = false;
  assert.equal(
    await verifyPublicBrowser(async () => {
      called = true;
      return human;
    }),
    false,
  );
  assert.equal(called, false);
});

test('providerfouten en verschillende client/server keuzes geven nooit een geslaagde controle', async () => {
  Object.assign(process.env, {
    VERCEL: '1',
    VERCEL_ENV: 'production',
    ENQUIRY_MODE: 'production',
    BOT_PROTECTION: 'botid-basic',
    NEXT_PUBLIC_BOT_PROTECTION: 'botid-basic',
  });
  assert.equal(await verifyPublicBrowser(async () => human), true);
  assert.equal(
    await verifyPublicBrowser(async () => {
      throw new Error('unavailable');
    }),
    false,
  );
  process.env.NEXT_PUBLIC_BOT_PROTECTION = 'turnstile';
  assert.equal(await verifyPublicBrowser(async () => human), false);
});
