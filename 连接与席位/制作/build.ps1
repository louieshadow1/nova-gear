$ErrorActionPreference='Stop'
Push-Location (Resolve-Path -LiteralPath "$PSScriptRoot/../..")
try {
  python -B -X utf8 ./NOVA/build.py
  if($LASTEXITCODE -ne 0){throw 'HTML build failed'}
  Copy-Item -LiteralPath ./NOVA/index.html -Destination ./NOVA-连接与席位.html
  Copy-Item -LiteralPath ./NOVA/index.html -Destination ./NOVA-鹦鹉螺980.html
  Copy-Item -LiteralPath ./NOVA/index.html -Destination ./NOVA-多彩M800PRO.html
  Copy-Item -LiteralPath ./NOVA/index.html -Destination ./NOVA-迈从A7-V2-Pro.html
$fw="$env:SystemRoot/Microsoft.NET/Framework64/v4.0.30319"
$refs=@('System.Runtime.WindowsRuntime.dll','System.Runtime.InteropServices.WindowsRuntime.dll','System.dll','System.Core.dll','System.Web.Extensions.dll') | ForEach-Object { '/r:'+(Join-Path $fw $_) }
$refs+=@('Windows.Foundation.winmd','Windows.Devices.winmd','Windows.Media.winmd','Windows.Storage.winmd','Windows.System.winmd','Windows.ApplicationModel.winmd')| ForEach-Object { '/r:'+(Join-Path "$env:SystemRoot/System32/WinMetadata" $_) }
$refs+=@('System.Runtime','System.Runtime.InteropServices','System.Threading','System.Threading.Tasks','System.Collections')| ForEach-Object { $t="$env:SystemRoot/Microsoft.NET/assembly/GAC_MSIL/$_"; $a=Get-ChildItem -Path "$t/*/$_.dll" -ErrorAction SilentlyContinue | Select-Object -First 1; if($a){'/r:'+$a.FullName} }
$keyboards=@('A3R/Battery.cs','A3R/Driver.cs','A3R/Hid.cs','A3R/Keys.cs','A3R/Protocol.cs','A3R/Lighting.cs','A3R/Panel.cs','Laoxue980/Hardware.cs') | ForEach-Object { (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot $_)).Path }
& "$fw/csc.exe" /nologo /utf8output /platform:x64 /optimize+ /codepage:65001 @refs /r:System.Windows.Forms.dll /target:winexe "/resource:$((Resolve-Path ./NOVA/index.html).Path),app.html" "/out:$((Get-Location).Path)/NOVA-设备联动.exe" (Resolve-Path -LiteralPath './连接与席位/制作/NovaWindows.cs').Path (Resolve-Path -LiteralPath './连接与席位/制作/Accessories.cs').Path (Resolve-Path -LiteralPath './连接与席位/制作/BasiliskHid.cs').Path (Resolve-Path -LiteralPath './连接与席位/制作/AjazzHid.cs').Path (Resolve-Path -LiteralPath './连接与席位/制作/AjazzPlus.cs').Path @keyboards
  if($LASTEXITCODE -ne 0){throw 'Windows build failed'}
  if(Test-Path -LiteralPath './黑爵板载/制作/build-reader.ps1'){& './黑爵板载/制作/build-reader.ps1'}
} finally {Pop-Location}
