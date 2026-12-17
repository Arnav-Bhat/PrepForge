# Development and release

The current license reserves all rights. Confirm permission before distributing original source, assets or modified material.

Use Node 24.21.0, npm ci and current Chrome. Run npm run dev for development. Browser tests use the installed Chrome channel, a local Vite preview on port 4198, simulated microphone input and controlled English speech fixtures. Close any conflicting preview you own before testing.

- npm run verify runs strict type checking, lint, content integrity and inventory checks, dictionary and mock validation, Vitest, production build and Playwright. It does not rebuild the bank.
- npm run perf performs a separate independent Quant sweep and benchmarks generation, bank auditing, mock assembly and 50,000 synthetic attempts.
- Use npm run content:rebuild only after generator or source changes. Review the [authoring guide](docs/CONTENT_AUTHORING.md), audit protected overlap and inspect changed keys before accepting staged assets. Keep generation inputs and lockfiles versioned.
- Preserve original attribution and avoid copied exam content. Review changes to the exam specification against the cited sources. Do not infer official score conversions.
- For release, use a clean checkout. Inspect generated screenshots for learner information. After npm run verify, run `pwsh -File scripts/package-web.ps1` on Windows. It archives the static site and checks each entry against the build. Preserve an existing release before regenerating. See [Windows packaging](docs/WINDOWS.md) for native steps and [manual checks](MANUAL_ACCEPTANCE.md).

## Owner-controlled publication

No remote has been configured here. Before publication, confirm the target owner and repository, visibility, redistribution license and manual acceptance results. Inspect the GitHub repository in the intended account first. The following PowerShell commands are for that authorized operator. Supply the approved owner/repository and existing reviewed branch name. Do not replace an existing remote.

```powershell
git status --short
git log -8 --oneline
git remote -v
$repo = Read-Host 'Approved owner/repository'
gh repo view $repo --json nameWithOwner,visibility,licenseInfo
git push --dry-run "https://github.com/$repo.git" HEAD:refs/heads/codex/prepforge-rc
git push "https://github.com/$repo.git" HEAD:refs/heads/codex/prepforge-rc
```

Review CI and merge through the repository's approved process. Only after approval of the exact verified release commit and tag, check out that commit and use

```powershell
git tag -a v1.0.0-rc.1 -m "PrepForge 1.0.0 release candidate"
git push "https://github.com/$repo.git" refs/tags/v1.0.0-rc.1
gh release create v1.0.0-rc.1 --repo $repo --verify-tag --draft --prerelease --notes-file CHANGELOG.md release/PrepForge-Web-1.0.0.zip release/PrepForge-Web-1.0.0.zip.sha256 release/manifest.json
```

Only attach a Windows installer after build, checksum and installation checks pass. The manual workflow can retain a private build artifact for seven days. It never creates a release.
