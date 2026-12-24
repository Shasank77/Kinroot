import { guessCountry, guessState } from '../setup';

describe('household setup guesses', () => {
  it('trusts the time zone before the phone region', () => {
    expect(guessCountry('Australia/Perth', 'en-US')).toBe('AU');
    expect(guessCountry('Asia/Kathmandu', 'en-US')).toBe('NP');
    expect(guessCountry('Europe/London', 'en-AU')).toBe('GB');
  });

  it('uses the region where countries share zones', () => {
    expect(guessCountry('America/New_York', 'en-US')).toBe('US');
    expect(guessCountry('America/Toronto', 'en-CA')).toBe('CA');
    expect(guessCountry('Pacific/Honolulu', 'en-US')).toBe('US');
  });

  it('offers somewhere else when it cannot tell', () => {
    expect(guessCountry('Europe/Paris', 'fr-FR')).toBe('other');
    expect(guessCountry('America/Sao_Paulo', 'pt-BR')).toBe('other');
  });

  it('picks the state from the zone', () => {
    expect(guessState('Australia/Melbourne')).toBe('VIC');
    expect(guessState('Australia/Sydney')).toBe('NSW');
  });
});
