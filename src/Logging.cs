using System;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Globalization;
namespace BenchTerm {
public class LogOptions { public bool enabled{get;set;} public bool timestamps{get;set;} public string root{get;set;} public LogOptions(){enabled=timestamps=true;root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"BenchTerm","Logs");} }
// RX transcript, not a screen recorder. Timestamp the first printable character of each logical line.
public sealed class LineLog : IDisposable {
 readonly ShellTranscript shell; readonly string folder,stem; readonly object gate=new object(); LogOptions opt; StreamWriter file; string day=""; bool start=true,previousCR; int esc; public string LastFile{get;private set;}
 internal static string SessionFolder(string title){
  if(string.IsNullOrWhiteSpace(title))return "未命名会话";
  var safe=new StringBuilder(title.Length);var invalid=Path.GetInvalidFileNameChars();
  foreach(char c in title)safe.Append(Array.IndexOf(invalid,c)>=0?'_':c);
  string name=safe.ToString().TrimEnd(' ','.');if(name.Length==0)name="会话";
  if(Regex.IsMatch(name,@"^(CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[0-9¹²³]|LPT[0-9¹²³]) *(\.|$)",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant))name="_"+name;
  if(name.Length>72){int cut=char.IsHighSurrogate(name[71])?71:72;name=name.Substring(0,cut);}
  if(name!=title||title.Contains("~")){using(var h=System.Security.Cryptography.SHA256.Create()){name+="~"+BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(title)),0,6).Replace("-","");}}
  return name;
 }
 public LineLog(string title,LogOptions options,bool terminal=false){if(terminal)shell=new ShellTranscript(EmitShellLine);folder=SessionFolder(title);stem=DateTime.Now.ToString("HHmmss_fff",CultureInfo.InvariantCulture)+"_"+Guid.NewGuid().ToString("N");opt=options;}
 void EmitShellLine(string line,DateTime t){Prefix(t,t.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture));file.WriteLine(line);start=true;}
 public void Resize(int w,int h){if(shell!=null)lock(gate)shell.Resize(w,h);}
 public void Configure(LogOptions options){lock(gate){if(shell!=null)shell.Finish();Close();opt=options;esc=0;previousCR=false;}}
 void Close(){if(file!=null){if(!start)file.WriteLine();file.Dispose();file=null;}start=true;day="";}
 void Prefix(DateTime t,string d){if(file==null||day!=d){Close();day=d;string dir=Path.Combine(opt.root,folder,d.Substring(0,7),d.Substring(8,2));Directory.CreateDirectory(dir);LastFile=Path.Combine(dir,d+"_"+stem+".log");file=new StreamWriter(new FileStream(LastFile,FileMode.Append,FileAccess.Write,FileShare.ReadWrite),new UTF8Encoding(false));}if(start){if(opt.timestamps)file.Write("["+t.ToString("yyyy-MM-dd HH:mm:ss.fff",CultureInfo.InvariantCulture)+"] ");start=false;}}
 public void Feed(string text,DateTime received){lock(gate){if(!opt.enabled)return;if(shell!=null){shell.Feed(text,received);if(file!=null)file.Flush();return;}string d=received.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);foreach(char c in text){if(esc!=0){if(esc==1){if(c=='[')esc=2;else if(c==']'||c=='P'||c=='_'||c=='^'||c=='X')esc=3;else if(c>=0x20&&c<=0x2f)esc=5;else esc=0;}else if(esc==2){if(c>=0x40&&c<=0x7e)esc=0;}else if(esc==3){if(c=='\a')esc=0;else if(c=='\x1b')esc=4;}else if(esc==4){esc=c=='\\'?0:3;}else if(esc==5&&c>=0x30)esc=0;continue;}if(c=='\x1b'){esc=1;continue;}if(c=='\n'&&previousCR){previousCR=false;continue;}previousCR=c=='\r';if(c=='\r'||c=='\n'){Prefix(received,d);file.WriteLine();start=true;}else if(c=='\t'||c>=' '&&c!='\x7f'){Prefix(received,d);file.Write(c);}}if(file!=null)file.Flush();}}
 public void Dispose(){lock(gate){try{if(shell!=null)shell.Finish();}finally{Close();}}}
}
}
