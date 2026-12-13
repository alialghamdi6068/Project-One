# Ali Studio Android

Ali Studio is an Arabic Android companion app for configuring two separate activity profiles:
- Personal Discord account: local settings and preview only.
- ASTRO bot: settings can be sent to an authenticated bot API.

## Android build

The GitHub Actions workflow **Build Ali Studio APK** builds a release APK. Open the repository Actions tab, select the workflow, then download the `Ali-Studio-APK` artifact from a successful run.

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

The bot must implement this authenticated endpoint before remote ASTRO updates will work. The API token is stored using Android secure storage.

## Discord limitation

The app cannot officially change a personal Discord account's Rich Presence directly from Android. It saves that profile's settings and previews them. A desktop RPC companion would be needed for supported personal Rich Presence integration.
