// Money is always integer centavos. Never use `number` for money.
export type Centavos = number & { readonly __brand: 'Centavos' };
export const toCentavos = (n: number): Centavos => {
  if (!Number.isInteger(n)) throw new Error(`Centavos must be integer, got ${n}`);
  return n as Centavos;
};
export const pesosToCentavos = (pesos: number): Centavos => toCentavos(Math.round(pesos * 100));
export const formatPeso = (c: Centavos): string =>
  new Intl.NumberFormat('fil-PH', { style: 'currency', currency: 'PHP' }).format(c / 100);
export const formatPesoShort = (c: Centavos): string =>
  c % 100 === 0 ? `₱${(c / 100).toLocaleString('en-US')}` : formatPeso(c);
