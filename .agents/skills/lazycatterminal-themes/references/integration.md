# 项目实现与入版验证

以下文件路径相对于 `LazyCatTerminal` 项目根目录。工作区是 Windows 便携版，原生 WinForms 外壳加载同目录 `ui/` 中的 WebView2 和 xterm 界面。

## 接入「外观主题」

1. 先检查 `ui/themes.js`、`ui/index.html`、当前主题的样式与 workspace 配置。为新主题取稳定的键，注册显示名称、说明、布局、明暗和配色，让 `themeEditor()` 自动提供选项及缩略图。通过已有 `setTheme()` 和 `draft.theme` / `ws.theme` 完成预览、取消还原及保存。处理缺少新选项字段的旧配置，沿用现有默认值和未知键回退逻辑。
2. 用现有工作区控件实现最新确认稿。`setTheme()` 负责布局，`ui/app.js` 负责真实会话、活动标签、命令、宏和连接状态。布局改动时移动或重用 `#tabs`、`#tabTransport` 等实际节点，离开主题时放回原布局。新主题样式以 `body[data-theme="主题键"]` 或专属区块限定，保留现有终端实例、日志缓冲、活动标签和输入草稿。
3. 主题专属图标、画布和样式可以各自放入 `ui/`，通过 `ui/index.html` 加载。沿用本地资源与 CSP，确保便携包离线可用。需要可翻译的新名称、控件或提示时补 `ui/locale.js`。工作区左上角图标用 `#brandMark`，Windows 应用图标由独立的应用图标设置管理。
4. 把底纹放在实际 xterm 下方，在切换主题和新开会话两条路径设置透明背景。检查 WebView2 中 `.xterm-viewport` 和 `.xterm-scrollable-element` 的最终样式及底纹开关。00 高达的背景选项为 `workspace.gundamCircuit`，其他高达主题沿用 `workspace.mobileSuitPattern`，旧配置默认显示背景。

## 动效与会话

- 活动会话状态从 `ui/app.js` 的 `stateLine()` 和 `ui/themes.js` 的 `updateThemeInfo()` 进入。RX/TX 通过 `src/Sessions.cs`、`src/RttRestart.cs`、`src/Host.cs` 的 `linkTraffic` 取得真实字节数。新连接显示自己的计数。连接动效从实际连接成功开始，等待、断开和重连期间呈现对应阶段，断开时按该主题的设计清空粒子或完成收起。
- 回归检查快速断开再重连、切换活动标签和切走主题。确认收展从当前进度继续或反向，完成态灯光与实际动画终点一致。布局收展时在需要重新占位的节点适配终端行列。主题切换或页面隐藏时，按职责暂停或清理动画、画布、定时器与轮询。
- 检查 CSS 和脚本中 `prefers-reduced-motion` 对同一效果的组合结果。用实际画面确认应保留的粒子或光效仍可见，检查画布叠放、裁切、弹窗层级和粒子的落点。粒子层应透传鼠标操作。按“四周”覆盖的效果要观察四个方向，并考虑滚动区域和动态出现的按钮。

## 实际窗口回归

- 核对设置里的选中预览、取消回滚、保存和重启后恢复，以及切换回已有主题后的布局、标签、日志和命令操作。常规与紧凑窗口分别检查面板排布、关键效果是否完整、RX/TX 是否溢出，观察旋转和扩散过程中有无出现意外滚动条。
- 用既有和新开的 xterm 查看 PowerShell 目录、标准 ANSI 和显式 RGB 背景的文字与选区，检查实际渲染单元格颜色。主题有深色星空或纹理时，同时检查连接参数和 Command 的底色及文字，确保终端配色与界面配色各自可读。检查发送按钮等与共享 `themes.css` 叠加后的最终样式。
- 根据改动复用 `tests/Checks.cs` 中的 `GundamThemeCheck`、`MobileSuitThemeCheck` 和 `GundamAnsiContrastCheck`。它们覆盖真实 WebView2、保存与回滚、回环 RTT 收发计数、粒子与装甲状态及 ANSI 对比度。把关键画面列入断言，例如双方粒子越过各自太阳炉边缘、模块按序运动、日轮在窄窗口仍为完整圆。在包含 DLL、`ssh-lib/` 和 `ui/` 等资产的隔离副本中运行所需的 `build.ps1 -Test` 用例。若隔离环境的 PowerShell ConPTY 不可用，可用测试构建中的既有兼容后端校验 UI，正式构建走生产源码和常规脚本。按实测范围报告模拟、回环或物理连接。

## 按当轮要求交付

- 便携版 EXE 从同目录 `ui/` 加载界面。已有版本内调整主题时，核实应用目录的 UI 与实测文件一致，给出重开程序和切换主题的入口。
- 当轮要求更新版本时，更新 `src/ReleaseHistory.cs` 的 `Current` 和最新条目，保留上一版的明确版本号。同步 `ui/release-en.js`、`使用说明.md` 和相关断言。执行正式构建并读取目标 EXE 的产品版本与文件版本。若 EXE 被占用，先在隔离副本构建和核验，再按当轮授权处理替换和在用会话。
- 交付可直接使用的便携包时，EXE 与同目录 UI、DLL 和依赖一起提供。用实际截图或动图、主题入口和实测结果说明交付内容。

```powershell
.\build.ps1
(Get-Item -LiteralPath '.\LazyCatTerminal.exe').VersionInfo | Format-List ProductVersion,FileVersion
```

本轮有版本更新时，在交付说明中给出实际构建的 EXE 路径、产品版本和文件版本。
