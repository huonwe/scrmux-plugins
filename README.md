# scrmux-plugins

The official and community plugin repository for [scrmux](https://github.com/huonwe/scrmux). This repository hosts dynamically installable frontend capability extensions and automatically builds the `registry.json` index consumed by the client Plugin Store.

---

## Directory Structure

```text
scrmux-plugins/
├── packages/
│   └── sdk-types/
│       └── index.d.ts        # @scrmux/sdk type declarations for checkJs validation
├── plugins/                  # Plugin source directory (one subdirectory per plugin)
│   └── <plugin-name>/
│       ├── manifest.json     # Single source of truth for metadata, matching rules, permissions, toolbar buttons, and settings
│       └── index.js          # Plugin entry point (ESM)
├── scripts/
│   └── build-store.mjs       # Bundles all plugins and generates dist/registry.json
└── package.json
```

---

## Quick Start: Creating a Minimal Plugin

The example below walks through creating a `hello-toast` plugin that declares a button in the top control bar and displays a toast notification when clicked.

### 1. Create the Plugin Directory

Create a new folder at `plugins/hello-toast/` containing `manifest.json` and `index.js`.

### 2. Write `plugins/hello-toast/manifest.json`

`manifest.json` serves as the single source of truth for plugin metadata, permissions, and static toolbar button declarations:

```json
{
  "id": "yourname.hello-toast",
  "name": "Hello Toast",
  "version": "1.0.0",
  "description": "Adds a sample button to the top control bar and displays a toast notification.",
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
  "permissions": ["ui:toolbar"],
  "toolbarButtons": [
    {
      "id": "hello-toast-btn",
      "title": "Say Hello",
      "iconPath": "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"
    }
  ]
}
```

> **Note:** Your `id` must be globally unique and **must not use the `scrmux.builtin.*` prefix**, which is reserved for core built-in plugins in the main host application.

### 3. Write `plugins/hello-toast/index.js`

When packaged with `manifest.json`, `index.js` only needs to specify `id` and `setup(ctx)` inside `definePlugin({ ... })`, without duplicating other metadata or button icons:

```javascript
import { definePlugin } from '@scrmux/sdk';

export default definePlugin({
    id: 'yourname.hello-toast',

    setup(ctx) {
        // Hydrate the button declared in manifest.json (title and icon are inherited automatically)
        ctx.ui.addButton({
            id: 'hello-toast-btn',
            onClick() {
                const res = ctx.screen.getVideoResolution();
                const info = res ? `${res.width}x${res.height}` : 'unknown';
                ctx.ui.toast(`Hello scrmux! Current resolution: ${info}`, 2000);
            },
        });

        // Pass ctx.signal to global event listeners so they are automatically unbound on unmount
        window.addEventListener(
            'keydown',
            (e) => {
                if (e.altKey && e.key.toLowerCase() === 'h') {
                    ctx.ui.toast('Triggered via Alt + H');
                }
            },
            { signal: ctx.signal }
        );

        // Register a cleanup hook for custom timers, observers, or state
        ctx.onCleanup(() => {
            console.log(`[${ctx.pluginId}] cleaned up`);
        });
    },
});
```

> **Standalone Single-File `.js` Distribution:** If you load a standalone `.js` URL directly without an accompanying `manifest.json`, include `name`, `version`, `permissions`, and `toolbarButtons` alongside `id` inside `definePlugin({ ... })`. When `manifest.json` is present, its `permissions` array acts as the strict security boundary.

---

## Building a Global Status Overlay Theme

Plugins can customize the full-screen `NOW LOADING`, `STANDBY`, and `NO SIGNAL` screen overlays by combining three features:

- **`scope: "global"`**: Mounts immediately on app startup (before session handshake) and persists across session disconnects (`teardownSession`) so `NO SIGNAL` screens remain visible.
- **`exclusiveSlot: "status-overlay"`**: Ensures only one external theme plugin is active at a time in the Plugin Store; disabling or uninstalling all external themes automatically restores the host's built-in fallback overlay.
- **`icon` (Data URI or Image URL)**: Displays a full-color thumbnail icon in the Plugin Store instead of a monochrome `iconPath`.

### Example Theme `manifest.json`

```json
{
  "id": "yourname.custom-status-overlay",
  "name": "Custom Status Overlay",
  "version": "1.0.0",
  "description": "Custom NOW LOADING and NO SIGNAL screen overlay theme.",
  "author": "yourname",
  "category": "theme",
  "scope": "global",
  "exclusiveSlot": "status-overlay",
  "tags": ["overlay", "theme", "loading"],
  "icon": "data:image/svg+xml;utf8,<svg xmlns='[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)' viewBox='0 0 64 64'><rect width='64' height='64' rx='16' fill='%231e1b2e'/><circle cx='32' cy='32' r='14' fill='%23ff9ec7'/></svg>",
  "entry": "./index.js",
  "permissions": ["ui:overlay"]
}
```

### Example Theme `index.js`

```javascript
import { definePlugin } from '@scrmux/sdk';

export default definePlugin({
    id: 'yourname.custom-status-overlay',

    setup(ctx) {
        const layer = ctx.ui.createOverlay('custom-status-layer');
        // Always start hidden so installing mid-stream never blocks an active video feed
        layer.style.display = 'none';

        let slotActive = false;

        function renderSnapshot(snapshot) {
            if (!slotActive || snapshot?.state === 'streaming') {
                layer.style.display = 'none';
                return;
            }
            layer.style.display = 'flex';
            layer.textContent =
                snapshot.state === 'loading'
                    ? 'NOW LOADING...'
                    : snapshot.state === 'no-signal'
                      ? 'NO SIGNAL'
                      : 'STANDBY';
        }

        const mode = ctx.input.registerMode(
            'custom-theme',
            {
                onActivate() {
                    slotActive = true;
                    renderSnapshot(ctx.session.getState());
                },
                onDeactivate() {
                    slotActive = false;
                    layer.style.display = 'none';
                },
            },
            'status-overlay'
        );

        // Take over the status-overlay slot immediately
        mode.activate();

        ctx.session.onStateChange((snapshot) => renderSnapshot(snapshot), {
            immediate: true,
        });
    },
});
```

---

## Local Build & Hot Debugging

### 1. Install Dependencies & Start Local Preview

```bash
npm install
npm run typecheck   # Run JSDoc / TypeScript type checking
npm run build       # Bundle plugins into dist/ and generate registry.json
npm run preview     # Start local static server (defaults to http://localhost:4173)
```

### 2. Live-Load in the scrmux Client

1. Open a `scrmux` remote control session and connect to a device.
2. Click the **Plugin Store** icon in the top control bar and switch to the **Developer** tab.
3. Enter your local bundle URL and click **Load & Mount**:
   ```text
   http://localhost:4173/plugins/hello-toast/index.js
   ```
4. Review and confirm the requested permissions to mount the plugin immediately. After making code changes and re-running `npm run build`, click **Hot Reload** under the **Installed** tab to test updates without refreshing the session.

---

## Manifest Specification

### Core Fields

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Globally unique plugin identifier (must not start with `scrmux.builtin.`) |
| `name` | `string` | Yes | Human-readable display name shown in the Plugin Store |
| `version` | `string` | Yes | Semantic version string (e.g., `"1.0.0"`) |
| `entry` | `string` | Yes | Relative path to the ESM entry file (e.g., `"./index.js"`) |
| `description` | `string` | No | Short summary displayed on the store card |
| `author` | `string` | No | Author handle or organization name |
| `category` | `string` | No | Store category (e.g., `"utilities"`, `"input"`, `"theme"`) |
| `tags` | `string[]` | No | Searchable keywords for the Plugin Store |
| `icon` | `string` | No | Full-color store icon (`https://`, relative path, or `data:image/...` URI). Takes precedence over `iconPath` |
| `iconPath` | `string` | No | Monochrome 24×24 SVG `<path d="...">` string used when `icon` is omitted |
| `scope` | `'session' \| 'global'` | No | Defaults to `'session'` (mounts after capability handshake, unmounts on disconnect). Set to `'global'` for persistent boot-time plugins |
| `exclusiveSlot` | `string` | No | Mutual-exclusion group name (e.g., `"status-overlay"`). Enabling this plugin automatically disables other external plugins declaring the same `exclusiveSlot` |
| `match` | `object` | No | Target environment capability rules (ignored when `scope` is `'global'`) |
| `permissions` | `string[]` | No | Sandbox permissions enforced by the host runtime |
| `toolbarButtons` | `ToolbarButtonManifestItem[]` | No | Static declaration of toolbar buttons registered by the plugin (requires `'ui:toolbar'` in `permissions`) |
| `settings` | `PluginSettingSchema[]` | No | Declarative settings schema rendered in the Plugin Store gear modal (backed by `ctx.storage`) |

### Declarative Toolbar Buttons (`toolbarButtons`)

Control bar ordering, separators (`sep:*`), and collapsible groups (`fold:*`) are managed declaratively by the host `ToolbarManager` and the built-in **Toolbar Layout Organizer**. Declaring `toolbarButtons` in `manifest.json` allows the host to reserve the button's slot and display its icon/title in the layout editor even while the plugin is disabled or on standby for another device platform:

```json
"toolbarButtons": [
  {
    "id": "macro-toggle",
    "title": "Macro Bar",
    "titleKey": "macro_bar_title",
    "iconPath": "M17.5 3C15.57 3 ...",
    "toggle": true
  }
]
```

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Plugin-local button identifier; forms the global layout token `<pluginId>:<id>` |
| `title` | `string` | Yes | Default tooltip and layout editor label |
| `titleKey` | `string` | No | Optional `i18n` translation key (takes precedence over `title` when matched) |
| `iconPath` | `string` | No | Monochrome 24×24 SVG `<path d="...">` string (falls back to manifest `iconPath` if omitted) |
| `icon` | `string` | No | Full-color icon URL or `data:image/...` URI (takes precedence over `iconPath`) |
| `toggle` | `boolean` | No | Marks whether the button toggles an active state |

### Environment Matching (`match`)

The `match` object in `manifest.json` declares which remote environments a `session`-scoped plugin supports. Leave an array empty or omit the field to allow all values for that dimension:

```json
"match": {
  "platforms": ["android"],
  "abilities": ["can_input", "can_uhid"],
  "protocols": ["scrcpy"],
  "requiredPermissionMask": 2
}
```

| Field | Allowed Values | Description |
| :--- | :--- | :--- |
| `platforms` | `"android"`, `"linux"`, `"windows"`, `"macos"` | Target remote operating systems |
| `abilities` | `"can_shell"`, `"can_input"`, `"can_uhid"`, `"can_clipboard"`, `"can_audio"`, `"can_video"` | Required capabilities supported by the remote driver |
| `protocols` | `"scrcpy"`, `"sunshine"`, `"gamestream"`, `"vnc"` | Supported underlying streaming protocols |
| `requiredPermissionMask` | Numeric bitmask (e.g., `2` for `0b010` Input) | Minimum session permission mask required to mount (see bitmask breakdown below) |

#### Session Permission Bitmask (`requiredPermissionMask`)

`match.requiredPermissionMask` checks the user's granted session-level permission bits (distinct from the plugin sandbox `permissions` array):

| Bitmask (Binary) | Decimal (JSON) | Name | Granted Session Capabilities |
| :--- | :--- | :--- | :--- |
| `0b100` | `4` | **View** | Audio and video stream viewing access |
| `0b010` | `2` | **Input** | All types of input injection access (mouse, keyboard, touch, gamepad/UHID) |
| `0b001` | `1` | **Advanced** | Elevated API access such as interactive shell and bidirectional Android file transfer |

Combine bits with bitwise OR when multiple session capabilities are required (for example, `0b011` / `3` for **Input + Advanced**, or `0b111` / `7` for full session permissions). Because standard JSON does not support `0b` binary literals, always write the decimal integer in `manifest.json`.

---

## Permissions Reference (`permissions`)

All APIs involving input injection, network packets, screen pixel access, UI injection, and persistent storage are sandbox-guarded. Declare every required permission in `manifest.json`:

| SDK Constant (`PERMISSIONS.*`) | String Value | Description |
| :--- | :--- | :--- |
| `INPUT_MOUSE` | `'input:mouse'` | Access `#input-surface`, send mouse movement, clicks, wheel events, and request Pointer Lock |
| `INPUT_KEYBOARD` | `'input:keyboard'` | Send keystrokes and screen rotation commands |
| `INPUT_TOUCH` | `'input:touch'` | Access `#input-surface` and send single-touch, multi-touch, and scroll events |
| `INPUT_GAMEPAD` | `'input:gamepad'` | Send virtual gamepad and UHID peripheral inputs |
| `CLIPBOARD_READ` | `'clipboard:read'` | Read the remote device clipboard |
| `CLIPBOARD_WRITE` | `'clipboard:write'` | Write text to the remote device clipboard |
| `NET_CUSTOM` | `'net:custom'` | Send and receive custom plugin packets (Opcodes `0x80`–`0xFE`) |
| `NET_RAW` | `'net:raw'` | Send raw binary frames directly over the control channel |
| `SCREEN_READ` | `'screen:read'` | Access video canvases (`getRemoteCanvas`, `getSrCanvas`), SR stats, and the stream worker |
| `UI_TOOLBAR` | `'ui:toolbar'` | Register and bind control bar buttons via `ctx.ui.addButton()` |
| `UI_TOOLBAR_LAYOUT` | `'ui:toolbar-layout'` | Read and reorder control bar layout tokens (`getToolbarLayout`, `setToolbarLayout`, `resetToolbarLayout`) |
| `UI_OVERLAY` | `'ui:overlay'` | Call `ctx.ui.createOverlay()` to render HUD layers over the video stream |
| `STORAGE` | `'storage'` | Read and write isolated key-value pairs via `ctx.storage` |

---

## SDK Context (`ctx`) Quick Reference

The `ctx` object passed to `setup(ctx)` exposes the following namespaces:

- **`ctx.ui`**: `toast(msg, duration)`, `addButton(opts)` (requires `'ui:toolbar'`), `createOverlay(className)` (requires `'ui:overlay'`), `injectStyle(cssText)`, `onConfigure(callback)`, `getToolbarLayout()` / `setToolbarLayout(tokens)` / `resetToolbarLayout()` (requires `'ui:toolbar-layout'`). All DOM nodes, stylesheets, and custom configurator hooks registered through `ctx.ui` are tracked by the host and automatically removed when the plugin is disabled or uninstalled. *(Note: `ctx.ui.addSeparator()` is deprecated; separators and collapsible `fold:*` groups are managed via toolbar layout tokens.)*
- **`ctx.net`**: `sendMouse(...)`, `sendKeyboard(...)`, `sendTouch(...)`, `sendScroll(...)`, `sendRotate()`, `sendGamepad(...)`, `sendUHID(...)`, `getClipboard()`, `setClipboard(text, paste)`, `sendCustom(opcode, payload)`, `onCustomPacket(opcode, cb)`, `sendRaw(packet, ordered)`, `getCapabilities()`, `getProtocol()`, `getSessionId()`, `ping(timeoutMs)`, `getStats()`.
- **`ctx.screen`**: `getInputSurface()` (requires `'input:mouse'` or `'input:touch'`), `getRemoteCanvas()` (requires `'screen:read'`), `getSrCanvas()` (requires `'screen:read'`), `getContainer()`, `normalizeCoords(clientX, clientY)`, `getVideoResolution()`, `requestFullscreen()`, `requestPointerLock()`, `exitPointerLock()`, `isPointerLocked()`, `getSrStats()`, `setSrStatsEnabled(enabled)` (requires `'screen:read'`), `requestSrStats()` (requires `'screen:read'`).
- **`ctx.input`**: `registerMode(modeId, { onActivate, onDeactivate }, slotName = 'pointer')`, `getActiveMode(slotName)`, `onSlotChange(slotName, listener)`. Coordinates mutually exclusive modes across named slots such as `'pointer'`, `'gamepad'`, and `'status-overlay'`.
- **`ctx.session`**: `getState()`, `onStateChange(callback, { immediate: true })`, `getConfigValue(key)`, `getStreamWorker()` (requires `'screen:read'`). Tracks connection lifecycle transitions (`'idle' | 'loading' | 'streaming' | 'no-signal'`).
- **`ctx.storage`**: `get(key, defaultValue)`, `set(key, value)`, `remove(key)`, `getAll()`, `clear()`, `onChange(callback)` (requires `'storage'`). Backed by an isolated per-plugin storage bucket (`scrmux:plugin-data:<pluginId>`) that integrates with declarative `settings` schemas in `manifest.json` and emits live change events when updated via the Plugin Store gear menu.
- **`ctx.services`**: `register(name, handler)`, `invoke(name, ...args)`, `invokeStrict(name, ...args)`, `has(name)`, `emit(event, payload)`, `on(event, listener)` (inter-plugin service and event bus).
- **`ctx.i18n`**: `t(key, paramsOrFallback, fallback)` (access host translations with optional fallback strings).

---

## Development Guidelines

1. **Do not import host modules via relative paths:** Plugins are bundled independently. Aside from `@scrmux/sdk`, never import internal host paths such as `../screen.js` or `../connection.js`.
2. **Bind input listeners to `ctx.screen.getInputSurface()`:** Underlying `<canvas>` elements have `pointer-events: none` and require `'screen:read'`. Input plugins should attach pointer, mouse, touch, and wheel listeners to `ctx.screen.getInputSurface()`, which automatically tracks active video bounds across 2D and super-resolution modes.
3. **Ensure zero-leak hot-swapping:** Always pass `{ signal: ctx.signal }` to DOM event listeners and register custom cleanup logic via `ctx.onCleanup()` so toggling or uninstalling a plugin leaves no lingering listeners, timers, or DOM nodes.
4. **Default overlays to hidden:** Overlay layers created via `ctx.ui.createOverlay()` should start hidden (`display: none` or `visibility: hidden`) and only become visible when their mode is active and the session is not in `'streaming'` state, preventing mid-session installs from obstructing the video stream.
5. **Verify before opening a Pull Request:** Ensure `npm run typecheck && npm run build` completes with zero errors. Once merged into the default branch, GitHub Actions automatically builds and publishes the updated store registry.
