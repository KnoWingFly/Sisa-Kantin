// Design tokens: the only place raw colors, font names and scale numbers live (DESIGN.md sections 3-6).
// tests/theme-contrast.test.ts checks the color pairs; if a pair fails, change the token here.
//
// Neumorphic shadow pattern (light mode): two-layer shadow — highlight top-left + shadow bottom-right.
// Usage in makeStyles: boxShadow: '4px 4px 12px rgba(163,177,198,0.6), -4px -4px 12px rgba(255,255,255,0.9)'

// Design tokens v2: the only place raw colors, font names and scale numbers live (DESIGN.md sections 2-6).
// Values are exactly the ones in DESIGN.md; if a pair fails a contrast check, change DESIGN.md first.

export type ColorTokens = {
  bg: string;
  surface: string;
  /** Inactive chips, skeletons, inputs in dark, nested areas. */
  surfaceAlt: string;
  primarySoft: string;
  /** Decorative hairline only. */
  border: string;
  /** Visible edge of inputs and outlined controls. */
  borderInput: string;
  /** Unfilled portion of the stock bar. */
  stockTrack: string;
  /** Admin sales composition rail: rescue (brand blue) and regular (warm sand). Indicators only. */
  salesRescue: string;
  salesRegular: string;
  /** Dashed tear line on the offer card (softer than borderInput). */
  tearLine: string;
  text: string;
  textMuted: string;
  placeholder: string;
  primary: string;
  primaryPressed: string;
  /** Large fills, indicators and icons only (dark: 4.31:1 on surface). */
  primaryBright: string;
  /** Links, active tab label and text on primarySoft. */
  primaryText: string;
  onPrimary: string;
  navy: string;
  /** Launch splash background: brand-fixed in both themes so the native splash PNG blends. */
  splashBg: string;
  /** Discounts, countdowns and low stock only. */
  urgency: string;
  urgencySoft: string;
  urgencyBorder: string;
  onUrgency: string;
  /** Success and savings only. */
  success: string;
  successSoft: string;
  successBorder: string;
  /** Text, outline and icons for errors. */
  danger: string;
  dangerSoft: string;
  /** Text on dangerSoft. */
  dangerText: string;
  /** Fill of solid danger buttons and its text. */
  dangerSolid: string;
  onDanger: string;
  disabledBg: string;
  disabledText: string;
  /** Header gradient stops (the same in both themes) and the text on it. */
  heroFrom: string;
  heroTo: string;
  onHero: string;
  onHeroMuted: string;
  /** Translucent tile on the gradient (icon box) and the live status dot on it. */
  heroTile: string;
  heroDot: string;
  /** Soft warm aura and green aura behind the hero content. */
  heroGlow: string;
  heroDotGlow: string;
  /** Muted bars of the 7-day sparkline on the hero. */
  heroSpark: string;
  /** Saved-portions chip on the hero gradient. */
  heroSuccessSoft: string;
  heroSuccessBorder: string;
  onHeroSuccess: string;
  /** Bottom scrim over a photo (featured offer) and its transparent top edge. */
  photoScrim: string;
  photoScrimEdge: string;
  /** Dims content behind a modal sheet (web adds a 12px blur). */
  scrim: string;
  /** Bottom dock and bar background (translucent; web adds a 12px blur) and its top hairline. */
  dock: string;
  dockBorder: string;
  /** Fully transparent end of a horizontal scroll fade; matches bg so the edge disappears. */
  fadeEdge: string;
  /** Skeleton shimmer highlight. */
  shimmer: string;
  /** The shimmer highlight at zero opacity (gradient edges; avoids grey fringes on iOS). */
  shimmerEdge: string;
  /** QR code tile: dark modules on white in BOTH themes so it scans in dark mode. */
  qrInk: string;
  qrPaper: string;
  /** Camera scanner overlay: dimmed surround and the framed square. */
  scannerShade: string;
  scannerFrame: string;
};

