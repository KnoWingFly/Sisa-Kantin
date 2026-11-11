import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { usePhotoUrl } from '@/features/photos/usePhotoUrl';
import { makeStyles, useTheme } from '@/theme';

import { categoryIcon } from './categoryIcon';
import { Icon } from './Icon';
import { Skeleton } from './Skeleton';

type PhotoThumbProps = {
  /** Storage path of the private photo; null shows the placeholder. */
  path: string | null | undefined;
  /** Screen-reader name: the item name. */
  label: string;
  category?: string | null;
  /** 'thumb' is a 56px square; 'card' 16:10; 'hero' 4:3 (16:10 when `wide`); 'fill' covers its parent. */
  variant?: 'thumb' | 'card' | 'hero' | 'fill';
  wide?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Food photo through the signed-URL helper, with a skeleton while loading and a tinted gradient
 * with the category icon when there is no photo (never a broken image or a blank box).
 */
export function PhotoThumb(props: PhotoThumbProps) {
  // No path: the placeholder needs no signed URL (and no query client).
  return props.path ? <RemotePhoto {...props} path={props.path} /> : <Placeholder {...props} />;
}

function useFrame({ variant = 'card', wide = false, style }: PhotoThumbProps) {
  const styles = useStyles();
  return [
    styles.frame,
    variant === 'fill'
      ? styles.fill
      : variant === 'thumb'
        ? styles.thumb
        : variant === 'hero' && !wide
          ? styles.hero
          : styles.card,
    style,
  ];
}

function Placeholder(props: PhotoThumbProps) {
  const { label, category, variant = 'card', testID } = props;
  const styles = useStyles();
  const theme = useTheme();
  const frame = useFrame(props);
  return (
    <LinearGradient
      colors={[theme.colors.primarySoft, theme.colors.surfaceAlt]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[frame, styles.placeholder]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      testID={testID ? `${testID}-placeholder` : 'photo-placeholder'}
    >
      <Icon
        name={categoryIcon(category)}
        size={variant === 'thumb' ? 'default' : 'xl'}
        color="primary"
      />
    </LinearGradient>
  );
}

function RemotePhoto(props: PhotoThumbProps & { path: string }) {
  const { path, label, variant = 'card', testID } = props;
  const styles = useStyles();
  const theme = useTheme();
  const frame = useFrame(props);
  const { url, loading, refresh } = usePhotoUrl(path);
  // The URL that failed to load and whether a fresh URL was already requested once.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [retried, setRetried] = useState(false);
  const failed = url !== null && url === failedUrl;
  // True until the image bytes arrive; a skeleton (and spinner) sits under the fading-in photo.
  const [loaded, setLoaded] = useState(false);

  if (loading) {
    return (
      <View style={frame} testID={testID}>
        <Skeleton height="100%" radius={variant === 'thumb' ? 'sm' : 'md'} />
      </View>
    );
  }
  if (!url || failed) return <Placeholder {...props} />;

  return (
    <View style={frame} testID={testID}>
      <Image
        source={{ uri: url }}
        style={styles.image}
        contentFit="cover"
        transition={theme.motion.base}
        cachePolicy="memory-disk"
        accessibilityLabel={label}
        accessible
        onLoad={() => setLoaded(true)}
        onError={() => {
          // An expired signed URL: fetch a fresh one once; after that show the placeholder.
          setFailedUrl(url);
          if (!retried) {
            setRetried(true);
            refresh();
          }
        }}
      />
      {loaded ? null : (
        <View style={styles.loadingOverlay} pointerEvents="none" aria-hidden>
          <Skeleton height="100%" radius={variant === 'thumb' ? 'sm' : 'md'} />
          {variant === 'thumb' ? null : (
            <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  frame: { overflow: 'hidden', backgroundColor: t.colors.surfaceAlt },
  thumb: { width: t.layout.thumbSize, height: t.layout.thumbSize, borderRadius: t.radius.thumb },
  // Expands to its positioned parent (featured offer on desktop).
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: t.radius.lg,
  },
  card: { width: '100%', aspectRatio: 16 / 10, borderRadius: t.radius.thumb },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: t.radius.lg },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: { position: 'absolute' },
}));
