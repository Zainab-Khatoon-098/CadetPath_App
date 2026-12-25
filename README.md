# CadetPath

CadetPath is a student preparation app built with Expo, React Native, and Expo Router.
It includes course information, admission and simulated payment flows, class scheduling,
practice tests, progress tracking, notifications, and account settings.

## Run locally

Install the dependencies and start Expo:

```bash
npm install
npx expo start
```

## Quality checks

```bash
npx expo lint
npx tsc --noEmit
```

The app uses Inter and stores account-specific progress locally with AsyncStorage.