const qr = {
  qrInk: '#0D1B36',
  qrPaper: '#FFFFFF',
  scannerShade: 'rgba(0, 0, 0, 0.55)',
  scannerFrame: '#FFFFFF',
} as const;
const gradient = {
  heroFrom: '#0B1F5C',
  heroTo: '#1F4FD8',
  onHero: '#FFFFFF',
  onHeroMuted: '#DCE6FF',
  heroTile: 'rgba(255, 255, 255, 0.16)',
  heroDot: '#34D399',
  heroGlow: 'rgba(255, 255, 255, 0.16)',
  heroDotGlow: 'rgba(52, 211, 153, 0.16)',
  heroSpark: 'rgba(255, 255, 255, 0.28)',
  heroSuccessSoft: 'rgba(52, 211, 153, 0.16)',
  heroSuccessBorder: 'rgba(52, 211, 153, 0.30)',
  onHeroSuccess: '#DDFBEE',
  photoScrim: 'rgba(6, 14, 34, 0.94)',
  photoScrimEdge: 'rgba(6, 14, 34, 0)',
} as const;

export const lightColors: ColorTokens = {
  bg: '#F4F7FE',
  surface: '#FFFFFF',
  surfaceAlt: '#EAEFFD',
  primarySoft: '#EEF2FF',
  border: 'rgba(13, 27, 54, 0.06)',
  borderInput: '#7A8BB0',
  stockTrack: '#D8E0F2',
  salesRescue: '#1F4FD8',
  salesRegular: '#B07A2E',
  tearLine: 'rgba(13, 27, 54, 0.22)',
  text: '#0D1B36',
  textMuted: '#475779',
  placeholder: '#5B6B8C',
  primary: '#1F4FD8',
  primaryPressed: '#153EAE',
  primaryBright: '#1F4FD8',
  primaryText: '#1F4FD8',
  onPrimary: '#FFFFFF',
  navy: '#0B1F5C',
  splashBg: '#15479E',
  urgency: '#C2410C',
  urgencySoft: '#FFF0E5',
  urgencyBorder: 'rgba(194, 65, 12, 0.20)',
  onUrgency: '#FFFFFF',
  success: '#0F7B55',
  successSoft: '#E3F6EE',
  successBorder: 'rgba(15, 123, 85, 0.20)',
  danger: '#BA1A1A',
  dangerSoft: '#FFDAD6',
  dangerText: '#93000A',
  dangerSolid: '#BA1A1A',
  onDanger: '#FFFFFF',
  disabledBg: '#E2E8F0',
  disabledText: '#64748B',
  ...gradient,
  ...qr,
  scrim: 'rgba(13, 27, 54, 0.5)',
  dock: 'rgba(244, 247, 254, 0.92)',
  dockBorder: 'rgba(13, 27, 54, 0.04)',
  fadeEdge: 'rgba(244, 247, 254, 0)',
  shimmer: 'rgba(255, 255, 255, 0.65)',
  shimmerEdge: 'rgba(255, 255, 255, 0)',
};

export const darkColors: ColorTokens = {
  bg: '#111317',
  surface: '#1A1C20',
  surfaceAlt: '#22252B',
  primarySoft: 'rgba(67, 120, 255, 0.16)',
  border: '#2A2D35',
  borderInput: '#6B7280',
  stockTrack: '#34373F',
  salesRescue: '#4378FF',
  salesRegular: '#E0B070',
  tearLine: '#34373F',
  text: '#E2E2E8',
  textMuted: '#9DA0AF',
  placeholder: '#9DA0AF',
  primary: '#3666DE',
  primaryPressed: '#2D57C0',
  primaryBright: '#4378FF',
  primaryText: '#B4C5FF',
  onPrimary: '#FFFFFF',
  navy: '#0B1F5C',
  splashBg: '#15479E',
  urgency: '#FFB95F',
  urgencySoft: 'rgba(255, 185, 95, 0.15)',
  urgencyBorder: 'rgba(255, 185, 95, 0.30)',
  onUrgency: '#1A1C20',
  success: '#4EDEA3',
  successSoft: 'rgba(78, 222, 163, 0.12)',
  successBorder: 'rgba(78, 222, 163, 0.25)',
  danger: '#FFB4AB',
  dangerSoft: '#93000A',
  dangerText: '#FFDAD6',
  dangerSolid: '#93000A',
  onDanger: '#FFDAD6',
  disabledBg: '#22252B',
  disabledText: '#6B7280',
  ...gradient,
  ...qr,
  scrim: 'rgba(17, 19, 23, 0.75)',
  dock: 'rgba(17, 19, 23, 0.92)',
  dockBorder: '#2A2D35',
  fadeEdge: 'rgba(17, 19, 23, 0)',
  shimmer: 'rgba(255, 255, 255, 0.08)',
  shimmerEdge: 'rgba(255, 255, 255, 0)',
};

