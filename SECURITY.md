# Security and data handling

Current maintenance target is the 1.1.0 private build. It is an offline practice application with local browser storage. It has no user authentication, remote account or encrypted vault. Use a separate OS and browser profile for genuinely private data. Other users of the same browser can select any local learner. Profiles protect against accidental mixing. Do not use this as a secure testing service.

If reporting a problem, contact the owner privately or use a private vulnerability report on the intended repository once available. Include build ID, browser version, reproducible steps and a minimal synthetic example. Remove API keys, recordings, exports, real answers and identifying details. Do not open a public issue containing sensitive material.

- Install from a trusted origin. Check hashes from an independently trusted channel. An unsigned archive can be replaced together with its checksum.
- Only import trusted files. Structural checks cannot prove authorship, educational validity or the authenticity of learner submissions. HTML in responses is rendered as text. Preserve exports before changing browsers.
- Use no AI key by default. A browser key can be read by scripts running on the origin. Clear it in Settings and revoke it with the provider if exposed. The desktop policy excludes external providers.
- Keep dependencies locked. Review npm audit findings, install scripts and changes to native capabilities before release. Check Rust dependencies on a configured machine. No updater, certificate or publication secrets belong in this repository.
- The offline bank includes answers and score rules. Local files and developer tools can bypass examination isolation. Protected practice limits exposure through normal UI flows. It cannot prevent deliberate access.
