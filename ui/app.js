'use strict';
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)], make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}, opt=(v,t)=>new Option(t??v,v), clone=x=>JSON.parse(JSON.stringify(x)); const post=(op,p={})=>chrome.webview.postMessage({op,...p});
const macro=(name,text,key='',end='CR',mode='text')=>({name,text,key,end,mode});const defaults={font:'Consolas',size:15,group:0,groups:[{name:'通用',items:[macro('中断','\\x03','F1','None','escape'),macro('回车','','F2'),macro('Tab','\\t','F3','None','escape')]},{name:'PowerShell',items:[macro('当前位置','Get-Location','F1'),macro('列目录','Get-ChildItem','F2'),macro('当前时间','Get-Date','F3')]}]};
for(const g of defaults.groups){g.builtinName=g.name;for(const m of g.items)m.builtinName=m.name;}
function displayName(x){return x.name===x.builtinName?tr(x.name):x.name}
let prefs=null,ws=null,draft=null,editIndex=0,kind='ps',pendingOpen=false,active=null,toastTimer,saveKind='',lastGroup=0;const sessions=new Map(),ends={CR:'\r',LF:'\n',CRLF:'\r\n',None:''};let defaultCommander='';
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',4200)}
function syncFonts(){for(const s of sessions.values()){s.term.options.fontFamily=`"${ws.font}", Consolas, "Microsoft YaHei UI", monospace`;s.term.options.fontSize=ws.size;}fit()}
function fit(){let s=sessions.get(active);if(s&&s.box.clientWidth>20){s.fit.fit();$('geometry').textContent=`${s.term.cols} × ${s.term.rows}`;if(s.state==='live')post('resize',{id:s.id,cols:s.term.cols,rows:s.term.rows})}}
function setSessionState(session, state) {
  session.state = state;
  session.connectedAt = state === 'live' && !session.changing ? session.connectedAt ?? performance.now() : null;
  if (state === 'closed' && session.id === active && document.activeElement === $('cmd')) {
    session.term.focus();
  }
}
function linkButtons(s){const busy=!s||s.changing||s.state==='restarting';$('dropLink').disabled=busy||s.state==='closed';$('renewLink').disabled=busy||!['closed','live'].includes(s.state)}
function linkCommand(reopen, event) {
  const s = sessions.get(active);
  if (!s || s.changing) return;
  Aizen.shatter($(reopen ? 'renewLink' : 'dropLink'), event);
  s.changing = true;
  s.connectedAt = null;
  stateLine();
  if (!reopen) s.term.focus();
  post(reopen ? 'tabReconnect' : 'tabDisconnect', {id:s.id});
}
$('dropLink').onclick=event=>linkCommand(false,event);$('renewLink').onclick=event=>linkCommand(true,event);$('forgetSecret').onclick=()=>post('forgetSsh',{config:connectionValues()});
function stateLine(){const s=sessions.get(active);linkButtons(s);$('indicator').className='dot '+(s?.state||'');$('state').textContent=s?({live:tr('已连接'),wait:tr('连接中'),restarting:tr('重连中'),stopping:tr('断开中'),closed:tr('已断开')}[s.state]):tr('就绪');$('details').textContent=s?(s.c.kind==='ssh'?`SSH · ${s.c.sshUser}@${s.c.sshHost} · ${s.c.sshPort} · UTF-8`:s.c.kind==='wsl'?`WSL · ${profileDetail(s.c)} · UTF-8`:s.c.kind==='rtt'?`J-LINK RTT · 127.0.0.1:${s.c.tcp} · CH${s.c.channel} · ${s.c.encoding}`:s.c.kind==='serial'?`${s.c.port} · ${s.c.baud} / ${s.c.bits}-${s.c.parity}-${s.c.stop} · ${s.c.encoding}`:s.compat?tr('本地 Shell · 命令兼容模式 · UTF-8'):tr('本地 Shell · ConPTY · UTF-8')):tr('无活动会话');$('cmd').disabled=$('send').disabled=!s||s.state!=='live';$('openLogs').title=prefs?.log.root||'';$('recDot').className=prefs?.log.enabled&&!s?.logErr?'':'off';$('recText').textContent=s?.logErr?tr('日志错误'):prefs?.log.enabled?tr('自动日志 ON'):tr('自动日志 OFF');if(!s)$('geometry').textContent='—';$('empty').hidden=!!s;updateThemeInfo(s);renderThemeSessions()}
function activate(id, event) {
  const previous = sessions.get(active);
  if (previous) previous.draft = $('cmd').value;
  const switching = active && id !== active;
  active = id;
  for (const s of sessions.values()) {
    s.tab.classList.toggle('active', id === s.id);
    s.box.classList.toggle('active', id === s.id);
  }
  const s = sessions.get(id);
  $('cmd').value = s?.draft || '';
  $('eol').value = s?.eol || 'CR';
  stateLine();
  if (switching && s) Aizen.shatter(s.tab, event);
  fit();
  s?.kw?.schedule();
  s?.term.focus();
}
function bindTerminalKeys(session) {
  const t = session.term;
  let reconnectKeyHeld = false;
  t.attachCustomKeyEventHandler(e => {
    if (e.type === 'keydown' && e.key === 'Enter') {
      // A held reconnect key can keep repeating after the replacement connection goes live.
      if (!e.repeat) reconnectKeyHeld = false;
      const plain = !e.isComposing && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey;
      if (reconnectKeyHeld || (plain && session.id === active && session.state === 'closed')) {
        e.preventDefault();
        if (!e.repeat) {
          reconnectKeyHeld = true;
          linkCommand(true, e);
        }
        return false;
      }
    }
    if (e.ctrlKey && e.shiftKey && ['KeyC', 'KeyV'].includes(e.code)) {
      if (e.type === 'keydown') {
        e.preventDefault();
        if (e.code === 'KeyV') post('paste', {id:session.id});
        else if (t.hasSelection()) post('copy', {text:t.getSelection()});
      }
      return false;
    }
    return true;
  });
}
function closeTab(id){const s=sessions.get(id);if(!s)return;if(tabMenuTarget===s)hideTabMenu();post('close',{id});s.kw?.dispose();s.term.dispose();s.tab.remove();s.box.remove();sessions.delete(id);if(id===active)activate([...sessions.keys()].pop()||null)}
// Use xterm's completed selection, not DOM text: wrapped lines, CJK and highlighting remain plain text.
function bindMouseClipboard(s){const t=s.term,box=s.box,usable=()=>s.id===active&&!document.querySelector('dialog[open]');t.onSelectionChange(()=>{if(!usable()||!t.hasSelection())return;const text=t.getSelection();if(text)post('copy',{id:s.id,text})});const consume=e=>{e.preventDefault();e.stopImmediatePropagation()};for(const name of ['mousedown','mouseup','auxclick'])box.addEventListener(name,e=>{if(e.button===2)consume(e)},true);box.addEventListener('contextmenu',e=>{consume(e);if(e.button===2&&usable()&&s.state==='live'){t.focus();post('paste',{id:s.id})}},true)}
function applyClipboardPaste(s,text){if(s.id!==active||s.state!=='live'||!text||document.querySelector('dialog[open]'))return;if(!s.compat){s.term.paste(text);return}const cmd=$('cmd');cmd.focus();const parts=text.replace(/\r\n?/g,'\n').split('\n');cmd.setRangeText(parts[0],cmd.selectionStart,cmd.selectionEnd,'end');if(parts.length>1){parts[0]=cmd.value;const suffix=parts.pop();sendTo(s,parts.join('\n')+'\n');cmd.value=suffix;s.draft=suffix}Aizen.inputRipple()}
function newTab(m){pendingOpen=false;$('open').disabled=false;if($('connection').open)$('connection').close();const c=m.config,shell=['ps','wsl','ssh'].includes(c.kind),box=make('div',null,'screen');$('screens').append(box);const t=new Terminal({...terminalThemeOptions(),fontFamily:`"${ws.font}", Consolas, "Microsoft YaHei UI", monospace`,fontSize:ws.size,lineHeight:1.12,scrollback:10000,cursorBlink:true,convertEol:!shell,allowProposedApi:false,allowWindowOps:false});const f=new FitAddon.FitAddon();t.loadAddon(f);t.open(box);t.textarea.readOnly=ws.forceEnglishInput===true;const tab=make('div',null,'tab'),dot=make('span',null,'dot wait'),label=make('span',m.title),close=make('button','×');close.title=tr('关闭此会话');tab.title=m.title;tab.dataset.kind=c.kind;tab.append(dot,label,close);$('tabs').append(tab);const s={id:m.id,c,term:t,fit:f,tab,dot,box,state:'wait',connectedAt:null,echo:!!c.echo,eol:shell?'CR':(c.kind==='serial'?'CRLF':'LF'),hist:[],pos:0,draft:''};sessions.set(m.id,s);bindTabMenu(s);bindMouseClipboard(s);kwAttach(s);tab.onclick=event=>activate(s.id,event);close.onclick=e=>{e.stopPropagation();closeTab(s.id)};t.onData(v=>{if(s.state!=='live'||s.changing)return;if(s.compat){$('cmd').focus();if(v==='\r'){Aizen.inputRipple();submitCmd()}else if(v==='\x7f'){$('cmd').value=$('cmd').value.slice(0,-1);Aizen.inputRipple()}else if(!/[\x00-\x1f]/.test(v)){$('cmd').value+=v;Aizen.inputRipple()}return}sendTo(s,v,true)});t.onResize(v=>{if(s.state==='live')post('resize',{id:s.id,...v})});bindTerminalKeys(s);activate(s.id)}
function sendTo(s,text,local=false){if(!s||s.state!=='live'){toast(tr('请先连接会话'));return}if(!text)return;post('send',{id:s.id,text});if(local&&s.echo&&s.c.kind!=='ps'&&s.c.kind!=='wsl')s.term.write(text.replace(/\r\n|\r|\n/g,'\r\n'))}
function submitCmd(){const s=sessions.get(active);if(!s||s.state!=='live')return;const v=$('cmd').value;sendTo(s,v+ends[$('eol').value],true);if(v&&s.hist[s.hist.length-1]!==v){s.hist.push(v);if(s.hist.length>100)s.hist.shift()}s.pos=s.hist.length;s.draft='';$('cmd').value='';$('cmd').focus()}
$('cmd').onkeydown = e => {
  if (e.isComposing) return;
  const s = sessions.get(active);
  if (!s) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    submitCmd();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    s.pos = Math.max(0, Math.min(s.hist.length, s.pos + (e.key === 'ArrowUp' ? -1 : 1)));
    $('cmd').value = s.hist[s.pos] || '';
    Aizen.inputRipple();
  } else if (e.currentTarget.readOnly) {
    lockedCommandKey(e, s);
  }
};$('send').onclick=submitCmd;$('eol').onchange=()=>{const s=sessions.get(active);if(s)s.eol=$('eol').value};
let serialPorts = [], wslDistributions = [];