/**
 * Onboarding stage palette. The stage is the fixed navy-to-blue brand gradient in both themes, so
 * these are scheme-independent: the scene ink must read on that gradient, never on bg/surface.
 */
export const onboardingScene = {
  line: 'rgba(255, 255, 255, 0.30)',
  lineStrong: '#FFFFFF',
  soft: 'rgba(255, 255, 255, 0.10)',
  softStrong: 'rgba(255, 255, 255, 0.18)',
  panel: 'rgba(255, 255, 255, 0.12)',
  card: '#FFFFFF',
  cardLine: 'rgba(13, 27, 54, 0.08)',
  cardShadow: '0 10px 24px rgba(4, 12, 38, 0.18)',
  shadow: 'rgba(4, 12, 38, 0.22)',
  muted: '#7C8DB5',
  faint: '#DDE4F5',
  ink: '#0D1B36',
  inkSoft: '#475779',
  paper: '#F7F9FF',
  amberSoft: '#FFF0E5',
  amberInk: '#C2410C',
  greenSoft: '#E3F6EE',
  greenInk: '#0F7B55',
  /** Drawn food on the Find plate: warm and appetising, but muted so it never reads as a CTA. */
  food: '#E9B98A',
  foodDeep: '#D1945F',
  foodLight: '#F6D3AE',
} as const;

/** Spacing scale in px: 8px rhythm, 4px only inside badges and icon gaps (DESIGN.md section 4). */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  lgx: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 56,
} as const;

/** Radii (DESIGN.md section 4). sm/md/lg/xl are kept for older components. */
export const radius = {
  badge: 6,
  sm: 8,
  thumb: 12,
  md: 12,
  button: 14,
  input: 14,
  lg: 16,
  card: 20,
  xl: 24,
  sheet: 24,
  /** Placeholder/illustration frames (onboarding). */
  art: 28,
  pill: 999,
} as const;

