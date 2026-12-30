'use strict';
// Only labels owned by the application are translated; terminal, paths and user records never enter this table.
const EN = new Map(String.raw`当前标签连接|Active tab connection
断开当前连接，保留此标签和历史输出|Disconnect without closing this tab or clearing its output
断开连接|Disconnect
断开|Disconnect
按原配置重新连接当前标签|Reconnect this tab using its current settings
重新连接|Reconnect
重连|Reconnect
浏览和打开已保存的会话|Browse and open saved sessions
会话管理器|Session Manager
新建连接|New connection
设置|Settings
会话|Session
查找会话|Find a session
管理会话|Manage sessions
会话标签|Session tabs
终端工作区|Terminal workspace
打开本地 Shell，或连接调试设备。|Open a local shell or connect to a device.
切换按钮栏和快捷键组|Switch button bar and shortcuts
编辑按钮与快捷键|Edit buttons and shortcuts
编辑|Edit
输入命令，Enter 发送至当前会话|Type a command and press Enter to send it to the active session
命令窗口|Command window
命令窗口发送的行尾|Command line ending
无行尾|No line ending
发送 ↵|Send ↵
调试面板|Inspector
连接信息|Connection details
快捷命令|Quick commands
就绪|Ready
无会话|No sessions
打开日志目录|Open log folder
自动日志|Session logging
关闭|Close
串口|Serial
会话名称|Session name
例如：固件工程（保存时必填）|e.g. Firmware project (required to save)
默认工作目录|Default working directory
留空使用用户主目录，例如 D:\Projects|e.g. D:\Projects; leave blank for your home folder
浏览|Browse
Shell 版本|Shell version
Windows PowerShell · 系统自带|Windows PowerShell · built in
使用 Windows 伪控制台，可直接键入命令，也支持 Tab 补全、方向键和 Ctrl+C 中断。|The Windows pseudoconsole supports direct input, Tab completion, arrow keys and Ctrl+C.
主机（域名或 IP）|Host (name or IP address)
端口|Port
用户名|Username
远程登录账号|Remote username
认证方式|Authentication
密码|Password
私钥文件|Private key file
私钥文件（不是 .pub 公钥）|Private key file (not the .pub file)
选择本机私钥|Select a local private key
认证时可勾选「记住凭据」。密码与私钥口令在本机加密保存，首次登录仍需核对指纹。|Choose “Remember credentials” at sign-in to store a password or passphrase encrypted on this PC. Verify the host fingerprint on first use.
忘记此连接的已存凭据|Forget saved credentials for this connection
重新枚举串口|Scan for serial ports
请选择串口|Select a serial port
手动输入…|Enter manually…
手动输入串口号|Serial port number
未检测到|Not detected
正在读取串口…|Listing serial ports…
未检测到串口。连接设备后可刷新。|No serial ports detected. Connect your device and refresh.
刷新|Refresh
波特率|Baud rate
数据位|Data bits
校验位|Parity
停止位|Stop bits
流控|Flow control
无|None
连接方式|Connection mode
附加到本机已有调试会话|Attach to an existing local debugger
通过 J-Link Commander 新建探针连接|Start a new probe connection with J-Link Commander
本机 TCP 端口|Local TCP port
RTT 通道|RTT channel
Commander 路径|Commander path
自动查找 JLink.exe|Detect JLink.exe automatically
目标芯片型号|Target device
例如 STM32F407VG|e.g. STM32F407VG
USB 探针序列号（可选）|USB probe serial number (optional)
单个探针可留空|Leave blank for a single probe
接口|Interface
速率（kHz）|Speed (kHz)
字符编码|Character encoding
键入回显|Local echo
关闭 · 由设备回显|Off · device echoes input
开启 · 仅本地显示|On · echo locally
取消|Cancel
保存会话|Save session
连接|Connect
搜索名称、目录或设备|Search by name, folder or device
搜索已保存的会话|Search saved sessions
＋ 新建|＋ New
保存当前标签配置|Save current tab as session
双击会话或按 Enter，在新标签中打开。|Double-click a session or press Enter to open it in a new tab.
已保存的会话|Saved sessions
删除|Delete
打开会话|Open session
工作区设置|Workspace settings
外观主题|Appearance
界面语言 / Language|Language
应用图标|App icon
发行版|Distribution
系统默认发行版|System default distribution
重新读取 WSL 发行版|Refresh WSL distributions
正在读取 WSL 发行版…|Listing WSL distributions…
未检测到已安装的 WSL 发行版。|No installed WSL distributions were found.
Linux 起始目录|Linux starting directory
留空使用 Linux 用户主目录|Leave blank for the Linux home directory
Linux 用户主目录|Linux home directory
填写 Linux 绝对路径，如 /home/user。会话使用发行版的默认用户。|Enter an absolute Linux path such as /home/user. The shell uses the distribution's default user.
默认图标|Default icon
丧小猫|Grumpy cat
强制英文输入|Force English input
禁用 Command 框和终端正文的拼音等输入法合成。|Disable input method composition in Command and the terminal.
日志与显示|Logging & display
按钮栏与快捷键|Buttons & shortcuts
关键字高亮|Keyword highlighting
配置迁移|Import & export
版本更新|Release notes
PowerShell 标签操作|PowerShell tab actions
在文件资源管理器中打开当前目录|Open current folder in File Explorer
连接后可打开当前目录。|Connect the session to open its current folder.
自动保存各会话的接收日志|Automatically log received output for each session
日志根目录|Log root folder
选择|Choose
保存位置：日志根目录 \ 会话名称 \ 年-月 \ 日 \ 日志文件。跨午夜自动切换，旧日志保留原位。|Files are stored under Log root / Session / YYYY-MM / DD. A new file starts after midnight; older logs stay in place.
每行添加本机接收时间（精确到毫秒）|Prefix each line with its local receive time (milliseconds)
终端字体|Terminal font
字号（px）|Font size (px)
选择工作区主题|Workspace theme
00 高达|00 Gundam
卯之花烈 · 卍解「皆尽」|Retsu Unohana · Bankai Minazuki
死神 BLEACH · 黑白血红|BLEACH · Black, white & blood red
蓝染惣右介 · 镜花水月|Sōsuke Aizen · Kyōka Suigetsu
死神 BLEACH · 紫色水纹与碎镜|BLEACH · Violet ripples & shattered glass
白蓝装甲 · 双 GN 炉|White and blue armor · Twin GN Drives
显示 GN 回路背景|Show GN circuit background
突击自由高达|Strike Freedom Gundam
龙骑兵光翼 · 金色骨架|DRAGOON wings · Gold frame
铁血狼王高达|Barbatos Lupus Rex
天狼座帝王型 · 阿赖耶识|Lupus Rex · Alaya-Vijnana
独角兽高达|Unicorn Gundam
毁灭模式 · 精神感应框架|Destroy Mode · Psycho-Frame
异灵高达|Gundam Calibarn
珍珠白装甲 · 星空与虹彩|Pearl armor · Starfield and iridescent Permet
神高达|God Gundam
超级模式 · 日轮|Super Mode · Solar ring
显示主题底纹|Show theme background
显示星空背景|Show starfield background
链路监视|Link monitor
连接参数|Connection parameters
接收字节数|Bytes received
发送字节数|Bytes sent
配置导出与导入|Export and import configuration
导出已保存的设置；本次未保存的编辑不包含在内。文件为明文 JSON，分享前请检查主机地址及按钮命令。不会导出 SSH 凭据、私钥内容、信任记录或日志正文。|Export saved settings only. The JSON file is plain text: review host addresses and button commands before sharing. SSH credentials, private key contents, host trust records and log contents are excluded.
导出所选配置…|Export selected…
选择导入文件…|Choose a file to import…
尚未选择导入文件。|No import file selected.
预览所选项目|Preview selection
确认导入|Confirm import
版本更新说明|Release notes
跳到初版|Jump to first release
作者：|Author: 
邮箱：|Email: 
按版本由新到旧排列，点击标题展开详情。|Newest first. Select a release to see what changed.
启用关键字高亮|Enable keyword highlighting
按文字匹配，靠前的规则优先。颜色、加粗和斜体可组合。保存后对所有会话生效，日志保持纯文本。|Rules match literal text, in priority order. Combine color, bold and italic. Saved rules apply to all sessions; logs remain plain text.
＋ 添加关键字|＋ Add keyword
新增栏|Add bar
删除栏|Delete bar
按钮栏名称|Button bar name
每组可独立绑定 F1～F12。文本原样发送；转义模式支持 \r、\n、\t、\\ 和 \xHH。按键仅在主界面生效。|Each bar has its own F1–F12 bindings. Text is sent literally; escape mode supports \r, \n, \t, \\ and \xHH. Shortcuts work only in the main window.
＋ 添加按钮|＋ Add button
上移按钮|Move button up
下移按钮|Move button down
保存设置|Save settings
RTT 标签操作|RTT tab actions
Reset 设备并重新连接|Reset device and reconnect
仅重新连接 RTT|Reconnect RTT only
已连接|Connected
连接中|Connecting
重连中|Reconnecting
断开中|Disconnecting
已断开|Disconnected
本地 Shell · 命令兼容模式 · UTF-8|Local shell · Command compatibility mode · UTF-8
本地 Shell · ConPTY · UTF-8|Local shell · ConPTY · UTF-8
无活动会话|No active session
日志错误|Log error
自动日志 ON|Logging ON
自动日志 OFF|Logging OFF
关闭此会话|Close this tab
请先连接会话|Connect to a session first.
先在 IDE 或 Commander 建立 J-Link 调试会话，再附加到其 RTT 端口；关闭标签不会结束外部调试器。|Start a J-Link session in your IDE or Commander, then attach to its RTT port. Closing this tab leaves the external debugger running.
将启动单独的 Commander。请填入实际芯片型号；目标固件必须启用 RTT。不会自动发送复位、下载或擦除命令。|Starts a separate Commander process. Enter the actual target model and enable RTT in its firmware. No reset, flash or erase command is sent automatically.
转义格式应为 \xHH|Use \xHH for a hexadecimal byte.
不支持的转义，请检查按钮内容。|Unsupported escape sequence. Check the button command.
当前版本：LazyCatTerminal |Current version: LazyCatTerminal 
按钮名称|Button name
无快捷键|No shortcut
快捷键|Shortcut
发送内容|Text to send
文本|Text
转义|Escapes
内容模式|Input mode
行尾|Line ending
新按钮栏|New bar
新按钮|New button
按钮栏名称不能为空|Enter a button bar name.
按钮名称不能为空|Enter a button name.
字号需为 10～32|Font size must be between 10 and 32.
设置已保存|Settings saved.
已忘记。下次连接将重新询问。|Credentials removed. You will be prompted at the next connection.
没有为此连接保存凭据。|No credentials are saved for this connection.
已断开连接|Disconnected
正在切换连接|Changing connection
日志写入失败：|Unable to write log: 
连接状态切换中|Changing connection state
会话工作台|Session Workbench
石墨蓝 · 左侧会话树|Graphite blue · session sidebar
极简终端|Minimal Terminal
薄荷黑 · 全宽标签栏|Mint black · full-width tab strip
硬件调试台|Hardware Bench
石墨琥珀 · 右侧调试面板|Graphite amber · right inspector
云白会话台|Cloud White
云白钴蓝 · 左侧会话树|White and cobalt · session sidebar
纸白阅读窗|Paper Reader
暖白赭红 · 全宽阅读|Warm paper · wide reading area
冰蓝设备台|Ice Blue
冰蓝白 · 横向连接参数|Ice blue · connection strip
明暗双区|Light & Dark
浅紫白 · 黑底终端与右侧工具|Pale violet · dark terminal and tools
经典外观|Classic
原版黑底 · 传统布局|Black terminal · original layout
已打开|Open tabs
切换到 |Switch to 
本地配置|Local profiles
远程配置|Remote profiles
设备配置|Device profiles
 · 双击打开| · double-click to open
没有匹配的会话|No matching sessions
暂无会话|No sessions yet
未连接|Not connected
格式|Format
编码|Encoding
协议|Protocol
主机|Host
用户|User
通道|Channel
终端|Terminal
模式|Mode
命令兼容|Command compatibility
起始目录|Starting directory
用户主目录|Home directory
状态|Status
写入失败|Write failed
开启|On
正在预览：|Preview: 
。保存后下次仍使用此主题。|. Save to use this theme next time.
当前外观：|Current theme: 
。点击预览，取消可还原。|. Select a theme to preview it; cancel to restore the original.
私钥|Private key
附加调试会话|Attached debugger
没有匹配的会话。|No matching sessions.
还没有保存的会话。可新建配置，或保存当前标签的连接参数。|No saved sessions yet. Create one or save the current tab.
编辑已保存的会话|Edit saved session
保存修改|Save changes
临时连接|Connect without saving
会话已保存，双击即可打开。|Session saved. Double-click to open it.
已删除保存的配置；已打开的标签不受影响。|Profile deleted. Open tabs are unaffected.
 副本| (copy)
新会话|New session
确认删除|Confirm delete
再次点击以删除「|Click again to delete the saved profile “
」的保存配置，不会关闭已打开的会话。|”. Open tabs will stay connected.
请先为这个会话起名。|Enter a name for this session first.
还没有规则。添加一条，例如 ERROR 或 超时。|No rules yet. Add a keyword such as ERROR or timeout.
预览  ›  |Preview  ›  
示例文字|Sample text
关键字，例如 ERROR|Keyword, e.g. ERROR
提高优先级|Move up
降低优先级|Move down
删除规则|Delete rule
选择自定义文字颜色|Choose a text color
十六进制文字颜色 #RRGGBB|Hex text color #RRGGBB
启用|Enabled
改文字颜色|Set text color
加粗|Bold
斜体|Italic
区分大小写|Case-sensitive
请输入关键字|Enter a keyword.
颜色应为 #RRGGBB，例如 #FF6666|Use a color in #RRGGBB format, e.g. #FF6666.
请设置至少一种样式|Select at least one style.
附加模式：请在外部 IDE 中复位目标。|Attach mode: reset the target in the external IDE.
复位目标 CPU 后恢复运行，不会擦写 Flash。|Resets and resumes the target CPU. Flash is not erased or written.
请先建立探针连接。|Connect the probe first.
会话配置|Sessions
日志设置|Logging
按钮与按钮栏|Buttons and button bars
F1～F12 快捷键|F1–F12 shortcuts
未载入有效文件。|No valid file loaded.
文件包含：|File contents: 
可取消不想导入的类别。下一步：预览，再确认导入。|Clear any categories you want to skip. Preview the changes, then confirm the import.
应用后只修改上述项目。请确认来源可信；当前设置窗口中未保存的编辑将丢弃。|Only the items above will change. Import from a trusted source. Unsaved edits in Settings will be discarded.
选项已变更，请重新预览。|Selection changed. Preview it again.
通用|General
中断|Interrupt
回车|Enter
当前位置|Current location
列目录|List files
当前时间|Current time`.split('\n').map(row=>row.split('|')));
let uiLocale='zh-CN',releaseData=null;
const tr=s=>uiLocale==='en'?(EN.get(s)??s):s;
// Bind the shipped HTML before the app starts. Never walk a live terminal, profile tree or user input.
const uiBindings=[];
{const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT), attrs=['title','placeholder','aria-label'];let n;while(n=walker.nextNode()){const raw=n.data,key=raw.trim();if(!EN.has(key))continue;const en=raw.replace(key,()=>EN.get(key));const node=n;uiBindings.push(lang=>{if(node.isConnected)node.data=lang==='en'?en:raw;});}for(const e of document.querySelectorAll('*'))for(const k of attrs){const raw=e.getAttribute(k);if(EN.has(raw))uiBindings.push(lang=>e.setAttribute(k,lang==='en'?EN.get(raw):raw));}}
function uiLanguage(lang){uiLocale=lang==='en'?'en':'zh-CN';document.documentElement.lang=uiLocale;for(const bind of uiBindings)bind(uiLocale);for(const input of document.querySelectorAll('#cfgParts input'))input.parentNode.lastChild.data=tr(cfgNames[input.value]);if(releaseData)releaseNotes(releaseData.version,releaseData.entries);}

function refreshTabLabels(){for(const s of sessions.values()){const close=s.tab.querySelector("button");if(close)close.title=tr("关闭此会话");s.dot.title=tr(s.state==="closed"?"已断开连接":s.state==="live"?"已连接":"连接状态切换中");s.dot.setAttribute("aria-label",s.dot.title);}}
