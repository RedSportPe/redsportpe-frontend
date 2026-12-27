import {
  complaintFormErrors,
  dueLabel,
  emptyComplaintForm,
  formatDueDate,
  toComplaintRequest,
  withAccountEmail,
} from './complaint.model';

const filled = () => ({
  ...emptyComplaintForm(),
  fullName: 'Ana Pérez',
  documentNumber: '12345678',
  address: 'Av. Grau 555',
  phone: '986 537 105',
  email: 'ana@correo.pe',
  itemDescription: 'Casaca RS talla M',
  detail: 'Llegó con el cierre roto.',
  request: 'Cambio por otra igual.',
  accepted: true,
});

describe('Hoja del Libro de Reclamaciones', () => {
  it('una hoja completa no tiene errores', () => {
    expect(complaintFormErrors(filled())).toEqual({});
  });

  it('marca lo que falta, con las mismas reglas que el API', () => {
    const errors = complaintFormErrors({ ...emptyComplaintForm(), isMinor: true, amount: 'abc' });
    expect(errors.fullName).toBe('Escribe tu nombre completo');
    expect(errors.documentNumber).toBe('El DNI tiene 8 dígitos');
    expect(errors.guardianName).toBeDefined();
    expect(errors.amount).toBeDefined();
    expect(errors.detail).toBe('Cuéntanos un poco más sobre lo que pasó');
    expect(errors.accepted).toBe('Confirma que los datos son correctos');
  });

  it('manda null en lo opcional vacío y el monto como número', () => {
    expect(toComplaintRequest(filled())).toMatchObject({ guardianName: null, orderCode: null, amount: null });
    expect(toComplaintRequest({ ...filled(), amount: '89.90', orderCode: ' RS-1 ' })).toMatchObject({
      amount: 89.9,
      orderCode: 'RS-1',
    });
  });

  it('dice el plazo en palabras', () => {
    expect(dueLabel(0)).toBe('Vence hoy');
    expect(dueLabel(1)).toBe('Falta 1 día hábil');
    expect(dueLabel(5)).toBe('Faltan 5 días hábiles');
    expect(dueLabel(-2)).toBe('Venció hace 2 días hábiles');
    expect(formatDueDate('2027-01-15')).toBe('15/01/2027');
  });

  it('con sesión pone el correo de la cuenta solo si el campo está vacío', () => {
    expect(withAccountEmail(emptyComplaintForm(), 'ana@correo.pe').email).toBe('ana@correo.pe');
    expect(withAccountEmail({ ...emptyComplaintForm(), email: 'otro@correo.pe' }, 'ana@correo.pe').email).toBe(
      'otro@correo.pe',
    );
    expect(withAccountEmail(emptyComplaintForm(), null).email).toBe('');
  });
});
