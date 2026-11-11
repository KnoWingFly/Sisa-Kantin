import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { AppText, easeInOut, useMotionEnabled } from '@/components';
import { onboardingScene as scene, useTheme } from '@/theme';

import type { OnboardingSlideKey } from './slides';

type OnboardingSceneProps = {
  slide: OnboardingSlideKey;
  /** Only the active step runs its loop; paused scenes sit on the final frame. */
  active: boolean;
  /** Square side in px; every overlay is positioned from this. */
  size: number;
  style?: StyleProp<ViewStyle>;
};

const VIEWBOX = 560;

/**
 * One drawn scene per onboarding step, in a single cut-paper language: a quiet ring frame, white
 * cards and a few brand-blue details. Everything is SVG or plain views built from theme tokens, so
 * there are no image assets and nothing to upscale. Loops run only while the step is active and
 * collapse to the final frame under Reduce Motion.
 */
export function OnboardingScene({ slide, active, size, style }: OnboardingSceneProps) {
  const content =
    slide === 'find' ? (
      <FindScene active={active} size={size} />
    ) : slide === 'reserve' ? (
      <ReserveScene active={active} size={size} />
    ) : (
      <PickupScene active={active} size={size} />
    );

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[{ width: size, height: size }, style]}
    >
      {content}
    </View>
  );
}

/** 0 -> 1 -> 0 (reverse) or a straight 0 -> 1 sweep, only while `active`. */
function useLoop(
  active: boolean,
  duration: number,
  {
    reverse = true,
    easing = easeInOut,
  }: { reverse?: boolean; easing?: (value: number) => number } = {},
) {
  const motionEnabled = useMotionEnabled();
  const value = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(value);
    if (!active || !motionEnabled) {
      value.set(0);
      return;
    }
    value.set(withRepeat(withTiming(1, { duration, easing }), -1, reverse));
    return () => cancelAnimation(value);
  }, [active, duration, easing, motionEnabled, reverse, value]);

  return value;
}

/** Small text that scales with the drawing and uses the scene palette (not the page tokens). */
function SceneText({
  children,
  size,
  color,
  variant = 'labelSm',
  style,
}: {
  children: string;
  size: number;
  color: string;
  variant?: 'metricXl' | 'metricLg' | 'titleLg' | 'titleMd' | 'labelMd' | 'labelSm' | 'captionXs';
  style?: StyleProp<import('react-native').TextStyle>;
}) {
  return (
    <AppText
      style={[{ color, fontSize: size, lineHeight: size * 1.22, letterSpacing: 0 }, style]}
      variant={variant}
    >
      {children}
    </AppText>
  );
}

function Rings({ size }: { size: number }) {
  return (
    <Svg height={size} style={styles.fill} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} width={size}>
      <Circle cx={280} cy={280} fill="none" r={242} stroke={scene.line} strokeWidth={1.5} />
      <Circle
        cx={280}
        cy={280}
        fill="none"
        r={198}
        stroke={scene.line}
        strokeDasharray="3 14"
        strokeWidth={2}
      />
      <Circle cx={280} cy={280} fill={scene.soft} r={152} stroke={scene.line} strokeWidth={1.5} />
    </Svg>
  );
}

const LEAF = 'M436 402c28 4 42 30 28 58-26-2-40-26-28-58Z';
const LEAF_STEM = 'M448 410c8 18 14 34 16 44';

function Leaf({ size, mirrored = false }: { size: number; mirrored?: boolean }) {
  return (
    <Svg height={size} style={styles.fill} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} width={size}>
      {mirrored ? (
        <Path d="M124 402c-28 4-42 30-28 58 26-2 40-26 28-58Z" fill={scene.softStrong} />
      ) : (
        <Path d={LEAF} fill={scene.softStrong} />
      )}
      <Path
        d={mirrored ? 'M112 410c-8 18-14 34-16 44' : LEAF_STEM}
        stroke={scene.line}
        strokeLinecap="round"
        strokeWidth={3}
      />
    </Svg>
  );
}

function Dots({ size }: { size: number }) {
  return (
    <Svg height={size} style={styles.fill} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} width={size}>
      <Circle cx={98} cy={404} fill={scene.line} r={5} />
      <Circle cx={462} cy={196} fill={scene.line} r={4} />
      <Circle cx={118} cy={118} fill={scene.line} r={3} />
    </Svg>
  );
}

