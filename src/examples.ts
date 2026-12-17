// Public ZIP-321 testnet addresses. The trusted request is independent of
// the candidate, even in fixtures with the same grand total.
const shop =
  'ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez';
const second = 'tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU';
const invoice = `zcash:${shop}?amount=0.05&memo=SU5WLTA0Mg`;

export const examples = {
  match: {
    request: `zcash:?address=${shop}&memo=SU5WLTA0Mg&amount=0.05000000`,
    invoice,
  },
  split: {
    request: `zcash:${shop}?amount=0.04&memo=SU5WLTA0Mg&address.1=${second}&amount.1=0.01`,
    invoice,
  },
  amount: {
    request: `zcash:${shop}?amount=0.5&memo=SU5WLTA0Mg`,
    invoice,
  },
} as const;

export type Example = keyof typeof examples;
