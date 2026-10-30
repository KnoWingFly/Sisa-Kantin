import { FreshOnFocus } from '@/components/FreshOnFocus';
import { MenuFormScreen } from '@/features/canteen/MenuFormScreen';

/** Ubah menu: the same form as Tambah menu; the screen reads the `id` route param. */
export default function EditMenuRoute() {
  return (
    <FreshOnFocus>
      <MenuFormScreen />
    </FreshOnFocus>
  );
}
