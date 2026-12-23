/** Location, currency and tax details. Kept on this device only. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseMoneySettings, type MoneySettings } from '@/domain/moneySettings';

const SETTINGS_KEY = 'kinroot-money-settings';

export async function loadMoneySettings(): Promise<MoneySettings> {
  return parseMoneySettings(await AsyncStorage.getItem(SETTINGS_KEY));
}

export async function saveMoneySettings(settings: MoneySettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

/** Forgets them, for sign-out. */
export async function clearMoneySettings(): Promise<void> {
  await AsyncStorage.removeItem(SETTINGS_KEY);
}
