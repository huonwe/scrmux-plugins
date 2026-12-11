# scrmux-plugins

[scrmux](https://github.com/huonwe/scrmux) 的官方与社区插件仓库。本仓库托管所有可动态安装的前端能力扩展，并通过自动化构建生成供客户端插件商店拉取的 `registry.json` 索引。

---

## 目录结构

```text
scrmux-plugins/
├── plugins/                  # 所有插件源码目录（每个插件一个独立子目录）
│   └── <plugin-name>/
│       ├── manifest.json     # 插件元数据、环境匹配条件与权限声明
│       └── index.js          # 插件入口源码（ESM）
├── scripts/
│   └── build-store.mjs       # 打包所有插件并生成 dist/registry.json
├── types/
│   └── sdk.d.ts              # @scrmux/sdk 类型声明（供 checkJs 类型校验）
└── package.json
```

---

## 快速开始：编写一个最小化插件

下面以创建一个名为 `hello-toast` 的插件为例，它在顶部控制栏添加一个按钮，点击后在画面上弹出提示。

### 1. 创建插件目录

在 `plugins/` 下新建目录 `plugins/hello-toast/`，并创建 `manifest.json` 和 `index.js`。

### 2. 编写 `plugins/hello-toast/manifest.json`

```json
{
  "id": "yourname.hello-toast",
  "name": "Hello Toast",
  "version": "1.0.0",
  "description": "在顶部控制栏添加一个示例按钮并显示通知提示。",
  "author": "yourname",
  "category": "utilities",
  "tags": ["example", "toast"],
  "iconPath": "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z",
  "entry": "./index.js",
  "match": {
    "platforms": [],
    "abilities": [],
    "protocols": []
  },
  "permissions": ["ui:toolbar"]
}
```

> **注意**：`id` 必须全局唯一，且**禁止使用 `scrmux.builtin.*` 前缀**（该命名空间保留给主站内置基础插件）。

### 3. 编写 `plugins/hello-toast/index.js`

```javascript
import { definePlugin, PERMISSIONS } from '@scrmux/sdk';

export default definePlugin({
    id: 'yourname.hello-toast',
    name: 'Hello Toast',
    version: '1.0.0',
    permissions: [PERMISSIONS.UI_TOOLBAR],

    setup(ctx) {
        // 在顶部控制栏添加按钮（插件卸载或禁用时会自动移除该 DOM）
        ctx.ui.addButton({
            id: 'hello-toast-btn',
            title: 'Say Hello',
            iconPath: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
            onClick() {
                const res = ctx.screen.getVideoResolution();
                const info = res ? `${res.width}x${res.height}` : 'unknown';
                ctx.ui.toast(`Hello scrmux! Current resolution: ${info}`, 2000);
            },
        });

        // 如需监听全局事件，传入 ctx.signal 可在插件卸载时自动解绑
        window.addEventListener(
            'keydown',
            (e) => {
                if (e.altKey && e.key.toLowerCase() === 'h') {
                    ctx.ui.toast('Triggered via Alt + H');
                }
            },
            { signal: ctx.signal }
        );

        // 如需释放自定义定时器或状态，可注册清理钩子
        ctx.onCleanup(() => {
            console.log(`[${ctx.pluginId}] cleaned up`);
        });
    },
});
```

---

## 本地构建与热调试

### 1. 安装依赖与本地预览

```bash
npm install
npm run typecheck   # 运行 JSDoc / TypeScript 类型检查
npm run build       # 打包插件至 dist/ 并生成 registry.json
npm run preview     # 启动本地静态服务器（默认 http://localhost:4173）
```

### 2. 在 scrmux 客户端中实时加载

1. 打开 `scrmux` 远程控制页面并连接设备。
2. 点击顶部工具栏的 **插件商店 (Plugin Store)** 图标，切换到 **本地调试 (Developer)** 标签页。
3. 输入本地构建产物地址并点击 **加载并挂载**：
   ```text
   http://localhost:4173/plugins/hello-toast/index.js
   ```
4. 审查权限并确认后，插件会立即热挂载到当前会话；修改代码并重新 `npm run build` 后，可在 **已安装管理** 中点击 **热重载** 验证。

---

## Manifest 规范与环境匹配 (`match`)

`manifest.json` 中的 `match` 字段用于声明插件适用的远端设备环境。留空数组或不填表示不限制该维度：

```json
"match": {
  "platforms": ["android"],
  "abilities": ["can_input", "can_uhid"],
  "protocols": ["scrcpy"],
  "requiredPermissionMask": 2
}
```

| 字段 | 可选值 | 说明 |
| :--- | :--- | :--- |
| `platforms` | `"android"`, `"linux"`, `"windows"`, `"macos"` | 支持的目标设备操作系统 |
| `abilities` | `"can_input"`, `"can_uhid"`, `"can_clipboard"`, `"can_audio"`, `"can_video"` | 远端驱动具备的能力位 |
| `protocols` | `"scrcpy"`, `"sunshine"`, `"gamestream"`, `"vnc"` | 支持的底层串流协议 |
| `requiredPermissionMask` | 数字位掩码（如 `2` 表示控制权限） | 会话所需的最小访问权限掩码 |

---

## 权限列表 (`permissions`)

所有涉及控制、网络发包、界面挂载和本地存储的 API 均受沙箱校验，调用前必须在 `manifest.json` 与 `definePlugin` 中声明对应权限：

| 权限常量 (`PERMISSIONS.*`) | 字符串值 | 用途说明 |
| :--- | :--- | :--- |
| `INPUT_MOUSE` | `'input:mouse'` | 发送鼠标移动、点击、滚轮及请求指针锁定 |
| `INPUT_KEYBOARD` | `'input:keyboard'` | 发送键盘按键与旋转指令 |
| `INPUT_TOUCH` | `'input:touch'` | 发送单点/多点触控与滚动事件 |
| `INPUT_GAMEPAD` | `'input:gamepad'` | 发送虚拟手柄与 UHID 外设输入 |
| `CLIPBOARD_READ` | `'clipboard:read'` | 读取远端剪贴板 |
| `CLIPBOARD_WRITE` | `'clipboard:write'` | 写入远端剪贴板 |
| `NET_CUSTOM` | `'net:custom'` | 收发自定义扩展数据包（Opcode `0x80`–`0xFE`） |
| `NET_RAW` | `'net:raw'` | 直接发送原始二进制数据包 |
| `SCREEN_READ` | `'screen:read'` | 访问超分画布 (`getSrCanvas`) 与视频流 Worker |
| `UI_TOOLBAR` | `'ui:toolbar'` | 调用 `ctx.ui.addButton()` / `ctx.ui.addSeparator()` |
| `UI_OVERLAY` | `'ui:overlay'` | 调用 `ctx.ui.createOverlay()` 创建屏幕悬浮层 |
| `STORAGE` | `'storage'` | 使用隔离的 `ctx.storage` 读写本地配置 |

---

## SDK 核心上下文 (`ctx`) 速查

`setup(ctx)` 接收的上下文对象提供以下命名空间：

* **`ctx.ui`**：`toast(msg, duration)`、`addButton(opts)`、`addSeparator()`、`createOverlay(className)`、`injectStyle(cssText)`。所有通过 `ctx.ui` 创建的 DOM 节点与样式表均由宿主追踪，插件禁用或卸载时自动销毁。
* **`ctx.net`**：`sendMouse(...)`、`sendKeyboard(...)`、`sendTouch(...)`、`sendScroll(...)`、`sendRotate()`、`sendGamepad(...)`、`sendUHID(...)`、`getClipboard()`、`setClipboard(text, paste)`、`sendCustom(opcode, payload)`、`onCustomPacket(opcode, cb)`、`getCapabilities()`、`getProtocol()`、`getSessionId()`。
* **`ctx.screen`**：`getRemoteCanvas()`、`getContainer()`、`normalizeCoords(clientX, clientY)`、`getVideoResolution()`、`requestFullscreen()`、`requestPointerLock()`、`exitPointerLock()`、`isPointerLocked()`。
* **`ctx.input`**：`registerMode(modeId, { onActivate, onDeactivate }, slotName = 'pointer')`、`getActiveMode(slotName)`、`onSlotChange(slotName, listener)`。用于与触控/鼠标等输入模式进行互斥仲裁（例如开启触控板或虚拟手柄模式时自动挂起默认手势）。
* **`ctx.storage`**：`get(key, defaultValue)`、`set(key, value)`、`remove(key)`（按 `pluginId` 自动隔离存储键名）。
* **`ctx.services`**：`register(name, handler)`、`invoke(name, ...args)`、`has(name)`、`emit(event, payload)`、`on(event, listener)`（跨插件服务与事件总线）。
* **`ctx.i18n`**：`t(key, paramsOrFallback, fallback)`（访问宿主多语言翻译，支持传入默认回退文本）。

---

## 开发约束

1. **禁止使用相对路径导入主站模块**：插件会被独立打包，除 `@scrmux/sdk` 外不得导入主站内部路径（如 `../screen.js`、`../connection.js`）。
2. **确保热插拔无残留**：所有事件监听请绑定 `{ signal: ctx.signal }`，所有自定义 DOM 或定时器请通过 `ctx.onCleanup()` 释放，确保用户在商店开关插件时不会产生内存泄漏或事件冲突。
3. **提交 Pull Request 前自检**：确保 `npm run typecheck && npm run build` 无任何报错；合并至主分支后，GitHub Actions 会自动构建并更新线上商店索引。