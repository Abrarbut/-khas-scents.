import { Minus, Plus } from 'lucide-react';

interface Props {
  value: number;
  min?: number;
  max?: number | null;
  onChange: (value: number) => void;
  label?: string;
}

export function QuantityInput({ value, min = 1, max, onChange, label = 'Quantity' }: Props) {
  const upper = max ?? 99;
  const set = (n: number) => onChange(Math.max(min, Math.min(upper, Math.floor(n) || min)));
  return (
    <div
      className="inline-flex items-center border border-beige-400"
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className="flex size-10 items-center justify-center hover:bg-cream-200 disabled:opacity-40"
        aria-label="Decrease quantity"
        disabled={value <= min}
        onClick={() => set(value - 1)}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        className="h-10 w-12 border-x border-beige-400 bg-transparent text-center text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        min={min}
        max={upper}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
      />
      <button
        type="button"
        className="flex size-10 items-center justify-center hover:bg-cream-200 disabled:opacity-40"
        aria-label="Increase quantity"
        disabled={value >= upper}
        onClick={() => set(value + 1)}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}
