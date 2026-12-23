import type { PhoneHealthDay } from '@/domain/phoneHealth';

/**
 * ready: this phone has a health store Kinroot can ask to read.
 * needs-app: Android without Health Connect, or with one that needs an update.
 * unavailable: the web, Expo Go, or a phone or build without support.
 */
export type HealthStore = 'ready' | 'needs-app' | 'unavailable';

export interface PhoneHealthSource {
  store(): Promise<HealthStore>;
  /** Shows the phone's own permission page. False when the person allowed nothing, where the phone tells us. */
  ask(): Promise<boolean>;
  /** Reads one day. Never throws: what can't be read is null. */
  read(day: Date): Promise<PhoneHealthDay>;
}
