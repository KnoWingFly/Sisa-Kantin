import { z } from 'zod';

const publicConfigSchema = z.object({
  url: z.url(),
  anonKey: z.string().min(20),
});

export type PublicConfig = z.infer<typeof publicConfigSchema>;

/**
 * Reads the only two values allowed in the client bundle. Returns null when they
 * are missing or malformed so the UI can show a friendly configuration error.
 * process.env.EXPO_PUBLIC_* must be accessed statically for Expo to inline them.
 */
export function readPublicConfig(
  env: { url?: string; anonKey?: string } = {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  },
): PublicConfig | null {
  const parsed = publicConfigSchema.safeParse(env);
  return parsed.success ? parsed.data : null;
}
