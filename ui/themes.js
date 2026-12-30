'use strict';
// Palette: chrome, panels, boundaries, text, secondary, accent, terminal background, terminal text.
const themes={
 A:['会话工作台','石墨蓝 · 左侧会话树','tree',0,'#171b22','#202733','#374352','#edf2fa','#a6b4c6','#86b8ff','#0d1117','#e7edf7'],
 B:['极简终端','薄荷黑 · 全宽标签栏','bare',0,'#101311','#181d1a','#313b35','#eef5ef','#a4b3a9','#8cd6ac','#090c0b','#edf1ee'],
 C:['硬件调试台','石墨琥珀 · 右侧调试面板','inspector',0,'#1a1917','#252421','#413e37','#f3f0e9','#bcb5a6','#e9be66','#10110f','#e9e9e3'],
 D:['云白会话台','云白钴蓝 · 左侧会话树','tree',1,'#f7f9fc','#eaf0f7','#c8d3e0','#172d46','#4c6178','#135da9','#ffffff','#18283c'],
 E:['纸白阅读窗','暖白赭红 · 全宽阅读','paper',1,'#f6f1e8','#ede5da','#cec0af','#352d27','#6d5d4f','#93412b','#fcf8f0','#342c25'],
 F:['冰蓝设备台','冰蓝白 · 横向连接参数','strip',1,'#f1f7fd','#e3eefb','#bfcee1','#173048','#445f79','#105fb4','#f9fcff','#142e47'],
 G:['明暗双区','浅紫白 · 黑底终端与右侧工具','split',1,'#f5f4f8','#ebe9f1','#cbc6d7','#2f293c','#62596e','#6334a2','#121116','#f0eef6'],
 gundam00:['00 高达','白蓝装甲 · 双 GN 炉','gundam00',1,'#f5faff','#eaf4ff','#a6c2e1','#193f6f','#416488','#205db5','#fdfefe','#193f6f'],
 strike:['突击自由高达','龙骑兵光翼 · 金色骨架','mobile-suit',1,'#edf4ff','#e4edf9','#99b1d2','#142c4e','#405b7b','#1955a2','#fcfdff','#19334f'],
 barbatos:['铁血狼王高达','天狼座帝王型 · 阿赖耶识','mobile-suit',1,'#f3ede1','#e8dfd0','#afa08b','#293347','#4f5866','#ffca3b','#152131','#f3ecdf'],
 unicorn:['独角兽高达','毁灭模式 · 精神感应框架','mobile-suit',1,'#fcfcfd','#eef0f2','#b2b9c5','#263143','#4d596a','#ae2343','#fcfdff','#263143'],
 calibarn:['异灵高达','珍珠白装甲 · 星空与虹彩','mobile-suit',1,'#f7fbfc','#eaf1f4','#a8bbc5','#263949','#496273','#325876','#080e1d','#ebf3ff'],
 god:['神高达','超级模式 · 日轮','mobile-suit',1,'#fff9ed','#f2e9d9','#cbb499','#28384c','#56586b','#b62f3a','#fffcf6','#29374e'],
 minazuki:['卯之花烈 · 卍解「皆尽」','死神 BLEACH · 黑白血红','minazuki',0,'#100d10','#1c1619','#59404a','#f8f2ee','#c9b9be','#ed7c90','#100d10','#f8f2ee'],
 aizen:['蓝染惣右介 · 镜花水月','死神 BLEACH · 紫色水纹与碎镜','aizen',0,'#13101b','#1e152c','#553b73','#f6f0ff','#bcb0d3','#c6a3ff','#1c1132','#f5efff'],
 classic:['经典外观','原版黑底 · 传统布局','classic',0,'#111315','#181b1e','#303438','#eff2f3','#a5acb0','#9ee5bc','#000000','#f4f4f4']};
