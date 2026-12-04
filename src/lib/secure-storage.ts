/**
 * Encrypted key-value storage: iOS Keychain and Android Keystore.
 *
 * Web has no secure equivalent, so values live in memory there and a reload
 * signs the user out. That's deliberate: tokens must not go to localStorage.
 * Key names live in constants/storage-keys.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const OPTIONS: SecureStore.SecureStoreOptions = {
  // Readable only while the device is unlocked, and never restored to another device.
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const isWeb = Platform.OS === 'web';
const memory = new Map<string, string>();

export async function readSecret(key: string): Promise<string | null> {
  if (isWeb) return memory.get(key) ?? null;
  return SecureStore.getItemAsync(key, OPTIONS);
}

export async function writeSecret(key: string, value: string): Promise<void> {
  if (isWeb) return void memory.set(key, value);
  await SecureStore.setItemAsync(key, value, OPTIONS);
}

export async function removeSecret(key: string): Promise<void> {
  if (isWeb) return void memory.delete(key);
  await SecureStore.deleteItemAsync(key, OPTIONS);
}
