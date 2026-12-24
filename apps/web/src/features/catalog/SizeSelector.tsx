import { cn } from '@/lib/cn';
import { formatMl, formatMoney } from '@/lib/format';
import type { PublicVariant } from './types';

interface Props {
  variants: PublicVariant[];
  value: string | undefined;
  onChange: (variantId: string) => void;
}

/** Accessible radio group of bottle sizes. */
export function SizeSelector({ variants, value, onChange }: Props) {
  return (
    <fieldset>
      <legend className="mb-3 text-[11px] uppercase tracking-[0.18em] text-charcoal-700">
        Choose a size
      </legend>
      <div className="flex flex-wrap gap-2">
        {variants.map((v) => {
          const selected = v.id === value;
          return (
            <label
              key={v.id}
              className={cn(
                'cursor-pointer border px-4 py-2 text-center text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold-600',
                selected
                  ? 'border-charcoal-900 bg-charcoal-900 text-cream-50'
                  : 'border-beige-400 hover:border-charcoal-900',
              )}
            >
              <input
                type="radio"
                name="variant"
                value={v.id}
                checked={selected}
                onChange={() => onChange(v.id)}
                className="sr-only"
              />
              <span className="block font-medium">{formatMl(v.volumeMl)}</span>
              <span
                className={cn(
                  'block text-xs',
                  selected ? 'text-cream-200' : 'text-charcoal-700/70',
                )}
              >
                {v.label} · {formatMoney(v.effectivePrice)}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
