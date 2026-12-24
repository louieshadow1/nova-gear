$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath "$PSScriptRoot/../..").Path
$cs=Join-Path $PSScriptRoot 'ReadOnly.cs'
$exe=Join-Path $root 'NOVA-设备联动.exe'
$dest=Join-Path $root 'NOVA-黑爵只读.exe'
$web=Join-Path $root 'NOVA/index.html'
$tag=Join-Path $root '黑爵板载/AJ159-运行版本.sha256'
if(-not (Select-String -SimpleMatch -Quiet -Pattern '--aj159-readonly' -LiteralPath "$root/连接与席位/制作/NovaWindows.cs")){throw 'Missing read-only mode'}
$hashes=(Get-FileHash -LiteralPath $exe).Hash.ToLowerInvariant()+' '+(Get-FileHash -LiteralPath $web).Hash.ToLowerInvariant()
[IO.File]::WriteAllText($tag,$hashes,[Text.Encoding]::ASCII)
& "$env:SystemRoot/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /utf8output /platform:x64 /optimize+ /target:winexe /r:System.Windows.Forms.dll "/resource:$tag,target" "/out:$dest" "$cs"
if($LASTEXITCODE -ne 0){throw 'AJ159 launcher build failed'}

$dock=Join-Path $root 'NOVA-黑爵彩屏.exe'
$source=Join-Path $PSScriptRoot 'DockLauncher.cs'
& "$env:SystemRoot/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /utf8output /platform:x64 /optimize+ /target:winexe /r:System.Windows.Forms.dll "/resource:$tag,target" "/out:$dock" "$source"
if($LASTEXITCODE -ne 0){throw 'AJ159 dock launcher build failed'}