let themeShown=null;const themeKey=k=>Object.hasOwn(themes,k)?k:'classic';
function terminalPalette() {
  const key = themeKey(themeShown), theme = themes[key];
  const light = !!theme[3] && !['G','barbatos','calibarn'].includes(key);
  const [background, foreground] = theme.slice(10);
  const basic = light
    ? ['#30343a','#a22629','#20623c','#845713','#1c5295','#803e81','#1a6269','#65666b','#565c64','#ae3540','#287149','#83580c','#315caf','#834c91','#1c6a75','#4a4f57']
    : ['#32353a','#ff8c87','#8ad7a4','#eacf88','#8ab7ff','#d2a1e1','#86d9d4','#e6e7eb','#9ca4ab','#ffada7','#a8eab9','#f7e4a6','#a9ccff','#e4b8f0','#a2eae5','#ffffff'];
  const keys = ['black','red','green','yellow','blue','magenta','cyan','white','brightBlack','brightRed','brightGreen','brightYellow','brightBlue','brightMagenta','brightCyan','brightWhite'];
  const palette = {
    background, foreground, cursor: foreground, cursorAccent: background,
    selectionBackground: light ? (key === 'E' ? '#e9cbb4' : '#c6daf5')
      : ({classic:'#3b5445',C:'#584a2b',G:'#51405e'}[key] || '#354a54'),
    ...(key === 'classic' ? {black:'#1e2321'} : Object.fromEntries(keys.map((name,i) => [name,basic[i]]))),
  };
  if (key === 'gundam00') {
    palette.background = '#fdfefe00';
    palette.cursor = '#076b61';
    palette.selectionBackground = '#b8dcfb';
    palette.selectionInactiveBackground = '#d9eafb';
    palette.selectionForeground = '#123358';
  } else if (MobileSuitThemes.has(key)) {
    Object.assign(palette, MobileSuitThemes.terminal(key));
    palette.background = background + '00';
  } else if (key === 'minazuki') {
    Object.assign(palette, {
      background: background + '00', cursor: '#ff93a1',
      selectionBackground: '#78213b', selectionInactiveBackground: '#4c2331',
      selectionForeground: foreground, red: '#f47589', brightRed: '#ffa0ae',
    });
  } else if (key === 'aizen') {
    Object.assign(palette, {
      background: background + '00', cursor: '#dfc8ff',
      selectionBackground: '#6a4a9a', selectionInactiveBackground: '#483462',
      selectionForeground: foreground, magenta: '#d6a5ff', brightMagenta: '#ead2ff',
    });
  }
  return palette;
}

function terminalThemeOptions() {
  const translucent = ['gundam00','minazuki','aizen'].includes(themeShown) || MobileSuitThemes.has(themeShown);
  return {
    allowTransparency: translucent,
    // Shells can use the same ANSI color for foreground and background.
    minimumContrastRatio: translucent ? 5 : 1,
    theme: terminalPalette(),
  };
}

