import Ionicons from '@expo/vector-icons/Ionicons';
import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';

import { AppBackdrop } from '@/components/AppBackdrop';
import type { IconName } from '@/components/IconButton';
import { MiniPlayer } from '@/components/MiniPlayer';
import { colors } from '@/theme';

const renderTabBar = (props: BottomTabBarProps) => (
  <>
    <MiniPlayer />
    <BottomTabBar {...props} />
  </>
);

/** Filled icon for the selected tab, outline for the others. */
function tabIcon(filled: IconName, outline: IconName) {
  return function TabIcon({ focused, size }: { focused: boolean; size: number }) {
    return (
      <Ionicons
        name={focused ? filled : outline}
        color={focused ? colors.primary : colors.icon}
        size={size}
      />
    );
  };
}

export default function TabsLayout() {
  return (
    <View style={styles.screen}>
      <AppBackdrop />
      <Tabs
        tabBar={renderTabBar}
        screenOptions={{
          headerShown: false,
          sceneStyle: styles.scene,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.icon,
          tabBarLabelStyle: styles.tabLabel,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Bài hát', tabBarIcon: tabIcon('musical-notes', 'musical-notes-outline') }}
        />
        <Tabs.Screen
          name="albums"
          options={{ title: 'Album', tabBarIcon: tabIcon('albums', 'albums-outline') }}
        />
        <Tabs.Screen
          name="favorites"
          options={{ title: 'Yêu thích', tabBarIcon: tabIcon('heart', 'heart-outline') }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scene: {
    backgroundColor: 'transparent', // the backdrop shows through and stays still between tabs
  },
  tabBar: {
    backgroundColor: colors.sheet,
    borderTopColor: colors.border,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
