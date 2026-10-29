/**
 * The component gallery exists for design review only: on in development, and in the screenshot
 * build (EXPO_PUBLIC_DEV_GALLERY=1). Production builds redirect the route away.
 */
export const DEV_GALLERY_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_DEV_GALLERY === '1';
