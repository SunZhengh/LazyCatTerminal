param([switch]$Test)
$ErrorActionPreference='Stop'
$dir=$PSScriptRoot
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {throw 'Missing .NET Framework 4.x x64 compiler.'}
$argsC=@('/nologo','/optimize+','/platform:x64','/codepage:65001','/target:winexe',"/out:$dir\LazyCatTerminal.exe",'/r:System.dll','/r:System.Core.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:System.Web.Extensions.dll','/r:System.Security.dll',"/r:$dir\Microsoft.Web.WebView2.Core.dll","/r:$dir\Microsoft.Web.WebView2.WinForms.dll")
$argsC+="/r:$dir\ssh-lib\Renci.SshNet.dll"
$argsC+="/resource:$dir\src\grumpy-cat.ico,BenchTerm.grumpy-cat.ico"
if(Test-Path "$dir\src\benchterm.ico"){$argsC+="/win32icon:$dir\src\benchterm.ico"}
$src=@(Get-ChildItem -LiteralPath "$dir\src" -Filter '*.cs'|ForEach-Object FullName)
& $csc @argsC @src
if ($LASTEXITCODE -ne 0){throw 'Build failed.'}
if($Test){$argsT=$argsC | Where-Object {$_ -notlike '/out:*' -and $_ -notlike '/target:*'};$out="$dir\LazyCatTerminal.Checks.exe"; Copy-Item -LiteralPath "$dir\LazyCatTerminal.exe.config" -Destination "$out.config" -Force; & $csc @argsT /target:exe /main:BenchTerm.Checks "/out:$out" @src "$dir\tests\Checks.cs";if($LASTEXITCODE -ne 0){throw 'Test build failed.'};$mock=Join-Path ([IO.Path]::GetTempPath()) ('BenchTerm-mock-'+[guid]::NewGuid().ToString('N'));[IO.Directory]::CreateDirectory($mock)|Out-Null; & $csc /nologo /target:exe /codepage:65001 "/out:$mock\JLink.exe" "$dir\tests\MockCommander.cs";if($LASTEXITCODE -ne 0){throw 'Mock build failed.'};$env:BENCHTERM_TEST_MOCK="$mock\JLink.exe";try{& $out;if($LASTEXITCODE -ne 0){throw 'Checks failed.'}}finally{Remove-Item Env:BENCHTERM_TEST_MOCK -ErrorAction SilentlyContinue}}
