/**
 * Motion tokens (DESIGN.md sections 6, 15, 16). Every duration, scale, distance and spring used by an
 * animation lives here; components never hardcode them. Animate only opacity and transform.
 */
export const motion = {
  /** Durations (ms), always with an ease-out curve. */
  fast: 120,
  base: 200,
  slow: 320,
  /** Pressables shrink to this while pressed. */
  pressScale: 0.98,
  /** Brief emphasis when a live number changes (stock). */
  pulseScale: 1.2,
  /** Heart toggle: pop to this in `fast` when saved, then spring back; dip when removed. */
  heartPopScale: 1.3,
  heartDipScale: 0.85,
  /** Spring that settles a pop back to rest (heart, success check, badge). */
  settleSpring: { damping: 12, stiffness: 260, mass: 1 },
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
  /** Impact numbers count up once over this long (ms). */
  countUpMs: 900,
  /** Reload / retry buttons keep their spinner at least this long so it is noticed. */
  minBusyMs: 700,
} as const;
