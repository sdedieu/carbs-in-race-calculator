import { Nutrition } from '../../services/product.model';

const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function amountLabel(value: number, unit: 'g' | 'kcal'): string {
  return `${wholeNumber.format(value)} ${unit}`;
}

/** For example "53 g carbs · 7 g sugar · 20 g protein · 18 g fat". */
export function macrosLabel(nutrition: Nutrition): string {
  return (['carbs', 'sugar', 'protein', 'fat'] as const)
    .map((macro) => `${amountLabel(nutrition[macro], 'g')} ${macro}`)
    .join(' · ');
}
