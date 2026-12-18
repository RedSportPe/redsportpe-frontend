import { Variant } from './product.model';
import {
  categoryForGarmentType,
  cellKey,
  gridVariants,
  isGridValid,
  sizeChoices,
  stockRows,
} from './stock-grid';

describe('stock grid (admin product form)', () => {
  it('offers letter sizes to adults and even numbers to kids', () => {
    expect(sizeChoices(['U'])).toEqual(['S', 'M', 'L', 'XL', 'XXL']);
    expect(sizeChoices(['NO'])).toEqual(['4', '6', '8', '10', '12', '14', '16']);
    expect(sizeChoices([])).toEqual([]);
  });

  it('builds one row per gender and size that gender wears', () => {
    expect(stockRows(['NO', 'H'], ['M', '8'])).toEqual([
      { gender: 'H', size: 'M' },
      { gender: 'NO', size: '8' },
    ]);
  });

  it('turns every cell into a SKU and keeps existing variants untouched', () => {
    const existing: Variant[] = [
      { sku: 'RS-CJNOVA-U-M-VIN-T1', gender: 'U', size: 'M', color: 'VIN', totalStock: 7 },
    ];
    const variants = gridVariants({
      brand: 'RS',
      productCode: 'CJNOVA',
      storeCode: 'T1',
      rows: [{ gender: 'U', size: 'M' }, { gender: 'U', size: 'L' }],
      colors: ['VIN'],
      stock: { [cellKey('U', 'L', 'VIN')]: 4, [cellKey('U', 'M', 'VIN')]: 99 },
      existing,
    });
    expect(variants).toEqual([
      existing[0],
      { sku: 'RS-CJNOVA-U-L-VIN-T1', gender: 'U', size: 'L', color: 'VIN', totalStock: 4 },
    ]);
    expect(isGridValid(variants)).toBe(true);
    expect(isGridValid([])).toBe(false);
  });

  it('names the store category after the garment type', () => {
    expect(categoryForGarmentType('Polo')).toBe('Polos');
    expect(categoryForGarmentType('Pantalón')).toBe('Pantalones');
    expect(categoryForGarmentType('Short')).toBe('Shorts');
    expect(categoryForGarmentType('Casaca')).toBe('Casacas');
  });
});
