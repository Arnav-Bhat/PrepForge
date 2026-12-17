# Install, back up and recover

## Windows x64

Verify the SHA-256 against the private manifest. Close PrepForge before updating. Run the unsigned PrepForge-Setup-x64.exe from your trusted copy, accept the license and launch PrepForge from Start. Respect Windows security warnings. No development tools or local server are needed. The installer includes Microsoft WebView2 for systems missing the runtime. See the transfer steps below before changing devices or moving from a browser.

## Browser or installed PWA

The verified path is a modern Chromium browser on a trusted computer. No paid service is needed. Use the source commands below, or have a maintainer serve the extracted web archive at the root of an HTTPS site. Configure the site to return index.html for unknown client routes, use correct MIME types and serve /sw.js without a long-lived cache header. Do not open the HTML directly from disk. The web ZIP contains no Windows executable.

For a source checkout with Node 24.21.0, open PowerShell in the project directory and run

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview -- --host localhost --port 4173 --strictPort
```

Open http://localhost:4173/dashboard using the same browser profile each time. Keep the preview running during first setup. For a deployed copy, use its permanent URL. Installing from the browser menu gives the PWA its own window where supported.

1. Wait for Content packs to show that the shell and exam cache are installed. Reload once. Install the full dictionary there if desired and wait for the verified index. The small built-in vocabulary set works without this extra step. The initial cache excludes the full shards.
2. Open Settings and test a local voice and microphone. Allow recording only on a trusted origin. Transcript practice remains available if audio fails. Cloud providers are optional and disabled by default.
3. Disconnect and reopen. Try a lesson, dictionary lookup and daily block. Enable persistent site storage if your browser offers it. Reconnect to the original address for updates or to finish a canceled dictionary installation. Do not use a private window for durable study.
4. If a blank page or missing resource appears, reopen the same server and port, then reload and check Content packs for an update. A different port, protocol, origin or browser profile has separate storage. Do not clear site data as a first repair step.

## Transfer or rollback

Open Settings → Data and recovery → Export progress for each learner. Store JSON in a safe location. Files contain personal responses. Download each recording separately. JSON omits audio, installed dictionary, profile directory, device credentials and keys. A standalone recording can be played outside the app. JSON restoration does not reattach it.

On the destination, create or select the intended learner, close other tabs, choose Restore JSON and inspect the preview. Merge keeps existing IDs and rejects incompatible session conflicts. Replacement prompts for confirmation and downloads a recovery copy. Check History, vocabulary, study plan and notes before removing the source installation. A corrupt import should leave existing records intact. To roll back, restore the recovery copy with replacement selected. If storage is full, free space outside the app before retrying.

To uninstall the PWA, export and verify your files first. Use the browser’s installed-app menu and keep site data unless you intend to erase local progress. For the native build, see docs/WINDOWS.md in the source repository.
