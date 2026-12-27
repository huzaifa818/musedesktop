# Local AI on Windows

MuseDesktop can keep supported speech and screen processing on your Windows PC. You can also connect a compatible local model server that you manage.

## Keep it on this PC

1. Open MuseDesktop and go to **Settings → Your AI**.
2. Choose **Keep it on this PC**.
3. Follow the download and setup prompts. The initial model download is about 1.9 GB.
4. Wait for the model to finish loading the first time you use it.

The Windows app includes local speech recognition. When local speech-to-text is enabled, audio is transcribed on your PC before the request is sent to the selected AI connection. A hosted AI connection may still receive the resulting text and any screen context needed to answer.

The private vision model runs on the processor on Windows. Its first response can take longer while the model loads. Try a built-in command such as `open Notepad` to confirm the desktop app is responding while the model starts.

## Connect to Ollama

Ollama is an optional server that runs separately from MuseDesktop.

1. Install Ollama for Windows from [ollama.com/download](https://ollama.com/download).
2. Start Ollama and download a model that supports image input if you want screen understanding.
3. In MuseDesktop, open **Settings → Your AI** and choose **Your own server**.
4. Enter the server address, for example `http://127.0.0.1:11434/v1`, and select the model.
5. Use **Connect** to check the server and **Continue** to test the selected model.

Keep a local server bound to your own PC or trusted network. Do not expose an unauthenticated model endpoint to the public internet.

## Speech and privacy

The Windows app bundles Whisper for local speech recognition. There is nothing else to install for the built-in setup. MuseDesktop starts the speech server when voice is needed and stops it when the app exits.

Check **Settings → Voice** before speaking. When local speech-to-text is enabled, your audio is processed on your PC. A live hosted conversation may send microphone audio and screen updates directly to that AI provider.

If you configure your own compatible speech server, set `MUSEDESKTOP_WHISPER_PORT` before launching MuseDesktop. The configured server must implement the local Whisper HTTP interface expected by the app.

## Local commands

These commands run on the PC without a hosted model:

```text
open downloads
open calculator
scroll down
label Hello
```

Use **Stop** in the bar or tray to end a current task. Read [SECURITY.md](../SECURITY.md) before allowing desktop actions or sharing screen content.
