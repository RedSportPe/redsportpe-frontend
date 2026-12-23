import { countByStatus, incidentCategoryLabel, incidentMessageError } from './incident.model';

describe('Reportar incidente', () => {
  it('pide un mensaje con algo de detalle', () => {
    expect(incidentMessageError(' hola ')).toContain('Cuéntanos un poco más');
    expect(incidentMessageError('No llegó mi pedido')).toBeNull();
    expect(incidentMessageError('a'.repeat(1001))).toBe('Máximo 1000 caracteres.');
  });

  it('nombra la categoría y cuenta por estado', () => {
    expect(incidentCategoryLabel('entrega')).toBe('Entrega');
    expect(countByStatus([{ status: 'OPEN' }, { status: 'OPEN' }, { status: 'RESOLVED' }])).toEqual({
      OPEN: 2,
      NEEDS_INFO: 0,
      RESOLVED: 1,
    });
  });
});
