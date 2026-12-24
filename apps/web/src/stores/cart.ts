import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Guest cart kept in localStorage. Prices here are DISPLAY ONLY — the API
 * recalculates everything at checkout (spec §4.5).
 */
export interface CartLine {
  variantId: string;
  perfumeSlug: string;
  perfumeName: string;
  variantLabel: string;
  volumeMl: string;
  unitPrice: string;
  imageUrl: string | null;
  quantity: number;
  minOrderQty: number;
  maxOrderQty: number | null;
}

interface CartState {
  lines: CartLine[];
  add: (line: CartLine) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  replace: (lines: CartLine[]) => void;
}

export const clampQuantity = (q: number, min: number, max: number | null) =>
  Math.max(min, Math.min(max ?? 99, Math.floor(q) || min));

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line) =>
        set((s) => {
          const existing = s.lines.find((l) => l.variantId === line.variantId);
          if (!existing) {
            return {
              lines: [
                ...s.lines,
                {
                  ...line,
                  quantity: clampQuantity(line.quantity, line.minOrderQty, line.maxOrderQty),
                },
              ],
            };
          }
          return {
            lines: s.lines.map((l) =>
              l.variantId === line.variantId
                ? {
                    ...line,
                    quantity: clampQuantity(
                      l.quantity + line.quantity,
                      line.minOrderQty,
                      line.maxOrderQty,
                    ),
                  }
                : l,
            ),
          };
        }),
      setQuantity: (variantId, quantity) =>
        set((s) => ({
          lines: s.lines.map((l) =>
            l.variantId === variantId
              ? { ...l, quantity: clampQuantity(quantity, l.minOrderQty, l.maxOrderQty) }
              : l,
          ),
        })),
      remove: (variantId) =>
        set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      clear: () => set({ lines: [] }),
      replace: (lines) => set({ lines }),
    }),
    { name: 'khas-cart', storage: createJSONStorage(() => localStorage), version: 1 },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
