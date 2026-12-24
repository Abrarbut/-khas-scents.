import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(
          'h-10 w-full border border-beige-400 bg-cream-50 px-3 text-sm focus:border-gold-600 focus:outline-none',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    );
  },
);
