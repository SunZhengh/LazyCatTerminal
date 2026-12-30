using System;using System.IO;using System.Diagnostics;using System.Text;using System.Threading;
namespace BenchTerm {
// Used only when Win32 cannot create a pseudoconsole. Preserves one real PowerShell process and working directory.
internal sealed class PipeShell : IDisposable {
 Process p;Thread stderr;public Stream Input,Output;
 public PipeShell(string exe,string directory,Action<string> errors,PowerShellDirectory shellDirectory){string script=shellDirectory.ReporterScript()+@"$ProgressPreference='SilentlyContinue'; $u=[System.Text.UTF8Encoding]::new($false)
[Console]::InputEncoding=$u; [Console]::OutputEncoding=$u; $OutputEncoding=$u
function global:__BenchPrompt { [Console]::Out.Write(('PS '+(Get-Location).Path+'> ')); [Console]::Out.Flush() }
Set-Location -LiteralPath ([Environment]::CurrentDirectory) -ErrorAction Stop
while ($true) { __LazyCatReportDirectory; __BenchPrompt; $__BenchLine=[Console]::ReadLine(); if ($null -eq $__BenchLine) { break }; $__BenchLine=$__BenchLine.TrimStart([char]0xfeff); [Console]::WriteLine($__BenchLine); if ($__BenchLine.Trim() -eq 'exit') { break }; try { . ([ScriptBlock]::Create($__BenchLine)) *>&1 | Out-String -Stream -Width 160 | ForEach-Object { [Console]::WriteLine($_) } } catch { [Console]::Error.WriteLine($_.ToString()) } }
";string code=PowerShellDirectory.EncodeCommand(script);p=new Process();p.StartInfo=new ProcessStartInfo(exe,"-NoLogo -NoProfile -NonInteractive -OutputFormat Text -EncodedCommand "+code){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=directory,StandardOutputEncoding=new UTF8Encoding(false),StandardErrorEncoding=new UTF8Encoding(false)};p.StartInfo.EnvironmentVariables.Remove("PSModulePath");p.Start();Input=p.StandardInput.BaseStream;Output=p.StandardOutput.BaseStream;stderr=new Thread(delegate(){try{char[] b=new char[2048];int n;while((n=p.StandardError.Read(b,0,b.Length))>0)errors(new string(b,0,n));}catch{}});stderr.IsBackground=true;stderr.Start();}
 public void Dispose(){try{if(!p.HasExited)p.Kill();}catch{}try{Input.Close();}catch{}}
 public void Release(){try{p.Dispose();}catch{}}
}
}
