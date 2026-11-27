// ============================================================
//  GroupConnect — Supabase Profile Sync Service
// ============================================================

import { getSupabase } from './supabase';
import type { Appearance } from '../shared/types';
import { sanitizeAppearance } from '../shared/types';

export interface UserProfile {
  id: string;
  nickname: string;
  appearance: Appearance;
  character_created?: boolean;
  updated_at?: string;
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data, error } = await sb
      .from('profiles')
      .select('id, nickname, appearance, character_created, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.warn('[ProfileService] Failed to load profile:', error.message);
      return null;
    }

    if (!data) return null;

    return {
      id: data.id,
      nickname: data.nickname,
      appearance: sanitizeAppearance(data.appearance),
      character_created: Boolean(data.character_created),
      updated_at: data.updated_at,
    };
  } catch (err) {
    console.warn('[ProfileService] Error fetching profile:', err);
    return null;
  }
}

export async function saveUserProfile(
  userId: string,
  nickname: string,
  appearance: Appearance
): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb
      .from('profiles')
      .upsert({
        id: userId,
        nickname,
        appearance: sanitizeAppearance(appearance),
        updated_at: new Date().toISOString(),
      });

    if (error) {
      console.error('[ProfileService] Failed to save profile:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[ProfileService] Error upserting profile:', err);
    return false;
  }
}

export interface CreateCharacterResult {
  ok: boolean;
  error?: string;
  isMissingTable?: boolean;
}

/**
 * Creates character once and locks body, skin, and hair.
 */
export async function createCharacterProfile(
  userId: string,
  nickname: string,
  appearance: Appearance
): Promise<CreateCharacterResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'Supabase client not initialized' };

  try {
    const { error } = await sb
      .from('profiles')
      .upsert({
        id: userId,
        nickname,
        appearance: sanitizeAppearance(appearance),
        character_created: true,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      console.error('[ProfileService] Failed to create character:', error.message, error.code);
      const isMissing = error.code === 'PGRST205' || error.message.toLowerCase().includes('profiles');
      return {
        ok: false,
        error: isMissing
          ? "Database table 'public.profiles' does not exist in Supabase (Code: PGRST205). Please run supabase/schema.sql in your Supabase SQL Editor."
          : `Supabase Error (${error.code || 'unknown'}): ${error.message}`,
        isMissingTable: isMissing,
      };
    }
    return { ok: true };
  } catch (err: any) {
    console.error('[ProfileService] Error creating character:', err);
    return { ok: false, error: err?.message || 'Network error connecting to Supabase' };
  }
}

/**
 * Changes ONLY the outfit using the secure update_outfit RPC.
 * Guaranteed never to alter locked body, skin, or hair layers.
 */
export async function updateOutfitProfile(outfit: {
  outfit: string;
  shoes?: string;
  accessory?: string;
}): Promise<Appearance | null> {
  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data, error } = await sb.rpc('update_outfit', {
      p_outfit: outfit,
    });

    if (error) {
      console.error('[ProfileService] update_outfit RPC error:', error.message);
      return null;
    }

    return sanitizeAppearance(data);
  } catch (err) {
    console.error('[ProfileService] Error updating outfit RPC:', err);
    return null;
  }
}
