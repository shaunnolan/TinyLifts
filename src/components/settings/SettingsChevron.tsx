import React from 'react';
import Svg, { Path } from 'react-native-svg';

export interface SettingsChevronProps {
  direction: 'left' | 'right';
  color: string;
  size?: number;
}

const CHEVRON_PATHS = {
  left: 'M14.5 5.5 8 12l6.5 6.5',
  right: 'M9.5 5.5 16 12l-6.5 6.5',
} as const;

export function SettingsChevron({
  direction,
  color,
  size = 24,
}: SettingsChevronProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={CHEVRON_PATHS[direction]}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
