import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

export default function RootLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: '#12080A' }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#12080A' },
          headerTintColor: '#D4AF37',
          headerTitleStyle: {
            fontFamily: 'Georgia',
            fontSize: 18,
            color: '#F8EBD8',
          },
          headerBackTitle: '',
          contentStyle: { backgroundColor: '#12080A' },
          headerShadowVisible: false,
          headerBackgroundContainerStyle: {
            borderBottomWidth: 1,
            borderBottomColor: 'rgba(212, 175, 55, 0.2)',
          },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="new-consultation"
          options={{ title: 'New Consultation', presentation: 'card' }}
        />
        <Stack.Screen
          name="transcript-input"
          options={{ title: 'Add Transcript', presentation: 'card' }}
        />
        <Stack.Screen
          name="processing"
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
        <Stack.Screen
          name="report"
          options={{ title: 'Consultation Report', presentation: 'card' }}
        />
        <Stack.Screen
          name="edit-consultation"
          options={{ title: 'Edit Consultation', presentation: 'card' }}
        />
        <Stack.Screen
          name="client-profile"
          options={{ title: 'Client Profile', presentation: 'card' }}
        />
      </Stack>
    </View>
  );
}