function setTheme(key, appearance = ws) {
  key = themeKey(key);
  const gundam = key === 'gundam00';
  const mobileSuit = MobileSuitThemes.has(key);
  const mobileSuitDeck = gundam || mobileSuit;
  if (themeShown === key) {
    if (gundam) Gundam00.enable(true, appearance?.gundamCircuit);
    if (mobileSuit) MobileSuitThemes.enable(key, appearance?.mobileSuitPattern);
    return;
  }
  themeShown = key;
  const z = themes[key], layout = z[2], body = document.body;
  body.dataset.theme = key;
  body.dataset.layout = layout;
  body.dataset.light = z[3] ? 'yes' : 'no';
  document.documentElement.style.colorScheme = z[3] ? 'light' : 'dark';
  ['bg','panel','line','ink','dim','accent','term-bg','term-fg'].forEach((name,i) => body.style.setProperty('--'+name, z[4+i]));
  body.style.setProperty('--onaccent', key === 'barbatos' ? z[7] : z[3] ? '#ffffff' : '#101512');

  const tree = layout === 'tree';
  const rail = layout === 'inspector' || layout === 'split';
  $('sessionRail').hidden = !tree;
  $('toolRail').hidden = !rail;
  $('paramStrip').hidden = layout !== 'strip';
  $('gundamTabs').hidden = !mobileSuitDeck;
  const center = $('centerPane'), deck = $('gundamDeck');
  const deckShell = $('unicornDeckShell'), controlsShell = $('unicornControlsShell');
  const godReadouts = $('godReadouts'), godMeters = $('godMeters');
  const bar = $('buttonbar'), command = $('command');
  godReadouts.hidden = key !== 'god';
  if (key === 'god') {
    godMeters.append($('gundamRx').closest('.drive-housing'), $('gundamTx').closest('.drive-housing'));
  } else if (godMeters.childElementCount) {
    const [rx, tx] = godMeters.children;
    const parameters = deck.querySelector('.link-core');
    parameters.before(rx);
    parameters.after(tx);
  }
  if (key === 'unicorn') {
    deckShell.append(deck);
    $('unicornBarSlot').append(bar);
    $('unicornCommandSlot').append(command);
    deckShell.hidden = controlsShell.hidden = false;
  } else {
    deckShell.hidden = controlsShell.hidden = true;
    if (deck.parentNode === deckShell) deckShell.after(deck);
    if (command.parentNode === $('unicornCommandSlot')) controlsShell.before(command);
    if (rail && bar.parentNode !== $('railBar')) $('railBar').append(bar);
    if (!rail && bar.parentNode !== center) center.insertBefore(bar, command);
  }
  Gundam00.enable(mobileSuitDeck, appearance?.gundamCircuit, gundam);
  MobileSuitThemes.enable(key, appearance?.mobileSuitPattern);

  const nav = $('tabs'), transport = $('tabTransport');
  const header = document.querySelector('header'), profiles = $('profilesBtn');
  if (mobileSuitDeck) {
    $('gundamTabs').append(nav, transport);
  } else {
    if (transport.parentNode !== header) header.insertBefore(transport, profiles);
    if (layout === 'bare') {
      if (nav.parentNode !== header) header.insertBefore(nav, profiles);
    } else if (nav.parentNode !== center) center.prepend(nav);
  }

  const terminalOptions = terminalThemeOptions();
  for (const s of sessions.values()) {
    s.term.options = {...terminalOptions, theme: {...terminalOptions.theme}};
    s.kw?.schedule();
  }
  updateThemeInfo(sessions.get(active));
  renderThemeSessions();
  if (tree) post('profilesList');
  requestAnimationFrame(fit);
}
function renderThemeSessions(){if($('sessionRail').hidden)return;const list=$('railList'),q=$('railSearch').value.trim().toLocaleLowerCase();list.replaceChildren();const group=(title,items)=>{if(!items.length)return;list.append(make('h4',title));for(const item of items){const b=make('button');b.title=item.tip;b.dataset.selected=item.sel?'yes':'no';b.append(make('span',item.icon,'railGlyph'),make('span',item.name,'railLabel'));if(item.open){b.ondblclick=item.act;b.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();item.act()}}}else b.onclick=item.act;list.append(b)}};group(tr('已打开'),Array.from(sessions.values()).filter(s=>s.tab.title.toLocaleLowerCase().includes(q)).map(s=>({name:s.tab.title,icon:s.state==='closed'?'⊘':['ps','wsl'].includes(s.c.kind)?'›_':'◈',tip:tr('切换到 ')+s.tab.title,sel:s.id===active,act:()=>activate(s.id)})));for(const [title,kinds] of [[tr('本地配置'),['ps','wsl']],[tr('远程配置'),['ssh']],[tr('设备配置'),['serial','rtt']]])group(title,libraryItems.filter(p=>kinds.includes(p.config.kind)&&(p.config.name+' '+profileDetail(p.config)).toLocaleLowerCase().includes(q)).map(p=>({name:p.config.name,icon:['ps','wsl'].includes(p.config.kind)?'›_':'◇',tip:profileDetail(p.config)+tr(' · 双击打开'),open:true,act:()=>openSession(clone(p.config))})));if(!list.childElementCount)list.append(make('p',q?tr('没有匹配的会话'):tr('暂无会话'),'help'));}
function themeFields(s) {
  const c = s?.c;
  if (!c) return [[tr('会话'), tr('未连接')]];
  switch (c.kind) {
    case 'serial': {
      const parity = {None:'N',Odd:'O',Even:'E',Mark:'M',Space:'S'}[c.parity] || '?';
      const stop = {One:'1',Two:'2',OnePointFive:'1.5'}[c.stop] || '?';
      return [[tr('端口'),c.port],[tr('波特率'),c.baud],[tr('格式'),c.bits+parity+stop],[tr('编码'),c.encoding]];
    }
    case 'ssh': return [[tr('协议'),'SSH'],[tr('主机'),c.sshHost],[tr('端口'),c.sshPort],[tr('用户'),c.sshUser]];
    case 'wsl': return [[tr('终端'),'WSL'],[tr('发行版'),c.wslDistro||tr('系统默认发行版')],[tr('起始目录'),c.wslCwd||tr('Linux 用户主目录')],[tr('编码'),'UTF-8']];
    case 'rtt': return [[tr('协议'),'J-Link RTT'],['TCP',c.tcp],[tr('通道'),'CH '+c.channel],[tr('编码'),c.encoding]];
    default: return [[tr('终端'),c.shell==='pwsh'?'PowerShell 7+':'Windows PowerShell'],[tr('模式'),s.compat?tr('命令兼容'):'ConPTY'],[tr('起始目录'),c.cwd||tr('用户主目录')],[tr('编码'),'UTF-8']];
  }
}