function listStatus(id, text) {
  $(id).textContent = text;
  $(id).hidden = !text;
}
function refreshConnectionList(buttonId, statusId, message, op) {
  const button = $(buttonId);
  if (button.disabled) return;
  button.disabled = true;
  listStatus(statusId, tr(message));
  post(op);
}
function unavailableOption(name) {
  return opt(name, name + ' · ' + tr('未检测到'));
}
function selectSerialPort(name) {
  const picker = $('port');
  const options = serialPorts.map(port => opt(port));
  if (name && name !== 'manual' && !serialPorts.includes(name)) options.push(unavailableOption(name));
  picker.replaceChildren(opt('', tr('请选择串口')), ...options, opt('manual', tr('手动输入…')));
  picker.value = name;
  $('manualPortRow').hidden = name !== 'manual';
}
function refreshSerialPorts() {
  refreshConnectionList('refresh', 'portStatus', '正在读取串口…', 'ports');
}
function showSerialPorts(ports, warning = '') {
  const selected = $('port').value;
  serialPorts = ports;
  selectSerialPort(selected || (ports.length === 1 ? ports[0] : ''));
  $('refresh').disabled = false;
  listStatus('portStatus', warning || (ports.length ? '' : tr('未检测到串口。连接设备后可刷新。')));
}
$('refresh').onclick = refreshSerialPorts;
$('port').onchange = () => {
  $('manualPortRow').hidden = $('port').value !== 'manual';
  if (!$('manualPortRow').hidden) $('manualPort').focus();
};

