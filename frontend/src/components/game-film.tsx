import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorText, GhostButton, GradientButton, IconButton, Ionicons, PressableScale, SectionTitle, Segmented } from '@/components/kit';
import { palette } from '@/constants/palette';
import { useAuth } from '@/contexts/auth-context';
import { formatBytes, linkSource, TITLE_SUGGESTIONS, youtubeId, youtubeThumbnail } from '@/features/footage';
import {
  addFootageLinkOnServer,
  deleteFootageOnServer,
  footageVideoUrl,
  getFootageOnServer,
  uploadFootageOnServer,
  type Footage,
} from '@/lib/api';
import { haptics } from '@/lib/haptics';

// Game film on the game page: links (YouTube and others) and uploaded videos for film study. The manager
// and head coach can add and remove film; everyone on the team can watch.
export function GameFilm({ fixtureId }: { fixtureId: number }) {
  const { user } = useAuth();
  const [film, setFilm] = useState<Footage[] | null>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const userId = user?.serverId;
  const canEdit = user?.role === 'Manager' || user?.role === 'Coach';

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setFilm(await getFootageOnServer(fixtureId, userId));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the game film.');
    }
  }, [fixtureId, userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!user) return null;
  if (film && film.length === 0 && !canEdit) return null; // nothing to show players yet

  async function open(f: Footage) {
    haptics.select();
    if (f.kind === 'VIDEO') {
      const url = footageVideoUrl(f);
      if (url) router.push({ pathname: '/film/[id]', params: { id: String(f.id), url, title: f.title } });
      return;
    }
    if (!f.url) return;
    // YouTube links open the YouTube app when it's installed; anything else opens in an in-app browser.
    if (youtubeId(f.url)) await Linking.openURL(f.url);
    else await WebBrowser.openBrowserAsync(f.url);
  }

  async function remove(f: Footage) {
    if (!userId) return;
    try {
      await deleteFootageOnServer(f.id, userId);
      haptics.success();
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the video.');
    }
  }

  return (
    <View style={styles.section}>
      <SectionTitle title="Game film" action={canEdit ? 'Add film' : undefined} onAction={canEdit ? () => setAdding(true) : undefined} />
      <ErrorText>{error}</ErrorText>
      {film && film.length === 0 ? (
        <PressableScale onPress={() => setAdding(true)} style={styles.empty}>
          <Ionicons name="videocam-outline" size={22} color={palette.accent} />
          <View style={styles.flex}>
            <Text style={styles.emptyTitle}>Add the game film</Text>
            <Text style={styles.emptyBody}>Paste a YouTube link or upload the video so the team can review it.</Text>
          </View>
          <Ionicons name="add-circle" size={24} color={palette.accent} />
        </PressableScale>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {(film ?? []).map((f, i) => (
          <Animated.View key={f.id} entering={FadeInDown.delay(i * 60)}>
            <FilmCard film={f} onPress={() => open(f)} onRemove={canEdit ? () => remove(f) : undefined} />
          </Animated.View>
        ))}
      </ScrollView>
      {adding ? <AddFilmSheet fixtureId={fixtureId} userId={user.serverId} onClose={() => setAdding(false)} onAdded={load} /> : null}
    </View>
  );
}

function FilmCard({ film, onPress, onRemove }: { film: Footage; onPress: () => void; onRemove?: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const thumb = film.kind === 'LINK' ? youtubeThumbnail(film.url) : null;
  return (
    <PressableScale onPress={onPress} style={styles.card} accessibilityLabel={`Watch ${film.title}`}>
      <View style={styles.thumb}>
        {thumb ? <Image source={{ uri: thumb }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
        <View style={styles.play}>
          <Ionicons name="play" size={22} color="#fff" />
        </View>
        <View style={styles.sourceTag}>
          <Ionicons name={film.kind === 'VIDEO' ? 'cloud-done' : 'link'} size={11} color="#fff" />
          <Text style={styles.sourceText}>{film.kind === 'VIDEO' ? 'Uploaded' : linkSource(film.url)}</Text>
        </View>
      </View>
      <View style={styles.cardBody}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {film.title}
          </Text>
          <Text style={styles.cardMeta}>{film.kind === 'VIDEO' ? formatBytes(film.sizeBytes) : 'Opens in a new window'}</Text>
        </View>
        {onRemove ? (
          <PressableScale
            haptic="warning"
            onPress={() => (confirm ? onRemove() : setConfirm(true))}
            style={[styles.remove, confirm && styles.removeConfirm]}
            accessibilityLabel={confirm ? 'Tap again to remove' : `Remove ${film.title}`}
          >
            <Ionicons name={confirm ? 'checkmark' : 'trash-outline'} size={16} color={confirm ? '#fff' : palette.muted} />
          </PressableScale>
        ) : null}
      </View>
    </PressableScale>
  );
}

// Adds film by link or by uploading a video from the phone.
function AddFilmSheet({ fixtureId, userId, onClose, onAdded }: { fixtureId: number; userId: number; onClose: () => void; onAdded: () => void }) {
  const [mode, setMode] = useState<'link' | 'upload'>('link');
  const [title, setTitle] = useState('Full game');
  const [url, setUrl] = useState('');
  const [video, setVideo] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bar = useAnimatedStyle(() => ({ width: withTiming(`${Math.round((progress ?? 0) * 100)}%`, { duration: 250 }) }));

  async function pickVideo() {
    setError('');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      // Keep the original file instead of re-encoding it, which can take minutes for a full game.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    if (!result.canceled && result.assets[0]) {
      haptics.select();
      setVideo(result.assets[0]);
    }
  }

  async function save() {
    if (!title.trim()) {
      haptics.warning();
      return setError('Give the video a title, like Full game or Highlights.');
    }
    setError('');
    setBusy(true);
    try {
      if (mode === 'link') {
        if (!/^https?:\/\/\S+$/i.test(url.trim())) {
          haptics.warning();
          setBusy(false);
          return setError('Paste the full link, starting with https://');
        }
        await addFootageLinkOnServer(fixtureId, userId, title.trim(), url.trim());
      } else {
        if (!video) {
          haptics.warning();
          setBusy(false);
          return setError('Choose the video from your phone first.');
        }
        const type = video.mimeType ?? 'video/mp4';
        const name = video.fileName ?? `game.${type.includes('quicktime') ? 'mov' : 'mp4'}`;
        // On the web the picked file is a browser blob; on phones the upload reads straight from the file.
        const blob = Platform.OS === 'web' ? await (await fetch(video.uri)).blob() : undefined;
        setProgress(0);
        await uploadFootageOnServer(fixtureId, userId, title.trim(), { uri: video.uri, name, type, blob }, setProgress);
      }
      haptics.success();
      onAdded();
      onClose();
    } catch (e) {
      haptics.error();
      setError(e instanceof Error ? e.message : 'Could not add the video.');
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={busy ? undefined : onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHead}>
          <View>
            <Text style={styles.kicker}>FILM STUDY</Text>
            <Text style={styles.sheetTitle}>Add game film</Text>
          </View>
          {!busy ? <IconButton icon="close" accessibilityLabel="Close" onPress={onClose} /> : null}
        </View>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            <Segmented
              value={mode}
              onChange={(m) => {
                setMode(m);
                setError('');
              }}
              options={[
                { value: 'link', label: 'Paste a link' },
                { value: 'upload', label: 'Upload a video' },
              ]}
            />

            <Text style={styles.label}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={80}
              placeholder="Full game"
              placeholderTextColor={palette.faint}
              selectionColor={palette.accent}
              style={styles.input}
              accessibilityLabel="Video title"
            />
            <View style={styles.chips}>
              {TITLE_SUGGESTIONS.map((s) => (
                <PressableScale key={s} haptic="select" onPress={() => setTitle(s)} style={[styles.chip, title === s && styles.chipOn]}>
                  <Text style={[styles.chipText, title === s && styles.chipTextOn]}>{s}</Text>
                </PressableScale>
              ))}
            </View>

            {mode === 'link' ? (
              <Animated.View entering={FadeIn} style={styles.gap}>
                <Text style={styles.label}>Link</Text>
                <TextInput
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  placeholder="https://youtube.com/watch?v=…"
                  placeholderTextColor={palette.faint}
                  selectionColor={palette.accent}
                  style={styles.input}
                  accessibilityLabel="Video link"
                />
                {youtubeThumbnail(url) ? (
                  <Image source={{ uri: youtubeThumbnail(url)! }} style={styles.preview} contentFit="cover" transition={200} />
                ) : null}
                <Text style={styles.hint}>YouTube, Google Drive, Hudl, Vimeo or any web link. Unlisted YouTube videos work well for team film.</Text>
              </Animated.View>
            ) : (
              <Animated.View entering={FadeIn} style={styles.gap}>
                <PressableScale onPress={pickVideo} style={styles.pick} disabled={busy}>
                  <Ionicons name={video ? 'film' : 'cloud-upload-outline'} size={26} color={palette.accent} />
                  <View style={styles.flex}>
                    <Text style={styles.pickTitle} numberOfLines={1}>
                      {video ? (video.fileName ?? 'Video selected') : 'Choose a video from your phone'}
                    </Text>
                    <Text style={styles.pickBody}>
                      {video ? [formatBytes(video.fileSize), video.duration ? `${Math.round(video.duration / 60000)} min` : ''].filter(Boolean).join(' · ') || 'Ready to upload' : 'MP4 or MOV, up to 4 GB'}
                    </Text>
                  </View>
                  {video ? <Ionicons name="swap-horizontal" size={20} color={palette.muted} /> : null}
                </PressableScale>
                {progress !== null ? (
                  <View style={styles.progressWrap}>
                    <View style={styles.progressTrack}>
                      <Animated.View style={[styles.progressFill, bar]} />
                    </View>
                    <Text style={styles.progressText}>
                      Uploading {Math.round(progress * 100)}% · keep the app open until it finishes
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.hint}>Stay on the same Wi-Fi as the server. A full game can take a few minutes to upload.</Text>
                )}
              </Animated.View>
            )}

            <ErrorText>{error}</ErrorText>
            <GradientButton label={mode === 'link' ? 'Add link' : 'Upload video'} icon={mode === 'link' ? 'link' : 'cloud-upload'} onPress={save} loading={busy} />
            {!busy ? <GhostButton label="Cancel" onPress={onClose} /> : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: 10 },
  section: { gap: 10 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: palette.borderStrong },
  emptyTitle: { color: palette.text, fontSize: 15, fontWeight: '800' },
  emptyBody: { color: palette.muted, fontSize: 13, lineHeight: 18 },
  strip: { gap: 12, paddingRight: 8 },
  card: { width: 236, borderRadius: 18, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, overflow: 'hidden' },
  thumb: { height: 132, backgroundColor: palette.raised, alignItems: 'center', justifyContent: 'center' },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,107,26,0.92)', alignItems: 'center', justifyContent: 'center', paddingLeft: 3 },
  sourceTag: { position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  sourceText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  cardBody: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  cardTitle: { color: palette.text, fontSize: 15, fontWeight: '800' },
  cardMeta: { color: palette.muted, fontSize: 12 },
  remove: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.raised },
  removeConfirm: { backgroundColor: palette.error },

  sheet: { flex: 1, backgroundColor: palette.background },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 8 },
  kicker: { color: palette.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.6 },
  sheetTitle: { color: palette.text, fontSize: 26, fontWeight: '900' },
  sheetBody: { padding: 20, gap: 14, paddingBottom: 48 },
  label: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  input: { height: 54, borderRadius: 16, borderWidth: 1.5, borderColor: palette.border, backgroundColor: palette.surface, paddingHorizontal: 16, color: palette.text, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -4 },
  chip: { paddingHorizontal: 12, height: 34, borderRadius: 999, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, justifyContent: 'center' },
  chipOn: { borderColor: palette.accent, backgroundColor: palette.accentSoft },
  chipText: { color: palette.muted, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: palette.accent },
  preview: { height: 170, borderRadius: 16, backgroundColor: palette.raised },
  hint: { color: palette.muted, fontSize: 13, lineHeight: 19 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.accent, backgroundColor: palette.accentSoft },
  pickTitle: { color: palette.text, fontSize: 15, fontWeight: '800' },
  pickBody: { color: palette.muted, fontSize: 13 },
  progressWrap: { gap: 8 },
  progressTrack: { height: 10, borderRadius: 5, backgroundColor: palette.raised, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: palette.accent },
  progressText: { color: palette.text, fontSize: 13, fontWeight: '700' },
});
