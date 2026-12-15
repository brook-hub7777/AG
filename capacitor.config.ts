import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.birukyirsaw.amazinggear',
  appName: 'Amazing Gear',
  webDir: 'dist',
  backgroundColor: '#F8F8F8',
  ios: { contentInset: 'never', scrollEnabled: false },
  plugins: { StatusBar: { overlaysWebView: true } }
};

export default config;
