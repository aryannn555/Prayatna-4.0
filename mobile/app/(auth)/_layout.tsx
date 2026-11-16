import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen
        name="change-password"
        options={{
          gestureEnabled: false,
        }}
      />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset" />
    </Stack>
  );
}
