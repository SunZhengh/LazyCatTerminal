param([Parameter(Mandatory)][string]$Python)
# Optional integration test. Use a Python with asyncssh and bcrypt installed; no system SSH service required.
$ErrorActionPreference='Stop';$dir=Split-Path $PSScriptRoot;$qa=Join-Path $env:TEMP ('bt-ssh-session-'+[guid]::NewGuid().ToString('N'));[IO.Directory]::CreateDirectory($qa)|Out-Null
$server=Start-Process -FilePath $Python -ArgumentList @("`"$PSScriptRoot\ssh_fixture.py`"","`"$qa`"") -RedirectStandardOutput "$qa\server.out" -RedirectStandardError "$qa\server.err" -WindowStyle Hidden -PassThru
try {
 for($i=0;$i -lt 150 -and !(Test-Path -LiteralPath "$qa\test.json");$i++){if($server.HasExited){throw [IO.File]::ReadAllText("$qa\server.err")};Start-Sleep -Milliseconds 100}
 if(!(Test-Path -LiteralPath "$qa\test.json")){throw 'Test SSH server did not start'}
 $env:BENCHTERM_SSH_FIXTURE="$qa\test.json";& "$dir\build.ps1" -Test
}finally{
 [IO.File]::WriteAllText("$qa\stop",'');if(!$server.WaitForExit(3000)){$server.Kill();$server.WaitForExit()}
 foreach($n in 'test.json','测试 密钥'){if(Test-Path -LiteralPath "$qa\$n"){Remove-Item -LiteralPath "$qa\$n"}}
 Remove-Item Env:BENCHTERM_SSH_FIXTURE -ErrorAction SilentlyContinue
}
