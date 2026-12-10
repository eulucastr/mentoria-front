import { supabase } from '@/lib/supabase';
import { getRemoteUserId, whenSaved } from '@/lib/remote';
import { getProfile, setAvatarUrl } from '@/lib/profile';

const BUCKET = 'avatars';
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** Why the file can't be a profile photo, or null when it can. */
export function avatarFileError(file: File): string | null {
  if (!AVATAR_TYPES.includes(file.type)) return 'Use uma imagem JPG, PNG, WebP ou GIF.';
  if (file.size > AVATAR_MAX_BYTES) return 'A imagem deve ter no máximo 2 MB.';
  return null;
}

/** The storage path of a photo this app uploaded, or null for other URLs (e.g. the Google picture). */
function storagePath(url: string | null): string | null {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const at = url?.indexOf(marker) ?? -1;
  return url && at >= 0 ? decodeURIComponent(url.slice(at + marker.length).split('?')[0]) : null;
}

/** Deletes an earlier uploaded photo once the new URL is saved. Failing to delete only leaves a stray file. */
async function removeOld(oldUrl: string | null) {
  const path = storagePath(oldUrl);
  if (!path) return;
  await whenSaved();
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.warn('Removing the old profile photo failed', error);
}

/** Uploads the photo to the user's own folder and makes it the profile photo. */
export async function uploadAvatar(file: File) {
  const userId = getRemoteUserId();
  if (!userId) throw new Error('Not signed in');
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: '3600' });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  const oldUrl = getProfile().avatar_url;
  setAvatarUrl(data.publicUrl);
  void removeOld(oldUrl);
}

/** Removes the profile photo; the interface shows initials instead. */
export function removeAvatar() {
  const oldUrl = getProfile().avatar_url;
  setAvatarUrl('');
  void removeOld(oldUrl);
}
