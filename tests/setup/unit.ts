import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
import { setUpTests } from 'react-native-reanimated';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// Unit tests never talk to a real backend. Tests that need the client mock it explicitly.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'unit-test-anon-key-placeholder';

// Reanimated's documented test setup (fake animation timers, mocked native module).
setUpTests();
