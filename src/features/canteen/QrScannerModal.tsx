import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Icon, IconButton, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type QrScannerModalProps = {
  visible: boolean;
  onClose: () => void;
  /** Called once with the raw QR payload; the caller validates it. */
  onScanned: (data: string) => void;
};

/**
 * Full-screen camera with a framed square that reads QR codes only (expo-camera CameraView,
 * native builds). The first scan closes the modal; repeated scans while handling one are ignored.
 * Without permission or a camera it explains why and manual entry keeps working.
 */
export function QrScannerModal({ visible, onClose, onScanned }: QrScannerModalProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [mountError, setMountError] = useState(false);
  const handled = useRef(false);

  function handleScan(result: BarcodeScanningResult) {
    if (handled.current) return;
    handled.current = true;
    onScanned(result.data);
  }

  function close() {
    onClose();
  }

  let body: React.ReactNode;
  if (!permission) {
    body = <Message icon="camera" text={t('confirm.scanner.checking')} />;
  } else if (!permission.granted) {
    body = (
      <Message
        icon="camera-off"
        text={
          permission.canAskAgain ? t('confirm.scanner.permission') : t('confirm.scanner.denied')
        }
        action={
          permission.canAskAgain ? (
            <Button
              label={t('confirm.scanner.allow')}
              onPress={() => void requestPermission()}
              testID="scanner-allow"
            />
          ) : null
        }
      />
    );
  } else if (mountError) {
    body = <Message icon="camera-off" text={t('confirm.scanner.noCamera')} />;
  } else {
    body = (
      <View style={styles.cameraWrap}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={handleScan}
          onMountError={() => setMountError(true)}
          testID="scanner-camera"
        />
        <View style={styles.overlay} pointerEvents="none">
          <View style={styles.frame} />
          <AppText variant="bodyMedium" color="onHero" align="center" style={styles.hint}>
            {t('confirm.scanner.hint')}
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <Modal
      visible={visible}
      // Native only: the platform's full-screen slide; none with reduced motion.
      animationType={motionEnabled ? 'slide' : 'none'}
      presentationStyle="fullScreen"
      onRequestClose={close}
      onShow={() => {
        handled.current = false;
        setMountError(false);
      }}
    >
      <View style={styles.root}>
        {body}
        <View style={[styles.top, { paddingTop: insets.top + theme.spacing.sm }]}>
          <AppText variant="titleMd" color="onHero" style={styles.title}>
            {t('confirm.scanner.title')}
          </AppText>
          <IconButton
            icon="x"
            tone="hero"
            accessibilityLabel={t('common.close')}
            onPress={close}
            testID="scanner-close"
          />
        </View>
      </View>
    </Modal>
  );
}

function Message({
  icon,
  text,
  action,
}: {
  icon: 'camera' | 'camera-off';
  text: string;
  action?: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.message}>
      <Icon name={icon} size="xl" color="onHero" />
      <AppText color="onHero" align="center" role="alert">
        {text}
      </AppText>
      {action}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.navy },
  cameraWrap: { flex: 1 },
  camera: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.lg,
    backgroundColor: t.colors.scannerShade,
  },
  frame: {
    width: t.layout.scannerBox,
    height: t.layout.scannerBox,
    borderRadius: t.radius.card,
    borderWidth: t.layout.scannerBorder,
    borderColor: t.colors.scannerFrame,
  },
  hint: { maxWidth: t.layout.scannerBox + t.spacing.xxl },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.layout.gutter,
  },
  title: { flex: 1 },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.xl,
  },
}));
