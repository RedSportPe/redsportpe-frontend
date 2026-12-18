import { COMPANY, EXCHANGE_POLICY_LINE } from './company-info';

describe('pie de la boleta', () => {
  it('points to the real site, not the old redsport.pe/cambios', () => {
    expect(COMPANY.web).toBe('redsportperu.store');
    expect(EXCHANGE_POLICY_LINE).toContain('redsportperu.store');
    expect(EXCHANGE_POLICY_LINE).not.toContain('redsport.pe/');
  });
});
