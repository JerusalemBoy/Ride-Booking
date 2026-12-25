import { km, money } from '@/lib/format';
import type { City } from '@/lib/types';

/** The rates behind every fare. On a phone each vehicle becomes a block of its own. */
export function PriceTable({ city, codes }: { city: City; codes?: string[] }) {
  const list = city.categories.filter((c) => !codes || codes.includes(c.code));
  const m = (v: number) => money(v, city.currency);
  const cols: [string, (c: City['categories'][number]) => string][] = [
    ['Base fare', (c) => `${m(c.base_minor)}, with ${km(c.included_metres)}`], ['Each further km', (c) => m(c.per_km_minor)], ['Each minute', (c) => (c.per_minute_minor ? m(c.per_minute_minor) : 'None')],
    ['Lowest fare', (c) => m(c.minimum_minor)], ['Waiting', (c) => `${c.free_waiting_seconds / 60} min free, then ${m(c.waiting_minute_minor)} a minute`],
  ];
  return (
    <table className="num block w-full text-left md:table">
      <caption className="sr-only">Prices in {city.name}, before tax</caption>
      <thead className="hidden md:table-header-group"><tr className="border-b-2 border-ink">{['Vehicle', ...cols.map((c) => c[0])].map((h) => <th key={h} scope="col" className="py-3 pr-5 align-bottom font-semibold">{h}</th>)}</tr></thead>
      <tbody className="block md:table-row-group">{list.map((c) => <tr key={c.code} className="block border-b border-line py-4 md:table-row md:py-0"><th scope="row" className="block text-lg font-semibold md:table-cell md:py-3.5 md:pr-5 md:text-base">{c.name}</th>
        {cols.map(([h, v]) => <td key={h} className="flex justify-between gap-6 py-0.5 md:table-cell md:py-3.5 md:pr-5"><span className="text-soft md:hidden" aria-hidden>{h}</span><span className="text-right md:text-left">{v(c)}</span></td>)}</tr>)}</tbody>
    </table>
  );
}
