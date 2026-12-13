# Theme Plugin CSS Authoring Guide

`scrmux` theme plugins follow an **external CSS stylesheet + scoped class names + CSS variables (Design Tokens)** architecture. Themes inject stylesheets via `ctx.ui.injectStyle(styles)` and use the `status-overlay` and `toolbar-theme` mutually exclusive slots (`exclusiveSlots`) to customize both the full-screen connection status screen and the floating control bar without modifying host DOM internals.

---

## 1. CSS Naming Conventions & DOM Structure Contract

To prevent style collisions across themes, all built-in components and community themes follow a unified naming convention:

* **Host toolbar structural classes**: `.scrmux-tb-<element>`
* **Theme-scoped classes**: `.scrmux-theme-<theme-name>-<part>` (e.g., `.scrmux-theme-pinkribbon-toolbar`)
* **Boolean state classes**: `.is-<state>` (e.g., `.is-hidden`, `.is-active`, `.is-dragging`, `.is-animating`)
* **Enumerated state attributes**: `data-<key>="<value>"` (e.g., `data-orientation="vertical"`, `data-state="loading"`)
* **Public CSS variables**: `--scrmux-tb-<property>`

### Floating Toolbar DOM Structure

The host `ToolbarManager` renders the floating toolbar using the structure below. When buttons refresh or fold groups expand, `render()` only updates nodes inside `.scrmux-tb-items`, preserving decorative elements inserted by themes via `addChrome()`:

```html
<div class="controls-container scrmux-theme-<name>-toolbar" data-anchor="right" data-orientation="vertical">
  <!-- Decorative nodes with slot="backdrop" mount here (position: absolute; inset: 0; z-index: 0) -->
  <!-- Decorative nodes with slot="before" mount here -->

  <div class="scrmux-tb-items">
    <button class="scrmux-tb-btn" data-toolbar-token="...">
      <svg>...</svg>
    </button>
    <div class="scrmux-tb-sep" data-toolbar-token="sep:system"></div>
    <button class="scrmux-tb-btn scrmux-tb-fold-btn is-active" aria-expanded="true">...</button>
    <button class="scrmux-tb-btn scrmux-tb-fold-item is-animating">...</button>
    <div class="scrmux-tb-sep scrmux-tb-fold-end is-animating"></div>
  </div>

  <!-- Decorative nodes with slot="after" mount here -->
</div>

```

---

## 2. Floating Toolbar CSS Variables (Design Tokens) Reference

Theme plugins can configure toolbar tokens dynamically via `ctx.ui.toolbar.setVars(...)` or override them directly inside a scoped `.controls-container.scrmux-theme-<name>-toolbar` CSS rule:

| CSS Variable | Default Value | Description |
| --- | --- | --- |
| `--scrmux-tb-bg` | `rgba(24, 24, 28, 0.84)` | Overall toolbar background (supports solid colors or gradients) |
| `--scrmux-tb-backdrop` | `blur(12px)` | Backdrop blur filter (`backdrop-filter`) |
| `--scrmux-tb-border` | `1px solid rgba(255, 255, 255, 0.14)` | Outer container border |
| `--scrmux-tb-radius` | `14px` | Outer border radius (button radius scales by `calc(var(--scrmux-tb-radius) * 0.65)` by default) |
| `--scrmux-tb-shadow` | `0 8px 28px rgba(0, 0, 0, 0.36)` | Outer box shadow (supports layered shadows for sticker-style outlines) |
| `--scrmux-tb-padding` | `6px` | Inner padding of the toolbar container |
| `--scrmux-tb-gap` | `6px` | Spacing between toolbar buttons and separators |
| `--scrmux-tb-width` | `auto` | Toolbar width (keeping `auto` allows automatic sizing as buttons change) |
| `--scrmux-tb-height` | `auto` | Toolbar height (keeping `auto` supports vertical/horizontal orientation switching) |
| `--scrmux-tb-btn-size` | `36px` | Width and height of each toolbar button |
| `--scrmux-tb-icon-size` | `18px` | Width and height of SVG or image icons inside buttons |
| `--scrmux-tb-btn-bg` | `transparent` | Default button background |
| `--scrmux-tb-btn-border` | `1px solid transparent` | Default button border |
| `--scrmux-tb-btn-color` | `rgba(255, 255, 255, 0.88)` | Default button icon color (`currentColor`) |
| `--scrmux-tb-btn-hover-bg` | `rgba(255, 255, 255, 0.12)` | Button hover background |
| `--scrmux-tb-btn-active-bg` | `#3b82f6` | Active button (`.is-active`) background |
| `--scrmux-tb-btn-active-color` | `#ffffff` | Active button icon color |
| `--scrmux-tb-sep-color` | `rgba(255, 255, 255, 0.16)` | Separator line color |
| `--scrmux-tb-fold-accent` | Inherits active border or text color | Accent color applied to expanded fold buttons and fold-end indicators |

