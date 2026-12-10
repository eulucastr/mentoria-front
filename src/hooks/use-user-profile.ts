import { useAuth } from '@/contexts/auth-context';
import { useProfile } from '@/lib/profile';
import type { UserProfile } from '@/types/user';

/**
 * What the interface shows about the signed-in user: the name and photo saved on their users row,
 * falling back to what the sign-in provider gave (Google fills both; e-mail sign-ins only have the address).
 * An empty saved photo means the user removed it, so it does not fall back.
 */
export function useUserProfile(): UserProfile | null {
  const { user } = useAuth();
  const profile = useProfile();
  if (!user) return null;
  const { full_name, name, avatar_url, picture } = user.user_metadata;
  const email = user.email ?? '';
  return {
    name: profile.full_name?.trim() || full_name || name || email.split('@')[0],
    email,
    avatar: profile.avatar_url ?? avatar_url ?? picture ?? '',
  };
}
