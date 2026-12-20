import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  isStationEnvironment,
  StationEnvironment,
} from '../program/stationShift';

export const STATION_ENVIRONMENT_STORAGE_KEY =
  'tiny-lifts/station-environment/v1';

export async function loadStationEnvironment(): Promise<StationEnvironment | null> {
  try {
    const raw = await AsyncStorage.getItem(STATION_ENVIRONMENT_STORAGE_KEY);
    return isStationEnvironment(raw) ? raw : null;
  } catch {
    return null;
  }
}

export async function saveStationEnvironment(
  environment: StationEnvironment
): Promise<void> {
  try {
    await AsyncStorage.setItem(STATION_ENVIRONMENT_STORAGE_KEY, environment);
  } catch {
    // Preference persistence is a convenience; never block a station shift.
  }
}
