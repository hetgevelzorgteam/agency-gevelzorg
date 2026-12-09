import { initBotId } from 'botid/client/core';

if (process.env.NEXT_PUBLIC_BOT_PROTECTION === 'botid-basic') {
  initBotId({
    protect: [
      {
        path: '/api/aanvraag',
        method: 'POST',
        advancedOptions: { checkLevel: 'basic' },
      },
      {
        path: '/api/aanvraag/token',
        method: 'GET',
        advancedOptions: { checkLevel: 'basic' },
      },
    ],
  });
}
