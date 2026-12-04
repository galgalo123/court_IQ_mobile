import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';

import { Avatar, Ionicons, PressableScale, type IconName } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { usePhotos } from '@/contexts/photos-context';
import { deletePhotoOnServer, uploadPhotoOnServer, type PhotoOwner } from '@/lib/api';
import { haptics } from '@/lib/haptics';

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

// Reads the picked image as base64, from the picker's own field or (on the web) from a data address.
export function readPicked(asset: ImagePicker.ImagePickerAsset): { base64: string; contentType: string } | null {
  if (asset.base64) return { base64: asset.base64, contentType: asset.mimeType ?? 'image/jpeg' };
  const match = /^data:(image\/[a-z]+);base64,(.*)$/.exec(asset.uri);
  return match ? { contentType: match[1], base64: match[2] } : null;
}

// An avatar the owner can tap to take a photo, pick one from their library, or remove it. Used for a
// person's own profile photo, a roster player's photo (by the manager) and the team logo.
export function EditablePhoto({
  owner,
  id,
  name,
  uri,
  size = 96,
  square = false,
  label = 'Change photo',
}: {
  owner: PhotoOwner;
  id: number;
  name: string;
  uri: string | null;
  size?: number;
  square?: boolean;
  label?: string;
}) {
  const { user } = useAuth();
  const photos = usePhotos();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function choose(source: 'camera' | 'library') {
    setOpen(false);
    setError('');
    if (!user) return;
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return setError('Allow camera access in Settings to take a photo.');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, base64: true };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets[0]) return;
      const picked = readPicked(result.assets[0]);
      if (!picked) return setError('That image could not be read. Try another one.');
      if (picked.base64.length * 0.75 > MAX_PHOTO_BYTES) return setError('That image is too large. Pick a smaller one.');
      setBusy(true);
      await uploadPhotoOnServer(owner, id, user.serverId, picked.base64, picked.contentType);
      await photos.reload();
      haptics.success();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not save the photo.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setOpen(false);
    if (!user) return;
    setBusy(true);
    try {
      await deletePhotoOnServer(owner, id, user.serverId);
      await photos.reload();
      haptics.success();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the photo.');
    } finally {
      setBusy(false);
    }
  }

  const options: { icon: IconName; text: string; onPress: () => void; danger?: boolean }[] = [
    ...(Platform.OS === 'web' ? [] : [{ icon: 'camera' as IconName, text: 'Take photo', onPress: () => choose('camera') }]),
    { icon: 'images', text: 'Choose from library', onPress: () => choose('library') },
    ...(uri ? [{ icon: 'trash' as IconName, text: 'Remove photo', onPress: remove, danger: true }] : []),
  ];

  return (
    <View style={styles.wrap}>
      <PressableScale haptic="select" onPress={() => setOpen(true)} accessibilityLabel={label} disabled={busy}>
        <Avatar name={name} size={size} uri={uri} square={square} ring />
        <View style={[styles.badge, { right: square ? -4 : 0, bottom: square ? -4 : 0 }]}>
          {busy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="camera" size={15} color="#fff" />}
        </View>
      </PressableScale>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)}>
        <Animated.View entering={FadeIn.duration(150)} style={styles.scrim}>
          <PressableScale haptic="none" scaleTo={1} onPress={() => setOpen(false)} style={StyleSheet.absoluteFill} accessibilityLabel="Close" />
          <Animated.View entering={SlideInDown.springify().damping(18)} style={styles.sheet}>
            <View style={styles.grabber} />
            <Text style={styles.title}>{label}</Text>
            {options.map((o) => (
              <PressableScale key={o.text} haptic="tap" onPress={o.onPress} style={styles.option}>
                <Ionicons name={o.icon} size={20} color={o.danger ? palette.error : palette.text} />
                <Text style={[styles.optionText, o.danger && { color: palette.error }]}>{o.text}</Text>
              </PressableScale>
            ))}
            <PressableScale haptic="tap" onPress={() => setOpen(false)} style={styles.cancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </PressableScale>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  badge: { position: 'absolute', width: 32, height: 32, borderRadius: 16, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: palette.background },
  error: { color: palette.error, fontSize: 13, fontWeight: '600', textAlign: 'center', maxWidth: 260 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: palette.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 40, gap: 10, borderWidth: 1, borderColor: palette.border },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: palette.borderStrong, marginBottom: 6 },
  title: { color: palette.text, fontSize: 20, fontWeight: '900', marginBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 56, paddingHorizontal: 16, borderRadius: 16, backgroundColor: palette.raised },
  optionText: { color: palette.text, fontSize: 16, fontWeight: '700' },
  cancel: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.borderStrong, marginTop: 4 },
  cancelText: { color: palette.muted, fontSize: 16, fontWeight: '700' },
});
