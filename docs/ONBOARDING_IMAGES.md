# Onboarding images

The onboarding pager uses a dashed placeholder until real artwork is available. The specs below
are the contract for those files, so dropping them in requires no component changes.

## Files

| Slide | Subject | File |
| --- | --- | --- |
| 1 | Canteen counter with a box of discounted food (browse) | `assets/onboarding/onboarding-1.webp` |
| 2 | Food tray beside a clock face (reserve before the deadline) | `assets/onboarding/onboarding-2.webp` |
| 3 | Phone showing a generic QR square next to a hand receiving a food box (pickup) | `assets/onboarding/onboarding-3.webp` |

## Technical specs

- **Three images**, one per slide.
- **Transparent background**, PNG or WebP with an alpha channel (WebP preferred for size).
- **1200 × 1200 px, 1:1.** Keep the subject centred inside the middle 960 × 960 px: about a 10%
  margin on every side, so the image never touches the frame edge at any rendered size.
- **Readable on both light and dark themes.** Do not rely on a white or near-black background.
  Use mid-blue outlines, off-white / pale-blue fills and the UMN blue accents; check the art on
  both `#F4F7FE` (light page) and `#111317` (dark page). Soft shadows must be part of the
  transparent artwork, not a filled card behind it.
- **No text inside the images.** No logos, no wordmarks, no emoji, no QR payload or readable
  personal data. The app supplies the "Gambar 1 / 2 / 3" label.
- **No faces required.** Hands may be shown as simple flat or isometric shapes.
- **Style, consistent across all three:** flat or isometric illustration with soft shadows, rounded
  geometry and UMN-blue accents (`primary #1F4FD8`, `navy #0B1F5C`, `primarySoft #EEF2FF`).
  Match line weight and perspective between the three files.

## Subjects

1. **Browse:** a campus canteen counter with an awning and a food box marked with a discount
   tag. The box is the focal point.
2. **Reserve:** a food tray beside a clock face, suggesting the pickup deadline. Keep the clock
   generic (no numbers needed).
3. **Pickup:** a phone showing a generic QR square, next to a hand receiving a food box. The QR
   should be an abstract square pattern, not a scannable code.

## Wiring the real files

`src/features/onboarding/slides.ts` is the only file that changes. Replace each `image: null`
with the matching static asset:

```ts
image: require('../../../assets/onboarding/onboarding-1.webp'),
```

The pager, placeholder fallback, float and parallax keep working unchanged.