function FindScene({ active, size }: { active: boolean; size: number }) {
  const theme = useTheme();
  const drift = useLoop(active, theme.motion.onboardingCardFloatMs);

  const cardFloat = useAnimatedStyle(() => ({
    transform: [{ translateY: -theme.motion.onboardingCardFloatPx * drift.get() }],
  }));
  const cardFloatSlow = useAnimatedStyle(() => ({
    transform: [{ translateY: theme.motion.onboardingCardFloatPx * 0.65 * drift.get() }],
  }));

  const radius = size * 0.04;
  const pad = size * 0.021;

  return (
    <View style={{ width: size, height: size }}>
      <Rings size={size} />
      <Svg height={size} style={styles.fill} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} width={size}>
        {/* Cutlery uses the same white as the plate so it stays clearly readable. */}
        <G transform="rotate(-7 95 340)">
          <Path
            d="M82 258h26v18c0 9-5 14-13 16-8-2-13-7-13-16zM87 258h2v22h-2zM94 258h2v22h-2zM101 258h2v22h-2z"
            fill={scene.card}
            fillRule="evenodd"
          />
          <Rect fill={scene.card} height={16} rx={5} width={10} x={90} y={286} />
          <Rect fill={scene.card} height={126} rx={4} width={8} x={91} y={296} />
        </G>
        <G transform="rotate(7 456 340)">
          <Path d="M451 300h10v114c0 6-2 9-5 9s-5-3-5-9z" fill={scene.card} />
          <Ellipse cx={456} cy={284} fill={scene.card} rx={17} ry={23} />
          <Ellipse cx={456} cy={285} fill={scene.paper} rx={10.5} ry={15.5} />
        </G>

        <Ellipse cx={280} cy={440} fill={scene.shadow} rx={154} ry={24} />
        <Ellipse
          cx={280}
          cy={348}
          fill={scene.card}
          rx={152}
          ry={98}
          stroke={scene.cardLine}
          strokeWidth={1.5}
        />
        <Ellipse cx={280} cy={346} fill={scene.paper} rx={120} ry={75} stroke={scene.faint} />
        <Ellipse cx={280} cy={344} fill="none" rx={103} ry={63} stroke={scene.faint} />
        {/* Warm food mound with a few chunkier bites. */}
        <Ellipse cx={280} cy={350} fill={scene.food} rx={88} ry={50} />
        <Ellipse cx={272} cy={340} fill={scene.foodLight} rx={72} ry={38} />
        <Circle cx={248} cy={344} fill={scene.foodDeep} opacity={0.75} r={13} />
        <Circle cx={303} cy={357} fill={scene.foodDeep} opacity={0.7} r={10} />
        <Circle cx={292} cy={330} fill={scene.foodDeep} opacity={0.6} r={7} />
        <Circle cx={258} cy={365} fill={scene.foodDeep} opacity={0.6} r={6} />
        {/* Loose rice grains keep the plate reading as a meal, not a pastry. */}
        <Ellipse
          cx={238}
          cy={332}
          fill={scene.paper}
          rx={6}
          ry={3.2}
          transform="rotate(-24 238 332)"
        />
        <Ellipse
          cx={266}
          cy={322}
          fill={scene.paper}
          rx={6}
          ry={3.2}
          transform="rotate(12 266 322)"
        />
        <Ellipse
          cx={300}
          cy={342}
          fill={scene.paper}
          rx={5.5}
          ry={3}
          transform="rotate(-32 300 342)"
        />
        <Ellipse
          cx={276}
          cy={372}
          fill={scene.paper}
          rx={6}
          ry={3.2}
          transform="rotate(18 276 372)"
        />
        <Ellipse
          cx={318}
          cy={368}
          fill={scene.paper}
          rx={5}
          ry={2.8}
          transform="rotate(-12 318 368)"
        />
        <Ellipse
          cx={246}
          cy={358}
          fill={scene.paper}
          rx={5}
          ry={2.8}
          transform="rotate(8 246 358)"
        />
      </Svg>

      <Dots size={size} />

      {/* Discounted listing card, floating above the plate. */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: size * 0.635,
            top: size * 0.221,
            width: size * 0.296,
            padding: pad,
            borderRadius: radius,
            backgroundColor: scene.card,
            boxShadow: scene.cardShadow,
          },
          cardFloat,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: pad }}>
          <View
            style={{
              width: size * 0.062,
              height: size * 0.062,
              borderRadius: size * 0.019,
              backgroundColor: scene.paper,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: size * 0.022,
                height: size * 0.022,
                borderRadius: size * 0.011,
                backgroundColor: theme.colors.primary,
              }}
            />
          </View>
          <View style={{ flex: 1, gap: size * 0.008 }}>
            <View
              style={{
                height: size * 0.013,
                width: '82%',
                borderRadius: 99,
                backgroundColor: scene.faint,
              }}
            />
            <View
              style={{
                height: size * 0.011,
                width: '52%',
                borderRadius: 99,
                backgroundColor: scene.paper,
              }}
            />
          </View>
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: size * 0.018,
          }}
        >
          <View
            style={{
              paddingHorizontal: size * 0.016,
              paddingVertical: size * 0.007,
              borderRadius: 99,
              backgroundColor: scene.amberSoft,
            }}
          >
            <SceneText color={scene.amberInk} size={size * 0.022} variant="labelMd">
              -40%
            </SceneText>
          </View>
          <View
            style={{
              paddingHorizontal: size * 0.016,
              paddingVertical: size * 0.007,
              borderRadius: 99,
              backgroundColor: theme.colors.primary,
            }}
          >
            <SceneText color={theme.colors.onPrimary} size={size * 0.021} variant="labelMd">
              Ambil
            </SceneText>
          </View>
        </View>
      </Animated.View>

      {/* A second, smaller listing peeking in from the left. */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: size * 0.07,
            top: size * 0.35,
            width: size * 0.229,
            padding: pad * 0.9,
            borderRadius: radius * 0.9,
            backgroundColor: scene.card,
            boxShadow: scene.cardShadow,
          },
          cardFloatSlow,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: pad * 0.8 }}>
          <View
            style={{
              width: size * 0.044,
              height: size * 0.044,
              borderRadius: size * 0.022,
              backgroundColor: scene.paper,
            }}
          />
          <View style={{ flex: 1, gap: size * 0.007 }}>
            <View
              style={{
                height: size * 0.011,
                width: '78%',
                borderRadius: 99,
                backgroundColor: scene.faint,
              }}
            />
            <View
              style={{
                height: size * 0.009,
                width: '48%',
                borderRadius: 99,
                backgroundColor: scene.paper,
              }}
            />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function ReserveScene({ active, size }: { active: boolean; size: number }) {
  const theme = useTheme();
  const sweep = useLoop(active, theme.motion.onboardingClockMs, {
    reverse: false,
    easing: Easing.linear,
  });

  const handStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sweep.get() * 360}deg` }],
  }));

  const clockBox = size * 0.193;
  const clockLeft = size * 0.682 - clockBox / 2;
  const clockTop = size * 0.4 - clockBox / 2;

  return (
    <View style={{ width: size, height: size }}>
      <Rings size={size} />
      <Svg height={size} style={styles.fill} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} width={size}>
        <Ellipse cx={280} cy={426} fill={scene.shadow} rx={174} ry={28} />
        <Rect fill={scene.card} height={250} rx={34} width={408} x={76} y={150} />
        <Path
          d="M100 322H460"
          fill="none"
          stroke={scene.faint}
          strokeDasharray="6 10"
          strokeWidth={2}
        />
        <Circle
          cx={382}
          cy={224}
          fill={scene.paper}
          r={54}
          stroke={scene.cardLine}
          strokeWidth={2}
        />
        <Circle cx={382} cy={224} fill="none" r={40} stroke={scene.faint} strokeWidth={1.5} />
        <Circle cx={440} cy={434} fill={scene.greenSoft} r={46} stroke={scene.cardLine} />
        <Path
          d="M421 435l13 13 27-30"
          fill="none"
          stroke={scene.greenInk}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={5}
        />
      </Svg>

      <Leaf mirrored size={size} />
      <Dots size={size} />

      <Animated.View
        style={[
          {
            position: 'absolute',
            left: clockLeft,
            top: clockTop,
            width: clockBox,
            height: clockBox,
          },
          handStyle,
        ]}
      >
        <Svg height={clockBox} viewBox="0 0 108 108" width={clockBox}>
          <Path d="M54 26V54" stroke={theme.colors.primary} strokeLinecap="round" strokeWidth={4} />
          <Path
            d="M54 54l20 12"
            opacity={0.55}
            stroke={theme.colors.primary}
            strokeLinecap="round"
            strokeWidth={3}
          />
          <Circle cx={54} cy={54} fill={theme.colors.primary} r={4} />
        </Svg>
      </Animated.View>

      <View
        style={{
          position: 'absolute',
          left: size * 0.186,
          top: size * 0.319,
          width: size * 0.36,
        }}
      >
        <SceneText
          color={scene.muted}
          size={size * 0.019}
          style={{ letterSpacing: size * 0.003, textTransform: 'uppercase' }}
        >
          Reservasi
        </SceneText>
        <SceneText color={scene.ink} size={size * 0.058} variant="metricXl">
          14.30
        </SceneText>
        <SceneText color={scene.muted} size={size * 0.019}>
          Batas ambil
        </SceneText>
        <View
          style={{
            alignSelf: 'flex-start',
            marginTop: size * 0.014,
            paddingHorizontal: size * 0.016,
            paddingVertical: size * 0.007,
            borderRadius: 99,
            backgroundColor: scene.amberSoft,
          }}
        >
          <SceneText color={scene.amberInk} size={size * 0.019} variant="labelMd">
            45 menit
          </SceneText>
        </View>
      </View>

      <View
        style={{
          position: 'absolute',
          right: size * 0.186,
          top: size * 0.6,
          paddingHorizontal: size * 0.022,
          paddingVertical: size * 0.012,
          borderRadius: 99,
          backgroundColor: theme.colors.primary,
        }}
      >
        <SceneText color={theme.colors.onPrimary} size={size * 0.021} variant="labelMd">
          Terkunci
        </SceneText>
      </View>
    </View>
  );
}

const QR_MODULES: readonly [number, number, number, number][] = [
  [58, 134, 30, 30],
  [144, 134, 30, 30],
  [58, 220, 30, 30],
  [98, 142, 10, 10],
  [116, 142, 10, 10],
  [98, 160, 10, 10],
  [134, 160, 10, 10],
  [98, 178, 10, 10],
  [116, 178, 28, 10],
  [98, 196, 10, 10],
  [134, 196, 10, 10],
  [152, 214, 10, 10],
  [116, 214, 10, 10],
  [134, 232, 10, 10],
  [152, 232, 10, 10],
];

function PickupScene({ active, size }: { active: boolean; size: number }) {
  const theme = useTheme();
  const scan = useLoop(active, theme.motion.onboardingScanMs, {
    easing: Easing.linear,
  });

  const qrLeft = size * 0.379;
  const qrTop = size * 0.414;
  const qrSize = size * 0.243;
  const inset = size * 0.012;
  const lineHeight = Math.max(2, size * 0.006);
  const travel = qrSize - inset * 2 - lineHeight;

  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: travel * scan.get() }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Rings size={size} />
      <Svg height={size} style={styles.fill} viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`} width={size}>
        <Ellipse cx={280} cy={446} fill={scene.shadow} rx={150} ry={24} />
        <Rect fill={scene.card} height={334} rx={34} width={232} x={164} y={108} />
        <Rect fill={scene.paper} height={86} rx={20} width={200} x={180} y={126} />
        <Rect fill={scene.ink} height={136} rx={14} width={136} x={212} y={232} />
        {QR_MODULES.map(([x, y, w, h]) => (
          <Rect
            fill={scene.card}
            height={h}
            key={`${x}-${y}`}
            rx={2}
            width={w}
            x={x + 164}
            y={y + 108}
          />
        ))}
        <Rect fill={scene.faint} height={7} rx={3.5} width={136} x={212} y={382} />
        <Rect fill={scene.paper} height={6} rx={3} width={92} x={212} y={398} />
        <Circle cx={398} cy={400} fill={scene.greenSoft} r={46} stroke={scene.cardLine} />
        <Path
          d="M378 401l13 13 27-30"
          fill="none"
          stroke={scene.greenInk}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={5}
        />
      </Svg>

      <Leaf size={size} />
      <Dots size={size} />

      <View
        style={{ position: 'absolute', left: size * 0.346, top: size * 0.254, width: size * 0.31 }}
      >
        <SceneText
          color={scene.muted}
          size={size * 0.018}
          style={{ letterSpacing: size * 0.003, textTransform: 'uppercase' }}
        >
          Kode pesanan
        </SceneText>
        <SceneText color={scene.ink} size={size * 0.036} variant="metricLg">
          4821 9037
        </SceneText>
      </View>

      <Animated.View
        style={[
          {
            position: 'absolute',
            left: qrLeft + inset,
            top: qrTop + inset,
            width: qrSize - inset * 2,
            height: lineHeight,
            borderRadius: 99,
            backgroundColor: scene.lineStrong,
            opacity: 0.9,
          },
          scanStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
});
