/** Public contact data of RedSport, shown on the landing page (/lp).
 *  Taken from the first landing (GitHub Pages, redsportpe.github.io). */
export const STORE_CONTACT = {
  /** WhatsApp number with the country code, digits only (wa.me format) */
  whatsappNumber: '51986537105',
  /** How the number is written for people */
  whatsappDisplay: '986 537 105',
  tiktokHandle: '@redsport_lima',
  tiktokUrl: 'https://www.tiktok.com/@redsport_lima',
  facebookName: 'SweatCode',
  facebookUrl: 'https://www.facebook.com/sweatcode.pe',
} as const;

/** The physical stand in Fronteras Unidas de Grau */
export const STORE_STAND = {
  mall: 'C.C. Fronteras Unidas de Grau',
  stand: 'Stand 10288 · Fila C1',
  addressLines: ['Av. Miguel Grau 555 / Jr. Montevideo 766', 'Lima, Perú'],
  entranceNote: 'Puedes entrar por ambos lados: por Av. Miguel Grau 555 o por Jr. Montevideo 766.',
  hours: 'Abierto todos los días · 8:00 am – 8:00 pm',
  latitude: -12.05854,
  longitude: -77.02784,
} as const;

/** First message the customer sends from the landing's WhatsApp button */
export const LANDING_WHATSAPP_TEXT = 'Hola RedSport, vi su página y quiero más información 🙌';

/** wa.me link that opens a chat with the store, with the message already written */
export function whatsappLink(number: string, text: string): string {
  const digits = number.replace(/\D/g, '');
  const message = text.trim();
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
}

/** Google Maps address that opens the exact point (GPS) */
export function mapsPointLink(latitude: number, longitude: number): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}