export const layout = {
  /** Stacking order for content that floats over its siblings (toasts). */
  floatLayer: 10,
  /** Shared student, canteen and admin page cap on large screens. */
  maxContentWidth: 1440,
  /** Forms and reading screens use a narrower column inside the content area. */
  maxFormWidth: 720,
  /** Sign-in and sign-up column. */
  maxAuthWidth: 480,
  /** Auth form card on desktop (both layouts cap the card at this width). */
  authCardWidth: 440,
  /** Brand illustration on the auth split panel. */
  authArtSize: 240,
  /** Plate illustration in the auth hero (phone) and brand panel (desktop). */
  authHeroArtSize: 280,
  authPanelArtSize: 420,
  /** How far the hero art bleeds past the right edge. */
  authArtBleed: 96,
  /** Copy columns in the auth hero and desktop brand panel. */
  authHeroCopyWidth: 280,
  authPanelCopyWidth: 340,
  /** Width of the ID/EN pill in the auth brand area. */
  authLanguageWidth: 112,
  /** Auth desktop split: brand share and form share of the page width. */
  authBrandShare: 44,
  authFormShare: 56,
  /** Onboarding pager column and illustration (kept for older layouts). */
  onboardingMaxWidth: 560,
  onboardingArtSize: 200,
  /** Onboarding split: stage share of the page on desktop and tablet. */
  onboardingStageShare: 46,
  onboardingStageTabletShare: 40,
  /** Reading column inside the content pane. */
  onboardingPaneMaxWidth: 600,
  /** Tablet frame: page gutters around the split card and its corner radius. */
  onboardingFrameInset: 24,
  onboardingFrameRadius: 28,
  /** Stage inner padding (wordmark and footer sit on this edge). */
  onboardingStagePadding: 40,
  /** Largest the drawn scene gets, regardless of how wide the stage is. */
  onboardingSceneMax: 560,
  /** Phone stack: stage share of the viewport height, clamped to these bounds. */
  onboardingPhoneStageRatio: 0.36,
  onboardingPhoneStageMin: 150,
  onboardingPhoneStageMax: 380,
  /** Step rail bar thickness and gap between segments. */
  onboardingRailHeight: 6,
  onboardingRailGap: 6,
  /** Width of bottom sheets on wide screens. */
  columnWidth: 480,
  /** Tablet starts here: content is centered with a capped width and the bottom bar stays. */
  columnBreakpoint: 768,
  /** Shared tablet page cap; focused forms and account screens keep their own narrower widths. */
  tabletContentWidth: 1120,
  accountMaxWidth: 640,
  /** Akun control center: page cap and the left section index. */
  accountWideWidth: 1040,
  accountIndexWidth: 240,
  /** Catat produksi: the summary stats column and the row grid's smallest cell. */
  dailyLogStatsWidth: 220,
  dailyLogRowMin: 340,
  dailyLogLeftoverWidth: 72,
  /** Smallest width of one identity detail before the row wraps. */
  accountDetailWidth: 200,
  /** Two-column forms on desktop (photo | fields, form | preview). */
  formWideWidth: 960,
  narrowMaxWidth: 560,
  /** Auth split layout: width of the brand panel next to the form at wideBreakpoint. */
  authFormWidth: 480,
  /** At or above this width the admin sidebar replaces the bottom bar. */
  wideBreakpoint: 1024,
  /** Admin dashboard: two-column board (ranking + action queue) only once each pane has room. */
  adminBoardBreakpoint: 1200,
  sidebarWidth: 240,
  /** Admin side panel (right) and dialog widths. */
  panelWidth: 480,
  dialogWidth: 440,
  /** Screen side margin and card padding. */
  gutter: 20,
  cardPadding: 16,
  /** Offer card: deadline strip height and the width under which the CTA drops below the price. */
  offerStripHeight: 36,
  offerCtaStackWidth: 380,
  gap: 12,
  minTouchTarget: 44,
  /** Primary buttons: 52 on mobile, 48 on admin desktop. */
  buttonHeight: 52,
  buttonHeightCompact: 48,
  inputHeight: 50,
  /** Floating-label input: height, matching the reference field. */
  labelInputHeight: 52,
  /** The notch starts at max(this, radius + cornerPad). */
  labelInputMinLabelX: 14,
  labelInputCornerPad: 4,
  /** Transparent padding on each side of the lifted label's gap. */
  labelInputNotchPad: 5,
  /** Password strength rail: the full-width line, its track, the travelling bead and the ticks. */
  strengthRail: {
    height: 16,
    track: 4,
    head: 13,
    headBorder: 2.5,
    tickWidth: 1.5,
    tickHeight: 5,
    halo: 21,
  },
  chipHeight: 36,
  /** Small jelly chip (28); medium is `chipHeight`, large is `minTouchTarget`. */
  chipHeightSm: 28,
  iconSize: 22,
  /** Icon scale (default 22 above). */
  icon: { xs: 14, sm: 16, md: 18, lg: 20, xl: 28 },
  switchTrack: { width: 48, height: 28, thumb: 20 },
  thumbSize: 56,
  /** Student menu cards (Semua menu, Favorit): square photo. */
  menuCardThumb: 96,
  /** Canteen menu list: smallest shelf card on tablet/desktop and the phone row photo. */
  menuCardMin: 300,
  menuRowThumb: 96,
  /** Canteen menu header: the two-part active/inactive rail and its segment gap. */
  menuStatusRailHeight: 6,
  menuStatusRailGap: 2,
  /** Row thumbnails in the daily log. */
  thumbSm: 48,
  /** Menu item cards in the create-offer picker. */
  menuCardWidth: 168,
  /** Bottom bar content height and the raised center button of the canteen bar. */
  bottomBarHeight: 64,
  fabSize: 56,
  /** Quick action icon box on the canteen Beranda. */
  quickActionIcon: 44,
  /** Canteen Beranda: desktop rail width and the width from which the rail appears. */
  canteenRailWidth: 360,
  canteenRailBreakpoint: 1180,
  /** Live indicator dot and the optical box that centres it on the canteen board. */
  canteenLiveDot: 8,
  canteenLiveDotBox: 18,
  /** Left edge that marks a canteen order close to its pickup deadline. */
  canteenUrgentEdge: 3,
  stepperButtonSm: 36,
  /** Avatar in order rows. */
  avatarRow: 44,
  /** Thin progress bar. */
  progressHeight: 8,
  fabRaise: 18,
  avatar: { sm: 32, md: 44, lg: 64 },
  /** Impact: two-column rail width and the width where the rail appears. */
  impactRailWidth: 360,
  impactRailBreakpoint: 1180,
  /** Dampak garden: sprout sizes (phone and tablet/desktop). */
  impactSproutWidth: 78,
  impactSproutHeight: 108,
  impactSproutWideWidth: 96,
  impactSproutWideHeight: 134,
  /** Dampak garden: seven stems, the vine timeline and the two rails. */
  impactStemWidth: 8,
  impactStemStub: 4,
  impactVineWidth: 2,
  impactVineDot: 9,
  impactVineInset: 24,
  impactVineLeft: 4,
  impactGoalRailHeight: 12,
  impactCanteenBarHeight: 6,
  impactRecentThumb: 44,
  /** Weekly activity bars (Dampak): chart height. */
  weekBarsHeight: 120,
  /** Beranda hero 7-day sparkline: bar area height and bar width. */
  heroSparkHeight: 40,
  heroSparkBarWidth: 6,
  /** One box of the 8-character code input: phone size, and the larger one from tablet up. */
  codeBox: { width: 34, height: 52 },
  codeBoxWide: { width: 44, height: 60 },
  /** Semicircle notches of the ticket card. */
  notch: 20,
  quickAction: 64,
  cartButton: 40,
  /** Brand badge on the sign-in hero. */
  authBadge: 84,
  /** Detail screen photo height (cinematic, photo-first). */
  detailHero: 480,
  /** Detail photo height on desktop (photo beside the details). */
  detailHeroWide: 480,
  /** How far the hanging price tag pulls up over the photo. */
  detailTagOverlap: 36,
  /** How far the board card tucks under the hanging price tag. */
  detailTagTuck: 14,
  /** Detail screen: wide two-column cap. */
  detailMaxWidth: 1100,
  /** Stock ring on the rescue board: diameter and stroke. */
  stockRing: 96,
  stockRingStroke: 8,
  /** Width of the quantity column in the reserve dock. */
  reserveStepperWidth: 150,
  /** Round overlay buttons on photos (back). */
  overlayButton: 40,
  stepperButton: 44,
  tableRowMin: 64,
  /** Admin: height of the fading gradient behind the page title, icon tiles, charts, wide dialog. */
  adminBandHeight: 140,
  iconTile: 40,
  iconTileLg: 48,
  adminThumb: 80,
  adminChartHeight: 176,
  adminBarWidth: 40,
  adminBarMin: 8,
  /** Share bar of the admin canteen top-menu list. */
  adminShareBarHeight: 6,
  barTrack: 12,
  dialogWideWidth: 520,
  adminSummaryMin: 220,
  adminProfileAvatar: 64,
  /** Dialog and panel content never grow taller than this share of the screen. */
  maxSheetHeight: '90%',
  /** Field border width, resting and focused. */
  fieldBorder: 1.5,
  /** Listing card photo ratio (16:10). */
  listingPhotoRatio: 1.6,
  /** Stat tiles wrap below this width. */
  statTileMin: 150,
  /** Smallest cell of two-up grids (order tickets, menu rows, prediction cards, impact cards). */
  gridCellMin: 420,
  /** Prediksi: smallest decision card (three columns fit a 1200px desktop content area). */
  predictionCardMin: 360,
  /** Prediksi: the history chart, the range-band thickness and its point marker. */
  predictionChartHeight: 72,
  predictionBandHeight: 6,
  predictionBandDot: 10,
  /** Prediksi: a range-band number label (wide enough for three digits) and its row height. */
  predictionBandLabelWidth: 32,
  predictionBandRailHeight: 18,
  /** Pesanan desktop: right rail beside the tickets or the history ledger. */
  ordersRailWidth: 360,
  /** Width from which the Pesanan rail appears (below it the single column fills the page). */
  ordersRailBreakpoint: 1200,
  /**
   * Kode: the history rail appears once the column beside the sidebar is this wide (900 leaves the
   * entry card 488 even with a 380 rail; below it the single column fills the page instead).
   */
  confirmRailMinArea: 900,
  confirmRailWidth: 380,
  /**
   * Kode entry card: the code boxes keep their full width, the actions get a fixed column and the
   * card only goes side by side when both fit on one line (below that it stacks).
   */
  confirmCodeWidth: 388,
  confirmActionWidth: 240,
  confirmRowCardMin: 700,
  /** Kode success card: the confirmation column never stretches across a wide desktop card. */
  confirmSuccessWidth: 420,
  /** Kode header strip: the three figures never collapse into each other on a wide header. */
  confirmTodayCellMin: 110,
  /** Kode history: the two range options stop stretching here (they fill a 360 phone). */
  confirmRangeWidth: 320,
  /** Offer cards: the grid adds a column for every this many px of width. */
  listingCardMin: 300,
  /** Avoid oversized cards when the home feed has only one or two offers. */
  listingCardMax: 560,
  /** Canteen Penawaran: the stock-composition rail and its segment gap. */
  offerStockHeight: 6,
  offerStockGap: 2,
  /** Buat penawaran: the 4-step progress rail and the menu picker's smallest tile. */
  stepRailHeight: 6,
  stepRailGap: 6,
  menuTileMin: 150,
  /** Computed deadline options wrap into cards at least this wide. */
  deadlineOptionMin: 140,
  /** The cooked → pickup → eat-by timeline: node diameter and connector thickness. */
  timelineDot: 8,
  timelineLine: 2,
  /** Header title column wraps under its action below this width. */
  headerTitleMin: 200,
  /** Infinite lists load the next page when the scroll is this close to the end. */
  endReachedDistance: 480,
  /** Max width of the Beranda search field on tablet and desktop. */
  searchMaxWidth: 640,
  focusRingWidth: 2,
  focusRingOffset: 2,
  hairline: 1,
  /** QR on the ticket: module area and the white quiet zone around it. */
  qrSize: 168,
  qrQuietZone: 16,
  /** Scanner modal: side of the framed square and its border width. */
  scannerBox: 240,
  scannerBorder: 3,
  /** Notification badge on the bell (min width / height). */
  badgeSize: 18,
  /** Admin sales bars: the track height. */
  salesBar: 8,
  /** Admin sales: the menu rail width beside the canteen ledger and the width where its wide rows resume. */
  salesRailWidth: 380,
  salesRailRowBreakpoint: 1440,
  /** Onboarding placeholder/real image frame. */
  onboardingImageMax: 320,
  /** Countdown pills turn to the urgency color below this many minutes. */
  urgentMinutes: 30,
  /** "Segera berakhir" filter: ends within this many minutes. */
  endingSoonMinutes: 60,
} as const;

