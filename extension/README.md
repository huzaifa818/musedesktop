# MuseDesktop Bridge Chrome Extension

Clean-room Manifest V3 extension. It connects Muse in Chrome to the
MuseDesktop desktop pill on the same PC through `http://127.0.0.1:8766`.
No cookies are read or set, no Muse extension code is used, and no API
key is required. The only host permission is the localhost bridge.

## Install (one time)

1. Open MuseDesktop and right-click the orb, then open Settings.
2. Click **Open extension folder** in Settings.
3. In Chrome, open `chrome://extensions`, turn on **Developer mode**,
   click **Load unpacked**, and select the `extension` folder.
4. Click the MuseDesktop Bridge icon, enter the pairing code from
   MuseDesktop Settings once, and click **Pair and auto-connect**.

After that, the extension reconnects automatically whenever MuseDesktop is
running. The badge shows connection status and waiting messages.

## Language matching

English question → English reply. Roman Urdu or Urdu question → Roman
Urdu reply. The queue message carries a reply-language hint.
