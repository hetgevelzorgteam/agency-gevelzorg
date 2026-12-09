import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proOrigin } from '../src/lib/pro-origin';
const req = (origin?: string) =>
  new Request('https://www.gevelzorg.be/api/pro-aanvraag', origin ? { headers: { origin } } : {});
test('pro-site herkomsten worden aanvaard', () => {
  assert.equal(proOrigin(req('https://www.gevelzorg-b2b.com')), 'https://www.gevelzorg-b2b.com');
  assert.equal(proOrigin(req('https://gevelzorg-b2b.com')), 'https://gevelzorg-b2b.com');
  assert.equal(
    proOrigin(req('https://gevelzorg-b2b-git-main-het-gevelzorg-team.vercel.app')),
    'https://gevelzorg-b2b-git-main-het-gevelzorg-team.vercel.app',
  );
});
test('andere herkomsten worden geweigerd', () => {
  for (const o of [
    undefined,
    'https://www.gevelzorg.be',
    'https://evil.example',
    'https://www.gevelzorg-b2b.com.evil.example',
    'http://www.gevelzorg-b2b.com',
    'https://gevelzorg-b2b-git-x-het-gevelzorg-team.vercel.app.evil.example',
    'https://gevelzorg-b2b-git-x-ander-team.vercel.app',
  ])
    assert.equal(proOrigin(req(o)), '');
});
