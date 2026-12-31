param([switch]$Test)
$ErrorActionPreference = 'Stop'
$dir = (Resolve-Path -LiteralPath $PSScriptRoot).ProviderPath
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path -LiteralPath $csc)) { throw 'Missing .NET Framework 4.x x64 compiler.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem

$common = @('/nologo', '/optimize+', '/platform:x64', '/codepage:65001', '/r:System.dll',
    '/r:System.Core.dll', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll')
$icon = Join-Path $dir 'src\benchterm.ico'
if (Test-Path -LiteralPath $icon) { $common += "/win32icon:$icon" }
$appArgs = $common + @('/r:System.Web.Extensions.dll', '/r:System.Security.dll',
    "/r:$dir\Microsoft.Web.WebView2.Core.dll", "/r:$dir\Microsoft.Web.WebView2.WinForms.dll",
    "/r:$dir\ssh-lib\Renci.SshNet.dll", "/resource:$dir\src\grumpy-cat.ico,BenchTerm.grumpy-cat.ico")
$src = @(Get-ChildItem -LiteralPath "$dir\src" -Filter '*.cs' | ForEach-Object FullName)

$work = Join-Path $dir ('.build-' + [guid]::NewGuid().ToString('N'))
$runtime = Join-Path $work 'app'
$output = Join-Path $dir 'LazyCatTerminal.exe'
[IO.Directory]::CreateDirectory($runtime) | Out-Null
try {
    & $csc @appArgs /target:winexe "/out:$runtime\LazyCatTerminal.exe" @src
    if ($LASTEXITCODE -ne 0) { throw 'Application build failed.' }

    $assets = 'LazyCatTerminal.exe.config', 'Microsoft.Web.WebView2.Core.dll',
        'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll', 'ui', 'ssh-lib', 'licenses'
    Copy-Item -LiteralPath ($assets | ForEach-Object { Join-Path $dir $_ }) -Destination $runtime -Recurse
    $payload = Join-Path $work 'payload.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($runtime, $payload, [IO.Compression.CompressionLevel]::Optimal, $false)

    $launcher = Join-Path $work 'LazyCatTerminal.exe'
    & $csc @common /target:winexe '/r:System.IO.Compression.dll' '/r:System.IO.Compression.FileSystem.dll' `
        "/out:$launcher" "/resource:$payload,LazyCatTerminal.Payload.zip" `
        "$dir\src\launcher\PortableLauncher.cs" "$dir\src\ReleaseHistory.cs"
    if ($LASTEXITCODE -ne 0) { throw 'Single-file build failed.' }
    if ([IO.File]::Exists($output)) { [IO.File]::Replace($launcher, $output, [NullString]::Value) }
    else { [IO.File]::Move($launcher, $output) }

    if ($Test) {
        $checks = Join-Path $runtime 'LazyCatTerminal.Checks.exe'
        Copy-Item -LiteralPath "$runtime\LazyCatTerminal.exe.config" -Destination "$checks.config"
        & $csc @appArgs /target:exe /main:BenchTerm.Checks "/out:$checks" @src "$dir\tests\Checks.cs"
        if ($LASTEXITCODE -ne 0) { throw 'Test build failed.' }

        $mockDir = Join-Path $work ('BenchTerm-mock-' + [guid]::NewGuid().ToString('N'))
        [IO.Directory]::CreateDirectory($mockDir) | Out-Null
        $mock = Join-Path $mockDir 'JLink.exe'
        & $csc /nologo /target:exe /codepage:65001 "/out:$mock" "$dir\tests\MockCommander.cs"
        if ($LASTEXITCODE -ne 0) { throw 'Mock build failed.' }
        $previousMock = $env:BENCHTERM_TEST_MOCK
        $env:BENCHTERM_TEST_MOCK = $mock
        try {
            & $checks
            if ($LASTEXITCODE -ne 0) { throw 'Checks failed.' }
        } finally {
            $env:BENCHTERM_TEST_MOCK = $previousMock
        }
    }
} finally {
    $staging = Get-Item -LiteralPath $work -Force
    if ($staging.Parent.FullName -ne $dir -or ($staging.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Build staging directory is outside the project.'
    }
    Remove-Item -LiteralPath $staging.FullName -Recurse -Force
}
