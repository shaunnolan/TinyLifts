import React from 'react';
import { router } from 'expo-router';
import { RootSettingsScreen } from '../../src/components/settings/RootSettingsScreen';

function goBackToLaunch(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}

export default function SettingsRoute() {
  return (
    <RootSettingsScreen
      onBack={goBackToLaunch}
      onOpenEquipment={() => router.push('/settings/equipment')}
      onResetComplete={goBackToLaunch}
    />
  );
}
