# PrepForge 1.1.0 for Windows x64

## Install and study

Use the private release manifest to check PrepForge-Setup-x64.exe with Get-FileHash. This installer and app are unsigned. A matching hash is useful only with a trusted manifest. Do not override Windows security controls. Close PrepForge before an update. Install for the current user, then open PrepForge from Start. No Node, Rust, terminal, Internet connection or separate server is needed for local lessons.

The installer checks for [Microsoft WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) and carries the signed x64 Evergreen offline runtime. The application and course assets run from the bundled origin https://tauri.localhost. The full dictionary is included. Choose Install offline dictionary once to create the searchable local index. Optional online feedback is disabled in the desktop build.

In Settings, set your name, exam goals and daily plan. Under Audio & devices, select an installed English voice. Check that you hear the test sentence before confirming playback. Allow microphone access only when you intend to record. Record one sentence, stop, play it and check that the words are clear. Try another input or voice if necessary. Transcript practice is assisted. Strict audio tasks require a successful preflight.

## Preserve progress

Use [the transfer steps](INSTALL.md) for each source learner. A browser and the Windows application have separate storage. Use Settings → Export progress, save recordings individually, then import into a new learner using Restore JSON. Verify names, notes, review history and targets before retiring the source. The JSON excludes audio, provider credentials and the installed dictionary.

The program is in `%LOCALAPPDATA%\Programs\PrepForge`. Normal WebView2 storage is under `%LOCALAPPDATA%\app.prepforge.study` unless Windows policy overrides it. Local profiles share an operating system account and are not a security boundary. Back up before an update or uninstall. Reinstalling replaces program files in place. Windows Installed apps → PrepForge → Uninstall removes those files, the Start entry and registration, leaving study storage and the shared runtime alone. Do not manually edit the WebView2 database.

## Build and audit

On a Windows x64 builder, use Node 24, npm ci, stable Rust with the MSVC target, Visual Studio C++ tools and the Windows SDK. Run npm run verify, npm run perf, npm run desktop:check and npm run desktop:build. Keep src-tauri/Cargo.lock. The last step uses the Tauri CLI without its bundler, followed by scripts/installer.ps1 and scripts/installer.nsi. The plain NSIS script avoids the optional nsis-tauri-utils plugin that Windows blocked on this machine. No exclusions or disabled protections are required. First build needs access to Tauri's NSIS 3.13 archive and Microsoft's x64 runtime. The script checks the archive digest and runtime Authenticode signature before packaging. The runtime can change, so record the actual build digest each time.

Acceptance evidence and outstanding checks are in [FEATURE_ACCEPTANCE.md](../FEATURE_ACCEPTANCE.md).