function selectWslDistribution(name) {
  const select = $('wslDistro');
  const choices = wslDistributions.map(distribution => opt(distribution));
  if (name && !wslDistributions.includes(name)) choices.push(unavailableOption(name));
  select.replaceChildren(...choices, opt('', tr('系统默认发行版')));
  if (name === null) select.selectedIndex = -1;
  else select.value = name;
}
function refreshWslDistributions() {
  refreshConnectionList('refreshWsl', 'wslStatus', '正在读取 WSL 发行版…', 'wslList');
}
function showWslDistributions(message) {
  const select = $('wslDistro');
  const selected = select.selectedIndex === -1 ? null : select.value;
  wslDistributions = message.items;
  selectWslDistribution(selected ?? (wslDistributions.length === 1 ? wslDistributions[0] : ''));
  $('refreshWsl').disabled = false;
  listStatus('wslStatus', message.warning ||
    (wslDistributions.length ? '' : tr('未检测到已安装的 WSL 发行版。')));
}
$('refreshWsl').onclick = refreshWslDistributions;
function pickKind(k){kind=k;all('[data-pane]').forEach(e=>e.hidden=e.dataset.pane!==k);all('[data-kind]').forEach(e=>e.classList.toggle('sel',e.dataset.kind===k));$('hwOpts').hidden=k!=='serial'&&k!=='rtt';$('sshKeyRow').hidden=$('sshAuth').value!=='key';$('connErr').textContent='';rttMode();if(k==='serial')refreshSerialPorts();if(k==='wsl')refreshWslDistributions()}
function rttMode(){let a=$('mode').value==='attach';$('probeBox').hidden=a;$('rttHint').textContent=a?tr('先在 IDE 或 Commander 建立 J-Link 调试会话，再附加到其 RTT 端口；关闭标签不会结束外部调试器。'):tr('将启动单独的 Commander。请填入实际芯片型号；目标固件必须启用 RTT。不会自动发送复位、下载或擦除命令。')}
function conn(k=kind){editConnection(null,null,k)}$('connect').onclick=$('emptyConnect').onclick=()=>conn();all('[data-kind]').forEach(e=>e.onclick=()=>pickKind(e.dataset.kind));$('sshAuth').onchange=()=>{$('sshKeyRow').hidden=$('sshAuth').value!=='key'};$('chooseKey').onclick=()=>post('sshKeyFile');$('mode').onchange=rttMode;$('browseExe').onclick=()=>post('exe');
function openSession(c){if(pendingOpen)return;pendingOpen=true;$('open').disabled=true;post('open',{config:c})}
function connectionValues(){const val=k=>$(k).value.trim(),num=k=>Number(val(k));const common={name:val('profileName'),kind};if(kind==='ssh')return {...common,sshHost:val('sshHost'),sshPort:num('sshPort'),sshUser:val('sshUser'),sshAuth:val('sshAuth'),sshKey:val('sshAuth')==='key'?val('sshKey'):''};if(kind==='ps')return {...common,shell:val('shell'),cwd:val('cwd')};if(kind==='wsl')return {...common,wslDistro:$('wslDistro').value,wslCwd:$('wslCwd').value};const hw={...common,encoding:val('encoding'),echo:val('echo')==='on'};if(kind==='serial')return {...hw,port:val($('port').value==='manual'?'manualPort':'port').toUpperCase(),baud:num('baud'),bits:num('bits'),stop:val('stop'),flow:val('flow'),parity:val('parity')};return {...hw,mode:val('mode'),tcp:num('tcp'),channel:num('channel'),commander:val('commander'),probe:val('probe'),chip:val('chip'),iface:val('iface'),speed:num('speed')}}
$('open').onclick=()=>openSession(connectionValues());
function decode(m){if(m.mode!=='escape')return m.text;let a='';for(let i=0;i<m.text.length;i++){let c=m.text[i];if(c!=='\\'){a+=c;continue}let k=m.text[++i];if(k==='x'){let h=m.text.slice(i+1,i+3);if(!/^[0-9a-f]{2}$/i.test(h))throw Error(tr('转义格式应为 \\xHH'));a+=String.fromCharCode(parseInt(h,16));i+=2}else if(Object.hasOwn({r:1,n:1,t:1,'\\':1},k))a+=({r:'\r',n:'\n',t:'\t','\\':'\\'})[k];else throw Error(tr('不支持的转义，请检查按钮内容。'))}return a}
function runMacro(m){try{sendTo(sessions.get(active),decode(m)+(ends[m.end]||''),true)}catch(e){toast(e.message)}}
function renderBar() {
  setTheme(ws.theme);
  kwCompile(ws);
  syncEnglishInput();
  $('brandMark').dataset.icon = prefs.appIcon;
  const sel = $('bars');
  sel.replaceChildren(...ws.groups.map((g,i)=>opt(i,displayName(g))));
  sel.value = ws.group;
  const list = $('buttons');
  list.replaceChildren();
  for (const m of ws.groups[ws.group].items) {
    const b = make('button');
    if (m.builtinName) b.dataset.builtin = m.builtinName;
    if (m.key) b.append(make('kbd',m.key));
    b.append(document.createTextNode(displayName(m)));
    b.title = m.text + (m.end === 'None' ? '' : ` [${m.end}]`);
    b.onclick = event => {
      runMacro(m);
      if (event.detail === 0) return; // Keep button focus for keyboard navigation.
      const s = sessions.get(active);
      if (s?.compat && s.state === 'live') $('cmd').focus();
      else if (s) s.term.focus();
      else b.blur();
    };
    list.append(b);
  }
}
$('bars').onchange=()=>{lastGroup=ws.group;ws.group=+$('bars').value;renderBar();saveKind='group';post('save',{prefs:{...prefs,workspace:ws}})};window.addEventListener('keydown',e=>{if(e.isComposing||document.querySelector('dialog[open]'))return;if(e.ctrlKey&&e.shiftKey&&e.code==='KeyL'){e.preventDefault();$('cmd').focus();return}if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&/^F([1-9]|1[0-2])$/.test(e.key)){const items=ws?.groups[ws.group]?.items,index=items?.findIndex(x=>x.key===e.key)??-1;if(index>=0){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){Aizen.ripple($('buttons').children[index]);runMacro(items[index])}}}},true);
function releaseNotes(version,entries){if(uiLocale==='en')entries=entries.map(e=>{const t=releaseEnglish[e.version];if(!t)return e;const labels={'新增':'New','更名':'Rename','作者':'Author','保护':'Safeguards','安全':'Security','修复':'Fix','诊断':'Diagnostics','边界':'Scope','使用':'Usage','变更':'Change','兼容':'Compatibility','终端':'Terminal','设备':'Devices','输入':'Input','日志':'Logging'};return {...e,title:t[0],notes:e.notes.map(([k,v],i)=>[labels[k]||k,t[i+1]||v])}});$('runningVersion').textContent=tr('当前版本：LazyCatTerminal ')+version;const list=$('releases');list.replaceChildren();for(const item of entries){const d=make('details',null,'macro'),s=make('summary');d.dataset.version=item.version;d.open=item.version===version;s.style.cursor='pointer';s.append(make('strong','v'+item.version+'　'),document.createTextNode(item.title));d.append(s);for(const [label,text] of item.notes){const line=make('p',null,'help');line.append(make('strong',label+(uiLocale==='en'?': ':'：')),document.createTextNode(text));d.append(line)}list.append(d)}$('firstRelease').onclick=()=>{const d=list.lastElementChild;if(d){d.open=true;d.querySelector('summary').focus();d.scrollIntoView({block:'start'})}}}
function previewAppIcon() {
  const choice = $('appIcon').value === 'grumpy-cat' ? 'grumpy-cat' : 'default';
  $('appIconPreview').src = 'icons/' + choice + '.png';
}
$('appIcon').onchange = previewAppIcon;
function prefPage(p) {
  $('save').hidden = p === 'history' || p === 'transfer';
  all('[data-pref]').forEach(e => e.hidden = e.dataset.pref !== p);
  all('[data-page]').forEach(e => e.classList.toggle('sel', e.dataset.page === p));
  $('preferences').querySelector('.body').scrollTop = 0;
}all('[data-page]').forEach(e=>e.onclick=()=>prefPage(e.dataset.page));function settings(p){draft=clone(ws);$('uiLanguage').value=uiLocale;$('appIcon').value=prefs.appIcon;previewAppIcon();$('forceEnglishInput').checked=ws.forceEnglishInput===true;themeEditor();kwEditor();editIndex=draft.group;$('logOn').checked=prefs.log.enabled;$('stamps').checked=prefs.log.timestamps;$('logRoot').value=prefs.log.root;$('font').value=draft.font;$('size').value=draft.size;$('prefErr').textContent='';$('save').disabled=false;renderEditor();$('preferences').showModal();prefPage(p)}
$('settings').onclick=()=>settings('appearance');$('editBar').onclick=()=>settings('mac');$('browseDir').onclick=()=>post('folder',{text:$('logRoot').value});$('openLogs').onclick=()=>post('logs');all('[data-close]').forEach(e=>e.onclick=()=>$(e.dataset.close).close());
function editSelect(values,value,act,title){const e=make('select');e.title=title;for(const [v,t] of values)e.add(opt(v,t));e.value=value;e.onchange=()=>act(e.value);return e}function field(value,act,ph){const e=make('input');e.value=value;e.placeholder=ph;e.title=ph;e.oninput=()=>act(e.value);return e}
function moveMacro(index, step) {
  const items = draft.groups[editIndex].items;
  const target = index + step;
  if (target < 0 || target >= items.length) return;

  [items[index], items[target]] = [items[target], items[index]];
  renderEditor();

  const row = $('macroRows').children[target];
  const button = row.querySelector('[data-move="' + step + '"]:enabled') || row.querySelector('[data-move]:enabled');
  button?.focus();
}

