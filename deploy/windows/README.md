# Windows 一键安装包

此目录将服务包装和安装器定义纳入版本管理。最终安装包由 GitHub Actions 的 Windows runner 构建，内含 NestJS Agent、生产依赖、Node.js 24.22.3 Windows x64 运行时和 WinSW。目标电脑无需预装 Node.js 或 pnpm。

## 生成安装包

1. 将此仓库推送到 GitHub。当前本地仓库尚未配置 Git remote。
2. 在 GitHub 的 Actions 页面手动运行 **Build Windows installer**，或推送形如 `v0.0.2` 的 tag。
3. 工作流成功后，在该次运行的 Artifacts 中下载 `RS485EdgeAgent-Setup-x64`。

## 安装

在 Windows 10/11 x64 上运行 `RS485EdgeAgent-Setup-x64.exe` 并允许管理员权限。安装程序会复制运行时与 Agent 文件，注册并启动 `Rs485EdgeAgent` 服务。服务自动启动，异常退出后 10 秒重启。

默认网关为 `192.168.1.200:505`、Unit ID 为 1。若现场地址不同，安装前修改 `Rs485EdgeAgent.xml` 中的 `MB_TCP_HOST`、`MB_TCP_PORT` 等环境变量，然后重新构建安装包。

运行日志写入 `C:\ProgramData\RS485EdgeAgent\logs`。本地演示 HTTP 接口只绑定 `127.0.0.1:3000`，未加认证，不应改为公网或局域网监听。安装包目前未进行代码签名；Windows 可能显示发布者未知提示。
