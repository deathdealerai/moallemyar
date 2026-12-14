/**
 * لایهٔ فیزیکی ذخیره‌سازی — نسخهٔ دستگاه (اندروید/iOS/ویندوز).
 * در وب همین ماژول با storageBackend.web.ts جایگزین می‌شود (IndexedDB).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KVBackend } from './storageBackend.types';

export type { KVBackend };

export default AsyncStorage as unknown as KVBackend;