function updateThemeInfo(s) {
  const live = s?.state === 'live' && !s.changing;
  Minazuki.setConnection(themeShown === 'minazuki' && live ? s.connectedAt : null);
  Aizen.sync(themeShown === 'aizen', live);
  const gundam = themeShown === 'gundam00' || MobileSuitThemes.has(themeShown);
  if (!gundam && $('toolRail').hidden && $('paramStrip').hidden) return;
  const fields = themeFields(s);
  const status = {live:'已连接',wait:'连接中',restarting:'重连中',stopping:'断开中',closed:'已断开'}[s?.state];
  if (gundam) {
    Gundam00.updateLink(s, fields, tr(status || '就绪'));
    if (themeShown === 'unicorn') MobileSuitThemes.updateUnicornLink(s?.state === 'live');
    return;
  }
  fields.push([tr('状态'),status ? tr(status) : '—']);
  const log = [tr('自动日志'),s?.logErr?tr('写入失败'):prefs?.log.enabled?tr('开启'):(uiLocale==='en'?'Off':'关闭')];
  for (const [el,values] of [[$('railInfo'),[...fields,log]],[$('paramStrip'),fields]]) {
    el.replaceChildren(...values.map(([key,value]) => {
      const box = make('div',null,'kv'), detail = make('strong',String(value??'—'));
      detail.title = detail.textContent;
      box.append(make('small',key),detail);
      return box;
    }));
  }
}

function themeBackgroundOption(key) {
  const suit = MobileSuitThemes.has(key);
  $('gundamCircuitOption').hidden = key !== 'gundam00' && !suit;
  $('gundamCircuitLabel').textContent = tr(key === 'calibarn' ? '显示星空背景' : suit ? '显示主题底纹' : '显示 GN 回路背景');
  $('gundamCircuitOn').checked = (suit ? draft.mobileSuitPattern : draft.gundamCircuit) !== false;
}

function themeEditor() {
  const parent = $('themeChoices'), current = themeKey(draft.theme);
  themeBackgroundOption(current);
  parent.replaceChildren();
  for (const [key,z] of Object.entries(themes)) {
    const button = make('button',null,'themeChoice');
    button.type = 'button';
    button.dataset.key = key;
    button.setAttribute('aria-pressed',String(key===current));
    const miniature = make('span',null,'themeMini');
    miniature.setAttribute('aria-hidden','true');
    miniature.dataset.kind = MobileSuitThemes.has(key) ? key : z[2];
    for (const [name,value] of [['chrome',z[5]],['canvas',z[10]],['type',z[11]],['tint',z[9]]]) miniature.style.setProperty('--mini-'+name,value);
    miniature.append(make('i',null,'miniNav'),make('i',null,'miniCode'),make('i',null,'miniDock'));
    const words = make('span',null,'themeWords'), name = tr(z[0]);
    words.append(make('strong',key.length===1?key+' · '+name:name),make('small',tr(z[1])));
    button.append(miniature,words);
    button.onclick = () => {
      draft.theme = key;
      setTheme(key,draft);
      themeBackgroundOption(key);
      for (const choice of parent.children) choice.setAttribute('aria-pressed',String(choice===button));
      $('themeHint').textContent = tr('正在预览：')+name+tr('。保存后下次仍使用此主题。');
    };
    parent.append(button);
  }
  $('themeHint').textContent = tr('当前外观：')+tr(themes[current][0])+tr('。点击预览，取消可还原。');
}

document.addEventListener('DOMContentLoaded', () => {
  $('railManage').onclick = showLibrary;
  $('railSearch').oninput = renderThemeSessions;
  $('gundamCircuitOn').onchange = event => {
    const pref = MobileSuitThemes.has(draft.theme) ? 'mobileSuitPattern' : 'gundamCircuit';
    draft[pref] = event.target.checked;
    setTheme(draft.theme,draft);
  };
  $('preferences').addEventListener('close', () => { if (ws) setTheme(ws.theme); });
});
