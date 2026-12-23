import { COUNTRIES, CURRENCIES, DEFAULT_MONEY_SETTINGS, parseMoneySettings, resolveMoney } from '../moneySettings';

describe('money settings', () => {
  it('starts from the household country and its currency', () => {
    expect(resolveMoney(DEFAULT_MONEY_SETTINGS, 'AU')).toEqual({ country: 'AU', currency: 'AUD' });
    expect(resolveMoney(DEFAULT_MONEY_SETTINGS, 'US')).toEqual({ country: 'US', currency: 'USD' });
  });

  it('keeps a chosen currency over the country one', () => {
    expect(resolveMoney({ ...DEFAULT_MONEY_SETTINGS, country: 'NP', currency: 'USD' })).toEqual({ country: 'NP', currency: 'USD' });
  });

  it('offers a currency for every country', () => {
    for (const c of COUNTRIES) expect(CURRENCIES).toContain(c.currency);
  });

  it('ignores anything unexpected in saved settings', () => {
    expect(parseMoneySettings(null)).toEqual(DEFAULT_MONEY_SETTINGS);
    expect(parseMoneySettings('nope')).toEqual(DEFAULT_MONEY_SETTINGS);
    expect(parseMoneySettings('{"country":"XX","currency":"XYZ","otherPay":-5,"filing":"x"}')).toEqual(DEFAULT_MONEY_SETTINGS);
    expect(parseMoneySettings('{"country":"US","filing":"head","deductions":500}')).toMatchObject({ country: 'US', filing: 'head', deductions: 500 });
  });
});
