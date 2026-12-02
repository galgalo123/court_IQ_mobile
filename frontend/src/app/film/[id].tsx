import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/kit';
import { palette } from '@/constants/palette';

// Plays an uploaded game video in the app, with the phone's own controls for seeking, fullscreen and
// picture-in-picture, so coaches can pause and scrub through plays.
export default function FilmScreen() {
  const { url, title } = useLocalSearchParams<{ id: string; url: string; title?: string }>();
  const player = useVideoPlayer(url ? { uri: url } : null, (p) => {
    p.play();
  });

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.top}>
        <IconButton icon="arrow-back" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text style={styles.title} numberOfLines={1}>
          {title || 'Game film'}
        </Text>
        <View style={styles.spacer} />
      </View>
      <View style={styles.stage}>
        <VideoView player={player} style={styles.video} nativeControls fullscreenOptions={{ enable: true }} allowsPictureInPicture contentFit="contain" />
      </View>
      <Text style={styles.hint}>Rotate your phone or tap fullscreen for a bigger view. Drag the bar to jump to a play.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 6 },
  title: { flex: 1, color: palette.text, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  spacer: { width: 44 },
  stage: { flex: 1, justifyContent: 'center' },
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  hint: { color: palette.faint, fontSize: 12, textAlign: 'center', padding: 16 },
});
