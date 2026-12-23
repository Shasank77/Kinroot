/**
 * Reads steps, sleep and active minutes from Apple Health or Android Health
 * Connect. Nothing here writes to them, and nothing read is saved or sent
 * anywhere, except active minutes the person chooses to add to a family
 * challenge.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { parsePhoneHealthChoices, type PhoneHealthChoices } from '@/domain/phoneHealth';

export { source as phoneHealth } from './source';
export type { HealthStore } from './types';

const CHOICES_KEY = 'kinroot-phone-health';

export async function loadPhoneHealthChoices(): Promise<PhoneHealthChoices> {
  return parsePhoneHealthChoices(await AsyncStorage.getItem(CHOICES_KEY));
}

export async function savePhoneHealthChoices(choices: PhoneHealthChoices): Promise<void> {
  await AsyncStorage.setItem(CHOICES_KEY, JSON.stringify(choices));
}

/** Forgets the choices, for sign-out and for deleting health data. */
export async function clearPhoneHealthChoices(): Promise<void> {
  await AsyncStorage.removeItem(CHOICES_KEY);
}
