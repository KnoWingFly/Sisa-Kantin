import { render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { TextField } from '@/components';
import { AiDraftPanel } from '@/features/canteen/AiDraftPanel';
import type { ListingDraft } from '@/features/canteen/aiDraft';
import i18n from '@/i18n';
import { rpcErrorText } from '@/lib/rpcErrors';

import { AI_DAILY_LIMIT } from '../../supabase/functions/_shared/ai/listingDraft';

jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: true }));

const draft: ListingDraft = {
  name: 'Nasi Goreng Telur',
  description: 'Nasi goreng dengan telur mata sapi.',
  category: 'Nasi',
};

/** Mirrors Create listing: the draft fills editable fields; publishing is a separate step. */
function Harness(props: {
  ensureUploaded: () => Promise<string>;
  generate: (path: string) => Promise<ListingDraft>;
  onPublish?: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  return (
    <>
      <AiDraftPanel
        ensureUploaded={props.ensureUploaded}
        generate={props.generate}
        onDraft={(d) => {
          setTitle(d.name);
          setDescription(d.description);
        }}
      />
      <TextField label="Judul" value={title} onChangeText={setTitle} testID="title" />
      <TextField
        label="Keterangan"
        value={description}
        onChangeText={setDescription}
        testID="desc"
      />
      <Text>{props.onPublish ? 'publish button exists' : ''}</Text>
    </>
  );
}

describe('AiDraftPanel', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('id');
  });

  it('fills editable fields from the draft and shows the AI note', async () => {
    const user = userEvent.setup();
    const ensureUploaded = jest.fn().mockResolvedValue('canteen/x.jpg');
    const generate = jest.fn().mockResolvedValue(draft);
    await render(<Harness ensureUploaded={ensureUploaded} generate={generate} />);

    expect(screen.getByText(/Draf dari AI bisa salah/)).toBeOnTheScreen();
    await user.press(screen.getByTestId('ai-draft-fill'));

    expect(generate).toHaveBeenCalledWith('canteen/x.jpg');
    expect(await screen.findByTestId('ai-draft-ready')).toBeOnTheScreen();
    expect(screen.getByTestId('title')).toHaveDisplayValue('Nasi Goreng Telur');
    expect(screen.getByText('Saran kategori dari AI (tidak disimpan): Nasi')).toBeOnTheScreen();

    // Still editable: the canteen can change the AI text before publishing.
    await user.clear(screen.getByTestId('title'));
    await user.type(screen.getByTestId('title'), 'Nasi Goreng');
    expect(screen.getByTestId('title')).toHaveDisplayValue('Nasi Goreng');
  });

  it.each([
    [{ message: 'AI_UNAVAILABLE' }, 'Layanan AI sedang tidak tersedia.'],
    [{ message: 'INVALID_INPUT', hint: 'PHOTO_TYPE' }, 'Format foto tidak didukung.'],
    [{ message: 'AI_RATE_LIMITED' }, 'Layanan AI sedang sibuk. Coba lagi sebentar lagi, ya.'],
    [{ message: 'AI_INVALID_OUTPUT' }, 'Jawaban AI tidak bisa dipakai. Coba lagi, ya.'],
    [{ message: 'LIMIT_REACHED', hint: 'AI_DAILY' }, 'Kamu sudah memakai 10 draf AI hari ini.'],
  ])('shows a translated error for %j and keeps the manual form', async (error, text) => {
    const user = userEvent.setup();
    const generate = jest.fn().mockRejectedValue(error);
    await render(
      <Harness ensureUploaded={jest.fn().mockResolvedValue('p.jpg')} generate={generate} />,
    );
    await user.type(screen.getByTestId('title'), 'Ketik manual');
    await user.press(screen.getByTestId('ai-draft-fill'));

    expect(await screen.findByTestId('ai-draft-error')).toHaveTextContent(text, { exact: false });
    expect(screen.getByText('Kamu tetap bisa mengisi formulir secara manual.')).toBeOnTheScreen();
    // The manual input is untouched and still editable.
    expect(screen.getByTestId('title')).toHaveDisplayValue('Ketik manual');
  });

  it('reports an upload failure without calling the AI', async () => {
    const user = userEvent.setup();
    const generate = jest.fn();
    await render(
      <Harness
        ensureUploaded={jest.fn().mockRejectedValue(new Error('photo.errors.upload'))}
        generate={generate}
      />,
    );
    await user.press(screen.getByTestId('ai-draft-fill'));
    expect(await screen.findByTestId('ai-draft-error')).toHaveTextContent(
      'Foto gagal diunggah. Coba lagi, ya.',
      { exact: false },
    );
    expect(generate).not.toHaveBeenCalled();
  });

  it('sends one request on a double tap', async () => {
    const user = userEvent.setup();
    let resolve: (d: ListingDraft) => void = () => undefined;
    const generate = jest.fn(
      () =>
        new Promise<ListingDraft>((r) => {
          resolve = r;
        }),
    );
    await render(
      <Harness ensureUploaded={jest.fn().mockResolvedValue('p.jpg')} generate={generate} />,
    );
    const fill = screen.getByTestId('ai-draft-fill');
    await user.press(fill);
    await user.press(fill);
    expect(generate).toHaveBeenCalledTimes(1);
    resolve(draft);
    expect(await screen.findByTestId('ai-draft-ready')).toBeOnTheScreen();
  });

  it('shows the same daily AI limit as the Edge Function enforces', () => {
    const t = i18n.getFixedT('en');
    expect(rpcErrorText(t, { message: 'LIMIT_REACHED', hint: 'AI_DAILY' })).toContain(
      `${AI_DAILY_LIMIT} AI drafts`,
    );
  });
});
