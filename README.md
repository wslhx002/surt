# Surt AI

Surt AI 是一个基于 Expo React Native 的原生手机 AI 聊天应用。用户打开应用后输入自己的 API Key，即可直接调用 OpenAI 兼容的 Chat Completions 接口，无需注册账号或搭建服务器。

## 功能

- Android、iOS 共用一套 TypeScript 代码。
- 深色 / 浅色主题可随时切换，并记住上次偏好。
- 内置 OpenAI、DeepSeek、Moonshot AI 快速预设，也可接入任意 OpenAI 兼容服务。
- 支持渠道名称、Base URL、完整接口地址、自定义请求头与模型名称。
- 模型可一键从 `/models` 接口获取，也可手动填写。
- API Key 支持粘贴、显示 / 隐藏，使用系统安全存储保存，可修改或清除。
- 聊天消息支持 Markdown、代码块、停止生成和新对话。
- 处理无效密钥、限流、网络异常和不兼容响应。

## 运行

推荐使用符合 `package.json` 依赖要求的 Node.js 版本（Node.js 24.3+）。

```bash
npm install
npm start
```

安装支持当前 Expo SDK 的 Expo Go，确保手机和电脑处于同一网络，然后扫描终端中的二维码。也可以运行：

```bash
npm run android
npm run ios
```

`npm run ios` 的原生构建需要 macOS；使用 Expo Go 或 EAS 云构建则不需要本地 Xcode。

## 配置 AI

首次打开应用会进入「添加渠道」页面，填写后点击「保存并开始对话」：

1. **基本信息**：渠道名称（可选）与兼容协议（目前支持 OpenAI Chat Completions）。
2. **连接**：`Base URL`（例如 `https://api.openai.com/v1`，也支持完整的 `/chat/completions` 地址）、`API Key`（可从剪贴板粘贴）、请求头（可选，格式为 `Key: Value`，每行一条）。
3. **模型**：点击「获取模型」请求 `/models` 拉取列表，或点击「手动添加」直接填写模型名。

页面右上角可切换深色 / 浅色主题。自定义服务必须兼容 OpenAI Chat Completions 请求与响应。调用产生的模型费用由对应服务商收取。

## 安全说明

- API Key 保存在设备的 iOS Keychain 或 Android 加密存储中，不会写入源码、日志或 Git。
- 请求从手机直接发送到用户配置的服务商，本项目没有中转服务器、统计上报或账号系统。
- 对话只保存在当前运行内存中，开始新对话或重启应用后不会恢复。
- 请勿分享包含真实密钥的截图、日志或配置文件。

## 检查与测试

测试使用模拟请求和模拟安全存储，不需要真实 API Key。

```bash
npm run typecheck
npm run lint
npm test
npm run export -- --platform android
npm run export -- --platform ios
```

## 构建安装包

使用 EAS 前需要登录 Expo 账号并初始化云端项目：

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

构建内部测试用 Android APK：

```bash
npx eas-cli@latest build --platform android --profile preview
```

构建正式 Android 或 iOS 包：

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
```