/** Opacity steps for interaction states. */
export const opacity = {
  disabled: 0.5,
  pressed: 0.7,
  pressedStrong: 0.85,
  faint: 0.4,
} as const;

export { motion } from './motion';

/** Loaded font files, keyed by weight. Names must match the keys given to useFonts. */
export const fontFiles = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export type FontWeightKey = keyof typeof fontFiles;

const weightValue = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
} as const;

type TypeSpec = {
  size: number;
  line: number;
  weight: FontWeightKey;
  letterSpacing?: number;
  upper?: boolean;
  tabular?: boolean;
};

const typeSpecs = {
  metricXl: { size: 34, line: 40, weight: 'extrabold', letterSpacing: -0.68, tabular: true },
  metricLg: { size: 28, line: 34, weight: 'bold', letterSpacing: -0.28, tabular: true },
  titleLg: { size: 20, line: 26, weight: 'bold', letterSpacing: -0.2 },
  titleMd: { size: 17, line: 22, weight: 'semibold' },
  body: { size: 15, line: 21, weight: 'regular' },
  bodyMedium: { size: 15, line: 21, weight: 'medium' },
  /** Buttons: bold 15px. */
  bodyStrong: { size: 15, line: 21, weight: 'bold' },
  labelMd: { size: 13, line: 17, weight: 'semibold' },
  labelSm: { size: 12, line: 16, weight: 'medium' },
  captionXs: { size: 11, line: 14, weight: 'semibold', letterSpacing: 0.22 },
  /** Pickup code: metric-xl with wide letter spacing. */
  code: { size: 34, line: 40, weight: 'extrabold', letterSpacing: 6, tabular: true },
} as const satisfies Record<string, TypeSpec>;

