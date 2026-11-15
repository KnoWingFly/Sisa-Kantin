import type { AppLanguage } from '@/i18n';
import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

export type Profile = Pick<
  Database['public']['Tables']['profiles']['Row'],
  'id' | 'display_name' | 'role' | 'canteen_id' | 'preferred_language'
>;

export const profileQueryKey = (userId: string) => ['profile', userId] as const;

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, role, canteen_id, preferred_language')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data;
}

/** Renames the signed-in account. The session provider refetches the profile afterwards. */
export async function updateDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', userId);
  if (error) throw error;
}

export async function saveLanguagePreference(userId: string, language: AppLanguage): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ preferred_language: language })
    .eq('id', userId);
  if (error) throw error;
}
