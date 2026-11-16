import { Tabs } from 'expo-router';
import { TabBar } from '@/components';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="schedule" options={{ title: 'Schedule' }} />
      <Tabs.Screen name="leaderboard" options={{ title: 'Ranks' }} />
      <Tabs.Screen name="problems" options={{ title: 'Problems' }} />
      <Tabs.Screen name="bus" options={{ title: 'Bus' }} />
    </Tabs>
  );
}
