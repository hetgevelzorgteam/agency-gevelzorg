import { isBotIdActive } from './config';

type BrowserDecision = {
  isHuman?: boolean;
  isBot?: boolean;
  isVerifiedBot?: boolean;
  bypassed?: boolean;
};
export function acceptBrowserDecision(result: BrowserDecision) {
  return (
    result.isHuman === true &&
    result.isBot === false &&
    result.isVerifiedBot === false &&
    result.bypassed === false
  );
}
export async function verifyPublicBrowser(verify?: () => Promise<BrowserDecision>) {
  if (!isBotIdActive()) return false;
  try {
    const decision = verify
      ? await verify()
      : await (
          await import('botid/server')
        ).checkBotId({
          advancedOptions: { checkLevel: 'basic' },
        });
    return acceptBrowserDecision(decision);
  } catch {
    return false;
  }
}
