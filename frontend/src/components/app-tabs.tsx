import { NativeTabs, type MaterialIcon, type SFSymbolIcon } from 'expo-router/unstable-native-tabs';

import { palette } from '@/constants/palette';

type Tab = { name: string; label: string; sf: SFSymbolIcon['sf']; md: MaterialIcon['md'] };

// The bottom tab bar, styled the same for every role: native on iOS and Android, orange when selected.
export function AppTabs({ tabs }: { tabs: Tab[] }) {
  return (
    <NativeTabs
      backgroundColor={palette.canvas}
      tintColor={palette.accent}
      indicatorColor={palette.accentSoft}
      iconColor={{ default: palette.muted, selected: palette.accent }}
      labelStyle={{ default: { color: palette.muted }, selected: { color: palette.accent } }}
      rippleColor={palette.accentSoft}
    >
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
