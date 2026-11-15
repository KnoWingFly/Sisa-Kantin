import Constants from 'expo-constants';

/** The app version from app.json, shown in the Akun footer. */
export const appVersion: string = Constants.expoConfig?.version ?? '';
