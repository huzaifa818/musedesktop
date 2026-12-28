# MuseDesktop Bridge Chrome Extension

Clean-room Manifest V3 extension. It pairs Chrome with the MuseDesktop desktop app on the same PC through `http://127.0.0.1:8766`.

**This is a local manual text relay, not a Muse website integration.** It does not sign in to the Muse website, read its page, or send prompts into the site. You copy a queued request into the Muse page and paste the text reply back into this popup. No cookies are read or set, no website credentials are copied, and no API key is required. The only host permission is the localhost bridge.

## Install (one time)

1. In MuseDesktop, open **Settings → Your AI → Switch AI → Muse extension**.
2. Click **Open extension folder**.
3. In Chrome, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the opened `extension` folder.
4. In MuseDesktop Settings, click **Generate pairing code**.
5. Click the MuseDesktop Bridge icon, enter the six-digit code, and click **Pair and auto-connect**.

After that, the extension reconnects automatically whenever MuseDesktop is running. The badge shows connection state and waiting messages. Pairing codes expire after five minutes and repeated incorrect attempts are rate-limited.

## Language and output

MuseDesktop asks for a text-only reply in the same language and writing system as the request: English, Urdu script or Roman Urdu. This extension does not speak replies or play generated audio.
