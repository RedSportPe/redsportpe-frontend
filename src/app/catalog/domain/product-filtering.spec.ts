import { genderFromQuery } from './product-filtering';

describe('genderFromQuery', () => {
  it('accepts the gender codes used by the home tiles', () => {
    expect(genderFromQuery('H')).toBe('H');
    expect(genderFromQuery('m')).toBe('M');
    expect(genderFromQuery('NO')).toBe('NO');
    expect(genderFromQuery('NA')).toBe('NA');
  });

  it('ignores missing or unknown values', () => {
    expect(genderFromQuery(null)).toBeNull();
    expect(genderFromQuery('')).toBeNull();
    expect(genderFromQuery('all')).toBeNull();
    expect(genderFromQuery('X')).toBeNull();
  });
});
