import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, SurfaceCard } from './ui';

export function OutcomeCard({
  testID,
  message,
  detail,
}: {
  testID: string;
  message: string;
  detail?: string;
}) {
  return (
    <View testID={testID}>
      <SurfaceCard selected>
        <View style={styles.content}>
          <AppText variant="body-md" color="primary">
            {message}
          </AppText>
          {detail ? (
            <AppText variant="body-sm" color="secondary">
              {detail}
            </AppText>
          ) : null}
        </View>
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 4,
  },
});