function renderEditor() {
  const group = draft.groups[editIndex];
  $('editGroups').replaceChildren(...draft.groups.map((entry, index) => opt(index, displayName(entry))));
  $('editGroups').value = editIndex;
  $('groupName').value = displayName(group);
  $('delGroup').disabled = draft.groups.length < 2;

  const shortcuts = [['', tr('无快捷键')], ...Array.from({length:12}, (_, i) => ['F' + (i + 1), 'F' + (i + 1)])];
  const modes = [['text', tr('文本')], ['escape', tr('转义')]];
  const endings = Object.keys(ends).map(value => [value, value === 'None' ? tr('无行尾') : value]);
  const root = $('macroRows');
  root.replaceChildren();

  group.items.forEach((item, index) => {
    const row = make('div', null, 'macro');
    const header = make('div', null, 'inline');
    const content = make('div', null, 'inline');
    const order = make('div', null, 'macro-order');

    for (const [step, arrow, label] of [[-1, '↑', '上移按钮'], [1, '↓', '下移按钮']]) {
      const button = make('button', arrow);
      button.type = 'button';
      button.dataset.move = String(step);
      button.title = tr(label);
      button.setAttribute('aria-label', button.title);
      button.disabled = index + step < 0 || index + step >= group.items.length;
      button.onclick = () => moveMacro(index, step);
      order.append(button);
    }

    const remove = make('button', tr('删除'));
    remove.onclick = () => {
      group.items.splice(index, 1);
      renderEditor();
    };

    header.append(
      field(displayName(item), value => { delete item.builtinName; item.name = value; }, tr('按钮名称')),
      editSelect(shortcuts, item.key, value => item.key = value, tr('快捷键')),
      order,
      remove
    );
    const text = field(item.text, value => item.text = value, tr('发送内容'));
    text.className = 'bodyval';
    content.append(
      text,
      editSelect(modes, item.mode, value => item.mode = value, tr('内容模式')),
      editSelect(endings, item.end, value => item.end = value, tr('行尾'))
    );
    row.append(header, content);
    root.append(row);
  });
}
$('editGroups').onchange=()=>{editIndex=+$('editGroups').value;renderEditor()};$('groupName').oninput=()=>{delete draft.groups[editIndex].builtinName;draft.groups[editIndex].name=$('groupName').value;$('editGroups').selectedOptions[0].textContent=$('groupName').value};$('newGroup').onclick=()=>{draft.groups.push({name:tr('新按钮栏'),items:[]});editIndex=draft.groups.length-1;renderEditor()};$('delGroup').onclick=()=>{if(draft.groups.length<=1)return;draft.groups.splice(editIndex,1);if(draft.group>=editIndex)draft.group=Math.max(0,draft.group-1);editIndex=Math.min(editIndex,draft.groups.length-1);renderEditor()};$('addMacro').onclick=()=>{draft.groups[editIndex].items.push(macro(tr('新按钮'),'','','CR'));renderEditor()};
$('save').onclick=()=>{try{kwValidate();for(const g of draft.groups){if(!g.name.trim())throw Error(tr('按钮栏名称不能为空'));const keys=new Set();for(const m of g.items){if(!m.name.trim())throw Error(tr('按钮名称不能为空'));if(m.key&&keys.has(m.key))throw Error((uiLocale==='en'?`${g.name}: ${m.key} is already assigned.`:`${g.name}：${m.key} 重复绑定`));keys.add(m.key);decode(m)}}draft.size=+$('size').value;if(draft.size<10||draft.size>32)throw Error(tr('字号需为 10～32'));draft.font=$('font').value;draft.forceEnglishInput=$('forceEnglishInput').checked;saveKind='modal';$('save').disabled=true;post('save',{prefs:{uiLanguage:$('uiLanguage').value,appIcon:$('appIcon').value,workspace:draft,log:{enabled:$('logOn').checked,timestamps:$('stamps').checked,root:$('logRoot').value.trim()}}})}catch(e){$('prefErr').textContent=e.message}};
function onMsg(m){if(transferResponse(m)||profileMessage(m))return;if(m.type==='batch'){m.items.forEach(onMsg);return}if(m.type==='init'){releaseData={version:m.version,entries:m.releases||[]};prefs=m.prefs;uiLanguage(prefs.uiLanguage);ws=prefs.workspace?.groups?.length?prefs.workspace:clone(defaults);if(!ws.groups[ws.group])ws.group=0;defaultCommander=m.commander;$('commander').value=defaultCommander;renderBar();stateLine();if(m.warning)toast(m.warning);return}if(m.type==='wslDistributions'){showWslDistributions(m);return}if(m.type==='ports'){showSerialPorts(m.ports);return}if(m.type==='error'&&m.op==='ports'){showSerialPorts([],m.text);return}if(m.type==='opened'){newTab(m);return}if(m.type==='linkTraffic'){Gundam00.traffic(m);return}if(m.type==='exe'){$('commander').value=m.value;return}if(m.type==='folder'){$('logRoot').value=m.value;return}if(m.type==='saved'){if(JSON.stringify(prefs.log)!==JSON.stringify(m.prefs.log))for(const st of sessions.values())st.logErr=false;const langChanged=uiLocale!==(m.prefs.uiLanguage==='en'?'en':'zh-CN');prefs=m.prefs;ws=prefs.workspace;if(langChanged){uiLanguage(prefs.uiLanguage);resetTransferLanguage();refreshTabLabels();}renderBar();syncFonts();stateLine();if(saveKind==='modal'){$('preferences').close();toast(tr('设置已保存'))}saveKind='';return}if(m.type==='error'){if(m.op==='open'){pendingOpen=false;$('open').disabled=false;if($('connection').open)$('connErr').textContent=m.text;else toast(m.text)}else if(m.op==='save'&&saveKind==='modal'){$('save').disabled=false;$('prefErr').textContent=m.text}else{if(m.op==='save'&&saveKind==='group'){ws.group=lastGroup;renderBar()}toast(m.text)}return}if(m.type==='toast'){toast(m.text);return}if(m.type==='credentialForgotten'){$('forgetResult').textContent=m.removed?tr('已忘记。下次连接将重新询问。'):tr('没有为此连接保存凭据。');return}const s=sessions.get(m.id);if(!s)return;if(m.type==='linkPending'){s.changing=true;s.silentClose=true;setSessionState(s,'stopping');s.dot.className='dot wait';if(s.id===active)stateLine();return}if(['linkOffline','linkOpening','linkFailure'].includes(m.type)){s.changing=false;s.silentClose=false;setSessionState(s,m.type==='linkOpening'?'wait':m.type==='linkFailure'&&!m.released?'stopping':'closed');s.dot.className='dot '+(s.state==='closed'?'closed':'wait');s.dot.title=s.state==='closed'?tr('已断开连接'):tr('正在切换连接');if(m.type==='linkOpening'){s.compat=false;s.logErr=false}if(m.type==='linkFailure')toast(m.text);if(s.id===active)stateLine();return}if(m.type==='data'){s.term.write(m.text);return}if(m.type==='paste'){applyClipboardPaste(s,m.text);return}if(m.type==='pasteCommand'){pasteLockedCommand(s,m.text);return}if(m.type==='state'){if(m.state==='compat'){s.compat=true;s.term.write('[LazyCatTerminal] '+m.text+'\r\n');$('cmd').focus();}else if(m.state==='logError'){s.logErr=true;toast(tr('日志写入失败：')+m.text)}else if(m.state==='notice')toast(m.text);else{const wasRestart=s.state==='restarting';if(s.id===active&&m.state==='closed'&&s.state==='live'&&!s.changing&&!s.silentClose)Aizen.shatter($('dropLink'));setSessionState(s,m.state);s.dot.className='dot '+(m.state==='restarting'?'wait':m.state);s.dot.title=m.state==='closed'?tr('已断开连接'):m.state==='live'?tr('已连接'):tr('连接状态切换中');s.dot.setAttribute('aria-label',s.dot.title);if(m.state==='restarting'||(wasRestart&&m.state==='live'))s.term.write('\r\n[LazyCatTerminal] '+m.text+'\r\n');if(m.state==='closed'&&!s.silentClose)s.term.write('\r\n\x1b[90m[LazyCatTerminal] '+m.text.replace(/[\x00-\x08\x0b-\x1f]/g,'')+'\x1b[0m\r\n');}if(s.id===active){stateLine();fit()}}}
window.addEventListener('error',e=>post('jsFault',{text:'script',rows:e.lineno||0,cols:e.colno||0}));window.addEventListener('unhandledrejection',()=>post('jsFault',{text:'promise'}));chrome.webview.addEventListener('message',e=>onMsg(e.data));new ResizeObserver(fit).observe($('screens'));post('ready');
