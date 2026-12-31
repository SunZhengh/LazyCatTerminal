# LazyCatTerminal

[简体中文](#简体中文) · [English](#english)

## 简体中文

LazyCatTerminal 是面向嵌入式固件开发和板级调试的便携式 Windows 终端。它通过多标签工作区管理开发机、板卡和远程主机的会话，方便查看固件日志和发送调试命令。桌面应用使用 Windows Forms，终端界面使用 WebView2 和 xterm.js。

### 支持的连接

- **本地 Shell**　Windows PowerShell、PowerShell 7 和已安装的 WSL 发行版。
- **串口**　通过 COM 口收发数据，可配置波特率、流控和编码。
- **J-Link RTT**　附加到已有 RTT 会话，或通过 SEGGER J-Link Commander 启动探针连接。
- **SSH**　使用密码或私钥认证打开交互式远程 Shell。

常用连接可以保存到会话管理器。工作区支持快捷命令、自动记录会话日志和关键字高亮。

### 构建与运行

运行环境为 Windows 11 x64、.NET Framework 4.8 或更新版本，以及 Microsoft Edge WebView2 Evergreen Runtime。在仓库根目录依次执行以下命令构建并启动应用。

```powershell
.\build.ps1
.\LazyCatTerminal.exe
```

构建产物是单文件 `LazyCatTerminal.exe`。首次启动时，程序会把内置的界面、DLL 和运行配置展开到当前用户的本地缓存。

启动后点击「新建连接」，或从「会话管理器」打开已保存的连接。连接参数和操作步骤见[使用说明](./使用说明.md)。

## English

LazyCatTerminal is a portable Windows terminal for embedded firmware development and board-level debugging. It organizes sessions for development machines, boards, and remote hosts in a tabbed workspace for reading firmware logs and sending debug commands. The desktop app uses Windows Forms, and the terminal interface uses WebView2 and xterm.js.

### Connection types

- **Local shells** — Windows PowerShell, PowerShell 7, and installed WSL distributions.
- **Serial** — Send and receive data over COM ports with configurable baud rate, flow control, and encoding.
- **J-Link RTT** — Attach to an existing RTT session or start a probe connection with SEGGER J-Link Commander.
- **SSH** — Open an interactive remote shell with password or private-key authentication.

Save frequently used connections in Session Manager. The workspace supports command shortcuts, automatic session logging, and keyword highlighting.

### Build and run

The app requires Windows 11 x64, .NET Framework 4.8 or later, and Microsoft Edge WebView2 Evergreen Runtime. Run these commands from the repository root to build and launch the app.

```powershell
.\build.ps1
.\LazyCatTerminal.exe
```

The build produces a single `LazyCatTerminal.exe` for distribution. On first launch, it extracts the bundled interface, DLLs, and runtime configuration into a per-user cache.

Click **New connection** to get started, or open a saved connection from **Session Manager**. For connection settings and step-by-step instructions, see the [Chinese user guide](./使用说明.md).
