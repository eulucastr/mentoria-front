import { useSyncExternalStore } from 'react';
import { saveUserFields } from '@/lib/remote';

/** The signed-in user's public profile, kept on their row of public.users. Every user is in the ranking. */
export interface Profile {
  full_name: string | null;
  /** Profile photo URL; empty when the user removed it, null before it is loaded. */
  avatar_url: string | null;
  display_name: string | null;
  /** Hides the user's photo in the ranking. */
  hide_ranking_avatar: boolean;
}

export const EMPTY_PROFILE: Profile = {
  full_name: null,
  avatar_url: null,
  display_name: null,
  hide_ranking_avatar: false,
};

let profile: Profile = EMPTY_PROFILE;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, () => profile);
}

export function getProfile(): Profile {
  return profile;
}

/** Replaces the profile, e.g. with what was loaded from Supabase. Saves nothing. */
export function replaceProfile(next: Profile) {
  profile = next;
  listeners.forEach((listener) => listener());
}

/**
 * The name others see: the chosen one, or "Lucas Torres" -> "Lucas T.", or "Estudante".
 * Same rule as the get_ranking database function.
 */
export function rankingName({ display_name, full_name }: Profile): string {
  if (display_name?.trim()) return display_name.trim();
  const words = (full_name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0]} ${words[words.length - 1][0].toUpperCase()}.`;
  return words[0] ?? 'Estudante';
}

/** An empty name clears the choice, so the ranking falls back to first name + last initial. */
export function setDisplayName(name: string) {
  const displayName = name.trim() || null;
  replaceProfile({ ...profile, display_name: displayName });
  saveUserFields({ display_name: displayName });
}

export function setHideRankingAvatar(hide: boolean) {
  replaceProfile({ ...profile, hide_ranking_avatar: hide });
  saveUserFields({ hide_ranking_avatar: hide });
}

export function setFullName(name: string) {
  const fullName = name.trim();
  replaceProfile({ ...profile, full_name: fullName });
  saveUserFields({ full_name: fullName });
}

/** Saves the photo URL; an empty string removes the photo. */
export function setAvatarUrl(url: string) {
  replaceProfile({ ...profile, avatar_url: url });
  saveUserFields({ avatar_url: url });
}
