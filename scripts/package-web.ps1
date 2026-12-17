$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$root=(Resolve-Path dist).Path
$destination=(New-Item -ItemType Directory -Path release -Force).FullName
$zip=Join-Path $destination "PrepForge-Web-$version.zip"
if(Test-Path -LiteralPath $zip){throw 'Archive already exists. Preserve it separately before regenerating.'}
foreach($f in @('index.html','sw.js','dictionary/manifest.json','dictionary/LICENSE.md','dictionary/WNDB_License.txt','bank/forms.json','bank/quant.json','bank/gre.json','bank/toefl.json')){
 if(!(Test-Path -LiteralPath (Join-Path $root $f))){throw "Missing $f"}
}
foreach($notice in @('LICENSE','THIRD_PARTY_NOTICES.md')){Copy-Item -LiteralPath $notice -Destination $root}
Copy-Item -LiteralPath docs/INSTALL.md -Destination $root
$files=Get-ChildItem -LiteralPath $root -Recurse -File -Force
if($files | Where-Object { $_.Name -match '(?i)^(\.env|prepforge-(20|recovery))|\.(key|pem|sqlite|webm|mp4|wav|log|map)$' }){throw 'Unexpected file in build'}
[System.IO.Compression.ZipFile]::CreateFromDirectory($root,$zip)
$reader=[System.IO.Compression.ZipFile]::OpenRead($zip)
try{
 $entries=@($reader.Entries|Where-Object {$_.Name})
 if($entries.Count -ne $files.Count){throw 'File count mismatch'}
 foreach($item in $entries){
  $stream=$item.Open()
  try{$actual=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash}finally{$stream.Dispose()}
  $expected=(Get-FileHash -LiteralPath (Join-Path $root $item.FullName) -Algorithm SHA256).Hash
  if($expected -ne $actual){throw "Mismatch $($item.FullName)"}
 }
}finally{$reader.Dispose()}
$sum=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
"$sum  $(Split-Path -Leaf $zip)"|Set-Content -Encoding ascii -LiteralPath "$zip.sha256"
[ordered]@{product='PrepForge';version=$version;channel='release candidate';source=(git rev-parse HEAD);artifact=(Split-Path -Leaf $zip);bytes=(Get-Item $zip).Length;files=$files.Count;sha256=$sum;build='npm ci, npm run verify, npm run perf, pwsh -File scripts/package-web.ps1';manual='MANUAL_ACCEPTANCE.md';native='Blocked by missing MSVC and Rust';license='All rights reserved. No public redistribution.'}|ConvertTo-Json|Tee-Object -FilePath (Join-Path $destination 'manifest.json')
