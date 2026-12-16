import { describe, expect, it } from 'vitest';
import { autoAgency, deliveryFormProblems, NO_COVERAGE, DeliveryForm } from './delivery-form-rules';
import { AgencyLookup, ShalomAgency } from './peru-location.model';

const agency = (id: string): ShalomAgency => ({
  id,
  name: id,
  address: 'Av. 1',
  ubigeo: '150122',
  latitude: -12.1,
  longitude: -77,
  schedule: null,
  example: true,
});

const form = (over: Partial<DeliveryForm> = {}): DeliveryForm => ({
  method: 'motorizado',
  phone: '987 654 321',
  dni: '12345678',
  ubigeo: '150122',
  address: 'Av. Larco 123',
  reference: '',
  agencyId: null,
  ...over,
});

const lookup = (over: Partial<AgencyLookup> = {}): AgencyLookup => ({
  matchedBy: 'district',
  agencies: [],
  motorizadoCovers: true,
  ...over,
});

describe('Datos de entrega', () => {
  it('motorizado en Lima con dirección se puede guardar', () => {
    expect(deliveryFormProblems(form(), lookup())).toEqual([]);
  });

  it('pide celular de 9 dígitos y DNI de 8', () => {
    const problems = deliveryFormProblems(form({ phone: '12345', dni: '123' }), lookup());
    expect(problems).toContain('Celular de 9 dígitos que empiece con 9');
    expect(problems).toContain('DNI de 8 dígitos');
  });

  it('fuera de Lima el motorizado no tiene cobertura', () => {
    const problems = deliveryFormProblems(form({ ubigeo: '040101' }), lookup({ motorizadoCovers: false }));
    expect(problems).toContain(NO_COVERAGE);
  });

  it('Shalom necesita una agencia, no dirección', () => {
    expect(deliveryFormProblems(form({ method: 'shalom', address: '' }), lookup())).toEqual([
      'Agencia Shalom',
    ]);
    expect(deliveryFormProblems(form({ method: 'shalom', agencyId: 'a' }), lookup())).toEqual([]);
  });

  it('una sola agencia en el distrito se elige sola', () => {
    expect(autoAgency(lookup({ agencies: [agency('a')] }), null)).toBe('a');
  });

  it('con varias, se mantiene la elegida o ninguna', () => {
    const many = lookup({ agencies: [agency('a'), agency('b')] });
    expect(autoAgency(many, 'b')).toBe('b');
    expect(autoAgency(many, 'z')).toBeNull();
    expect(autoAgency(many, null)).toBeNull();
  });

  it('una agencia de la provincia (no del distrito) no se elige sola', () => {
    expect(autoAgency(lookup({ matchedBy: 'province', agencies: [agency('a')] }), null)).toBeNull();
  });
});
