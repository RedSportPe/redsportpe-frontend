import { mapsPointLink, STORE_CONTACT, whatsappLink } from './store-contact';

describe('store contact links', () => {
  it('opens WhatsApp with the message already written', () => {
    expect(whatsappLink('51 986-537-105', 'Hola RedSport, quiero info 🙌')).toBe(
      'https://wa.me/51986537105?text=Hola%20RedSport%2C%20quiero%20info%20%F0%9F%99%8C',
    );
  });

  it('opens a plain chat when there is no message', () => {
    expect(whatsappLink(STORE_CONTACT.whatsappNumber, '  ')).toBe('https://wa.me/51986537105');
  });

  it('points Google Maps to the stand coordinates', () => {
    expect(mapsPointLink(-12.05854, -77.02784)).toBe('https://www.google.com/maps?q=-12.05854,-77.02784');
  });
});
