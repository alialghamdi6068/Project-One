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

The ASTRO bot includes this authenticated endpoint. Enable it in the bot's private `config.local.js`. For your server, use port `1748`:

```js
astroApi: {
  enabled: true,
  host: "0.0.0.0",
  port: 1748,
  token: "REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_16_CHARACTERS"
}
```

Use the same token in the app. Ali Studio accepts both `http://` and `https://` base URLs. Android cleartext traffic is enabled for hosts that only provide HTTP. **HTTP is unencrypted**: use it only on a trusted/private network because the API token and requests can be intercepted. Prefer HTTPS for any public server. Keep the token private; the app stores it in Android secure storage and does not hardcode it.
