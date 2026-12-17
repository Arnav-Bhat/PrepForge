$ErrorActionPreference = 'Stop'
# Node may inherit the module paths of a different PowerShell edition.
$env:PSModulePath = (Join-Path $PSHOME 'Modules') + ';' + $env:PSModulePath
Set-Location (Split-Path -Parent $PSScriptRoot)
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$exe = Get-Item -LiteralPath 'src-tauri/target/x86_64-pc-windows-msvc/release/prepforge.exe'
if($exe.VersionInfo.ProductVersion -ne $version -or $version -ne (Get-Content src-tauri/tauri.conf.json -Raw | ConvertFrom-Json).version){throw 'Application version mismatch'}
New-Item .cache,release -ItemType Directory -Force | Out-Null
function Get-InstallerResource($uri, $destination) {
  if(!(Test-Path -LiteralPath $destination)) {
    curl.exe -fsSL --proto '=https' --proto-redir '=https' --max-time 1200 --retry 2 $uri -o "$destination.partial"
    if($LASTEXITCODE){throw "Failed to retrieve $uri"}
    Move-Item -LiteralPath "$destination.partial" -Destination $destination
  }
}
$zip = '.cache/nsis313.zip'
Get-InstallerResource 'https://github.com/tauri-apps/binary-releases/releases/download/nsis-3.13/nsis-3.13.zip' $zip
if((Get-FileHash -LiteralPath $zip).Hash -ne 'BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8'){throw 'Unexpected NSIS archive'}
$runtime = '.cache/MicrosoftEdgeWebView2RuntimeInstallerX64.exe'
Get-InstallerResource 'https://go.microsoft.com/fwlink/?linkid=2124701' $runtime
$sig = Get-AuthenticodeSignature -LiteralPath $runtime
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch '^CN=Microsoft Corporation,'){throw 'Invalid Microsoft WebView2 signature'}
$tools = Join-Path '.cache' ('nsis-' + [guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $zip -DestinationPath $tools
& (Join-Path $tools 'nsis-3.13\makensis.exe') /V2 "/DAPPVERSION=$version" scripts\installer.nsi
if($LASTEXITCODE){throw 'NSIS compilation failed'}
$file = Get-Item -LiteralPath 'release/PrepForge-Setup-x64.exe'
if($file.Length -lt (Get-Item $runtime).Length){throw 'Missing offline runtime'}
$hash = (Get-FileHash -LiteralPath $file.FullName).Hash.ToLowerInvariant()
"$hash  $($file.Name)" | Set-Content -Encoding ascii -LiteralPath "$($file.FullName).sha256"
Write-Output "$version $($file.Name) $($file.Length) $hash"
