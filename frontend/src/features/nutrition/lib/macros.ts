/**
 * The three macronutrients in display order, with the fixed colours of the design system
 * (the same in both themes). `key` names the field in `Totals`.
 */
export const MACROS = [
  { key: 'protein', label: 'Proteine', color: '#60a5fa' },
  { key: 'carbs', label: 'Carbohidrati', color: '#c084fc' },
  { key: 'fat', label: 'Grasimi', color: '#f472b6' },
] as const
