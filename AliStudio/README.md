# Ali Studio Android

Ali Studio is an Arabic/English Android companion app. Use the language switch in the top bar to change the interface; the selected language is saved on the device.

## Profiles
- **Personal account:** stores activity settings and shows an in-app preview. Discord does not officially support changing personal-account Rich Presence directly from Android.
- **ASTRO bot:** stores its API URL and token securely, then sends the configured activity to the bot API.

## Build the APK

GitHub Actions builds the Android release APK on changes to `AliStudio/**`.

1. Open the repository Actions tab.
2. Select **Build Ali Studio APK**.
3. Open the latest successful run on `main`.
4. Download the `Ali-Studio-APK` artifact.

## ASTRO API contract

The app sends a JSON POST request to:

`{API_BASE_URL}/api/astro/presence`

Headers:
- `Authorization: Bearer YOUR_API_TOKEN`
- `Content-Type: application/json`

Body:
```json
{
  "enabled": true,
  "type": "Playing",
  "name": "ASTRO AI",
  "details": "Always here to help"
}
```

The ASTRO bot must implement this authenticated endpoint before remote presence updates will work. The app does not include or hardcode a bot token.
