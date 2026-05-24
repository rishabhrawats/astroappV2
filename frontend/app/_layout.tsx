import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Platform, StyleSheet } from 'react-native';

export default function RootLayout() {
  return (
    <View style={s.outer}>
      <StatusBar style="light" />
      <View style={s.inner}>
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
    </View>
  );
}

const s = StyleSheet.create({
  // Outer area: fills the screen with a dark backdrop on wide screens
  outer: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#08040A' : '#12080A',
    alignItems: 'center',
  },
  // Inner area: a centered "phone-like" column on desktop, full width on mobile
  inner: Platform.select({
    web: {
      flex: 1,
      width: '100%',
      maxWidth: 960,
      backgroundColor: '#12080A',
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: 'rgba(212, 175, 55, 0.12)',
    },
    default: {
      flex: 1,
      width: '100%',
      backgroundColor: '#12080A',
    },
  }) as any,
});
