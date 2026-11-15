// UI library v2 (DESIGN.md section 9). Import from '@/components'. Every component is themed (light and
// dark), takes translated strings as props and never fetches data.
//
// TEXT / ICONS
//  AppText      variant (metricXl|metricLg|titleLg|titleMd|body|bodyMedium|bodyStrong|labelMd|labelSm|captionXs|code), color (token), align
//  Icon         name (lucide), size (xs|sm|md|lg|xl), color (token)
//  Wordmark     onHero?, markOnly?, size? (md|lg): brand mark + "Sisa Kantin"
//  Avatar       name, size? (sm|md|lg), onHero?: initials; initialsOf(name)
// BUTTONS / CONTROLS
//  Button       label, onPress, variant (primary|secondary|ghost|danger|link), size? (regular 52|compact 48), icon, loading, disabled, block, align
//  IconButton   icon, accessibilityLabel, onPress, tone? (neutral|primary|danger|hero), disabled
//  Chip         label, selected, onPress, icon, role? (button|radio|checkbox): filter chip, 36 high
//  JellyRadio   label, options [{value,label,icon,disabled}], value, onChange, onDeselect?, size, tone:
//               JellyRadio chips (React Bits motion): chosen swells, neighbours shove aside
//  StatusChip   label, tone (success|urgency|neutral|danger|primary), icon: pill status tag
//  Badge        label, tone (discount|success|danger|warning|info|neutral), solid, icon: 6px-radius label ("-40%")
//  Switch       label, value, onValueChange, stateLabel, labelHidden, disabled
//  SegmentedControl  label, options [{value,label,shortLabel,icon}], value, onChange
//  Stepper      label, value, onChange, min, max, valueLabel: tap the number to type
//  TextField    label, error, helper, prefix ("Rp"), secureTextEntry (adds show/hide), size? (normal|large), ...TextInput props, ref
//  LabelInput   floating label with a real top-edge notch; label, value, onChangeText, secure, error, helper, ...TextInput props, ref
//  CodeInput    label, value (normalised A-Z0-9, max 8), onChange(normalised), onSubmit, error, autoFocus: 4+4 boxes; normalizeCode(raw)
// SURFACES
//  Card         padding (none|md|lg|xl), tone (surface|soft): flat, never nest
//  FloatingSummaryCard  children: the ONE elevated card per screen
//  TicketCard   top, bottom: dashed tear line with notches (floating)
//  MetricRow    metrics [{label,value,caption}], variant? (card|bare): several metrics in ONE card
//  QuickAction  label, icon, onPress: rounded-square shortcut tile (use several in a flex row)
//  ListingCard  title, canteenName, location, photoPath, category, normalPrice, discountPrice, deadline, available, onPress: presentational
//  PriceTag     normalPrice, discountPrice, size? (normal|large), hideBadge, stacked
//  SavingsCallout  normalPrice, discountPrice, quantity?: "Hemat Rp X (Y%)"
//  StockRing    available, total: portions-left ring with the number inside (no pips)
//  CountdownPill   deadline (ISO), overlay: urgency styling under 30 minutes; countdownUrgency(left)
//  DeadlineCountdown deadline (ISO): urgency chip, one large live unit, pickup time
//  PhotoThumb   path, label, category, variant (thumb|card|hero), wide: signed-URL photo or category-icon tile
//  CountUp, FadeRise(index), FadeSwap(swapKey), PressableScale, SelectionFill(active), CheckSuccess(size),
//  PopOnChange(trigger): motion helpers (reduced motion respected; tokens in src/theme/motion.ts)
// LAYOUT / NAVIGATION
//  ResponsiveGrid minItemWidth, maxColumns, gap: equal columns that follow the available width (1 on phones)
//  Screen       scroll, width (wide|form|auth), padded (false = full bleed), safeTop, footer (sticky dock), refreshing, onRefresh, onEndReached (infinite lists)
//  HeroBand children, bottom, overlap: gradient band for student screens; rounded bottom on phones, or squared when a first card tucks into it (Dampak, Pesanan)
//  ScreenHeader title, subtitle, eyebrow, back, action, children, overlap, safeTop: gradient band; use inside <Screen padded={false} safeTop={false}>
//  (RoleShell in src/components: student and canteen layouts, sidebar from 1024px)
//  BottomBar (alias TabBar), Sidebar: used by the layouts (src/components/AppTabs.tsx)
//  DataTable    columns [{key,header,flex,align,render}], rows, rowKey, onRowPress, rowLabel, isDimmed, renderStacked, empty
// OVERLAYS
//  BottomSheet  visible, title, onClose, footer: bottom sheet, top radius 24
//  Dialog       visible, title, onClose, footer, dismissable: centered, 440 wide
//  SidePanel    visible, title, subtitle, onClose, footer, dismissable: admin right panel 480 (full screen under 1024)
//  Sheet        visible, title, onClose, footer: older full-screen/dialog sheet (menu form until rebuilt)
//  Toast        message, tone (success|danger|info), onHide, durationMs
// STATES
//  Skeleton(width,height,radius), SkeletonCard, Loading(label), EmptyState(title,message,icon,action), ErrorState(message,onRetry)
// DEPRECATED (still used by screens that are being rebuilt; do not use in new code): HeroCard, StatTile, StockMeter, Title
export { Avatar, initialsOf } from './Avatar';
export { AppText } from './AppText';
export { Badge, type BadgeTone } from './Badge';
export { BottomSheet } from './BottomSheet';
export { Button, type ButtonVariant } from './Button';
export { Card } from './Card';
export { categoryIcon } from './categoryIcon';
export { Chip } from './Chip';
export { CODE_LENGTH, CodeInput, normalizeCode } from './CodeInput';
export { CheckSuccess } from './CheckSuccess';
export { CountUp } from './CountUp';
export { ConsumeByChip } from './ConsumeByChip';
export { CountdownPill, countdownUrgency, type CountdownUrgency } from './CountdownPill';
export { DeadlineCountdown } from './DeadlineCountdown';
export { DataTable, type DataColumn } from './DataTable';
export { Dialog } from './Dialog';
export { FadeRise } from './FadeRise';
export { FadeSwap } from './FadeSwap';
export { FloatingSummaryCard } from './FloatingSummaryCard';
export { HeroCard } from './HeroCard';
export { Icon, type IconName } from './Icon';
export { IconButton } from './IconButton';
export { JellyRadio, type JellyRadioOption, type JellyRadioSize } from './JellyRadio';
export { ListingCard, type ListingCardProps } from './ListingCard';
export { MetricRow, type Metric } from './MetricRow';
export { BottomBar, Sidebar, SidebarView, TabBar, type NavIcons, type SideItem } from './NavBars';
export { PhotoThumb } from './PhotoThumb';
export { PopOnChange } from './PopOnChange';
export { PressableScale } from './PressableScale';
export { PriceTag } from './PriceTag';
export { QuickAction } from './QuickAction';
export { SavingsCallout } from './SavingsCallout';
export { columnsFor, ResponsiveGrid } from './ResponsiveGrid';
export { Screen } from './Screen';
export { HeroBand } from './HeroBand';
export { ScreenHeader } from './ScreenHeader';
export { SegmentedControl, type SegmentOption } from './SegmentedControl';
export { Sheet } from './Sheet';
export { SidePanel } from './SidePanel';
export { SelectionFill } from './SelectionFill';
export { Skeleton, SkeletonCard } from './Skeleton';
export { EmptyState, ErrorState, Loading, SLOW_AFTER_MS } from './StateViews';
export { StatTile } from './StatTile';
export { StatusChip, type StatusTone } from './StatusChip';
export { StockMeter } from './StockMeter';
export { StockRing } from './StockRing';
export { Stepper } from './Stepper';
export { Switch } from './Switch';
export { TextField } from './TextField';
export { LabelInput } from './LabelInput';
export { TicketCard, TicketTear } from './TicketCard';
export { Title } from './Title';
export { Toast, type ToastTone } from './Toast';
export { easeInOut, easeOut, useMotionEnabled, useReducedMotion } from './useMotion';
export { Wordmark } from './Wordmark';
