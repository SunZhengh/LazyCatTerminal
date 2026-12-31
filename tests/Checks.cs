using System;using System.IO;using System.Text;using System.Text.RegularExpressions;using System.Threading;using System.Threading.Tasks;using System.Linq;using System.Net;using System.Net.Sockets;using System.Windows.Forms;using System.Diagnostics;using System.Web.Script.Serialization;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
namespace BenchTerm {
internal static class Checks {
 static string root;static int result=1;static void Need(bool ok,string msg){if(!ok)throw new Exception(msg);}static void Pass(string s){Console.WriteLine("PASS "+s);}
 static async Task CheckStartupAndOpenPowerShell(MainWindow w){
  await Until(w,"typeof prefs!=='undefined' && !!prefs && !!ws");
  const string idle="sessions.size===0 && active===null && !pendingOpen";
  Need(await Js(w,idle+" && !$('empty').hidden && $('cmd').disabled && $('send').disabled")=="true","startup must show a workspace with no sessions");
  await Js(w,"$('emptyConnect').click()");
  Need(await Js(w,idle+" && $('connection').open && kind==='ps' && $('shell').value==='windows'")=="true","opening the connection dialog must wait for Connect");
  await Js(w,"$('open').click()");
  await Until(w,"sessions.size===1 && sessions.get(active)?.c.kind==='ps' && sessions.get(active)?.c.shell==='windows' && sessions.get(active)?.state==='live' && $('empty').hidden",30000);
  Pass("empty workspace on startup, Windows PowerShell opens on request");
 }
 static async Task ButtonBarFocusCheck(MainWindow w){
  var listener=new TcpListener(IPAddress.Loopback,0);
  listener.Start();
  try{
   int port=((IPEndPoint)listener.LocalEndpoint).Port;
   var accepted=listener.AcceptTcpClientAsync();
   await Js(w,"openSession({kind:'rtt',mode:'attach',tcp:"+port+",channel:0,encoding:'UTF-8'})");
   await Until(w,"sessions.get(active)?.c.kind==='rtt' && sessions.get(active).state==='live'");
   using(var peer=await accepted){
    var stream=peer.GetStream();
    stream.ReadTimeout=4000;
    const string button="$('buttons').querySelector('[data-builtin=Tab]')";
    var json=new JavaScriptSerializer();
    var point=json.Deserialize<double[]>(await Js(w,"(()=>{const r="+button+".getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()"));
    await Js(w,"$('cmd').value='unsent draft'");
    await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
      json.Serialize(new{type="mousePressed",x=point[0],y=point[1],button="left",buttons=1,clickCount=1}));
    await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
      json.Serialize(new{type="mouseReleased",x=point[0],y=point[1],button="left",buttons=0,clickCount=1}));
    await WebKey(w,13,"Enter","Enter","\r");
    string sent=await Task.Run(()=>GetBytes(stream,2));
    Need(sent=="\t\r","mouse click then Enter should send Tab and CR, got "+Q(sent));
    Need(await Js(w,"document.activeElement===sessions.get(active).term.textarea && $('cmd').value==='unsent draft'")=="true","mouse click should restore terminal focus and preserve the Command draft");
    await Js(w,button+".focus()");
    await WebKey(w,13,"Enter","Enter","\r");
    Need(await Task.Run(()=>GetBytes(stream,1))=="\t" && await Js(w,"document.activeElement==="+button)=="true","keyboard activation should send Tab and keep button focus");
    await Js(w,"closeTab(active)");
   }
   Pass("WebView mouse click then Enter sends Tab and CR to RTT; keyboard activation keeps button focus");
  }finally{listener.Stop();}
 }
 static async Task CheckTerminalEnterReconnect(MainWindow w){
  await Js(w,"window.qaReconnectId=active;window.qaReconnectTerm=sessions.get(active).term;$('cmd').value='reconnect draft';$('dropLink').focus();$('dropLink').click()");
  const string offline="active===qaReconnectId && sessions.get(active)?.state==='closed' && !sessions.get(active).changing";
  await Until(w,offline+" && document.activeElement===qaReconnectTerm.textarea && !$('renewLink').disabled");
  await WebKey(w,65,"KeyA","a","a");
  await Js(w,"qaReconnectTerm.textarea.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',repeat:true,bubbles:true,cancelable:true}))");
  Need(await Js(w,offline)=="true","a letter or an auto-repeated Enter must not reconnect");
  await WebKey(w,13,"Enter","Enter","\r");
  await Until(w,"active===qaReconnectId && sessions.get(active)?.state==='live' && sessions.get(active).term===qaReconnectTerm && $('cmd').value==='reconnect draft'",30000);
  await Js(w,"$('cmd').value=''");
  Pass("Enter reconnects the disconnected terminal in place and keeps the command draft");
 }
 [STAThread]static int Main(){root=Path.Combine(Path.GetTempPath(),"BenchTerm-check-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);Console.WriteLine("Test data: "+root);try{WslConfigCheck();TranscriptCheck();DiagnosticCheck();LogCheck();RttCheck();var c=new Connection{kind="serial",port="COM9999",baud=115200,bits=8,parity="None",stop="One",flow="None",encoding="UTF-8"};c.Validate();var end=new ManualResetEventSlim();var bad=new Session(c,new LogOptions{enabled=false});string why="";bad.Data=delegate{};bad.State=(st,tx)=>{if(st=="closed"){why=tx;end.Set();}};if(!System.IO.Ports.SerialPort.GetPortNames().Contains("COM9999")){bad.Start();Need(end.Wait(5000)&&why!="连接已结束","COM missing path");Pass("serial options + unavailable COM error (no physical port opened)");}
 var prefs=new Prefs{log=new LogOptions{root=Path.Combine(root,"logs")}};File.WriteAllText(Path.Combine(root,"preferences.json"),new JavaScriptSerializer().Serialize(prefs));Program.SetProcessDpiAwarenessContext((IntPtr)(-4));Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);int phase=0;for(phase=0;phase<2;phase++){var w=new MainWindow(root);bool reload=phase==1;result=1;w.Shown+=async (sender,e)=>{try{await CheckStartupAndOpenPowerShell(w);if(reload){await CheckRestoredMobileSuitTheme(w);await EnglishInputCheck(w,true);await AppIconCheck(w,true);await LocaleCheck(w,true);await ShortcutOrderCheck(w,true);await ReopenProfiles(w);await HighlightReload(w);}else{await ButtonBarFocusCheck(w);await CheckTerminalEnterReconnect(w);await NotesCheck(w);await AppIconCheck(w,false);await ThemeCheck(w);await GundamThemeCheck(w);await MobileSuitThemeCheck(w);await MinazukiThemeCheck(w);await AizenThemeCheck(w);await SshIntegration(w);await ResetMenuCheck(w);await MouseClipboardCheck(w);await SerialPortListCheck(w);await PowerShellDirectoryMenuCheck(w);await Gui(w);await HighlightCheck(w);await CreateProfiles(w);await TransferCheck(w);await LocaleCheck(w,false);await EnglishInputCheck(w,false);await WslIntegration(w);await SaveMobileSuitThemeForRestart(w);}result=0;}catch(Exception ex){Console.Error.WriteLine(ex);}finally{w.Close();}};Application.Run(w);if(result!=0)break;}return result;}catch(Exception e){Console.Error.WriteLine(e);return 1;}}
 static async Task TransferCheck(MainWindow w){var pkg=Path.Combine(Path.GetTempPath(),"BenchTerm-transfer-"+Guid.NewGuid().ToString("N")+".json");string sessionsFile=Path.Combine(root,"sessions.json"),prefsFile=Path.Combine(root,"preferences.json");string originalSessions=File.ReadAllText(sessionsFile),originalPrefs=File.ReadAllText(prefsFile);w.ChooseTransferFile=save=>pkg;try{await Js(w,"$('settings').click();document.querySelector('[data-page=transfer]').click();$('cfgExport').click()");await Until(w,"$('cfgStatus').textContent.includes('已导出') && !cfgBusy");var d=Transfer.Read(pkg);Need(d.sessions.Count==4&&d.hotkeys.SelectMany(h=>h.bindings).Any(k=>k.key=="F12")&&d.buttons.groups.Count>1&&d.keywords.rules.Count==1,"five categories exported");Need(d.buttons.groups.SelectMany(g=>g.items).All(m=>m.key==null),"button configuration separated from F keys");var p=Transfer.Json().Deserialize<Prefs>(originalPrefs);var existing=new ProfileStore(root).List();string full=File.ReadAllText(pkg);Need(!full.Contains("ssh-known-hosts")&&!full.Contains("ssh-credentials")&&!full.Contains("\"theme\""),"unexpected exported scope");var localID=existing[0].id;d.sessions[0].name=existing[0].config.name;var kw=Transfer.Plan(d,new[]{"keywords"},p,p.workspace,existing);Need(kw.Profiles[0].id==localID&&kw.Prefs.log.root==p.log.root,"unselected categories preserved");var hp=Transfer.Copy<TransferDoc>(d);hp.hotkeys.First(h=>h.bindings.Count>0).bindings[0].button="MISSING_BUTTON";bool rejected=false;try{Transfer.Plan(hp,new[]{"hotkeys"},p,p.workspace,existing);}catch(InvalidDataException){rejected=true;}Need(rejected,"unknown shortcut target accepted");var btn=Transfer.Copy<TransferDoc>(d);btn.buttons.groups.SelectMany(g=>g.items).First().text="qa changed";var changed=Transfer.Plan(btn,new[]{"buttons"},p,p.workspace,existing);var again=Transfer.Export(new[]{"buttons","hotkeys"},changed.Prefs,null,existing);Need(again.buttons.groups[0].items[0].text=="qa changed"&&Transfer.Json().Serialize(again.hotkeys)==Transfer.Json().Serialize(d.hotkeys),"button-only import changed shortcuts");
 File.WriteAllText(pkg,"{bad");await Js(w,"$('cfgPick').click()");await Until(w,"!cfgBusy && !cfgToken && $('cfgStatus').textContent.length>0");Need(File.ReadAllText(sessionsFile)==originalSessions&&File.ReadAllText(prefsFile)==originalPrefs,"invalid import modified local data");Transfer.ExportFile(pkg,d);await Js(w,"$('cfgPick').click()");await Until(w,"!!cfgToken && !$('cfgPreview').disabled && $('cfgApply').disabled");await Js(w,"$('cfgPreview').click()");await Until(w,"!$('cfgApply').disabled && $('cfgNotes').children.length===5");Need(File.ReadAllText(sessionsFile)==originalSessions&&File.ReadAllText(prefsFile)==originalPrefs,"preview wrote data");await Js(w,"$('cfgApply').click()");await Until(w,"!$('preferences').open && $('cfgStatus').textContent.includes('导入完成') && ws.theme==='F' && ws.groups.some(g=>g.name==='QA')");Need(new ProfileStore(root).List()[0].id==localID,"lost session identity");string backup=Directory.GetDirectories(Path.Combine(root,"config-backups")).Single();Need(File.ReadAllText(Path.Combine(backup,"sessions.json"))==originalSessions&&File.ReadAllText(Path.Combine(backup,"preferences.json"))==originalPrefs,"backup mismatch");Pass("five-category real UI JSON round-trip, partial import, split key bindings, stable IDs, invalid input rejection, read-only preview, pre-import backups");}finally{w.ChooseTransferFile=null;if(File.Exists(pkg))File.Delete(pkg);}}
 static async Task LocaleCheck(MainWindow w,bool restart){string file=Path.Combine(root,"preferences.json");await Until(w,"prefs && !document.querySelector('dialog[open]')");if(!restart){await Js(w,"window.locSnapshot={active,term:sessions.get(active)?.term,groups:JSON.stringify(ws.groups),profiles:JSON.stringify(libraryItems)};$('cmd').value='未发送草稿';window.locSnapshot.term?.write('\\r\\n中文原文：设置 / 连接 / 删除\\r\\n');$('settings').click();$('uiLanguage').value='en';$('preferences').querySelector('.dialogFoot [data-close]').click()");await Until(w,"!$('preferences').open && $('settings').textContent==='设置'");Need(!File.ReadAllText(file).Contains("\"uiLanguage\":\"en\""),"cancel persisted language");await Js(w,"$('settings').click();$('uiLanguage').value='en';$('save').click()");}await Until(w,"document.documentElement.lang==='en' && $('settings').textContent==='Settings' && $('cmd').placeholder.startsWith('Type a command')");Need(w.Text.Contains("Debug terminal")&&File.ReadAllText(file).Contains("\"uiLanguage\":\"en\""),"language not applied to native window or disk");if(!restart){await Until(w,"active===locSnapshot.active && sessions.get(active)?.term===locSnapshot.term && $('cmd').value==='未发送草稿' && JSON.stringify(ws.groups)===locSnapshot.groups && JSON.stringify(libraryItems)===locSnapshot.profiles");await Until(w,InScreen("中文原文：设置"));await Js(w,"$('settings').click();prefPage('history')");await Until(w,"$('releases').firstElementChild.querySelector('summary').textContent.includes('Button bar focus after mouse clicks') && [...$('releases').children].some(d=>d.dataset.version==='1.37' && d.querySelector('summary').textContent.includes('Reconnect with Enter')) && [...$('releases').children].some(d=>d.dataset.version==='1.36' && d.querySelector('summary').textContent.includes('Single-file distribution')) && [...$('releases').children].some(d=>d.dataset.version==='1.35' && d.querySelector('summary').textContent.includes('Empty workspace at startup')) && [...$('releases').children].some(d=>d.dataset.version==='1.34' && d.querySelector('summary').textContent.includes('Minazuki accumulating blood pool')) && [...$('releases').children].some(d=>d.dataset.version==='1.33' && d.querySelector('summary').textContent.includes('Aizen local cracks and slower ripples')) && [...$('releases').children].some(d=>d.dataset.version==='1.32' && d.querySelector('summary').textContent.includes('Aizen full-window ripples and falling glass')) && [...$('releases').children].some(d=>d.dataset.version==='1.31' && d.querySelector('summary').textContent.includes('Sōsuke Aizen · Kyōka Suigetsu')) && [...$('releases').children].some(d=>d.dataset.version==='1.30' && d.querySelector('summary').textContent.includes('Minazuki overflow along lower rims')) && [...$('releases').children].some(d=>d.dataset.version==='1.29' && d.querySelector('summary').textContent.includes('Minazuki pooling at upper edges')) && [...$('releases').children].some(d=>d.dataset.version==='1.28' && d.querySelector('summary').textContent.includes('Minazuki flow across control faces')) && [...$('releases').children].some(d=>d.dataset.version==='1.27' && d.querySelector('summary').textContent.includes('Minazuki anime frames and bleed origins')) && [...$('releases').children].some(d=>d.dataset.version==='1.26' && d.querySelector('summary').textContent.includes('Minazuki theme redesign')) && [...$('releases').children].some(d=>d.dataset.version==='1.25' && d.querySelector('summary').textContent.includes('Retsu Unohana · Bankai Minazuki')) && [...$('releases').children].some(d=>d.dataset.version==='1.24' && d.querySelector('summary').textContent.includes('00 Gundam TRANS-AM')) && [...$('releases').children].some(d=>d.dataset.version==='1.23' && d.querySelector('summary').textContent.includes('Redesigned Gundam themes')) && [...$('releases').children].some(d=>d.dataset.version==='1.22' && d.querySelector('summary').textContent.includes('Five Gundam themes')) && [...$('releases').children].some(d=>d.dataset.version==='1.21' && d.querySelector('summary').textContent.includes('00 Gundam theme')) && [...$('releases').children].some(d=>d.dataset.version==='1.20' && d.querySelector('summary').textContent.includes('Open a PowerShell folder from its tab')) && [...$('releases').children].some(d=>d.dataset.version==='1.19' && d.querySelector('summary').textContent.includes('Reorder shortcut buttons')) && [...$('releases').children].some(d=>d.dataset.version==='1.18' && d.querySelector('summary').textContent.includes('Serial port and WSL lists')) && [...$('releases').children].some(d=>d.dataset.version==='1.17' && d.querySelector('summary').textContent.includes('WSL sessions')) && [...$('releases').children].some(d=>d.dataset.version==='1.16' && d.querySelector('summary').textContent.includes('Grumpy cat icon')) && [...$('releases').children].some(d=>d.dataset.version==='1.15' && d.querySelector('summary').textContent.includes('Force English input')) && [...$('releases').children].some(d=>d.dataset.version==='1.14' && d.querySelector('summary').textContent.includes('Chinese and English interface')) && $('save').textContent==='Save settings' && $('themeChoices').innerText.includes('Ice Blue')");await Js(w,"prefPage('transfer')");await Until(w,"$('cfgParts').innerText.includes('F1–F12 shortcuts') && $('cfgPreview').textContent==='Preview selection'");await Js(w,"$('preferences').close();conn('ssh');$('sshHost').value='';$('open').click()");await Until(w,"$('connErr').textContent.includes('valid SSH hostname') && $('profileSave').textContent==='Save session' && $('sshAuth').options[1].text==='Private key file'");await Js(w,"$('connection').close();$('cmd').value=''");Pass("English UI applied to live tab without replacing terminal or changing custom data; translated release notes, settings, transfer, SSH validation; cancel is nonpersistent");}else{await Js(w,"$('settings').click();$('uiLanguage').value='zh-CN';$('save').click()");await Until(w,"document.documentElement.lang==='zh-CN' && $('settings').textContent==='设置' && $('cmd').placeholder.includes('输入命令') && !$('preferences').open");Need(w.Text.Contains("调试终端"),"native window did not restore Chinese");Pass("English persisted across restart; switching back restored Chinese UI and native window title");}}
 [DllImport("user32.dll",ExactSpelling=true)]
 static extern IntPtr SendMessageW(IntPtr hwnd,uint msg,IntPtr wParam,IntPtr lParam);
 static byte[] IconPng(Icon icon){
  using(var bitmap=icon.ToBitmap())
  using(var stream=new MemoryStream()){
   bitmap.Save(stream,ImageFormat.Png);
   return stream.ToArray();
  }
 }
 static void CheckWindowsIcon(MainWindow w,Icon expected){
  const uint getIcon=0x007F;
  var large=SendMessageW(w.Handle,getIcon,(IntPtr)1,IntPtr.Zero);
  var small=SendMessageW(w.Handle,getIcon,IntPtr.Zero,IntPtr.Zero);
  Need(large!=IntPtr.Zero && small!=IntPtr.Zero,"Windows window icons missing");
  using(var icon=Icon.FromHandle(large))
  using(var expectedOnWindows=Icon.FromHandle(expected.Handle))
   Need(IconPng(icon).SequenceEqual(IconPng(expectedOnWindows)),"Windows window icon does not match the choice");
 }
 static async Task AppIconCheck(MainWindow w,bool restart){
  string file=Path.Combine(root,"preferences.json");
  var serializer=new JavaScriptSerializer();
  Need(serializer.Deserialize<Prefs>("{}").appIcon=="default","missing icon preference must use the default");
  Need(serializer.Deserialize<Prefs>("{\"appIcon\":\"unknown\"}").appIcon=="default","unknown icon preference must use the default");
  string current=restart?"grumpy-cat":"default", next=restart?"default":"grumpy-cat";
  await Until(w,"prefs?.appIcon==="+Q(current)+" && $('brandMark').dataset.icon==="+Q(current)+" && !document.querySelector('dialog[open]')");
  string before=File.ReadAllText(file);
  using(var standard=Icon.ExtractAssociatedIcon(Application.ExecutablePath))
  using(var cat=new Icon(typeof(MainWindow),"grumpy-cat.ico")){
   CheckWindowsIcon(w,restart?cat:standard);
   await Js(w,"window.iconTab=active;$('settings').click()");
   await Until(w,"$('appIcon').value==="+Q(current)+" && $('appIconPreview').naturalWidth>0 && $('appIconPreview').currentSrc.endsWith('/icons/"+current+".png')");
   await Until(w,"(()=>{const field=$('appIcon').getBoundingClientRect(), body=$('preferences').querySelector('.body').getBoundingClientRect();return field.height>0 && field.top>=body.top && field.bottom<=body.bottom})()");
   string select="$('appIcon').value="+Q(next)+";$('appIcon').dispatchEvent(new Event('change'));";
   if(!restart){
    await Js(w,select);
    await Until(w,"$('appIconPreview').naturalWidth===256 && $('appIconPreview').currentSrc.endsWith('/icons/grumpy-cat.png') && $('brandMark').dataset.icon==='default'");
    await Js(w,"$('preferences').querySelector('.dialogFoot [data-close]').click()");
    await Until(w,"!$('preferences').open");
    Need(File.ReadAllText(file)==before,"icon preview must not persist");
    CheckWindowsIcon(w,standard);
    await Js(w,"$('settings').click()");
    await Until(w,"$('appIcon').value==='default'");
   }else{
    await Until(w,"document.querySelector('label[for=appIcon]').textContent==='App icon' && $('appIcon').selectedOptions[0].textContent==='Grumpy cat'");
   }
   await Js(w,select+"$('save').click()");
   await Until(w,"!$('preferences').open && active===iconTab && prefs.appIcon==="+Q(next)+" && $('brandMark').dataset.icon==="+Q(next));
   await Until(w,restart?"getComputedStyle($('brandMark')).backgroundImage==='none'":"getComputedStyle($('brandMark')).backgroundImage.includes('/icons/grumpy-cat.png')");
   CheckWindowsIcon(w,restart?standard:cat);
   Need(serializer.Deserialize<Prefs>(File.ReadAllText(file)).appIcon==next,"icon choice must persist");
  }
  Pass(restart?"Grumpy cat restored at startup and Windows icon switched back to default":"App icon preview, cancel and save, Windows caption and UI brand icon");
 }
 static async Task SerialPortListCheck(MainWindow w){
  var ports=System.IO.Ports.SerialPort.GetPortNames().Where(Connection.IsSerialPortName)
   .Select(name=>name.ToUpperInvariant()).Distinct().OrderBy(name=>int.Parse(name.Substring(3))).ToArray();
  string detected="[...$('port').options].filter(o=>o.value.startsWith('COM') && o.textContent===o.value).map(o=>o.value)";
  await Js(w,"$('connect').click();document.querySelector('[data-kind=serial]').click()");
  await Until(w,"$('connection').open && !$('refresh').disabled && JSON.stringify("+detected+")==="+Q(new JavaScriptSerializer().Serialize(ports)));
  if(ports.Length==1)await Until(w,"$('port').value==="+Q(ports[0]));
  await Js(w,"onMsg({type:'ports',ports:['COM2','COM10']});$('port').value='COM10';onMsg({type:'ports',ports:['COM2']})");
  await Until(w,"$('port').value==='COM10' && $('port').selectedOptions[0].textContent.includes(tr('未检测到')) && "+detected+".join(',')==='COM2'");
  await Js(w,"$('port').value='';onMsg({type:'ports',ports:[]})");
  await Until(w,"$('port').value==='' && !$('portStatus').hidden && "+detected+".length===0");
  await Js(w,"$('port').value='manual';$('port').dispatchEvent(new Event('change'));$('manualPort').value='com27';onMsg({type:'ports',ports:['COM2']})");
  await Until(w,"!$('manualPortRow').hidden && connectionValues().port==='COM27'");
  await Js(w,"$('connection').close()");
  Pass("automatic COM list ("+string.Join(", ",ports)+"), refresh, missing-port label and manual configuration");
 }
 static void WslConfigCheck(){
  var config=new Connection{kind="wsl",name="WSL profile",wslDistro="Ubuntu Work",wslCwd="/home/user/项目 A"};
  config.Validate();
  Need(config.IsShell && Wsl.Arguments(config)=="--distribution \"Ubuntu Work\" --cd \"/home/user/项目 A\"","WSL arguments with spaces and Unicode");
  var home=new Connection{kind="wsl"};home.Validate();
  Need(Wsl.Arguments(home)=="--cd ~","default WSL distro and Linux home");
  Need(Wsl.Arguments(new Connection{kind="wsl",wslDistro="Ubuntu-26.04",wslCwd="/tmp"})==
       "--distribution Ubuntu-26.04 --cd /tmp","WSL distro names without spaces pass through unchanged");
  bool rejected=false;try{new Connection{kind="wsl",wslCwd=@"C:\Projects"}.Validate();}catch(ArgumentException){rejected=true;}
  Need(rejected,"WSL expects a Linux starting directory");
  const string names="Ubuntu-26.04\r\n测试发行版\r\n";
  Need(Wsl.DecodeOutput(Encoding.UTF8.GetBytes(names))==names &&
       Wsl.DecodeOutput(Encoding.Unicode.GetBytes(names))==names &&
       Wsl.DecodeOutput(Encoding.Unicode.GetBytes("\uFEFF"+names))==names,"WSL redirected output encodings");
  var doc=Transfer.Copy<TransferDoc>(new TransferDoc{format="BenchTerm.Configuration",schema=1,sessions=new[]{config}.ToList()});
  Transfer.Validate(doc);
  Need(doc.sessions[0].wslDistro==config.wslDistro && doc.sessions[0].wslCwd==config.wslCwd,"WSL profile JSON round trip");
  Pass("WSL configuration, quoted arguments, list encodings and configuration package");
 }
 static async Task WslIntegration(MainWindow w){
  string distro=Environment.GetEnvironmentVariable("BENCHTERM_TEST_WSL");
  if(string.IsNullOrWhiteSpace(distro))return;
  await Until(w,"prefs && !document.querySelector('dialog[open]')");
  await Js(w,"window.wslOrigin=active;$('connect').click();document.querySelector('[data-kind=wsl]').click()");
  await Until(w,"$('connection').open && $('hwOpts').hidden && !$('refreshWsl').disabled && [...$('wslDistro').options].some(o=>o.value==="+Q(distro)+")");
  await Until(w,"(()=>{const names=[...$('wslDistro').options].filter(o=>o.value);return names.length!==1||$('wslDistro').value===names[0].value})()");
  await Js(w,"$('wslDistro').value='';$('refreshWsl').click()");
  await Until(w,"!$('refreshWsl').disabled && $('wslDistro').value==='' && [...$('wslDistro').options].some(o=>o.value==="+Q(distro)+")");
  await Js(w,"$('profileName').value='WSL QA';$('wslDistro').value="+Q(distro)+";$('wslCwd').value='/tmp';$('profileSave').click()");
  await Until(w,"$('library').open && !profileBusy && libraryItems.some(p=>p.config.kind==='wsl' && p.config.wslDistro==="+Q(distro)+" && p.config.wslCwd==='/tmp')");
  await Js(w,"$('profileOpen').click()");
  await Until(w,"!$('library').open && sessions.get(active)?.c.kind==='wsl' && sessions.get(active)?.state==='live'",30000);
  const string tty="printf 'LCT_WSL_%s=%s:%s\\n' READY \"$(pwd)\" \"$(tty)\"";
  await Js(w,"$('cmd').value="+Q(tty)+";$('send').click()");
  await Until(w,InScreen("LCT_WSL_READY=/tmp:/dev/pts/"),25000);
  await Js(w,"sessions.get(active).term.resize(96,29)");
  await Task.Delay(250);
  await Js(w,"$('cmd').value="+Q("printf 'LCT_WSL_%s=%s\\n' SIZE \"$(stty size)\"")+";$('send').click()");
  await Until(w,InScreen("LCT_WSL_SIZE=29 96"));
  await Js(w,"$('cmd').value="+Q("printf 'LCT_WSL_%s\\n' BUSY; sleep 20")+";$('send').click()");
  await Until(w,InScreen("LCT_WSL_BUSY"));
  await Js(w,"sessions.get(active).term.focus()");
  await WebKey(w,67,"KeyC","c","",2);
  await Task.Delay(180);
  await Js(w,"$('cmd').value="+Q("printf 'LCT_WSL_%s\\n' INTERRUPTED")+";$('send').click()");
  await Until(w,InScreen("LCT_WSL_INTERRUPTED"),6500);
  await Js(w,"window.wslTab=active;$('dropLink').click()");
  await Until(w,"active===wslTab && sessions.get(active)?.state==='closed'");
  await Js(w,"$('renewLink').click()");
  await Until(w,"active===wslTab && sessions.get(active)?.state==='live'",30000);
  await Js(w,"$('cmd').value="+Q("printf 'LCT_WSL_%s=%s\\n' RECONNECTED \"$(pwd)\"")+";$('send').click()");
  await Until(w,InScreen("LCT_WSL_RECONNECTED=/tmp"),25000);
  await Js(w,"closeTab(active)");
  await Until(w,"active===wslOrigin");
  var profiles=new ProfileStore(root);
  var saved=profiles.List().Single(p=>p.config.kind=="wsl" && p.config.name=="WSL QA");
  string removed;
  profiles.Change(saved.id,null,true,out removed);
  Pass("real WSL distribution selection, saved profile, Linux TTY, resize, Ctrl+C and reconnect");
 }
 static Task<string> Compose(MainWindow w,string text){
  return w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.imeSetComposition",
    new JavaScriptSerializer().Serialize(new{text=text,selectionStart=text.Length,selectionEnd=text.Length}));
 }
 static async Task WebKey(MainWindow w,int vk,string code,string key,string text="",int modifiers=0){
  var json=new JavaScriptSerializer();
  await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
    json.Serialize(new{type=text.Length==0?"rawKeyDown":"keyDown",windowsVirtualKeyCode=vk,nativeVirtualKeyCode=vk,code=code,key=key,text=text,unmodifiedText=text,modifiers=modifiers}));
  await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
    json.Serialize(new{type="keyUp",windowsVirtualKeyCode=vk,nativeVirtualKeyCode=vk,code=code,key=key,modifiers=modifiers}));
 }
 static async Task EnglishInputCheck(MainWindow w,bool reload){
  await Until(w,"ws && sessions.has(active) && !document.querySelector('dialog[open]')");
  if(reload){
   await Until(w,"ws.forceEnglishInput===true && $('cmd').readOnly && sessions.get(active)?.state==='live' && sessions.get(active).term.textarea.readOnly");
   await Js(w,"$('settings').click()");
   await Until(w,"$('forceEnglishInput').checked && $('forceEnglishInput').parentElement.textContent.includes('Force English input')");
   await Js(w,"$('forceEnglishInput').checked=false;$('save').click()");
   await Until(w,"!$('preferences').open && ws.forceEnglishInput===false && !$('cmd').readOnly && !sessions.get(active).term.textarea.readOnly");
   await Js(w,"$('cmd').value='';$('cmd').focus()");
   await Compose(w,"nihao");
   await Until(w,"$('cmd').value==='nihao'");
   await Compose(w,"");
   Pass("English input preference restored after restart, both inputs unlocked on save, command accepts composition again");
   return;
  }
  await Until(w,"!$('cmd').readOnly && !sessions.get(active).term.textarea.readOnly");
  await Js(w,"$('settings').click();$('forceEnglishInput').checked=true;$('preferences').querySelector('.dialogFoot [data-close]').click()");
  await Until(w,"!$('preferences').open && !$('cmd').readOnly");
  await Js(w,"window.imeShell=active;$('settings').click();$('forceEnglishInput').checked=true;$('save').click()");
  await Until(w,"!$('preferences').open && active===imeShell && ws.forceEnglishInput===true && $('cmd').readOnly && sessions.get(active).term.textarea.readOnly");
  await Js(w,"$('connect').click();$('profileName').value='';$('profileName').focus()");
  await Compose(w,"nihao");
  await Until(w,"$('profileName').value==='nihao'");
  await Compose(w,"");
  await Js(w,"$('connection').close()");

  var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();
  var oldPaste=w.PasteText;w.PasteText=()=>"中文";
  try{
   int port=((IPEndPoint)listener.LocalEndpoint).Port;
   var accept=listener.AcceptTcpClientAsync();
   await Js(w,"openSession({kind:'rtt',mode:'attach',tcp:"+port+",channel:2,encoding:'UTF-8'})");
   await Until(w,"active!==imeShell && sessions.get(active)?.state==='live' && sessions.get(active).term.textarea.readOnly");
   using(var peer=await accept){
    var stream=peer.GetStream();stream.ReadTimeout=3000;
    string hello="$$SEGGER_TELNET_ConfigStr=RTTCh;2$$";
    Need(await Task.Run(()=>GetBytes(stream,hello.Length))==hello,"RTT test handshake");
    await Js(w,"sessions.get(active).term.focus();window.imeStarts=0;document.addEventListener('compositionstart',()=>imeStarts++)");
    await Compose(w,"nihao");
    await Compose(w,"");
    await WebKey(w,83,"KeyS","s","s");
    await WebKey(w,84,"KeyT","T","T",8);
    await WebKey(w,9,"Tab","Tab");
    await WebKey(w,38,"ArrowUp","ArrowUp");
    await WebKey(w,67,"KeyC","c","",2);
    string want="sT\t\x1b[A\x03";
    Need(await Task.Run(()=>GetBytes(stream,want.Length))==want,"locked xterm letters and control sequences");

    await WebKey(w,76,"KeyL","l","",10);
    await Until(w,"document.activeElement===$('cmd')");
    await Compose(w,"nihao");
    await Until(w,"$('cmd').value==='' && imeStarts===0");
    await WebKey(w,65,"KeyA","a","a");
    await WebKey(w,66,"KeyB","B","B",8);
    await WebKey(w,37,"ArrowLeft","ArrowLeft");
    await WebKey(w,46,"Delete","Delete");
    await Until(w,"$('cmd').value==='a'");
    await WebKey(w,90,"KeyZ","z","",2);
    await Until(w,"$('cmd').value==='aB'");
    await WebKey(w,13,"Enter","Enter");
    Need(await Task.Run(()=>GetBytes(stream,3))=="aB\n","locked Command sends text and configured line ending");
    await WebKey(w,38,"ArrowUp","ArrowUp");
    await Until(w,"$('cmd').value==='aB'");
    await Js(w,"$('cmd').setSelectionRange(0,2)");
    await WebKey(w,86,"KeyV","v","",2);
    await Until(w,"$('cmd').value==='中文' && imeStarts===0");
    await Js(w,"closeTab(active)");
    await Until(w,"active===imeShell");
   }
  }finally{w.PasteText=oldPaste;listener.Stop();}
  Pass("English input default and cancel, locked WebView composition, xterm control keys, Command editing, history and Unicode paste");
 }
 static async Task NotesCheck(MainWindow w){await Until(w,"typeof sessions!=='undefined' && sessions.get(active)?.state==='live'",30000);var file=Path.Combine(root,"preferences.json");var before=File.ReadAllText(file);await Js(w,"$('settings').click();document.querySelector('[data-page=history]').click()");await Until(w,"$('preferences').open && !document.querySelector('[data-pref=history]').hidden && document.title==='LazyCatTerminal' && document.querySelector('.brand').textContent==='LazyCatTerminal' && $('authorInfo').textContent.includes('花开十日红') && $('authorInfo').textContent.includes('Noctis.x.sun@outlook.com') && $('save').hidden && $('runningVersion').textContent.endsWith('"+ReleaseHistory.Current+"') && [...$('releases').children].map(d=>d.dataset.version).join(',')==='1.38,1.37,1.36,1.35,1.34,1.33,1.32,1.31,1.30,1.29,1.28,1.27,1.26,1.25,1.24,1.23,1.22,1.21,1.20,1.19,1.18,1.17,1.16,1.15,1.14,1.13,1.12,1.11,1.10,1.9,1.8,1.7,1.6,1.5,1.4,1.3,1.2,1.1,1.0' && $('releases').firstElementChild.open && $('releases').firstElementChild.querySelector('summary').textContent.includes('快捷按钮点击后恢复输入焦点') && [...$('releases').children].some(d=>d.dataset.version==='1.37' && d.querySelector('summary').textContent.includes('终端回车重连')) && [...$('releases').children].some(d=>d.dataset.version==='1.36' && d.querySelector('summary').textContent.includes('单文件发行')) && [...$('releases').children].some(d=>d.dataset.version==='1.35' && d.querySelector('summary').textContent.includes('启动后显示空工作区')) && [...$('releases').children].some(d=>d.dataset.version==='1.34' && d.querySelector('summary').textContent.includes('「皆尽」血泊积累'))");await Js(w,"$('firstRelease').click()");await Until(w,"$('releases').lastElementChild.open && ['PowerShell','串口','J-Link RTT','Command','F1～F12','时间戳'].every(k=>$('releases').lastElementChild.innerText.includes(k))");await Js(w,"document.querySelector('[data-page=log]').click();$('preferences').querySelector('.dialogHead .x').click()");await Until(w,"!$('preferences').open && !$('save').hidden");Need(before==File.ReadAllText(file),"viewing release notes must not save preferences");Pass("offline settings changelog v1.0 to current, initial features, navigation and read-only behavior");}
 static async Task ThemeCheck(MainWindow w){await Until(w,"sessions.get(active)?.state==='live'");var file=Path.Combine(root,"preferences.json");var before=File.ReadAllText(file);await Js(w,"window.qThemeId=active;$('settings').click()");await Until(w,"$('themeChoices').children.length===16 && !document.querySelector('[data-pref=appearance]').hidden");foreach(var k in new[]{"A","B","C","D","E","F","G","classic"}){await Js(w,"$('themeChoices').querySelector('[data-key="+k+"]').click()");await Until(w,"(()=>{let k='"+k+"',s=sessions.get(active),z=themes[k];return active===qThemeId && s.state==='live' && document.body.dataset.theme===k && s.term.options.theme.background===z[10] && !$('sessionRail').hidden===(z[2]==='tree') && !$('toolRail').hidden===(['split','inspector'].includes(z[2])) && !$('paramStrip').hidden===(k==='F') && ($('buttonbar').parentNode.id==='railBar')===!$('toolRail').hidden && ($('tabs').parentNode.tagName==='HEADER')===(k==='B') && s.box.clientWidth>120 && s.box.clientHeight>60})()");}await Js(w,"$('themeChoices').querySelector('[data-key=G]').click();$('preferences').querySelector('.dialogFoot [data-close]').click()");await Until(w,"!$('preferences').open && document.body.dataset.theme==='classic'");Need(File.ReadAllText(file)==before,"preview should not persist");await Js(w,"$('settings').click();$('themeChoices').querySelector('[data-key=F]').click();$('save').click()");await Until(w,"!$('preferences').open && ws.theme==='F' && document.body.dataset.theme==='F' && $('paramStrip').innerText.includes('PowerShell')");Need(File.ReadAllText(file).Contains("\"theme\":\"F\""),"saved theme preference");Pass("all seven theme palettes and layouts, classic fallback, live tab retained, cancel rollback, apply and persistence");}
 static async Task MouseClipboardCheck(MainWindow w){string clip="original";int copies=0,reads=0;w.CopyText=v=>{clip=v;copies++;};w.PasteText=()=>{reads++;return clip;};await Until(w,InScreen("PS "));var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();try{int port=((IPEndPoint)listener.LocalEndpoint).Port;var acc=listener.AcceptTcpClientAsync();await Js(w,"window.qaShell=active;openSession({kind:'rtt',encoding:'UTF-8',mode:'attach',tcp:"+port+",channel:0})");await Until(w,"active!==window.qaShell && sessions.get(active)?.state==='live'");using(var client=await acc){var stream=client.GetStream();var bytes=Encoding.UTF8.GetBytes("CLIP_MOUSE_7788\r\n");stream.Write(bytes,0,bytes.Length);await Until(w,InScreen("CLIP_MOUSE_7788"));await Js(w,"sessions.get(active).tab.dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}))");await Until(w,"!$('rttTabMenu').hidden && $('rttReset').disabled && !$('rttReconnect').disabled");await Js(w,"hideTabMenu()");await Until(w,"[...sessions.get(active).box.querySelector('.xterm-rows').children].some(e=>e.textContent.includes('CLIP_MOUSE_7788'))");await Js(w,@"(()=>{let s=sessions.get(active),row=[...s.box.querySelector('.xterm-rows').children].find(e=>e.textContent.includes('CLIP_MOUSE_7788')),r=row.getBoundingClientRect();window.qaXY={x:r.left+1,y:r.top+r.height/2,w:r.width/s.term.cols}})()");var ser=new JavaScriptSerializer();var xy=ser.Deserialize<System.Collections.Generic.Dictionary<string,double>>(await Js(w,"window.qaXY"));Func<string,string,int,int,double,Task<string>> mouse=(type,button,buttons,count,offset)=>w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",ser.Serialize(new{type=type,button=button,buttons=buttons,clickCount=count,x=xy["x"]+xy["w"]*offset,y=xy["y"]}));await mouse("mousePressed","left",1,1,0);await mouse("mouseMoved","left",1,0,15);await mouse("mouseReleased","left",0,1,15);for(int i=0;i<40&&copies==0;i++)await Task.Delay(50);Need(clip=="CLIP_MOUSE_7788","mouse drag selection copy, got: "+clip);await mouse("mousePressed","right",2,1,2);await mouse("mouseReleased","right",0,1,2);byte[] got=new byte[bytes.Length-2];int n=0;while(n<got.Length){var read=stream.ReadAsync(got,n,got.Length-n);Need(await Task.WhenAny(read,Task.Delay(4000))==read,"right-click paste timeout");int k=await read;Need(k>0,"RTT EOF");n+=k;}await Task.Delay(160);Need(Encoding.UTF8.GetString(got)==clip&&reads==1&&!stream.DataAvailable,"right click single paste, no extra newline");await Js(w,"sessions.get(active).term.clearSelection()");await Task.Delay(80);Need(clip=="CLIP_MOUSE_7788","empty selection preserved clipboard");await Js(w,"closeTab(active)");await Until(w,"active===window.qaShell");if(await Js(w,"!!sessions.get(active).compat")=="true"){clip="插入";await Js(w,@"$('cmd').value='AC';$('cmd').setSelectionRange(1,1);sessions.get(active).box.dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}))");await Until(w,"$('cmd').value==='A插入C'");await Js(w,"$('cmd').value=''");}Pass("real WebView mouse drag + right click, plain clipboard bridge, RTT exact bytes, empty selection and compatibility insertion");}}finally{listener.Stop();}}
 static async Task ResetMenuCheck(MainWindow w){string exe=Environment.GetEnvironmentVariable("BENCHTERM_TEST_MOCK");Need(!string.IsNullOrEmpty(exe)&&File.Exists(exe)&&Path.GetFileName(Path.GetDirectoryName(exe)).StartsWith("BenchTerm-mock-"),"test requires isolated fake Commander");var picker=new TcpListener(IPAddress.Loopback,0);picker.Start();int port=((IPEndPoint)picker.LocalEndpoint).Port;picker.Stop();string trace=Path.Combine(Path.GetDirectoryName(exe),"trace-"+port+".txt");await Js(w,"window.rttShell=active;openSession({kind:'rtt',mode:'probe',commander:"+Q(exe)+",tcp:"+port+",channel:2,encoding:'UTF-8',iface:'SWD',speed:1000,chip:'MOCK_ONLY'})");await Until(w,InScreen("epoch=1 resets=0"));await Js(w,"window.rttId=active;activate(rttShell);sessions.get(rttId).tab.dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));");await Until(w,"!$('rttTabMenu').hidden && !$('rttReset').disabled && active===rttShell");await Js(w,"$('rttReset').click()");await Until(w,"sessions.get(rttId).state==='live' && active===rttShell && sessions.get(rttId).box.innerText.includes('epoch=2 resets=1') || (()=>{let b=sessions.get(rttId).term.buffer.active;return Array.from({length:b.length},(_,i)=>b.getLine(i).translateToString(true)).some(x=>x.includes('epoch=2 resets=1'))})()");await Js(w,"activate(rttId)");await Until(w,InScreen("epoch=1 resets=0"));Need(File.ReadAllLines(trace).SequenceEqual(new[]{"r","g","IsHalted","?"}),"exactly one reset through commander, verified running");await Js(w,"$('cmd').value='post-reset';$('send').click()");await Until(w,InScreen("post-reset"));await Js(w,"closeTab(rttId)");await Until(w,"active===rttShell");Pass("RTT tab menu targets clicked background tab; mock Commander real process r/g/status once, same-tab reconnect + channel negotiation + traffic, no hardware used");}
 static async Task SshIntegration(MainWindow w){string path=Environment.GetEnvironmentVariable("BENCHTERM_SSH_FIXTURE");if(string.IsNullOrEmpty(path))return;var ser=new JavaScriptSerializer();var f=ser.Deserialize<System.Collections.Generic.Dictionary<string,object>>(File.ReadAllText(path));int port=Convert.ToInt32(f["port"]),prompts=0,secretsAsked=0;bool allow=true;w.RequestSshSecret=c=>{secretsAsked++;return new SecretChoice(c.sshAuth=="key"?(string)f["phrase"]:(string)f["password"],true);};w.ConfirmSshHost=(addr,alg,fp)=>{prompts++;Need(fp==(string)f["fingerprint"],"host fingerprint mismatch");return allow;};await Js(w,"window.sshOrigin=active");Func<string,Task<string>> connect=auth=>Js(w,"$('connect').click();document.querySelector('[data-kind=ssh]').click();$('sshHost').value='127.0.0.1';$('sshUser').value='bench';$('sshPort').value="+port+";$('sshAuth').value="+Q(auth)+";$('sshAuth').dispatchEvent(new Event('change'));$('sshKey').value="+Q((string)f["key"])+";$('open').click()");
 allow=false;await connect("password");await Until(w,"active!==sshOrigin && sessions.get(active)?.state==='closed'");Need(!File.Exists(Path.Combine(root,"ssh-known-hosts.json")),"refused key persisted");await Js(w,"closeTab(active)");allow=true;
 foreach(string auth in new[]{"password","key"}){await connect(auth);await Until(w,"sessions.get(active)?.c.kind==='ssh' && sessions.get(active).state==='live'");await Until(w,InScreen("SSH_TEST_READY"));await Js(w,"$('cmd').value='ping';$('send').click()");await Until(w,InScreen("SSH_ROUND_TRIP_42"));int asked=secretsAsked;await Js(w,"window.keepId=active;window.keepTerm=sessions.get(active).term;window.nTabs=sessions.size;$('cmd').value='unsent';$('dropLink').click()");await Until(w,"sessions.get(keepId)?.state==='closed' && !$('renewLink').disabled && $('dropLink').disabled && sessions.get(keepId).dot.classList.contains('closed') && sessions.size===nTabs");await Until(w,InScreen("SSH_ROUND_TRIP_42"));Need(await Js(w,"$('cmd').value==='unsent' && !sessions.get(keepId).box.textContent.includes('连接已结束')")=="true","manual disconnect should be silent and preserve draft");await Js(w,"$('renewLink').click()");await Until(w,"active===keepId && sessions.get(keepId)?.state==='live' && sessions.get(keepId).term===keepTerm && sessions.get(sshOrigin).state==='live'");Need(secretsAsked==asked,"reconnect unexpectedly prompted for saved SSH credential");await Js(w,"$('cmd').value='ping';$('send').click()");await Until(w,"(()=>{let b=keepTerm.buffer.active;return Array.from({length:b.length},(_,i)=>b.getLine(i).translateToString(true)).filter(x=>x.includes('SSH_ROUND_TRIP_42')).length>=2})()");await Js(w,"$('cmd').value='exit';$('send').click()");await Until(w,"sessions.get(active).state==='closed'");await Js(w,"closeTab(active)");}Need(prompts==2,"trusted host should not prompt again");string hostsFile=Path.Combine(root,"ssh-known-hosts.json");var pins=ser.Deserialize<System.Collections.Generic.Dictionary<string,string>>(File.ReadAllText(hostsFile));string endpoint="127.0.0.1:"+port;Need(pins[endpoint]==(string)f["fingerprint"],"pin not saved");pins[endpoint]="SHA256:test-changed";File.WriteAllText(hostsFile,ser.Serialize(pins));await connect("password");await Until(w,"active!==sshOrigin && sessions.get(active)?.state==='closed'");await Until(w,InScreen("指纹已变化"));Need(prompts==2,"changed key not blocked");await Js(w,"closeTab(active)");await Js(w,"$('connect').click();document.querySelector('[data-kind=ssh]').click();$('profileName').value='SSH-QA';$('sshHost').value='127.0.0.1';$('sshPort').value="+port+";$('sshUser').value='bench';$('sshAuth').value='key';$('sshAuth').dispatchEvent(new Event('change'));$('sshKey').value="+Q((string)f["key"])+";$('profileSave').click()");await Until(w,"$('library').open && libraryItems.some(p=>p.config.name==='SSH-QA')");var saved=new ProfileStore(root).List().Single(x=>x.config.name=="SSH-QA").config;Need(saved.kind=="ssh"&&saved.sshPort==port&&saved.sshKey==(string)f["key"],"SSH saved fields");string raw=File.ReadAllText(Path.Combine(root,"sessions.json"));Need(!raw.Contains((string)f["password"])&&!raw.Contains((string)f["phrase"]),"SSH profile contained secret");await Js(w,"$('profileEdit').click()");await Until(w,"$('sshAuth').value==='key' && !$('sshKeyRow').hidden && $('sshUser').value==='bench' && $('sshPort').value==='"+port+"'");await Js(w,"$('forgetSecret').click()");await Until(w,"$('forgetResult').textContent.includes('已忘记')");string ignore;var vault=new SshVault(root);Need(vault.Read(saved,out ignore)==null,"forgotten key still usable");saved.sshAuth="password";Need(vault.Read(saved,out ignore)==(string)f["password"],"forgetting key affected password");foreach(string blob in Directory.GetFiles(Path.Combine(root,"ssh-credentials"),"*.bin"))Need(!Encoding.UTF8.GetString(File.ReadAllBytes(blob)).Contains((string)f["password"]),"plaintext credential storage");vault.Forget(saved);Pass("same-tab disconnect/reconnect, preserved screen and draft, cached password and key, scope isolation and forget in UI");await Js(w,"$('connection').close();$('profileDelete').click();$('profileDelete').click()");await Until(w,"libraryItems.length===0 && !profileBusy");await Js(w,"$('library').close()");w.RequestSshSecret=null;w.ConfirmSshHost=null;Pass("actual loopback SSH: reject unknown, match SHA256, password and encrypted key login, PTY command/reply, disconnect, block changed key, profile save/edit without credentials");}
 static string Q(string s){return new JavaScriptSerializer().Serialize(s);}
 static async Task AddViaUI(MainWindow w,string name,string k,string fields,int total){await Js(w,"$('profileNew').click();pickKind("+Q(k)+");$('profileName').value="+Q(name)+";"+fields+";$('profileSave').click()");await Until(w,"!$('connection').open && libraryItems.length==="+total+" && !profileBusy");}
 static async Task CreateProfiles(MainWindow w){var a=Directory.CreateDirectory(Path.Combine(root,"项目 A [1] 'dev'"));var b=Directory.CreateDirectory(Path.Combine(root,"项目 B $工具"));File.WriteAllText(Path.Combine(a.FullName,"bench.note"),"directory_A_719",Encoding.UTF8);File.WriteAllText(Path.Combine(b.FullName,"bench.note"),"directory_B_862",Encoding.UTF8);await Js(w,"$('profilesBtn').click()");await Until(w,"$('library').open && libraryItems.length===0");await AddViaUI(w,"开发 A","ps","$('cwd').value="+Q(a.FullName),1);await AddViaUI(w,"开发 B","ps","$('cwd').value="+Q(b.FullName),2);await AddViaUI(w,"UART","serial","$('port').value='manual';$('port').dispatchEvent(new Event('change'));$('manualPort').value='COM55';$('baud').value='921600';$('echo').value='on'",3);await AddViaUI(w,"板级 RTT","rtt","$('mode').value='probe';rttMode();$('chip').value='STM32F407VG';$('channel').value='3';$('speed').value='1000'",4);await Js(w,"$('profileNew').click();$('profileName').value='开发 A';$('profileSave').click()");await Until(w,"$('connErr').textContent.includes('同名') && libraryItems.length===4");await Js(w,"$('connection').close();$('profileNew').click();$('profileName').value='BAD';$('cwd').value="+Q(Path.Combine(root,"absent"))+";$('profileSave').click()");await Until(w,"$('connErr').textContent.includes('不存在') && libraryItems.length===4");await Js(w,"$('connection').close();$('library').close()");Pass("save four profiles through GUI; duplicate names and missing directories rejected; no devices opened");}
 static async Task OpenNamed(MainWindow w,string name){await Js(w,"$('profilesBtn').click()");await Until(w,"libraryItems.some(p=>p.config.name==="+Q(name)+")");await Js(w,"$('filterProfiles').value="+Q(name)+";renderProfiles();$('profileList').firstElementChild.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");await Until(w,"!$('library').open && sessions.get(active)?.state==='live' && sessions.get(active).c.name==="+Q(name));}
 static async Task CheckCwd(MainWindow w,string marker){await Js(w,"$('cmd').value=\"Get-Content ./bench.note\";$('send').click()");await Until(w,InScreen(marker));}
 static async Task ReopenProfiles(MainWindow w){await Until(w,"typeof sessions!=='undefined' && sessions.get(active)?.state==='live'",30000);await OpenNamed(w,"开发 A");await CheckCwd(w,"directory_A_719");await Js(w,"window.testA=active");await OpenNamed(w,"开发 B");await CheckCwd(w,"directory_B_862");await Js(w,"activate(window.testA);$('cmd').value=\"(Get-Content ./bench.note) + '_again'\";$('send').click()");await Until(w,InScreen("directory_A_719_again"));await Js(w,"$('profilesBtn').click();$('filterProfiles').value='UART';renderProfiles();$('profileEdit').click()");await Until(w,"$('port').value==='COM55' && $('baud').value==='921600' && $('echo').value==='on'");await Js(w,"$('profileName').value='UART-B';$('profileSave').click()");await Until(w,"libraryItems.some(p=>p.config.name==='UART-B') && libraryItems.length===4 && !$('connection').open");await Js(w,"$('filterProfiles').value='板级 RTT';renderProfiles();$('profileEdit').click()");await Until(w,"$('chip').value==='STM32F407VG' && $('channel').value==='3' && $('speed').value==='1000' && $('mode').value==='probe'");await Js(w,"$('connection').close();$('profileDelete').click();$('profileDelete').click()");await Until(w,"libraryItems.length===3 && !libraryItems.some(p=>p.config.name==='板级 RTT')");var saved=new ProfileStore(root).List();Need(saved.Count==3 && saved.Any(p=>p.config.name=="UART-B"),"persistent edit / removal");Pass("restart restores profiles; two concurrent real PowerShell processes read different relative files; Chinese, spaces, brackets and quotes; edit and delete persist");}
 static async Task HighlightCheck(MainWindow w){
 await Js(w,@"(()=>{const t=sessions.get(active).term;t.write('\r\n[磁盘.错] hello\r\n');})()");await Until(w,InScreen("[磁盘.错]"));
 await Js(w,@"(()=>{$('settings').click();document.querySelector('[data-page=keywords]').click();$('kwAdd').click();let row=$('kwRules').lastElementChild;const put=(k,v)=>{let i=row.querySelector('[data-key='+k+']');i.value=v;i.dispatchEvent(new Event('input'))};put('text','[磁盘.错]');put('color','#f34567');row.querySelector('[data-key=bold]').click();row.querySelector('[data-key=italic]').click();$('save').click()})()");await Until(w,"!$('preferences').open && ws.keywords.rules.length===1");await Until(w,@"(()=>{const hits=[...sessions.get(active).box.querySelectorAll('bt-hit')];return hits.map(e=>e.textContent).join('').includes('[磁盘.错]')&&hits.every(e=>{let s=getComputedStyle(e);return s.color==='rgb(243, 69, 103)'&&s.fontStyle==='italic'&&s.fontWeight==='700'})})()");Pass("existing visible terminal text updated, literal punctuation/CJK matched, computed color/bold/italic verified");
 await Js(w,@"(()=>{let t=sessions.get(active).term;t.write('\r\nNEW [磁',()=>t.write('\x1b[32m盘.错]\x1b[0m\r\n'))})()");await Until(w,@"(()=>{const rows=[...sessions.get(active).box.querySelector('.xterm-rows').children];return rows.some(r=>r.textContent.startsWith('NEW')&&[...r.querySelectorAll('bt-hit')].map(n=>n.textContent).join('')==='[磁盘.错]')})()");
 await Js(w,@"(()=>{$('settings').click();document.querySelector('[data-page=keywords]').click();$('kwMaster').click();$('save').click()})()");await Until(w,"!$('preferences').open && !sessions.get(active).box.querySelector('bt-hit')");await Js(w,@"(()=>{$('settings').click();document.querySelector('[data-page=keywords]').click();$('kwMaster').click();let row=$('kwRules').firstElementChild;row.querySelector('[data-key=bold]').click();row.querySelector('[data-key=tint]').click();$('save').click()})()");await Until(w,@"(()=>{let h=sessions.get(active).box.querySelector('bt-hit');return h && !h.style.color && !h.style.fontWeight && h.style.fontStyle==='italic'})()");Pass("new chunked ANSI output, cleared highlights and style-only italic preserve native color");
 }
 static async Task HighlightReload(MainWindow w){await Until(w,"ws.keywords?.rules?.[0]?.text==='[磁盘.错]' && ws.keywords.enabled && !ws.keywords.rules[0].tint");await Js(w,"$('cmd').value=\"Write-Output ('[磁盘' + '.错]')\";$('send').click()");await Until(w,@"[...sessions.get(active).box.querySelectorAll('bt-hit')].map(n=>n.textContent).join('').includes('[磁盘.错]')");await Js(w,"$('cmd').value='exit';$('send').click()");await Until(w,"sessions.get(active).state==='closed'");Need(Directory.GetFiles(Path.Combine(root,"logs","开发 A"),"*.log",SearchOption.AllDirectories).Select(File.ReadAllText).Any(s=>s.Contains("[磁盘.错]")&&!s.Contains("bt-hit")),"plain session log intact");Pass("persistent rule after restart: real PowerShell output styled and disk log unchanged");}
 static void TranscriptCheck(){string dir=Path.Combine(root,"vt");string prompt=@"PS C:\device\fw> ";var t=new DateTime(2026,12,29,15,45,39,465);var opt=new LogOptions{root=dir,timestamps=false};var l=new LineLog("NRF",opt,true);l.Resize(100,30);string seq="\x1b[6;1H"+prompt;int x=prompt.Length+1;foreach(string part in new[]{"g","gi","git","git ","git l","git lo","git log","git log =","git log ","git log -","git log -2"})seq+="\x1b[6;"+x+"H\x1b[32m"+part+"\x1b[0m\x1b[K";seq+="\r\ncommit abc\r\nrepeat\r\nrepeat\r\nprogress 1%\rprogress 99%\r\nabcX\b \bY\r\n中文abc\x1b[2DaZ\r\n\x1b]0;hidden\a最后一行";foreach(char c in seq)l.Feed(c.ToString(),t);l.Dispose();var lines=File.ReadAllLines(l.LastFile);Need(lines.SequenceEqual(new[]{prompt+"git log -2","commit abc","repeat","repeat","progress 99%","abcY","中文aaZ","最后一行"}),"VT transcript: "+string.Join("|",lines));Pass("PowerShell per-character redraw replay, absolute cursor, backspace, CR, erase, CJK, repeated actual output, partial final line");}
 static void DiagnosticCheck(){string a=Path.Combine(root,"diagA"),b=Path.Combine(root,"diagB");Diagnostics.SetRoot(a);try{throw new IOException("TEST_SECRET_PAYLOAD");}catch(Exception ex){Diagnostics.Error("selftest.failure",ex);}string f=Diagnostics.FilePath,body=File.ReadAllText(f);Need(Path.GetDirectoryName(f)==Path.Combine(a,"debug")&&body.Contains("selftest.failure")&&body.Contains("IOException")&&body.Contains("at=")&&!body.Contains("TEST_SECRET_PAYLOAD"),"diagnostic destination or privacy");Diagnostics.SetRoot(b);Diagnostics.Event("INFO","selftest.changed");Need(Path.GetDirectoryName(Diagnostics.FilePath)==Path.Combine(b,"debug")&&!File.ReadAllText(f).Contains("selftest.changed"),"diagnostic root change");Pass("software debug event, exception code/stack, privacy and live root change");}
 static void LogCheck(){
  string dir=Path.Combine(root,"rotation"),title="固件 串口";var t=new DateTime(2026,12,31,23,59,59,999);var l=new LineLog(title,new LogOptions{root=dir});l.Feed("\x1b[3",t);l.Feed("2m你",t);l.Feed("好\x1b[0m\r",t);l.Feed("\n\n",t);l.Feed("尾行",t.AddMilliseconds(1));l.Dispose();var oldDay=Path.Combine(dir,title,"2026-12","31");var newDay=Path.Combine(dir,title,"2027-01","01");var f=Directory.GetFiles(oldDay,"*.log").Single();var a=File.ReadAllLines(f);var b=File.ReadAllLines(Directory.GetFiles(newDay,"*.log").Single());Need(a.Length==2&&a[0]=="[2026-12-31 23:59:59.999] 你好"&&a[1].EndsWith("] ")&&b.Length==1&&b[0]=="[2027-01-01 00:00:00.000] 尾行","session / month / day and timestamp rollover");
  var legacy=new JavaScriptSerializer().Deserialize<LogOptions>("{\"byDate\":false,\"timestamps\":false}");legacy.root=dir;using(var second=new LineLog(title,legacy)){second.Feed("x\ny",t);Need(second.LastFile!=f && Path.GetDirectoryName(second.LastFile)==oldDay,"same name same day creates distinct file even with legacy preference");}Need(Directory.GetFiles(oldDay,"*.log").Select(File.ReadAllText).Contains("x\r\ny\r\n"),"plain logging");
  foreach(var name in new[]{"COM1","..","../aux","CON.txt","a:b","a?b","ends. ","中文 [1]"})using(var log=new LineLog(name,new LogOptions{root=dir})){log.Feed("ok\n",t);Need(Path.GetDirectoryName(Path.GetDirectoryName(Path.GetDirectoryName(Path.GetDirectoryName(log.LastFile))))==dir,"three levels only: "+name);}Need(LineLog.SessionFolder("a:b")!=LineLog.SessionFolder("a?b"),"separate special-character names");Pass("log hierarchy, legacy preference, same-name sessions, Windows names, year rollover, timestamps");
 }
 static void RttCheck(){var server=new TcpListener(IPAddress.Loopback,0);server.Start();var c=new Connection{kind="rtt",mode="attach",tcp=((IPEndPoint)server.LocalEndpoint).Port,channel=2,encoding="UTF-8"};var accept=server.AcceptTcpClientAsync();var live=new ManualResetEventSlim();var closed=new ManualResetEventSlim();var received=new ManualResetEventSlim();var data="";var s=new Session(c,new LogOptions{enabled=false});s.Data=v=>{data+=v;if(data.Contains("采样正常"))received.Set();};s.State=(state,msg)=>{if(state=="live")live.Set();if(state=="closed")closed.Set();};s.Start();try{Need(live.Wait(5000)&&accept.Wait(5000),"RTT connect");using(var cli=accept.Result){var stream=cli.GetStream();stream.ReadTimeout=3000;var expected="$$SEGGER_TELNET_ConfigStr=RTTCh;2$$";Need(GetBytes(stream,expected.Length)==expected,"SEGGER channel negotiation");var b=Encoding.UTF8.GetBytes("采样正常\r\n");stream.Write(b,0,1);Thread.Sleep(30);stream.Write(b,1,b.Length-1);Need(received.Wait(3000),"fragmented UTF8");s.Send("status\r\n");Need(GetBytes(stream,8)=="status\r\n","RTT TX");}Need(closed.Wait(3000),"RTT EOF");Pass("loopback RTT: negotiation, receive, send, disconnect");}finally{s.Stop();server.Stop();}}
 static string GetBytes(NetworkStream s,int n){var b=new byte[n];int p=0;while(p<n){int k=s.Read(b,p,n-p);if(k==0)break;p+=k;}return Encoding.ASCII.GetString(b,0,p);}
 static async Task GundamThemeCheck(MainWindow w) {
  var file=Path.Combine(root,"preferences.json");
  var before=File.ReadAllText(file);
  const string choose="$('settings').click();$('themeChoices').querySelector('[data-key=gundam00]').click()";
  await Js(w,"window.gnShell=active;window.gnTerm=sessions.get(active).term;"+choose);
  await Until(w,"document.body.dataset.theme==='gundam00' && ws.theme==='F' && !$('gundamDeck').hidden && !$('gundamCircuit').hidden && $('tabs').parentNode===$('gundamTabs') && $('tabTransport').parentNode===$('gundamTabs') && sessions.get(active).term===gnTerm && gnTerm.options.theme.background==='#fdfefe00' && getComputedStyle($('brandMark')).backgroundImage.includes('data:image/png')");
  const string transparent="[...sessions.get(active).box.querySelectorAll('.xterm-viewport,.xterm-scrollable-element')].every(e=>getComputedStyle(e).backgroundColor.endsWith(', 0)'))";
  await Until(w,transparent);
  await GundamAnsiContrastCheck(w);
  await Js(w,"$('gundamCircuitOn').click()");
  await Until(w,"$('gundamCircuit').hidden");
  await Js(w,"$('preferences').querySelector('.dialogFoot [data-close]').click()");
  await Until(w,"!$('preferences').open && $('gundamDeck').hidden && $('gundamCircuit').hidden && $('tabTransport').parentNode.tagName==='HEADER' && $('tabs').parentNode===$('centerPane') && sessions.get(active).term===gnTerm && gnTerm.options.theme.background===themes.F[10] && gnTerm.options.minimumContrastRatio===1 && !gnTerm.options.theme.selectionForeground");
  Need(File.ReadAllText(file)==before,"cancelled Gundam theme preview modified preferences");
  await Js(w,choose+";$('save').click()");
  await Until(w,"!$('preferences').open && ws.theme==='gundam00' && !$('gundamCircuit').hidden");
  Need(File.ReadAllText(file).Contains("\"theme\":\"gundam00\""),"00 Gundam selection not saved");

  var server=new TcpListener(IPAddress.Loopback,0);
  server.Start();
  try {
   var accepted=server.AcceptTcpClientAsync();
   int port=((IPEndPoint)server.LocalEndpoint).Port;
   await Js(w,"openSession({kind:'rtt',mode:'attach',tcp:"+port+",channel:0,encoding:'GBK'})");
   await Until(w,"active!==gnShell && sessions.get(active)?.state==='live' && $('gundamDeck').dataset.live==='yes' && $('gundamParams').innerText.includes('J-Link RTT')");
   await Until(w,transparent+" && getComputedStyle($('send')).color==='rgb(17, 91, 85)'");
   await GundamAnsiContrastCheck(w);
   await Js(w,"window.gnRtt=active");
   const string motes="(()=>{const c=$('gundamParticles');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)})()";
   const string outwardMotes=@"(()=>{
     const canvas=$('gundamParticles'), bounds=canvas.getBoundingClientRect();
     if(!bounds.width || getComputedStyle(canvas).visibility!=='visible') return false;
     const [rx,tx]=$('gundamDeck').querySelectorAll('.drive');
     const scale=canvas.width/bounds.width, ctx=canvas.getContext('2d');
     const left=Math.floor((rx.getBoundingClientRect().left-bounds.left)*scale);
     const right=Math.ceil((tx.getBoundingClientRect().right-bounds.left)*scale);
     const hasParticles=(x,w)=>w>0 && ctx.getImageData(x,0,w,canvas.height).data.some((v,i)=>i%4===3&&v>48);
     return hasParticles(0,left) && hasParticles(right,canvas.width-right);
   })()";
   await Until(w,outwardMotes);
   await Js(w,"window.gnFrame=$('gundamParticles').toDataURL()");
   await Until(w,outwardMotes+" && $('gundamParticles').toDataURL()!==gnFrame");
   using(var peer=await accepted) {
    var io=peer.GetStream();
    io.ReadTimeout=4000;
    var bytes=Encoding.GetEncoding(936).GetBytes("链路正常\r\n");
    io.Write(bytes,0,bytes.Length);
    await Until(w,"$('gundamRx').textContent==='"+bytes.Length+" B'");
    await Js(w,"$('cmd').value='status';$('send').click()");
    Need(await Task.Run(()=>GetBytes(io,7))=="status\n","00 Gundam command path did not deliver to RTT");
    await Until(w,"$('gundamTx').textContent==='7 B'");
    await GundamTransAmCheck(w,io);
    await Js(w,"$('dropLink').click()");
    await Until(w,"sessions.get(gnRtt)?.state==='closed' && $('gundamDeck').dataset.live==='no' && $('gundamRxRate').hidden && !document.body.classList.contains('trans-am') && !"+motes);
    await Js(w,"activate(gnShell)");
    await Until(w,"$('gundamDeck').dataset.live==='yes' && "+outwardMotes);
    await Js(w,"activate(gnRtt)");
    await Until(w,"$('gundamDeck').dataset.live==='no' && !"+motes);
   }
   var reaccepted=server.AcceptTcpClientAsync();
   await Js(w,"$('renewLink').click()");
   await Until(w,"active===gnRtt && sessions.get(gnRtt)?.state==='live' && $('gundamDeck').dataset.live==='yes' && $('gundamRx').textContent==='0 B' && $('gundamTx').textContent==='0 B'");
   using(var peer=await reaccepted) {
    await Until(w,outwardMotes+" && !document.body.classList.contains('trans-am')");
    using(var image=File.Create(Path.Combine(root,"gundam-theme.png")))
     await w.view.CoreWebView2.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Png,image);
    await Js(w,"closeTab(gnRtt)");
   }
  } finally { server.Stop(); }
  await Js(w,"$('settings').click();$('themeChoices').querySelector('[data-key=F]').click();$('save').click()");
  await Until(w,"!$('preferences').open && ws.theme==='F' && $('gundamDeck').hidden && $('tabTransport').parentNode.tagName==='HEADER'");
  Pass("00 Gundam real WebView2 theme, ANSI text contrast on existing and new tabs, transparent terminal, saved appearance, GBK RTT byte counts and particle states");
 }

 static async Task GundamTransAmCheck(MainWindow w,NetworkStream stream) {
  const string active="document.body.classList.contains('trans-am')";
  const string idle="!"+active;
  await WhileReceivingRtt(stream,1000,async ()=>{
   await Until(w,"$('gundamRxRate').textContent.endsWith('KiB/s') && "+idle);
  });
  await WhileReceivingRtt(stream,4096,async ()=>{
   await Until(w,active+" && $('gundamLinkState').textContent==='TRANS-AM' && getComputedStyle($('cmd')).borderLeftColor==='rgb(237, 59, 146)'");
   await Until(w,@"(()=>
     ['settings','dropLink','editBar','send','bars','cmd','gundamParams'].every(id=>getComputedStyle($(id)).boxShadow!=='none') &&
     getComputedStyle($('brandMark'),'::before').filter.includes('drop-shadow') &&
     getComputedStyle($('settings'),'::before').filter.includes('drop-shadow') &&
     getComputedStyle(document.querySelector('main')).boxShadow!=='none'
   )()");
   await GundamAnsiContrastCheck(w);
   await Js(w,"$('settings').click()");
   await Until(w,"$('preferences').open && getComputedStyle($('preferences')).borderTopColor==='rgb(223, 131, 174)' && getComputedStyle($('save')).boxShadow!=='none'");
   await Js(w,"$('preferences').close();activate(gnShell)");
   await Until(w,"active===gnShell && "+idle);
   await Js(w,"activate(gnRtt)");
   await Until(w,active);
   await Js(w,"setTheme('F')");
   await Until(w,idle);
   await Js(w,"setTheme('gundam00')");
   await Until(w,active);
  });
  await Until(w,"sessions.get(gnRtt)?.state==='live' && $('gundamRxRate').textContent==='RX 0 B/s' && "+idle);
  await WhileReceivingRtt(stream,4096,async ()=>{await Until(w,active);});
  Pass("00 Gundam TRANS-AM follows real RX rate, preserves ANSI contrast, and resets on tab and theme changes");
 }

 static async Task WhileReceivingRtt(NetworkStream stream,int bytesPerTick,Func<Task> check) {
  var data=Encoding.ASCII.GetBytes(string.Concat(Enumerable.Repeat("\u001b[0m",bytesPerTick/4)));
  using(var stop=new CancellationTokenSource()) {
   var token=stop.Token;
   var sending=Task.Run(async ()=>{
    while(!token.IsCancellationRequested) {
     stream.Write(data,0,data.Length);
     await Task.Delay(100);
    }
   });
   try{await check();}finally{stop.Cancel();}
   await sending;
  }
 }

 static async Task GundamAnsiContrastCheck(MainWindow w) {
  const string output="\r\n\u001b[44;1mQA-DIR-ANSI\u001b[0m\r\n\u001b[38;2;25;63;111;48;2;28;82;149mQA-DIR-RGB\u001b[0m\r\n";
  await Js(w,"sessions.get(active).term.write("+Q(output)+")");
  await Until(w,@"(()=>{
   const session=sessions.get(active);
   const spans=[...session.box.querySelectorAll('.xterm-rows span')];
   const channels=color=>color.match(/\d+/g).slice(0,3).map(Number);
   const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
     .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
   return session.term.options.minimumContrastRatio===5 &&
     typeof session.term.options.theme.selectionForeground==='string' &&
     ['QA-DIR-ANSI','QA-DIR-RGB'].every(marker=>{
       const text=spans.find(span=>span.textContent===marker);
       if(!text) return false;
       const style=getComputedStyle(text);
       const bg=channels(style.backgroundColor);
       const fg=channels(style.color);
       const ansiBlue=session.term.options.theme.blue.slice(1).match(/../g).map(v=>parseInt(v,16)).join(',');
       if(bg.join(',')!==(marker==='QA-DIR-ANSI'?ansiBlue:'28,82,149')) return false;
       const l1=lum(bg), l2=lum(fg);
       return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)>=4.5;
     });
  })()");
 }

 static async Task MobileSuitThemeCheck(MainWindow w) {
  var keys=new[]{"strike","barbatos","unicorn","calibarn","god"};
  var path=Path.Combine(root,"preferences.json");
  var previous=File.ReadAllText(path);
  const string pixels=@"(canvas=>canvas && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((value,i)=>i%4===3 && value>0))";
  const string workspaceParticles=pixels+"(document.querySelector('body > .calibarn-particles'))";
  const string modalParticles=pixels+"($('preferences').querySelector('.calibarn-particles'))";
  const string effect=@"(()=>{
    const key=document.body.dataset.theme;
    if(key==='god') return getComputedStyle($('godSun'),'::before').animationName;
    const surface=document.querySelector(key==='strike'||key==='barbatos'?'#gundamDeck .drive-housing':'#gundamDeck');
    return getComputedStyle(surface,'::after').animationName;
  })()";
  const string godHalo=@"(()=>{
    const panel=$('gundamDeck'), deck=panel.getBoundingClientRect(), sun=$('godSun').getBoundingClientRect();
    const meters=$('godMeters');
    if(panel.scrollWidth>panel.clientWidth+1 || sun.width<95 || Math.abs(sun.height-sun.width)>1 ||
       sun.top<deck.top || sun.bottom>deck.bottom || sun.left<deck.left || sun.right>deck.right) return false;
    return [$('gundamRx'),$('gundamTx')].every(counter=>{
      const box=counter.getBoundingClientRect();
      return meters.contains(counter) && counter.scrollWidth<=counter.clientWidth &&
        box.left>=sun.left && box.right<=sun.right && box.top>=sun.top && box.bottom<=sun.bottom;
    });
  })()";
  const string layout=@"(()=>{
    const cells=[...document.querySelectorAll('#gundamTabs,#gundamDeck,#centerPane main')].map(n=>n.getBoundingClientRect());
    const [tabs,deck,main]=cells;
    if(document.body.dataset.theme==='unicorn')return deck.bottom<=tabs.top+1;
    if(document.body.dataset.theme==='calibarn')return deck.top>=main.bottom-1;
    const narrow=matchMedia('(max-width:620px),(max-height:480px)').matches;
    if(!narrow&&document.body.dataset.theme==='barbatos')return deck.right<=main.left+1;
    if(!narrow&&document.body.dataset.theme==='god')return main.right<=deck.left+1;
    return tabs.bottom<=deck.top+1&&deck.bottom<=main.top+1;
  })()";
  const string transparent="[...sessions.get(active).box.querySelectorAll('.xterm-viewport,.xterm-scrollable-element')].every(e=>getComputedStyle(e).backgroundColor.endsWith(', 0)'))";
  const string armorLit="getComputedStyle($('brandMark')).boxShadow!=='none' && getComputedStyle(document.querySelector('main'),'::after').boxShadow!=='none'";
  const string armorFolded="$('unicornControlsShell').inert && ['unicornDeckShell','unicornControlsShell'].every(id=>!$(id).hidden && $(id).clientHeight===0) && !("+armorLit+")";
  const string armorOpen=@"(()=>{
    if($('unicornControlsShell').inert || $('gundamDeck').parentNode!==$('unicornDeckShell') ||
       $('buttonbar').parentNode!==$('unicornBarSlot') || $('command').parentNode!==$('unicornCommandSlot')) return false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    return [...document.querySelectorAll('[data-unicorn-module]')].every(panel=>{
      if(!panel.clientHeight) return false;
      const cover=getComputedStyle(panel,'::after');
      if(reduced) return cover.opacity==='0';
      const {m41,m42}=new DOMMatrix(cover.transform);
      return Math.abs(m41)>=panel.clientWidth || Math.abs(m42)>=panel.clientHeight;
    });
  })() && "+armorLit;
  const string watchArmor=@"(opening=>{
    const panels=[...document.querySelectorAll('[data-unicorn-module]')];
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const trace=window.armorTrace={modules:[],synchronized:true,done:false};
    const limit=performance.now()+5000;
    const frame=()=>{
      const position=Number(getComputedStyle($('centerPane')).getPropertyValue('--unicorn-armor-position'));
      const logo=getComputedStyle($('brandMark')).boxShadow!=='none';
      const frameLit=getComputedStyle(document.querySelector('main'),'::after').boxShadow!=='none';
      const moving=panels.filter(panel=>{
        const cover=getComputedStyle(panel,'::after');
        if(reduced) return cover.opacity>0 && cover.opacity<1;
        const {m41,m42}=new DOMMatrix(cover.transform);
        const {width,height}=panel.getBoundingClientRect();
        return (Math.abs(m41)>.2 && Math.abs(m41)<width) || (Math.abs(m42)>.2 && Math.abs(m42)<height);
      });
      if(logo!==frameLit || (position>0 && position<5 && logo===opening) || moving.length>1) trace.synchronized=false;
      const name=moving[0]?.dataset.unicornModule;
      if(name && trace.modules.at(-1)!==name) trace.modules.push(name);
      trace.done=position===(opening?5:0) && logo===opening;
      if(!trace.done && performance.now()<limit) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  })";
  var server=new TcpListener(IPAddress.Loopback,0);
  server.Start();
  try {
   var next=server.AcceptTcpClientAsync();
   int port=((IPEndPoint)server.LocalEndpoint).Port;
   await Js(w,"window.suitOrigin=active;openSession({kind:'rtt',mode:'attach',tcp:"+port+",channel:0,encoding:'UTF-8'})");
   await Until(w,"active!==suitOrigin && sessions.get(active)?.state==='live'");
   await Js(w,"window.suitRtt=active;window.suitTerm=sessions.get(active).term");
   using(var peer=await next) {
    var io=peer.GetStream();
    io.ReadTimeout=4000;
    var data=Encoding.UTF8.GetBytes("[INFO] Link ready\r\n[OK] Firmware session synchronized\r\n");
    io.Write(data,0,data.Length);
    await Js(w,"$('cmd').value='status';$('send').click()");
    Need(await Task.Run(()=>GetBytes(io,7))=="status\n","theme check RTT send path");
    var heads=new System.Collections.Generic.HashSet<string>();
    var patterns=new System.Collections.Generic.HashSet<string>();
    foreach(var key in keys) {
     var pick="$('settings').click();$('themeChoices').querySelector('[data-key="+key+"]').click()";
     var background=key=="calibarn"?"$('calibarnSpace')":"$('suitCircuit').querySelector('canvas')";
     var backgroundShown=key=="calibarn"?"!$('calibarnSpace').hidden && $('suitCircuit').hidden":"$('calibarnSpace').hidden && !$('suitCircuit').hidden";
     await Js(w,pick);
     await Until(w,"document.body.dataset.theme==='"+key+"' && "+backgroundShown+" && $('gundamParticles').hidden && $('gundamCircuit').hidden && !$('gundamDeck').hidden && $('gundamDeck').dataset.live==='yes' && $('gundamRx').textContent==='"+data.Length+" B' && $('gundamTx').textContent==='7 B' && sessions.get(active).term===suitTerm");
     await Until(w,transparent+" && "+layout+" && (matchMedia('(prefers-reduced-motion: reduce)').matches || "+effect+"!=='none')");
     if(key=="god") await Until(w,godHalo+" && getComputedStyle($('godSun')).opacity==='1' && "+effect+"!=='none'");
     await Until(w,"getComputedStyle(document.querySelector('header')).backgroundImage.includes('linear-gradient') && getComputedStyle($('connect')).backgroundImage==='none' && getComputedStyle($('send')).backgroundImage==='none'");
     Need(heads.Add(await Js(w,"getComputedStyle($('brandMark')).backgroundImage")),"duplicate head artwork for "+key);
     if(key=="calibarn") {
      await Until(w,pixels+"("+background+") && "+modalParticles);
      await Until(w,"['gundamParams','cmd'].every(id=>getComputedStyle($(id)).backgroundColor==='rgb(247, 251, 253)') && getComputedStyle($('cmd')).color===getComputedStyle(document.body).color");
      await Js(w,"$('gundamCircuitOn').click()");
      await Until(w,"$('calibarnSpace').hidden && "+modalParticles);
      await Js(w,"$('gundamCircuitOn').click()");
      await Until(w,backgroundShown);
     } else {
      await Until(w,"!document.querySelector('.calibarn-particles')");
     }
     Need(patterns.Add(await Js(w,background+".toDataURL()")),"duplicate background artwork for "+key);
     if(key=="strike") {
      await Js(w,"$('gundamCircuitOn').click()");
      await Until(w,"$('suitCircuit').hidden");
      await Js(w,"$('preferences').querySelector('.dialogFoot [data-close]').click()");
      await Until(w,"!$('preferences').open && document.body.dataset.theme==='F' && $('gundamDeck').hidden");
      Need(File.ReadAllText(path)==previous,"cancelling the new theme preview persisted preferences");
      await Js(w,pick);
      await Until(w,"!$('suitCircuit').hidden");
     }
     await Js(w,"$('save').click()");
     await Until(w,"!$('preferences').open && ws.theme==='"+key+"'");
     if(key=="calibarn") {
      await Js(w,"window.starFrame=$('calibarnSpace').toDataURL()");
      await Until(w,workspaceParticles+" && $('calibarnSpace').toDataURL()!==starFrame && !$('preferences').querySelector('.calibarn-particles')");
     }
     await Js(w,"suitTerm.clear();suitTerm.write('RTT channel 0 ready\\r\\nFirmware session synchronized\\r\\n')");
     await GundamAnsiContrastCheck(w);
     await Until(w,"(()=>{const deck=$('gundamDeck').getBoundingClientRect();return [$('gundamRx'),$('gundamTx')].every(node=>node.getBoundingClientRect().bottom<=deck.bottom)})()");
     if(key=="unicorn") await Until(w,armorOpen);
     await Js(w,"$('toast').style.display='none'");
     using(var image=File.Create(Path.Combine(root,"mobile-suit-"+key+".png")))
      await w.view.CoreWebView2.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Png,image);
    }
    await Js(w,"setTheme('unicorn')");
    await Until(w,"$('godReadouts').hidden && $('gundamDeck').firstElementChild.contains($('gundamRx')) && $('gundamTx').closest('.drive-housing').parentNode===$('gundamDeck')");
    await Until(w,armorOpen);
    Need(await Js(w,"$('centerPane').getAnimations().some(animation=>animation.effect.getTiming().duration===2000)")=="true","Unicorn armor timeline lasts two seconds");
    await Js(w,watchArmor+"(false);$('dropLink').click()");
    await Until(w,"sessions.get(suitRtt)?.state==='closed' && $('gundamDeck').dataset.live==='no' && armorTrace.done && "+armorFolded);
    Need(await Js(w,"armorTrace.synchronized && armorTrace.modules.join(',')==='command,buttonbar,tx,parameters,rx'")=="true","Unicorn folds one module at a time before the glow turns off");
    foreach(var key in keys) {
     await Js(w,"setTheme('"+key+"')");
     await Until(w,effect+"==='none'");
     if(key=="calibarn") await Until(w,workspaceParticles);
     if(key=="god") await Until(w,godHalo+" && getComputedStyle($('godSun')).opacity==='0.64'");
     if(key!="unicorn") await Until(w,"$('unicornDeckShell').hidden && $('unicornControlsShell').hidden && ['gundamDeck','buttonbar','command'].every(id=>$(id).parentNode===$('centerPane'))");
    }
   }
   await Js(w,"setTheme('unicorn')");
   await Until(w,armorFolded);
   var again=server.AcceptTcpClientAsync();
   await Js(w,watchArmor+"(true);$('renewLink').click()");
   await Until(w,"active===suitRtt && sessions.get(suitRtt)?.state==='live' && sessions.get(suitRtt).term===suitTerm && $('gundamDeck').dataset.live==='yes' && $('gundamRx').textContent==='0 B' && $('gundamTx').textContent==='0 B' && armorTrace.done && "+armorOpen);
   Need(await Js(w,"armorTrace.synchronized && armorTrace.modules.join(',')==='rx,parameters,tx,buttonbar,command'")=="true","Unicorn opens one module at a time before the glow turns on");
   using(var peer=await again) await Js(w,"closeTab(suitRtt)");
  } finally { server.Stop(); }
  await Js(w,"$('settings').click();$('themeChoices').querySelector('[data-key=F]').click();$('save').click()");
  await Until(w,"!$('preferences').open && ws.theme==='F' && $('gundamDeck').hidden && $('suitCircuit').hidden");
  Pass("five mobile-suit designs: distinct head marks, circuit art and layouts; preview rollback, ANSI contrast, real RX/TX and connection-driven effects");
  Pass("Unicorn armor sequences five modules in two seconds, with red glow synchronized to both endpoints and the same terminal on RTT reconnect");
 }

 static async Task MinazukiThemeCheck(MainWindow w) {
  const string pick = "$('settings').click();$('themeChoices').querySelector('[data-key=minazuki]').click()";
  const string live = "document.body.hasAttribute('data-minazuki-live')";
  var dry = "!" + live + " && ['minazukiBlood','minazukiPool'].every(id=>{const c=$(id);return c.hidden && c.width===1 && c.height===1 && c.getContext('2d').getImageData(0,0,1,1).data[3]===0})";
  const string newPool = @"(()=>{
   const since=sessions.get(active).connectedAt, age=performance.now()-since, p=minazukiPoolPixels();
   return Number.isFinite(since) && age>=0 && age<6000 && p.visible && p.span<p.width*.03;
  })()";
  var pooling = live + " && " + @"(()=>{
   const c=$('minazukiBlood'), r=$('connect').getBoundingClientRect(), scale=c.width/innerWidth;
   if(c.hidden || c.width<10)return false;
   const ctx=c.getContext('2d'), x=r.left+1+(r.width-2)*.68;
   const width=Math.ceil(36*scale), height=Math.ceil(10*scale);
   const rim=ctx.getImageData(Math.floor((x-18)*scale),Math.floor((r.top-3)*scale),width,height).data;
   const columns=new Set();
   for(let i=3;i<rim.length;i+=4)if(rim[i]>32)columns.add(Math.floor(i/4)%width);
   const face=ctx.getImageData(Math.floor((x-5)*scale),Math.floor((r.top+r.height*.43)*scale),Math.ceil(10*scale),Math.ceil(5*scale)).data;
   if(face.some((value,i)=>i%4===3 && value>32) || columns.size<3*scale)return false;
   window.minazukiRimSpan=Math.min(window.minazukiRimSpan??columns.size,columns.size);
   return columns.size>=14*scale && columns.size-window.minazukiRimSpan>=4*scale;
  })()";
  const string lowerRim = @"(()=>{
   const c=$('minazukiBlood'), r=$('settings').getBoundingClientRect(), scale=c.width/innerWidth;
   if(c.hidden || c.width<10)return '';
   const ctx=c.getContext('2d'), span=Math.max(1,Math.ceil(3*scale));
   const at=(position,depth)=>{
    const x=r.left+1+(r.width-2)*position, y=r.bottom-.7+depth;
    const pixels=ctx.getImageData(Math.floor((x-1.5)*scale),Math.floor((y-1.5)*scale),span,span).data;
    return pixels.some((value,i)=>i%4===3 && value>32);
   };
   const wetSegment=[.34,.51,.70].every(position=>at(position,0));
   if(!wetSegment || at(.10,0) || at(.92,0))return '';
   const primary=.27+.51*.69, secondary=.27+.51*.25;
   if(at(primary,10))return 'falling';
   const first=at(primary,4), second=at(secondary,3);
   return first && second?'hanging':!first && !second?'filled':'';
  })()";
  var wet = live + " && " + @"(()=>{
   const c=$('minazukiBlood'), scale=c.width/innerWidth, ctx=c.getContext('2d');
   if(c.hidden || getComputedStyle(c).pointerEvents!=='none')return false;
   const hasBlood=(x,y)=>{
    const span=Math.max(1,Math.floor(4*scale));
    const pixels=ctx.getImageData(Math.floor((x-2)*scale),Math.floor((y-2)*scale),span,span).data;
    return pixels.some((value,i)=>i%4===3 && value>32);
   };
   const seam=(selector,edge,position)=>{
    const r=document.querySelector(selector).getBoundingClientRect();
    if(edge==='top' || edge==='bottom') {
     return hasBlood(r.left+1+(r.width-2)*position,edge==='top'?r.top+.7:r.bottom-.7);
    }
    return hasBlood(edge==='left'?r.left+1:r.right-1,r.top+.7+(r.height-1.4)*position);
   };
   const acrossFace=(selector,position)=>{
    const r=document.querySelector(selector).getBoundingClientRect();
    const x=r.left+1+(r.width-2)*position;
    return [.26,.53,.76].every(row=>[-3,0,3].some(dx=>hasBlood(x+dx,r.top+.7+(r.height-1.4)*row)));
   };
   const portrait=$('brandMark').getBoundingClientRect();
   return [.26,.34,.42].every(position=>seam('#brandMark','left',position)) &&
    seam('#brandMark','right',.68) && seam('#profilesBtn','top',.34) &&
    seam('#dropLink','left',.36) && seam('#renewLink','right',.69) &&
    seam('#connect','top',.68) && seam('#connect','bottom',.32) &&
    seam('#settings','bottom',.58) && seam('#send','bottom',.74) &&
    seam('#buttons [data-builtin=中断]','left',.48) && seam('#buttons [data-builtin=回车]','bottom',.64) &&
    seam('#buttons [data-builtin=Tab]','top',.34) &&
    acrossFace('#profilesBtn',.34) && acrossFace('#connect',.68) && acrossFace('#buttons [data-builtin=Tab]',.34) &&
    !seam('#dropLink','top',.15) && !seam('#renewLink','top',.85) && !seam('#settings','top',.85) &&
    !hasBlood(portrait.left+portrait.width/2,portrait.bottom+6);
  })()";
  var file = Path.Combine(root, "preferences.json");
  var before = File.ReadAllText(file);
  await Until(w, "sessions.get(active)?.state==='live'");
  await Js(w, "window.minazukiShell=active;window.minazukiTerm=sessions.get(active).term;" + pick);
  await Until(w, "document.body.dataset.theme==='minazuki' && active===minazukiShell && sessions.get(active).term===minazukiTerm && minazukiTerm.options.theme.background==='#100d1000' && minazukiTerm.options.minimumContrastRatio===5 && " + live);
  await Js(w, "$('preferences').querySelector('.dialogFoot [data-close]').click()");
  await Until(w, "!$('preferences').open && document.body.dataset.theme===ws.theme && " + dry);
  Need(File.ReadAllText(file) == before, "cancelled Minazuki preview modified preferences");
  await Js(w, pick + ";$('save').click()");
  await Until(w, "!$('preferences').open && ws.theme==='minazuki' && " + live);
  Need(File.ReadAllText(file).Contains("\"theme\":\"minazuki\""), "Minazuki selection was not saved");
  await Js(w, @"
   window.minazukiPoolPixels=()=>{
    const c=$('minazukiPool'), {width,height}=c, r=c.getBoundingClientRect();
    if(c.hidden || width<2)return {visible:false};
    const rgba=c.getContext('2d').getImageData(0,0,width,height).data;
    let left=width,right=-1,top=height;
    for(let i=3;i<rgba.length;i+=4) {
     if(rgba[i]<=30)continue;
     const pixel=(i-3)/4;
     left=Math.min(left,pixel%width);
     right=Math.max(right,pixel%width);
     top=Math.min(top,Math.floor(pixel/width));
    }
    return {visible:true,width,span:Math.max(0,right-left+1),top,depth:height-top,
      below:r.top>=$('command').getBoundingClientRect().bottom-.5 && getComputedStyle(c).pointerEvents==='none'};
   };
   window.ageMinazuki=seconds=>{
    sessions.get(active).connectedAt=performance.now()-seconds*1000;
    stateLine();
   };");

  var listener = new TcpListener(IPAddress.Loopback, 0);
  listener.Start();
  try {
   int port = ((IPEndPoint)listener.LocalEndpoint).Port;
   var accept = listener.AcceptTcpClientAsync();
   await Js(w, "openSession({kind:'rtt',mode:'attach',tcp:" + port + ",channel:0,encoding:'UTF-8'})");
   await Until(w, "active!==minazukiShell && sessions.get(active)?.state==='live' && " + live + " && " + newPool);
   await Js(w, "window.minazukiRtt=active;window.minazukiRttTerm=sessions.get(active).term");
   using (var peer = await accept) {
    var output = Encoding.UTF8.GetBytes("\x1b[31mMINAZUKI_RTT\x1b[0m\r\n");
    peer.GetStream().Write(output, 0, output.Length);
    await Until(w, InScreen("MINAZUKI_RTT"));
    // Explicitly test both media settings, regardless of the Windows animation preference.
    const string emulation = "Emulation.setEmulatedMedia";
    await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync(emulation, "{\"features\":[{\"name\":\"prefers-reduced-motion\",\"value\":\"no-preference\"}]}");
    await Js(w, "delete window.minazukiRimSpan;setTheme('F');setTheme('minazuki')");
    await Until(w, pooling);
    await Until(w, lowerRim + "==='filled'");
    await Until(w, lowerRim + "==='hanging'");
    await Until(w, lowerRim + "==='falling'");
    await Until(w, wet);
    await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync(emulation, "{\"features\":[{\"name\":\"prefers-reduced-motion\",\"value\":\"reduce\"}]}");
    await Js(w, "delete window.minazukiRimSpan");
    await Until(w, "matchMedia('(prefers-reduced-motion: reduce)').matches && " + pooling);
    await Until(w, "matchMedia('(prefers-reduced-motion: reduce)').matches && " + wet);
    await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync(emulation, "{\"features\":[]}");
    await Js(w, "ageMinazuki(90)");
    await Until(w, "(()=>{const p=minazukiPoolPixels();return p.span>.23*p.width && p.span<.27*p.width && p.depth<=6 && p.below})()");
    await Js(w, "window.minazukiThin=minazukiPoolPixels();ageMinazuki(360)");
    await Until(w, "(()=>{const p=minazukiPoolPixels();return p.span>=p.width*.995 && Math.abs(p.depth-minazukiThin.depth)<=1 && p.below})()");
    await Js(w, "ageMinazuki(1800)");
    await Until(w, "(()=>{const p=minazukiPoolPixels();return p.span>=p.width*.995 && p.depth>minazukiThin.depth*2 && p.top>5 && p.below})()");
    await Js(w, "ageMinazuki(3600)");
    await Until(w, "(()=>{const p=minazukiPoolPixels();return p.top<=2 && p.span>=p.width*.995 && p.below})()");
    await Js(w, "window.minazukiFull=minazukiPoolPixels();ageMinazuki(7200);window.minazukiSince=sessions.get(active).connectedAt;activate(minazukiShell)");
    await Until(w, "minazukiPoolPixels().top>minazukiFull.top+5");
    await Js(w, "activate(minazukiRtt)");
    await Until(w, "sessions.get(active).connectedAt===minazukiSince && minazukiPoolPixels().top===minazukiFull.top");
    await Js(w, "setTheme('F')");
    await Until(w, dry);
    await Js(w, "setTheme('minazuki')");
    await Until(w, "sessions.get(active).connectedAt===minazukiSince && minazukiPoolPixels().top===minazukiFull.top");
    var stream = peer.GetStream();
    stream.ReadTimeout = 3000;
    await Js(w, "$('cmd').value='status';$('send').click()");
    Need(await Task.Run(() => GetBytes(stream, 7)) == "status\n", "Command failed with the blood pool at its limit");
    Need(await Js(w, "(()=>{$('dropLink').click();return sessions.get(active).connectedAt===null && " + dry + "})()") == "true", "blood or connection clock persisted after pressing Disconnect");
    await Until(w, "sessions.get(minazukiRtt)?.state==='closed' && sessions.get(minazukiRtt).term===minazukiRttTerm && " + dry);
    await Js(w, "activate(minazukiShell)");
    await Until(w, live);
    await Js(w, "activate(minazukiRtt)");
    await Until(w, dry);
   }
   var reaccept = listener.AcceptTcpClientAsync();
   await Js(w, "$('renewLink').click()");
   await Until(w, "active===minazukiRtt && sessions.get(active).state==='live' && sessions.get(active).term===minazukiRttTerm && " + live + " && " + newPool);
   using (var peer = await reaccept) {
    await Js(w, "ageMinazuki(1800)");
    await Until(w, "minazukiPoolPixels().depth>minazukiThin.depth*2");
    peer.Client.Shutdown(SocketShutdown.Both);
   }
   await Until(w, "sessions.get(minazukiRtt).state==='closed' && " + dry);
   await Js(w, "closeTab(minazukiRtt)");
  } finally {
   listener.Stop();
  }
  await Js(w, "$('settings').click();$('themeChoices').querySelector('[data-key=F]').click();$('save').click()");
  await Until(w, "!$('preferences').open && ws.theme==='F' && " + dry);
  Pass("Minazuki control effects and blood pool: floor first, one-hour Command cap, per-tab clock, live input, disconnect and reconnect");
 }

 static async Task AizenThemeCheck(MainWindow w) {
  const string idle = "$('aizenEffects').hidden && $('aizenEffects').width===1";
  const string pick = "$('settings').click();$('themeChoices').querySelector('[data-key=aizen]').click()";
  const string water = "aizenInk(aizenAt.x-96,aizenAt.y-55,192,110)";
  const string farRight = "performance.now()-aizenPressedAt>=1580 && aizenInk(innerWidth-56,0,56,56)";
  const string farLeft = "aizenInk(0,0,56,56)";
  const string fracture = "aizenFrames.impact && aizenFrames.local && !aizenFrames.early && aizenFrames.shatteredAt>=500";
  const string pile = "aizenFrames.landed";
  var path = Path.Combine(root, "preferences.json");
  var before = File.ReadAllText(path);
  await Until(w, "sessions.get(active)?.state==='live'");
  await Js(w, "window.aizenShell=active;window.aizenTerm=sessions.get(active).term;" + pick);
  await Until(w, "document.body.dataset.theme==='aizen' && active===aizenShell && sessions.get(active).term===aizenTerm && aizenTerm.options.theme.background==='#1c113200' && aizenTerm.options.minimumContrastRatio===5");
  await Js(w, "$('preferences').querySelector('.dialogFoot [data-close]').click()");
  await Until(w, "!$('preferences').open && document.body.dataset.theme===ws.theme && " + idle);
  Need(File.ReadAllText(path) == before, "cancelling Aizen preview changed preferences");
  await Js(w, pick + ";$('save').click()");
  await Until(w, "!$('preferences').open && ws.theme==='aizen' && getComputedStyle($('aizenEffects')).pointerEvents==='none'");
  await Js(w, @"
   window.aizenInk=(x,y,w,h)=>{
    const c=$('aizenEffects'), d=c.width/innerWidth;
    if(c.hidden || c.width<10)return false;
    const l=Math.max(0,Math.floor(x*d)), t=Math.max(0,Math.floor(y*d));
    const r=Math.min(c.width,Math.ceil((x+w)*d)), b=Math.min(c.height,Math.ceil((y+h)*d));
    if(l>=r || t>=b)return false;
    return c.getContext('2d').getImageData(l,t,r-l,b-t).data.some((value,i)=>i%4===3 && value>28);
   };
   window.aizenAim=(node,x=.24,y=.63)=>{
    const r=node.getBoundingClientRect();
    window.aizenAt={x:r.left+r.width*x,y:r.top+r.height*y};
   };
   window.aizenCrests=()=>{
    const c=$('aizenEffects'), scale=c.width/innerWidth;
    if(c.hidden || c.width<10)return 0;
    const x=Math.max(0,Math.floor((aizenAt.x-1.5)*scale)), width=Math.ceil(3*scale);
    const count=Math.max(1,Math.floor((aizenAt.y-5)*scale));
    const pixels=c.getContext('2d').getImageData(x,0,width,count).data;
    let crests=0, previous=false;
    for(let row=0;row<count;row++){
     const wet=pixels.subarray(row*width*4,(row+1)*width*4).some((value,i)=>i%4===3 && value>28);
     if(wet && !previous)crests++;
     previous=wet;
    }
    return crests;
   };
   window.observeAizenGlass=(at=performance.now())=>{
    const {x,y}=aizenAt, farX=x<innerWidth/2?innerWidth*.71:3;
    const observed=window.aizenFrames={impact:false,local:false,early:false,shatteredAt:0,landed:false};
    let lastFloorCheck=0,lastScan=0;
    function see(now) {
     if(aizenFrames!==observed)return;
     const age=now-at;
     if(now-lastScan>=32) {
      lastScan=now;
      if(age<500 || !observed.shatteredAt) {
       const near=aizenInk(x-5,y-5,10,10);
       const far=aizenInk(farX,innerHeight*.34,innerWidth*.27,innerHeight*.31);
       if(age<500) {
        observed.impact ||= near;
        observed.local ||= age>=175 && near && !far;
        observed.early ||= far;
       } else if(far) {
        observed.shatteredAt=age;
       }
      }
      if(!observed.landed && age>=1300 && now-lastFloorCheck>=72) {
       lastFloorCheck=now;
       observed.landed=aizenInk(4,innerHeight-45,innerWidth-8,43) &&
        !aizenInk(0,0,innerWidth,innerHeight-Math.max(110,innerHeight*.26));
      }
     }
     if((!observed.shatteredAt || !observed.landed) && age<3500)requestAnimationFrame(see);
    }
    requestAnimationFrame(see);
   };
   window.aizenPress=(node,type='click')=>{
    aizenAim(node);
    const at=window.aizenPressedAt=performance.now();
    const EventClass=type==='pointerdown'?PointerEvent:MouseEvent;
    node.dispatchEvent(new EventClass(type,{bubbles:true, detail:1, clientX:aizenAt.x, clientY:aizenAt.y}));
    if(type==='click')observeAizenGlass(at);
   };");
  var listener = new TcpListener(IPAddress.Loopback, 0);
  listener.Start();
  try {
   var accepted = listener.AcceptTcpClientAsync();
   int port = ((IPEndPoint)listener.LocalEndpoint).Port;
   await Js(w, "openSession({kind:'rtt',mode:'attach',tcp:" + port + ",channel:0,encoding:'UTF-8'})");
   await Until(w, "active!==aizenShell && sessions.get(active)?.state==='live' && " + idle);
   await Js(w, "window.aizenRtt=active;window.aizenRttTerm=sessions.get(active).term");
   using (var peer = await accepted) {
    var io = peer.GetStream();
    io.ReadTimeout = 5000;
    var sample = Encoding.UTF8.GetBytes("\x1b[35mAIZEN_RTT\x1b[0m\r\n");
    io.Write(sample, 0, sample.Length);
    await Until(w, InScreen("AIZEN_RTT"));
    await Js(w, "aizenPress($('cmd'),'pointerdown')");
    await Until(w, water);
    await Until(w, "aizenCrests()>=5");
    await Until(w, farRight);
    await Until(w, idle);
    await Js(w, "$('cmd').focus();aizenAim($('cmd'),.12,.58)");
    await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Input.insertText", "{\"text\":\"status\"}");
    await Until(w, "$('cmd').value==='status' && " + water);
    await Until(w, idle);
    await Js(w, "aizenAim($('send'),.5,.5);$('send').click()");
    Need(await Task.Run(() => GetBytes(io, 7)) == "status\n", "Aizen Command send did not reach RTT");
    await Until(w, water);
    await Until(w, farLeft);
    await Until(w, idle);
    await Js(w, "aizenPress($('buttons').children[0],'pointerdown')");
    await Until(w, water);
    await Until(w, idle);
    await Js(w, "aizenAim($('buttons').children[2],.5,.5);window.dispatchEvent(new KeyboardEvent('keydown',{key:'F3',bubbles:true}))");
    Need(await Task.Run(() => GetBytes(io, 1)) == "\t", "Aizen shortcut did not reach RTT");
    await Until(w, water);
    await Until(w, idle);
    await Js(w, "aizenPress($('dropLink'))");
    await Until(w, fracture);
    await Until(w, pile);
    await Until(w, "sessions.get(aizenRtt).state==='closed' && " + idle);
    await Js(w, "aizenPress($('buttons').children[0],'pointerdown');$('cmd').dispatchEvent(new Event('input'))");
    Need(await Js(w, idle) == "true", "Aizen ripples appeared offline");
   }
   await Js(w, "aizenPress(sessions.get(aizenShell).tab)");
   await Until(w, "active===aizenShell && " + fracture);
   await Until(w, idle);
   await Js(w, "aizenPress(sessions.get(aizenRtt).tab)");
   await Until(w, "active===aizenRtt && " + fracture);
   await Until(w, idle);
   var reaccepted = listener.AcceptTcpClientAsync();
   await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Emulation.setEmulatedMedia", "{\"features\":[{\"name\":\"prefers-reduced-motion\",\"value\":\"reduce\"}]}");
   await Js(w, "aizenPress($('renewLink'))");
   await Until(w, fracture);
   await Until(w, pile);
   await Until(w, "sessions.get(aizenRtt).state==='live' && sessions.get(aizenRtt).term===aizenRttTerm && " + idle);
   using (var peer = await reaccepted) {
    await Js(w, "aizenPress($('cmd'),'pointerdown')");
    await Until(w, "aizenCrests()>=5");
    await Until(w, farRight);
    await Until(w, idle);
    await Js(w, "aizenAim($('dropLink'),.5,.5);observeAizenGlass()");
    peer.Client.Shutdown(SocketShutdown.Both);
    await Until(w, fracture);
    await Until(w, "sessions.get(aizenRtt).state==='closed' && " + idle);
   }
   await w.view.CoreWebView2.CallDevToolsProtocolMethodAsync("Emulation.setEmulatedMedia", "{\"features\":[]}");
   await Js(w, "closeTab(aizenRtt);setTheme('F')");
   await Until(w, "active===aizenShell && " + idle);
  } finally {
   listener.Stop();
  }
  await Js(w, "$('settings').click();$('themeChoices').querySelector('[data-key=F]').click();$('save').click()");
  await Until(w, "!$('preferences').open && ws.theme==='F' && " + idle);
  Pass("Aizen layered ripples travel slowly to far corners, local cracks hold for 500 ms, glass falls and settles in both motion modes");
 }

 static async Task SaveMobileSuitThemeForRestart(MainWindow w) {
  await Js(w,"$('settings').click();$('themeChoices').querySelector('[data-key=calibarn]').click();if($('gundamCircuitOn').checked)$('gundamCircuitOn').click();$('save').click()");
  await Until(w,"!$('preferences').open && ws.theme==='calibarn' && ws.mobileSuitPattern===false");
 }

 static async Task CheckRestoredMobileSuitTheme(MainWindow w) {
  await Until(w,"document.body.dataset.theme==='calibarn' && ws.mobileSuitPattern===false && $('suitCircuit').hidden && $('calibarnSpace').hidden && !!document.querySelector('body > .calibarn-particles') && !$('gundamDeck').hidden && sessions.get(active)?.term.options.minimumContrastRatio===5");
  await Js(w,"$('settings').click();$('themeChoices').querySelector('[data-key=F]').click();$('save').click()");
  await Until(w,"document.body.dataset.theme==='F' && ws.theme==='F' && !$('preferences').open");
  Pass("mobile-suit theme and its background preference restored on restart");
 }

 static async Task<string> Js(MainWindow w,string code){return await w.view.CoreWebView2.ExecuteScriptAsync(code);}
 static async Task Until(MainWindow w,string expr,int timeout=15000){var t=Stopwatch.StartNew();string last="";while(t.ElapsedMilliseconds<timeout){if(w.view.CoreWebView2!=null){last=await Js(w,expr);if(last=="true")return;}await Task.Delay(100);}throw new Exception("UI timeout: "+expr+" => "+last+" ; "+(w.view.CoreWebView2==null?"No WebView":await Js(w,"JSON.stringify({url:location.href,title:document.title,body:document.body.innerText.slice(0,1300),term:typeof sessions!=='undefined'&&[...sessions.values()].map(s=>s.term.buffer.active.getLine(0)?.translateToString(true))})")));}
 static string InScreen(string target){return "(()=>{let t=sessions.get(active)?.term.buffer.active;if(!t)return false;return Array.from({length:t.length},(_,i)=>t.getLine(i).translateToString(true)).some(x=>x.includes('"+target+"'))})()";}
 static async Task ShortcutOrderCheck(MainWindow w,bool restart){
  const string savedOrder="ws.groups.find(g=>g.name==='QA')?.items.map(m=>m.name+'|'+m.key).join(',')==='顺序验证|F4,检查|F12'";
  const string first="$('macroRows').firstElementChild",last="$('macroRows').lastElementChild";
  const string up="'.macro-order button[data-move=\"-1\"]'",down="'.macro-order button[data-move=\"1\"]'";
  if(restart){
   await Until(w,"ws && "+savedOrder);
   await Js(w,"$('editBar').click();$('editGroups').value=ws.groups.findIndex(g=>g.name==='QA');$('editGroups').dispatchEvent(new Event('change'))");
   await Until(w,"$('preferences').open && "+first+".querySelector('input').value==='顺序验证' && "+last+".querySelector('input').value==='检查'");
   await Js(w,"$('preferences').close()");
   Pass("shortcut button order restored in the editor after restart");
   return;
  }

  await Js(w,"(()=>{$('editBar').click();$('addMacro').click();const row=$('macroRows').lastElementChild;const fields=row.querySelectorAll('input'),choices=row.querySelectorAll('select');fields[0].value='顺序验证';fields[0].dispatchEvent(new Event('input'));fields[1].value=\"Write-Output ('ORDER_'+(7*6))\";fields[1].dispatchEvent(new Event('input'));choices[0].value='F4';choices[0].dispatchEvent(new Event('change'));choices[2].value='CRLF';choices[2].dispatchEvent(new Event('change'))})()");
  await Until(w,"$('macroRows').children.length===2 && "+first+".querySelector("+up+").disabled && "+last+".querySelector("+down+").disabled");
  await Js(w,last+".querySelector("+up+").click()");
  await Until(w,first+".querySelector('input').value==='顺序验证' && "+first+".querySelector('select').value==='F4' && draft.groups[editIndex].items[0].end==='CRLF' && document.activeElement==="+first+".querySelector("+down+")");
  await Js(w,first+".querySelector("+down+").click()");
  await Until(w,last+".querySelector('input').value==='顺序验证' && "+first+".querySelector('select').value==='F12'");
  await Js(w,last+".querySelector("+up+").click();$('save').click()");
  await Until(w,"!$('preferences').open && "+savedOrder+" && $('buttons').firstElementChild.textContent==='F4顺序验证' && $('buttons').lastElementChild.textContent==='F12检查'");
  await Js(w,"window.dispatchEvent(new KeyboardEvent('keydown',{key:'F4',bubbles:true,cancelable:true}))");
  await Until(w,InScreen("ORDER_42"));

  await Js(w,"$('editBar').click();"+first+".querySelector("+down+").click()");
  await Until(w,first+".querySelector('input').value==='检查'");
  await Js(w,"$('preferences').querySelector('.dialogFoot [data-close]').click()");
  await Until(w,"!$('preferences').open && "+savedOrder+" && $('buttons').firstElementChild.textContent==='F4顺序验证'");
  Pass("shortcut buttons move up and down with their bindings, save in toolbar order, and cancel restores the saved order");
 }
 static async Task PowerShellDirectoryMenuCheck(MainWindow w,string shell="windows"){
  var start=Directory.CreateDirectory(Path.Combine(root,"Explorer start"));
  var changed=Directory.CreateDirectory(Path.Combine(root,"目标文件夹 [1] ' test"));
  var other=Directory.CreateDirectory(Path.Combine(root,"Explorer other"));
  var previous=w.OpenDirectory;
  var opened=new TaskCompletionSource<string>();
  w.OpenDirectory=path=>opened.TrySetResult(path);
  string config="{kind:'ps',shell:"+Q(shell)+",cwd:";
  const string rightClick=".tab.dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}))";
  try{
   await Until(w,"prefs && !document.querySelector('dialog[open]')");
   await Js(w,"window.directoryOrigin=active;openSession("+config+Q(start.FullName)+",name:'Folder A'})");
   await Until(w,"active!==directoryOrigin && sessions.get(active)?.state==='live'");
   await Until(w,InScreen("PS "));
   await Js(w,"window.directoryA=active;$('cmd').value="+Q("Set-Location -LiteralPath '"+changed.FullName.Replace("'","''")+"'; Write-Output ('LCT_LOCATION_'+(6*7))")+";$('send').click()");
   await Until(w,InScreen("LCT_LOCATION_42"));
   await Js(w,"openSession("+config+Q(other.FullName)+",name:'Folder B'})");
   await Until(w,"active!==directoryA && sessions.get(active)?.state==='live'");
   await Until(w,InScreen("PS "));
   await Js(w,"window.directoryB=active;$('cmd').value='测试草稿';sessions.get(directoryA)"+rightClick);
   await Until(w,"active===directoryB && !$('psTabMenu').hidden && $('psMenuTitle').textContent==='Folder A' && !$('psOpenDirectory').disabled");
   await Js(w,"$('psOpenDirectory').click()");
   Need(await Task.WhenAny(opened.Task,Task.Delay(5000))==opened.Task,"Explorer was not invoked for the PowerShell tab");
   Need(string.Equals(await opened.Task,changed.FullName,StringComparison.OrdinalIgnoreCase),"Explorer received a different directory");
   await Until(w,"active===directoryB && $('cmd').value==='测试草稿' && $('psTabMenu').hidden");

   opened=new TaskCompletionSource<string>();
   await Js(w,"activate(directoryA);$('cmd').value="+Q("Set-Location -LiteralPath 'HKCU:\\'; Write-Output ('LCT_PROVIDER_'+(5*8))")+";$('send').click()");
   await Until(w,InScreen("LCT_PROVIDER_40"));
   await Task.Delay(150);
   await Js(w,"sessions.get(directoryA)"+rightClick+";$('psOpenDirectory').click()");
   await Until(w,"$('toast').textContent==="+Q(UiLang.T("当前 PowerShell 位置没有可打开的文件夹。","The current PowerShell location has no folder to open.")));
   Need(!opened.Task.IsCompleted,"A registry provider was opened in Explorer");
   await Js(w,"$('dropLink').click()");
   await Until(w,"active===directoryA && sessions.get(directoryA)?.state==='closed'");
   await Js(w,"sessions.get(directoryA)"+rightClick);
   await Until(w,"!$('psTabMenu').hidden && $('psOpenDirectory').disabled");
   await Js(w,"hideTabMenu();closeTab(directoryA);closeTab(directoryB);activate(directoryOrigin)");
   await Until(w,"active===directoryOrigin");
   Pass("PowerShell "+shell+" Explorer action follows a background tab after cd, preserves drafts and handles non-filesystem and disconnected tabs");
  }finally{w.OpenDirectory=previous;}
 }
 static async Task Gui(MainWindow w){await Until(w,"typeof sessions!=='undefined' && sessions.get(active)?.state==='live'",30000);await Until(w,InScreen("PS "));await Js(w,"$('cmd').value=\"Write-Output ('BENCH_'+(6*7))\";$('send').click()");await Until(w,InScreen("BENCH_42"));Pass("WebView + xterm + real PowerShell round-trip: "+await Js(w,"$('details').textContent"));
 await Js(w,"$('editBar').click();$('newGroup').click();$('groupName').value='QA';$('groupName').dispatchEvent(new Event('input'));$('addMacro').click();let row=document.querySelector('#macroRows .macro');let inputs=row.querySelectorAll('input'),sels=row.querySelectorAll('select');inputs[0].value='检查';inputs[0].dispatchEvent(new Event('input'));inputs[1].value=\"Write-Output ('KEY_'+(5*5))\";inputs[1].dispatchEvent(new Event('input'));sels[0].value='F12';sels[0].dispatchEvent(new Event('change'));$('save').click()");await Until(w,"!$('preferences').open && ws.groups.some(g=>g.name==='QA')");await Js(w,"$('bars').value=ws.groups.findIndex(g=>g.name==='QA');$('bars').dispatchEvent(new Event('change'))");await Until(w,"saveKind==='' && $('buttons').textContent.includes('F12')");await Js(w,"window.dispatchEvent(new KeyboardEvent('keydown',{key:'F12',bubbles:true,cancelable:true}))");await Until(w,InScreen("KEY_25"));Pass("create / persist button bar; F12 dispatch to active PowerShell");
 await Js(w,"$('buttons').querySelector('button').click()");await Until(w,"(()=>{let b=sessions.get(active).term.buffer.active;return Array.from({length:b.length},(_,i)=>b.getLine(i).translateToString(true)).filter(s=>s.includes('KEY_25')).length>=2})()");
 await ShortcutOrderCheck(w,false);
 await Js(w,"$('connect').click();document.querySelector('[data-kind=serial]').click()");await Until(w,"$('connection').open && !document.querySelector('[data-pane=serial]').hidden && $('baud').value==='115200'");await Js(w,"document.querySelector('[data-kind=rtt]').click();$('mode').value='probe';$('mode').dispatchEvent(new Event('change'))");await Until(w,"!$('probeBox').hidden && $('commander')!==null");await Js(w,"$('connection').close();$('cmd').value='exit';$('send').click()");await Until(w,"sessions.get(active)?.state==='closed'");Need(Directory.GetFiles(Path.Combine(root,"logs"),"*.log",SearchOption.AllDirectories).Select(File.ReadAllText).Any(z=>z.Contains("BENCH_42")&&z.Contains("KEY_25")),"GUI test log");Pass("button click, serial + probe configuration UI, exit detection, actual session log");}
}
}
