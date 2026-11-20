/**
 * Motion tokens (DESIGN.md sections 6, 15, 16). Every duration, scale, distance and spring used by an
 * animation lives here; components never hardcode them. Animate only opacity and transform.
 */
export const motion = {
  /** Durations (ms), always with an ease-out curve. */
  fast: 120,
  base: 200,
  slow: 320,
  /** In-app launch splash: mark entrance, wordmark rise, hold, exit (about 1s in total). */
  splashMarkMs: 320,
  splashWordMs: 280,
  splashWordDelayMs: 100,
  splashHoldMs: 420,
  splashExitMs: 200,
  /** Pressables shrink to this while pressed. */
  pressScale: 0.98,
  /** Brief emphasis when a live number changes (stock). */
  pulseScale: 1.2,
  /** Heart toggle: pop to this in `fast` when saved, then spring back; dip when removed. */
  heartPopScale: 1.3,
  heartDipScale: 0.85,
  /** Spring that settles a pop back to rest (heart, success check, badge). */
  settleSpring: { damping: 12, stiffness: 260, mass: 1 },
  /**
   * Jelly radio chips (React Bits JellyRadio): the chosen chip swells, its neighbours are shoved
   * aside and shrink a little; width leads height so the pill "wobbles" into place. The shove is
   * calculated from the measured widths so every gap stays exactly `gap` at rest and while the
   * spring settles.
   */
  jellyRadio: {
    /** How much the chosen chip grows (the room its neighbours make). */
    swell: 0.2,
    /** How much every unchosen chip gives up. */
    shrink: 0.05,
    /** Wide-before-tall split: 0 swells uniformly, 1.5 exaggerates it. */
    jelly: 1,
    /** One minus the spring damping ratio: 0 arrives and stops, 0.4 rings. */
    bounce: 0.25,
    /** Milliseconds per row step before a neighbour moves. */
    staggerMs: 22,
    /** Spring stiffness of the chosen chip (neighbours soften with distance). */
    stiffness: 580,
    /** Mass of the chosen chip; the wide and tall springs use slightly different masses. */
    mass: 0.9,
    /** Chosen chip surface fade and label crossfade. */
    colorMs: 200,
  },
  /** Spring that snaps a dragged sheet back when the drag did not close it. */
  snapSpring: { damping: 20, stiffness: 220, mass: 1 },
  /** List entrance: fade plus this rise (px), staggered; only the first `staggerMax` items move. */
  entranceRise: 8,
  staggerMs: 40,
  staggerMax: 6,
  /** Phone bottom sheet: drag distance (px) or downward speed (px/s) that closes it. */
  sheetCloseDistance: 120,
  sheetCloseVelocity: 900,
  /** Vertical travel (px) before the sheet drag starts; horizontal travel (px) that cancels it. */
  sheetDragActivate: 8,
  sheetDragCancelX: 24,
  /** Height assumed for the sheet's slide until it has been measured (px). */
  sheetFallbackHeight: 600,
  /** Centered modals (dialogs, wide sheets) fade and scale up from this. */
  modalScaleFrom: 0.96,
  /** Toasts rise this far (px) while fading in. */
  toastRise: 8,
  /** One sweep of the skeleton shimmer (ms). */
  shimmerMs: 1400,
  /** Width of the shimmer highlight band as a share of the block. */
  shimmerBand: 0.6,
  /** Success check: the disc grows from this, the tick from `successTickFrom`. */
  successScaleFrom: 0.6,
  successTickFrom: 0.4,
  /** Notification badge pops in from this scale. */
  badgeScaleFrom: 0.5,
  /** A nav icon that becomes active settles from this scale. */
  navSettleFrom: 0.9,
  /** Floating dock: the active capsule slides over `slow` with `easeOut`. */
  /** Hero: the one-time sheen sweep across the gradient and the live dot pulse. */
  heroSheenMs: 1200,
  heroSheenDelayMs: 650,
  heroLivePulseMs: 1600,
  /** Hero 7-day sparkline: bars grow from the baseline once, staggered by day. */
  sparkGrowMs: 620,
  sparkStaggerMs: 60,
  /** Impact numbers count up once over this long (ms). */
  countUpMs: 900,
  /** Dampak garden: sprout entrance, its first delay, the slow sway loop and its angle. */
  impactSproutMs: 900,
  impactSproutDelayMs: 320,
  impactSwayMs: 7000,
  impactSwayDeg: 1.4,
  /** Dampak garden: each stem grows with this stagger, and the goal rail fills after. */
  impactStemMs: 620,
  impactStemDelayMs: 60,
  impactRailMs: 760,
  impactRailDelayMs: 240,
  /** Dampak garden: the rescue vine line draws once. */
  impactVineMs: 700,
  impactVineDelayMs: 240,
  /** Detail photo: a very slow cinematic push-in (scale and one leg of the loop). */
  detailPhotoZoom: 1.06,
  detailPhotoZoomMs: 12000,
  /** Countdown block pops when it moves into a new urgency tier. */
  countdownPopScale: 1.06,
  /** Pickup code pops in after the success check. */
  successCodeFrom: 0.92,
  /** Pickup code entry: a box pops as its character lands, and the checking rail sweeps under it. */
  codeCharPopScale: 1.05,
  codeCheckingSweepMs: 1000,
  codeCheckingBand: 0.34,
  /** Reload / retry buttons keep their spinner at least this long so it is noticed. */
  minBusyMs: 700,
  /** Floating-label input: the lifted label settles at this scale. */
  labelScale: 0.78,
  /** Focus hop that runs along the label's letters: travel, leg duration and per-letter delay. */
  labelHopPx: 2,
  labelHopMs: 110,
  labelHopStaggerMs: 14,
  /** Password strength: the level word fades in with this short rise when the score changes. */
  strengthWordRise: 4,
  /** Onboarding: one leg of the gentle image float, its travel, and the slower-than-swipe parallax. */
  onboardingFloatMs: 3000,
  onboardingFloatPx: 6,
  onboardingParallax: 0.15,
  /** Onboarding copy: rise distance, entrance duration and the body's delay after the title. */
  onboardingCopyRise: 12,
  onboardingCopyMs: 320,
  onboardingCopyStaggerMs: 60,
  /** Onboarding slide 3: soft spring entrance for the two buttons. */
  onboardingCtaRise: 24,
  onboardingCtaSpring: { damping: 18, stiffness: 180, mass: 1 },
  /** Onboarding stage: first-load entrance for the drawn scenes. */
  onboardingSceneEntranceMs: 480,
  onboardingSceneRise: 16,
  onboardingSceneScaleFrom: 0.94,
  /** Onboarding stage: how far a scene drifts against the swipe. */
  onboardingSceneParallax: 0.08,
  /** Active-scene loops: floating listing cards, clock hand, QR scan line. */
  onboardingCardFloatMs: 4200,
  onboardingCardFloatPx: 7,
  onboardingClockMs: 16000,
  onboardingScanMs: 2400,
  /** Auth plate art: one-time entrance and the slow, looping float. */
  authArtEntranceMs: 640,
  authArtScaleFrom: 0.94,
  authArtFloatMs: 9000,
  authArtFloatPx: 6,
  /**
   * Auth copy: language-change cascade (fade plus rise), its stagger between blocks and the
   * ghost opacity it starts from so the card never looks empty mid-swap.
   */
  authCopyMs: 220,
  authCopyRise: 6,
  authCopyStaggerMs: 20,
  authCopyMinOpacity: 0.22,
  /** Auth mode switch: the sign-up-only fields unfold/collapse while the shared fields stay put. */
  authFieldUnfoldMs: 260,
  authFieldCollapseMs: 160,
  authFieldRise: 6,
  authFieldStaggerMs: 40,
  /** Room above a revealed field for its lifted label, so the clip never cuts the label. */
  authFieldClipPad: 16,
  /** Auth plate art: one small sway when the language changes. */
  authArtSwayMs: 420,
  authArtSwayDeg: 2,
} as const;