---

## 3. Core Authoring Rules & Common Pitfalls

### Rule 1: Do Not Override `transform` or Positioning on `.controls-container`

The host positions the floating toolbar using inline `transform: translate3d(x, y, 0)` during drag and edge-snapping gestures.

* **Avoid**: Setting `transform`, `right`, `bottom`, or overriding `position: fixed` on `.controls-container`.
* **Recommended**: Apply hover scaling, breathing animations, or offset effects to inner `.scrmux-tb-btn` elements, pseudo-elements (`::before`), or decorative nodes added via `addChrome()`.

### Rule 2: Support Both Vertical and Horizontal Orientations

Users can drag and snap the floating toolbar to any of the four viewport edges (left, right, top, or bottom), and the host automatically updates `data-orientation` (`vertical` on left/right edges, `horizontal` on top/bottom edges). Account for orientation changes in your stylesheet:

* **Gradient direction**: Use `180deg` for vertical orientation and `90deg` for horizontal orientation.
* **Custom separators**: Use percentage width with `height: 0` and `border-top` when vertical; use percentage height with `width: 0` and `border-left` when horizontal.
* **Chrome element spacing**: Use `margin-bottom` on `slot="before"` badges when vertical, and `margin-right` when horizontal.

```css
/* Vertical orientation (default) */
.controls-container.scrmux-theme-demo-toolbar[data-orientation='vertical'] .scrmux-tb-sep {
    width: 65%;
    height: 0;
    border-top: 1.5px dashed var(--scrmux-tb-sep-color);
    margin: 3px 0;
}

/* Horizontal orientation (snapped to top or bottom edge) */
.controls-container.scrmux-theme-demo-toolbar[data-orientation='horizontal'] .scrmux-tb-sep {
    width: 0;
    height: 65%;
    border-left: 1.5px dashed var(--scrmux-tb-sep-color);
    margin: 0 3px;
}

```

### Rule 3: Enforce Strict Selector Scoping

Scope all CSS rules under your theme-specific classes (such as `.scrmux-theme-demo-overlay` and `.controls-container.scrmux-theme-demo-toolbar`). Avoid unscoped selectors like `.scrmux-tb-btn { ... }` so styles revert cleanly when the theme is disabled or switched.

### Rule 4: Respect UI Stacking Order (`z-index`)

Host UI layers occupy fixed `z-index` ranges—keep theme overlays and decorations within their designated tiers:

* `0 – 20`: Video canvases (`#canvas-2d`, `#canvas-sr`) and plugin HUD overlays
* `45`: Full-screen connection status overlay (`.scrmux-theme-<name>-overlay`)
* `500`: Floating toolbar (`.controls-container`), keeping controls accessible over loading and disconnected screens
* `2000+`: Configuration modals (such as Toolbar Layout) and global toast notifications

### Rule 5: Hide Status Overlays by Default and Reset Inline Styles

`ctx.ui.createOverlay()` assigns default inline positioning styles on creation. Clear `layer.style.cssText = ''` and attach `.is-hidden` initially, removing `.is-hidden` only when the slot is active and the session state is `loading`, `no-signal`, or `idle`. This prevents blocking an active video feed if a user installs the theme mid-stream.

### Rule 6: Use Complete Data URIs for SVG Backgrounds in External `.css` Files

Once styles are extracted into `style.css`, JavaScript template literal interpolation (`${VAR}`) is unavailable. Encode inline SVG backgrounds as complete `data:image/svg+xml,...` URLs:

```css
.scrmux-theme-demo-trim {
    background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%3E...%3C%2Fsvg%3E");
    background-repeat: repeat-x;
}

```

---

## 4. Complete Theme Template

### Directory Structure

```text
plugins/my-theme/
├── manifest.json
├── style.css
└── index.js

```

### `manifest.json`

