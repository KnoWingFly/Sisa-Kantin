import { Redirect } from 'expo-router';

import { ComponentGallery } from '@/features/dev/ComponentGallery';
import { DEV_GALLERY_ENABLED } from '@/lib/devFlags';

export default function GalleryRoute() {
  if (!DEV_GALLERY_ENABLED) return <Redirect href="/" />;
  return <ComponentGallery />;
}
