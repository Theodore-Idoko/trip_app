import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.tripapp',
  appName: 'trip-app',
  webDir: 'build',
  "server": {
    "androidScheme": "https"
  }
};

export default config;