```json
{
  "id": "yourname.theme.mint",
  "name": "Mint Breeze Theme",
  "version": "1.0.0",
  "description": "Fresh mint theme for status overlays and floating toolbar.",
  "author": "yourname",
  "category": "theme",
  "scope": "global",
  "exclusiveSlots": ["status-overlay", "toolbar-theme"],
  "entry": "./index.js",
  "permissions": ["ui:overlay", "ui:toolbar"]
}

```

### `style.css`

```css
/* 1. Full-screen status overlay */
.scrmux-theme-mint-overlay {
    position: absolute;
    inset: 0;
    z-index: 45;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: radial-gradient(circle at 50% 45%, #132a26 0%, #0b1715 100%);
    color: #e6fffb;
    user-select: none;
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transition: opacity 0.25s ease, visibility 0.25s ease;
}

.scrmux-theme-mint-overlay.is-hidden {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
}

.scrmux-theme-mint-overlay[data-state="no-signal"] .scrmux-theme-mint-title {
    color: #ff8598;
}

/* 2. Floating toolbar appearance */
.controls-container.scrmux-theme-mint-toolbar {
    --scrmux-tb-bg: rgba(16, 36, 33, 0.88);
    --scrmux-tb-backdrop: blur(12px);
    --scrmux-tb-border: 1.5px solid rgba(94, 234, 212, 0.35);
    --scrmux-tb-radius: 18px;
    --scrmux-tb-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
    --scrmux-tb-btn-size: 36px;
    --scrmux-tb-icon-size: 18px;
    --scrmux-tb-btn-bg: rgba(94, 234, 212, 0.08);
    --scrmux-tb-btn-color: #ccfbf1;
    --scrmux-tb-btn-hover-bg: rgba(94, 234, 212, 0.2);
    --scrmux-tb-btn-active-bg: #2dd4bf;
    --scrmux-tb-btn-active-color: #08201d;
    --scrmux-tb-sep-color: rgba(94, 234, 212, 0.28);
}

.controls-container.scrmux-theme-mint-toolbar .scrmux-tb-btn {
    border-radius: 12px;
}

.controls-container.scrmux-theme-mint-toolbar .scrmux-tb-btn:hover {
    transform: translateY(-1px);
}

```

### `index.js`

```javascript
import { definePlugin, PERMISSIONS } from '@scrmux/sdk';
import styles from './style.css';

export default definePlugin({
    id: 'yourname.theme.mint',
    name: 'Mint Breeze Theme',
    version: '1.0.0',
    scope: 'global',
    exclusiveSlots: ['status-overlay', 'toolbar-theme'],
    permissions: [PERMISSIONS.UI_OVERLAY, PERMISSIONS.UI_TOOLBAR],

    setup(ctx) {
        ctx.ui.injectStyle(styles);

        // 1. Register full-screen status overlay
        const layer = ctx.ui.createOverlay('scrmux-theme-mint-overlay is-hidden');
        layer.style.cssText = '';

        const titleEl = document.createElement('div');
        titleEl.className = 'scrmux-theme-mint-title';
        layer.appendChild(titleEl);

        let overlayActive = false;

        function renderSnapshot(snapshot) {
            const state = snapshot?.state || 'idle';
            layer.dataset.state = state;

            if (!overlayActive || state === 'idle' || state === 'streaming') {
                layer.classList.add('is-hidden');
                return;
            }

            layer.classList.remove('is-hidden');
            titleEl.textContent = state === 'loading' ? 'NOW LOADING...' : 'NO SIGNAL';
        }

        const overlayMode = ctx.input.registerMode(
            'mint-overlay',
            {
                onActivate() {
                    overlayActive = true;
                    renderSnapshot(ctx.session.getState());
                },
                onDeactivate() {
                    overlayActive = false;
                    layer.classList.add('is-hidden');
                },
            },
            'status-overlay'
        );

        // 2. Register floating toolbar theme
        const toolbarMode = ctx.input.registerMode(
            'mint-toolbar',
            {
                onActivate() {
                    ctx.ui.toolbar.addClass('scrmux-theme-mint-toolbar');
                },
                onDeactivate() {
                    ctx.ui.toolbar.removeClass('scrmux-theme-mint-toolbar');
                },
            },
            'toolbar-theme'
        );

        overlayMode.activate();
        toolbarMode.activate();

        ctx.session.onStateChange((snapshot) => renderSnapshot(snapshot), {
            immediate: true,
        });
    },
});

```