/**
 * Type scale (DESIGN.md section 3). The old names (display, title1, ...) stay as aliases of the new
 * ones while older components are rebuilt; do not use them in new code.
 */
export const typeScale = {
  ...typeSpecs,
  display: typeSpecs.metricXl,
  title1: typeSpecs.metricLg,
  title2: typeSpecs.titleLg,
  title3: typeSpecs.titleMd,
  label: typeSpecs.labelMd,
  caption: typeSpecs.labelMd,
  micro: { ...typeSpecs.captionXs, upper: true },
} as const satisfies Record<string, TypeSpec>;

export type TypeStyleName = keyof typeof typeScale;

export type TextStyleToken = {
  fontSize: number;
  lineHeight: number;
  fontWeight: (typeof weightValue)[FontWeightKey];
  fontFamily?: string;
  letterSpacing?: number;
  textTransform?: 'uppercase';
  fontVariant?: 'tabular-nums'[];
};

/** Builds text styles. Without loaded fonts the system font is used with the same weights. */
export function buildTypography(fontsLoaded: boolean): Record<TypeStyleName, TextStyleToken> {
  const entries = Object.entries(typeScale).map(([name, spec]: [string, TypeSpec]) => {
    const style: TextStyleToken = {
      fontSize: spec.size,
      lineHeight: spec.line,
      fontWeight: weightValue[spec.weight],
    };
    if (fontsLoaded) style.fontFamily = fontFiles[spec.weight];
    if (spec.letterSpacing !== undefined) style.letterSpacing = spec.letterSpacing;
    if (spec.upper) style.textTransform = 'uppercase';
    if (spec.tabular) style.fontVariant = ['tabular-nums'];
    return [name, style] as const;
  });
  return Object.fromEntries(entries) as Record<TypeStyleName, TextStyleToken>;
}

