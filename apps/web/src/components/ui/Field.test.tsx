import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field } from './Field';
import { Input } from './Input';

describe('Field', () => {
  it('labels the control and describes it with the hint', () => {
    render(
      <Field label="Phone" hint="Pakistani mobile number" required>
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText(/phone/i);
    expect(input).toHaveAccessibleDescription('Pakistani mobile number');
    expect(input).toHaveAttribute('aria-required', 'true');
  });

  it('replaces the hint with the error and only references what is rendered', () => {
    render(
      <Field label="Phone" hint="Pakistani mobile number" error="Enter a valid number">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText(/phone/i);
    expect(input).toHaveAccessibleDescription('Enter a valid number');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    for (const id of input.getAttribute('aria-describedby')!.split(' ')) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });
});
