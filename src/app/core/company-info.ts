/** Legal identity printed on every boleta header (from SUNAT registry).
 *  The STORE brand is "RedSport" but the legal entity is REED SPORT. */
export const COMPANY = {
  nombreComercial: 'REED SPORT',
  razonSocial: 'IMPORTACION & EXPORTACION REED SPORT S.A.C.',
  ruc: '20607504912',
  /** The store's website, printed at the foot of every boleta */
  web: 'redsportperu.store',
} as const;

/** Foot line of the boleta. It points to the real site: there is no
 *  /cambios page yet, so it names the site and the tienda, not a dead link. */
export const EXCHANGE_POLICY_LINE = `Cambios y devoluciones: consulta en tienda o en ${COMPANY.web}`;
