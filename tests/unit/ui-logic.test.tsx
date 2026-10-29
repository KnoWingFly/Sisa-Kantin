import { render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';

import '@/i18n';
import { countdownUrgency, Stepper } from '@/components';
import { countdown } from '@/lib/format';

const NOW = Date.parse('2026-10-29T10:00:00Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

describe('countdownUrgency (DESIGN.md: accent under 30 minutes)', () => {
  it('is normal at 30 minutes or more', () => {
    expect(countdownUrgency(countdown(at(30), NOW))).toBe('normal');
    expect(countdownUrgency(countdown(at(120), NOW))).toBe('normal');
  });

  it('is urgent just under 30 minutes', () => {
    expect(countdownUrgency(countdown(at(29 + 59 / 60), NOW))).toBe('urgent');
    expect(countdownUrgency(countdown(at(1), NOW))).toBe('urgent');
  });

  it('is expired at or after the deadline', () => {
    expect(countdownUrgency(countdown(at(0), NOW))).toBe('expired');
    expect(countdownUrgency(countdown(at(-5), NOW))).toBe('expired');
  });
});

describe('Stepper', () => {
  function Controlled() {
    const [value, setValue] = useState(1);
    return <Stepper label="porsi" value={value} onChange={setValue} min={1} max={3} testID="qty" />;
  }

  it('steps within the bounds and disables the buttons at each end', async () => {
    const user = userEvent.setup();
    await render(<Controlled />);
    const dec = screen.getByRole('button', { name: 'Kurangi porsi' });
    const inc = screen.getByRole('button', { name: 'Tambah porsi' });
    expect(dec).toBeDisabled();
    await user.press(inc);
    await user.press(inc);
    expect(screen.getByTestId('qty-value')).toHaveTextContent('3');
    expect(inc).toBeDisabled();
    await user.press(dec);
    expect(screen.getByTestId('qty-value')).toHaveTextContent('2');
  });
});
