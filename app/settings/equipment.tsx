import React from 'react';
import { router } from 'expo-router';
import { EquipmentSettingsScreen } from '../../src/components/settings/EquipmentSettingsScreen';

function goBackToSettings(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/settings');
  }
}

export default function EquipmentSettingsRoute() {
  return <EquipmentSettingsScreen onBack={goBackToSettings} />;
}
