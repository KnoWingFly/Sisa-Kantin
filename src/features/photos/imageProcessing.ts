import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { supabase } from '@/lib/supabase';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Native pickers may hand over HEIC/HEIF (iPhone); they are converted to JPEG before upload. */
export const NATIVE_EXTRA_TYPES = ['image/heic', 'image/heif'] as const;
/** Decoding is bounded by pixels, not bytes: a tiny PNG can claim huge dimensions. */
export const MAX_PIXELS = 40_000_000;
/** Largest file accepted before re-encoding (phones produce big photos). */
export const MAX_INPUT_BYTES = 10 * 1024 * 1024;
/** The bucket limit (migration 20261028000300_storage.sql). */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.7;

export type PhotoErrorKey =
  'photo.errors.type' | 'photo.errors.tooLarge' | 'photo.errors.processing' | 'photo.errors.upload';

/** A photo that has been resized and re-encoded on the device, ready to upload. */
export type PreparedPhoto = { uri: string; width: number; height: number };

/** Checks what the browser / picker reports about a file before we touch it. */
export function validateImageFile(
  file: { type?: string | null; size?: number | null },
  options: { allowHeic?: boolean } = {},
): PhotoErrorKey | null {
  const type = (file.type ?? '').toLowerCase();
  const allowed: readonly string[] = options.allowHeic
    ? [...ALLOWED_IMAGE_TYPES, ...NATIVE_EXTRA_TYPES]
    : ALLOWED_IMAGE_TYPES;
  if (!allowed.includes(type)) return 'photo.errors.type';
  if (typeof file.size === 'number' && file.size > MAX_INPUT_BYTES) return 'photo.errors.tooLarge';
  return null;
}

/** Too many pixels to decode safely (see MAX_PIXELS). */
export function exceedsPixelLimit(width: number, height: number): boolean {
  return width * height > MAX_PIXELS;
}

/** MIME type from a file name or URI when the picker does not report one. */
export function guessImageType(nameOrUri: string | null | undefined): string | null {
  const ext = /\.([a-z0-9]+)(?:\?.*)?$/i.exec(nameOrUri ?? '')?.[1]?.toLowerCase();
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    default:
      return null;
  }
}

/** Size to fit inside MAX_DIMENSION, keeping the aspect ratio; never upscales. */
export function fitWithin(
  width: number,
  height: number,
  max = MAX_DIMENSION,
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || (width <= max && height <= max)) return { width, height };
  const scale = max / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Resizes and re-encodes to JPEG. Decoding to a bitmap and encoding again drops the
 * original EXIF metadata (location, device), which we never want to upload.
 */
export async function prepareImage(
  uri: string,
  width: number,
  height: number,
): Promise<PreparedPhoto> {
  if (exceedsPixelLimit(width, height)) throw new Error('photo.errors.tooLarge');
  const target = fitWithin(width, height);
  const context = ImageManipulator.manipulate(uri);
  try {
    if (target.width > 0 && (target.width !== width || target.height !== height)) {
      context.resize({ width: target.width, height: target.height });
    }
    const image = await context.renderAsync();
    try {
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
      return { uri: saved.uri, width: saved.width, height: saved.height };
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

/** Frees the in-memory copy of a prepared photo on web (no-op for native file URIs). */
export function releasePhoto(photo: PreparedPhoto | null): void {
  if (photo && photo.uri.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(photo.uri);
  }
}

/** Best-effort removal of an uploaded photo that ended up unused (e.g. create_listing failed). */
export async function removeUploadedPhoto(path: string): Promise<void> {
  await supabase.storage.from('listing-photos').remove([path]);
}

/** Uploads a prepared photo to "<canteenId>/<uuid>.jpg" in the private bucket; returns the path. */
export async function uploadListingPhoto(canteenId: string, photo: PreparedPhoto): Promise<string> {
  const response = await fetch(photo.uri);
  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_UPLOAD_BYTES) throw new Error('photo.errors.tooLarge');
  const path = `${canteenId}/${randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from('listing-photos')
    .upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error('photo.errors.upload');
  return path;
}
