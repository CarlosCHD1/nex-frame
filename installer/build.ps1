$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
$payload = Join-Path $dist 'payload'
$setupDir = Join-Path $dist 'Nex-Frame-Setup'
$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $fw 'csc.exe'
$icon = Join-Path $PSScriptRoot 'icon.ico'

if (Test-Path $dist) { Remove-Item $dist -Recurse -Force }
New-Item -ItemType Directory -Force -Path $payload | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $payload 'runtime') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $payload 'exports') | Out-Null

Copy-Item (Join-Path $root 'server.mjs') $payload
Copy-Item (Join-Path $root 'bridge-core.mjs') $payload
Copy-Item (Join-Path $root 'storyboard-core.mjs') $payload
Copy-Item (Join-Path $root 'curador-core.mjs') $payload
Copy-Item (Join-Path $root 'curador-media.mjs') $payload
Copy-Item (Join-Path $root 'mcp-server.mjs') $payload
Copy-Item (Join-Path $root 'start.mjs') $payload
Copy-Item (Join-Path $root 'stop.mjs') $payload
Copy-Item $icon (Join-Path $payload 'icon.ico')
Copy-Item (Join-Path $root 'Nex-Frame.cmd') $payload
Copy-Item (Join-Path $root 'README.md') $payload
Copy-Item (Join-Path $root 'public') $payload -Recurse
$node = (Get-Command node).Source
Copy-Item $node (Join-Path $payload 'runtime\node.exe')

$winforms = Join-Path $fw 'System.Windows.Forms.dll'
$drawing = Join-Path $fw 'System.Drawing.dll'

$codeSign = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert -ErrorAction SilentlyContinue |
  Where-Object { $_.Subject -like '*Nexbrand*' } |
  Sort-Object NotAfter -Descending |
  Select-Object -First 1

function Sign-NexFile($file) {
  if (-not $codeSign -or -not (Test-Path $file)) { return }
  Set-AuthenticodeSignature -FilePath $file -Certificate $codeSign -HashAlgorithm SHA256 | Out-Null
  "Assinado: $file"
}

$uninstallerArgs = @(
  '/nologo',
  '/target:winexe',
  ('/out:' + (Join-Path $payload 'Desinstalar.exe')),
  ('/win32icon:' + $icon),
  ('/r:' + $winforms),
  ('/r:' + $drawing),
  (Join-Path $PSScriptRoot 'Uninstaller.cs')
)
& $csc @uninstallerArgs
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o desinstalador.' }

Sign-NexFile (Join-Path $payload 'Desinstalar.exe')

New-Item -ItemType Directory -Force -Path $setupDir | Out-Null
Copy-Item $payload (Join-Path $setupDir 'payload') -Recurse

$setupArgs = @(
  '/nologo',
  '/target:winexe',
  ('/out:' + (Join-Path $setupDir 'Setup.exe')),
  ('/win32icon:' + $icon),
  ('/r:' + $winforms),
  ('/r:' + $drawing),
  (Join-Path $PSScriptRoot 'Setup.cs')
)
& $csc @setupArgs
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o instalador.' }

Sign-NexFile (Join-Path $setupDir 'Setup.exe')

$zip = Join-Path $dist 'Nex-Frame-Setup.zip'
Compress-Archive -Path (Join-Path $setupDir '*') -DestinationPath $zip -CompressionLevel Optimal -Force

$setupExe = Get-Item (Join-Path $setupDir 'Setup.exe')
$zipFile = Get-Item $zip
"Setup: $($setupExe.FullName) ($([math]::Round($setupExe.Length / 1KB, 1)) KB)"
"Pacote: $($zipFile.FullName) ($([math]::Round($zipFile.Length / 1MB, 1)) MB)"
