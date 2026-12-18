import { DeliveryInfo } from '../../identity/domain/delivery-info.model';
import { AgencyLookup } from '../../identity/domain/peru-location.model';
import {
  CheckoutDraft,
  EMPTY_DRAFT,
  draftFromSaved,
  firstOpenStep,
  isCheckoutStep,
  nextStep,
  previousStep,
  profileSaveMode,
  stepProblems,
} from './checkout-steps';

const saved: DeliveryInfo = {
  method: 'shalom',
  phone: '987654321',
  dni: '12345678',
  ubigeo: '150122',
  department: 'Lima',
  province: 'Lima',
  district: 'Miraflores',
  address: null,
  reference: null,
  agencyId: 'SH-01',
  agency: 'Shalom Miraflores · Av. Larco 1',
  complete: true,
};

const ready: CheckoutDraft = {
  fullName: 'Ana Pérez',
  phone: '987654321',
  dni: '12345678',
  ubigeo: '150122',
  address: 'Av. Larco 123',
  reference: '',
  method: 'motorizado',
  agencyId: null,
};

const covered: AgencyLookup = { matchedBy: 'district', agencies: [], motorizadoCovers: true };

describe('checkout-steps', () => {
  it('knows its four steps in order', () => {
    expect(isCheckoutStep('datos')).toBe(true);
    expect(isCheckoutStep('carrito')).toBe(false);
    expect(nextStep('datos')).toBe('direccion');
    expect(nextStep('pago')).toBeNull();
    expect(previousStep('envio')).toBe('direccion');
    expect(previousStep('datos')).toBeNull();
  });

  it('step 1 asks for name, a 9-digit cell starting with 9 and an 8-digit DNI', () => {
    expect(stepProblems('datos', EMPTY_DRAFT, null)).toEqual([
      'Nombre de quien recibe',
      'Celular de 9 dígitos que empiece con 9',
      'DNI de 8 dígitos',
    ]);
    expect(stepProblems('datos', ready, null)).toEqual([]);
  });

  it('step 2 needs the district; the street is optional until motorizado is chosen', () => {
    expect(stepProblems('direccion', { ...ready, ubigeo: '' }, null)).toEqual([
      'Departamento, provincia y distrito',
    ]);
    expect(stepProblems('direccion', { ...ready, address: '' }, null)).toEqual([]);
  });

  it('step 3: motorizado needs coverage and a street, Shalom needs an agency', () => {
    expect(stepProblems('envio', { ...ready, method: null }, covered)).toEqual(['Modo de envío']);
    expect(stepProblems('envio', ready, covered)).toEqual([]);
    expect(stepProblems('envio', { ...ready, address: '' }, covered).length).toBe(1);
    expect(stepProblems('envio', ready, { ...covered, motorizadoCovers: false }).length).toBe(1);
    expect(stepProblems('envio', { ...ready, method: 'shalom' }, covered)).toEqual([
      'Agencia Shalom',
    ]);
  });

  it('sends a skipped step back to the first one still open', () => {
    expect(firstOpenStep('pago', EMPTY_DRAFT, null)).toBe('datos');
    expect(firstOpenStep('pago', { ...ready, ubigeo: '' }, null)).toBe('direccion');
    expect(firstOpenStep('pago', ready, covered)).toBe('pago');
    expect(firstOpenStep('datos', EMPTY_DRAFT, null)).toBe('datos');
  });

  it('autofill copies the saved data and the account name', () => {
    const draft = draftFromSaved(saved, 'Ana Pérez');
    expect(draft.fullName).toBe('Ana Pérez');
    expect(draft.agencyId).toBe('SH-01');
    expect(draft.address).toBe('');
  });

  it('saves to Mi cuenta by itself only when there was nothing complete there', () => {
    expect(profileSaveMode(ready, undefined)).toBe('auto');
    expect(profileSaveMode(ready, { ...saved, complete: false })).toBe('auto');
    expect(profileSaveMode(draftFromSaved(saved, 'Otro nombre'), saved)).toBe('none');
    expect(profileSaveMode(ready, saved)).toBe('ask');
  });
});
