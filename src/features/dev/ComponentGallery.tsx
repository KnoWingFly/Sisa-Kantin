import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  CountdownPill,
  EmptyState,
  ErrorState,
  HeroCard,
  IconButton,
  JellyRadio,
  ListingCard,
  PhotoThumb,
  PriceTag,
  SegmentedControl,
  Sheet,
  Skeleton,
  SkeletonCard,
  StatTile,
  Stepper,
  Switch,
  TextField,
  Toast,
  Wordmark,
} from '@/components';
import { makeStyles, ThemeScope, type ColorScheme } from '@/theme';

// Fixed sample values; the gallery is not translated (dev only, never shipped to users).
const IN_20_MIN = new Date(Date.now() + 20 * 60_000).toISOString();
const IN_2_HOURS = new Date(Date.now() + 2 * 3_600_000).toISOString();

/** Every shared component in light and dark, for screenshot review (DESIGN.md section 9). */
export function ComponentGallery() {
  const styles = useStyles();
  // ?theme=light|dark shows one column (used by the screenshot run); default shows both.
  const { theme } = useLocalSearchParams<{ theme?: string }>();
  const schemes: ColorScheme[] =
    theme === 'light' || theme === 'dark' ? [theme] : ['light', 'dark'];
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.columns}>
        {schemes.map((scheme) => (
          <ThemeScope key={scheme} scheme={scheme}>
            <GalleryColumn scheme={scheme} />
          </ThemeScope>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function GalleryColumn({ scheme }: { scheme: ColorScheme }) {
  const styles = useStyles();
  const [on, setOn] = useState(true);
  const [count, setCount] = useState(2);
  const [segment, setSegment] = useState<'a' | 'b' | 'c'>('a');
  const [chip, setChip] = useState(true);
  const [jelly, setJelly] = useState('nasi');
  const [sheet, setSheet] = useState(false);
  return (
    <View style={styles.column} testID={`gallery-${scheme}`}>
      <AppText variant="title1" role="heading" aria-level={1}>
        {scheme}
      </AppText>
      <Wordmark />
      <HeroCard>
        <AppText variant="display" color="onHero">
          12 porsi
        </AppText>
        <AppText color="onHeroMuted">Rp 84.000 hemat</AppText>
      </HeroCard>

      <Section title="Button">
        <Button label="Primary" onPress={() => undefined} />
        <Button label="Secondary" variant="secondary" icon="plus" onPress={() => undefined} />
        <Button label="Ghost" variant="ghost" onPress={() => undefined} />
        <Button label="Danger" variant="danger" onPress={() => undefined} />
        <Button label="Loading" loading onPress={() => undefined} />
        <Button label="Disabled" disabled onPress={() => undefined} />
        <Button label="Link" variant="link" onPress={() => undefined} />
        <View style={styles.row}>
          <IconButton icon="copy" accessibilityLabel="Copy" onPress={() => undefined} />
          <IconButton
            icon="trash-2"
            tone="danger"
            accessibilityLabel="Delete"
            onPress={() => undefined}
          />
        </View>
      </Section>

      <Section title="Chip, Badge">
        <View style={styles.wrap}>
          <Chip label="Semua" selected={chip} onPress={() => setChip(!chip)} />
          <Chip label="Kantin A" selected={!chip} onPress={() => setChip(!chip)} />
          <Chip label="Disabled" disabled onPress={() => undefined} />
        </View>
        <View style={styles.wrap}>
          <Badge label="-40%" tone="discount" solid />
          <Badge label="Hemat 40%" tone="discount" />
          <Badge label="Diambil" tone="success" icon="circle-check" />
          <Badge label="Dibatalkan" tone="danger" icon="x" />
          <Badge label="Hampir habis" tone="warning" icon="clock" />
          <Badge label="Info" tone="info" />
          <Badge label="Data simulasi" icon="flask-conical" />
        </View>
      </Section>

      <Section title="Jelly radio">
        <JellyRadio
          label="Jenis makanan"
          options={[
            { value: 'nasi', label: 'Nasi' },
            { value: 'mie', label: 'Mie' },
            { value: 'sayur', label: 'Sayur' },
            { value: 'minuman', label: 'Minuman' },
            { value: 'camilan', label: 'Camilan' },
          ]}
          value={jelly}
          onChange={setJelly}
          wrap
        />
      </Section>

      <Section title="Inputs">
        <TextField label="Nama menu" placeholder="Nasi goreng" helper="Maks. 120 karakter" />
        <TextField
          label="Harga"
          value="abc"
          error="Harga harus angka"
          onChangeText={() => undefined}
        />
        <Switch
          label="Aktif"
          value={on}
          onValueChange={setOn}
          stateLabel={on ? 'Aktif' : 'Nonaktif'}
        />
        <Switch label="Disabled" value={false} onValueChange={() => undefined} disabled />
        <SegmentedControl
          label="Tema"
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'a', label: 'Sistem', icon: 'monitor' },
            { value: 'b', label: 'Terang', icon: 'sun' },
            { value: 'c', label: 'Gelap', icon: 'moon' },
          ]}
        />
        <Stepper label="Porsi" value={count} onChange={setCount} min={1} max={3} />
      </Section>

      <Section title="Offer card (Tiket Pasar)">
        <View style={styles.cardSample}>
          <ListingCard
            title="Ayam Geprek Sambal Bawang"
            canteenName="Kantin Biru"
            location="Gedung B"
            photoPath={null}
            category="Nasi"
            normalPrice={15000}
            discountPrice={9000}
            deadline={IN_2_HOURS}
            consumeBy={IN_2_HOURS}
            available={3}
            total={10}
          />
        </View>
        <View style={styles.cardSample}>
          <ListingCard
            title="Mie Goreng Jawa"
            canteenName="Kantin Merah"
            location="Gedung A"
            photoPath={null}
            category="Mie"
            normalPrice={12000}
            discountPrice={8000}
            deadline={IN_20_MIN}
            consumeBy={IN_2_HOURS}
            available={1}
            total={8}
          />
        </View>
        <View style={styles.cardSample}>
          <ListingCard
            title="Nasi Goreng Kampung"
            canteenName="Kantin Hijau"
            location="Gedung C"
            photoPath={null}
            category="Nasi"
            normalPrice={11000}
            discountPrice={7000}
            deadline={IN_2_HOURS}
            available={0}
            total={10}
          />
        </View>
      </Section>

      <Section title="Price, countdown, stats">
        <PriceTag normalPrice={16000} discountPrice={9000} />
        <PriceTag normalPrice={16000} discountPrice={9000} size="large" />
        <View style={styles.wrap}>
          <CountdownPill deadline={IN_2_HOURS} />
          <CountdownPill deadline={IN_20_MIN} />
        </View>
        <View style={styles.wrap}>
          <StatTile label="Dicatat" value="24" icon="clipboard-list" />
          <StatTile label="Diambil" value="7" icon="circle-check" />
        </View>
      </Section>

      <Section title="Photo">
        <View style={styles.row}>
          <PhotoThumb path={null} label="Mie Ayam" category="Mie" variant="thumb" />
          <PhotoThumb path={null} label="Gado-gado" category="Sayur" variant="thumb" />
        </View>
        <PhotoThumb path={null} label="Nasi Goreng" category="Nasi" />
      </Section>

      <Section title="States">
        <Skeleton width="60%" />
        <SkeletonCard />
        <EmptyState
          title="Belum ada penawaran hari ini"
          message="Cek lagi nanti ya!"
          action={{ label: 'Muat ulang', onPress: () => undefined }}
        />
        <ErrorState message="Gagal memuat data." onRetry={() => undefined} />
        <Toast message="Tersimpan" tone="success" />
        <Button label="Open sheet" variant="secondary" onPress={() => setSheet(true)} />
        <Sheet
          visible={sheet}
          title="Tambah menu"
          onClose={() => setSheet(false)}
          footer={<Button label="Simpan" block onPress={() => setSheet(false)} />}
        >
          <TextField label="Nama menu" />
        </Sheet>
      </Section>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <AppText variant="title3">{title}</AppText>
      {children}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1 },
  columns: { flexDirection: 'row', flexWrap: 'wrap' },
  column: {
    flexGrow: 1,
    flexBasis: 360,
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    backgroundColor: t.colors.bg,
  },
  cardSample: { width: 358, maxWidth: '100%' },
  row: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}));