/**
 * Elevation (DESIGN.md section 5). Cards are flat: light has no border or shadow, dark a hairline.
 * `floating` is for the ONE floating summary card per screen (and sheets in dark).
 */
export const elevation = {
  light: {},
  dark: { borderWidth: 1, borderColor: darkColors.border },
} as const;

export const floating = {
  light: { boxShadow: '0 10px 25px -5px rgba(11, 31, 92, 0.08)' },
  dark: {
    boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.45)',
    borderWidth: 1,
    borderColor: darkColors.border,
  },
} as const;

/** Upward shadow of the bottom bar (light only; dark separates with the hairline). */
export const barShadow = {
  light: { boxShadow: '0 -8px 24px rgba(11, 31, 92, 0.06)' },
  dark: {},
} as const;

/** Shadow of the raised center button of the canteen bar. */
export const fabShadow = {
  light: '0 8px 16px rgba(31, 79, 216, 0.35)',
  dark: '0 4px 20px -2px rgba(0, 0, 0, 0.45)',
} as const;

/** Floating navigation dock (rounded, inset from the screen edge). */
export const dockShadow = {
  light: { boxShadow: '0 14px 34px rgba(11, 31, 92, 0.14)' },
  dark: { boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)' },
} as const;

/** Web-only blur for the dock, bars and the scrim (ignored where unsupported). */
export const blur = { dock: 'blur(12px)', scrim: 'blur(12px)' } as const;
