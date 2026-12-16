const whole = new Intl.NumberFormat("es-CO", { useGrouping: true, maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

export const formatInt = (value: number) => whole.format(value);
export const formatTimes = (value: number) => decimal.format(value);
export const formatRate = (value: number) => {
  if (value && value < 10) return decimal.format(value);
  return whole.format(value);
};

export type Change = { arrow: "▲" | "▼" | "="; text: string; direction: -1 | 0 | 1 };

export function changeOf(before: number, after: number): Change {
  if (!before && after) return { arrow: "▲", text: "más que antes: no había casos", direction: 1 };
  if (!before) return { arrow: "=", text: "Sin casos", direction: 0 };
  const ratio = after / before;
  if (Math.abs(ratio - 1) < 0.03) return { arrow: "=", text: "Casi igual", direction: 0 };
  if (ratio < 1) return { arrow: "▼", text: `${formatInt((1 - ratio) * 100)} % menos`, direction: -1 };
  if (ratio < 2) return { arrow: "▲", text: `${formatInt((ratio - 1) * 100)} % más`, direction: 1 };
  return { arrow: "▲", text: `${formatTimes(ratio)} veces`, direction: 1 };
}

export function compareTo(before: number, after: number, year: number) {
  const { arrow, text, direction } = changeOf(before, after);
  if (!before && after) return `▲ En ${year} no hubo casos`;
  if (!before) return `Igual que en ${year}`;
  if (!direction) return `Casi igual que en ${year}`;
  if (after / before >= 2) return `${arrow} ${text} lo de ${year}`;
  return `${arrow} ${text} que en ${year}`;
}
