import { render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';

import '@/i18n';

import { Button, EmptyState, ErrorState, Switch, TextField } from '@/components';

describe('Button', () => {
  it('calls onPress and exposes its label as the accessible name', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<Button label="Simpan" onPress={onPress} />);
    await user.press(screen.getByRole('button', { name: 'Simpan' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled and does nothing when disabled', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<Button label="Simpan" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Simpan' });
    expect(button).toBeDisabled();
    await user.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('is busy and disabled while loading', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<Button label="Simpan" onPress={onPress} loading />);
    const button = screen.getByRole('button', { name: 'Simpan' });
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    await user.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('labels the input and links the error text', async () => {
    await render(
      <TextField
        label="Harga"
        value="x"
        onChangeText={() => undefined}
        error="Harga harus angka"
      />,
    );
    const input = screen.getByLabelText('Harga');
    expect(input).toHaveProp('aria-invalid', true);
    expect(screen.getByRole('alert')).toHaveTextContent('Harga harus angka');
  });

  it('shows helper text when there is no error, and accepts typing', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState('');
      return (
        <TextField label="Nama" helper="Maks. 120 karakter" value={value} onChangeText={setValue} />
      );
    }
    await render(<Controlled />);
    expect(screen.getByText('Maks. 120 karakter')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    await user.type(screen.getByLabelText('Nama'), 'Mie');
    expect(screen.getByLabelText('Nama')).toHaveDisplayValue('Mie');
  });
});

describe('Switch', () => {
  it('toggles and reports its checked state', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [on, setOn] = useState(false);
      return <Switch label="Aktif" value={on} onValueChange={setOn} />;
    }
    await render(<Controlled />);
    const toggle = screen.getByRole('switch', { name: 'Aktif' });
    expect(toggle).not.toBeChecked();
    await user.press(toggle);
    expect(toggle).toBeChecked();
  });

  it('ignores presses when disabled', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    await render(<Switch label="Aktif" value={false} onValueChange={onChange} disabled />);
    await user.press(screen.getByRole('switch', { name: 'Aktif' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('EmptyState and ErrorState', () => {
  it('shows the title, message and an optional action', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <EmptyState
        title="Belum ada penawaran hari ini"
        message="Cek lagi nanti ya!"
        action={{ label: 'Muat ulang', onPress }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Belum ada penawaran hari ini' })).toBeOnTheScreen();
    expect(screen.getByText('Cek lagi nanti ya!')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Muat ulang' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders without an action', async () => {
    await render(<EmptyState title="Kosong" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('error state is announced and offers a retry', async () => {
    const user = userEvent.setup();
    const onRetry = jest.fn();
    await render(<ErrorState message="Gagal memuat." onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Gagal memuat\./);
    await user.press(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
