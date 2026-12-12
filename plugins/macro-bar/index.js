import { definePlugin, INPUT_ACTION, PERMISSIONS } from '@scrmux/sdk';
import styles from './style.css';

const MACRO_BAR_ICON_PATH =
    'M17.5 3C15.57 3 14 4.57 14 6.5V8h-4V6.5C10 4.57 8.43 3 6.5 3S3 4.57 3 6.5 4.57 10 6.5 10H8v4H6.5C4.57 14 3 15.57 3 17.5S4.57 21 6.5 21s3.5-1.57 3.5-3.5V16h4v1.5c0 1.93 1.57 3.5 3.5 3.5s3.5-1.57 3.5-3.5-1.57-3.5-3.5-3.5H16v-4h1.5c1.93 0 3.5-1.57 3.5-3.5S19.43 3 17.5 3zM10 14v-4h4v4h-4zm-3.5 5c-.83 0-1.5-.67-1.5-1.5S5.67 16 6.5 16H8v1.5c0 .83-.67 1.5-1.5 1.5zm0-11C5.67 8 5 7.33 5 6.5S5.67 5 6.5 5 8 5.67 8 6.5V8H6.5zm11 8c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5-1.5-.67-1.5-1.5V16h1.5zm0-8H16V6.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5S18.33 8 17.5 8z';

// 与 scrmux 后端对齐的 Android KeyCode 与 AMETA 掩码
const KEY = {
    Ctrl:  { code: 113, meta: 0x1000 | 0x2000 },
    Shift: { code: 59,  meta: 0x01 | 0x40 },
    Alt:   { code: 57,  meta: 0x02 | 0x10 },
    Meta:  { code: 117, meta: 0x10000 | 0x20000 },
    Esc:   { code: 111, meta: 0 },
    Tab:   { code: 61,  meta: 0 },
    Del:   { code: 112, meta: 0 },
    F5:    { code: 135, meta: 0 },
    C:     { code: 31,  meta: 0 },
    V:     { code: 50,  meta: 0 },
    Z:     { code: 54,  meta: 0 },
    A:     { code: 29,  meta: 0 },
    D:     { code: 32,  meta: 0 },
    Back:  { code: 4,   meta: 0 },
    Home:  { code: 3,   meta: 0 },
    Tasks: { code: 187, meta: 0 },
};

const DEFAULT_DESKTOP_MACROS = [
    { id: 'esc', label: 'Esc', keys: ['Esc'] },
    { id: 'copy', label: 'Ctrl+C', keys: ['Ctrl', 'C'] },
    { id: 'paste', label: 'Ctrl+V', keys: ['Ctrl', 'V'] },
    { id: 'undo', label: 'Ctrl+Z', keys: ['Ctrl', 'Z'] },
    { id: 'alt-tab', label: 'Alt+Tab', keys: ['Alt', 'Tab'] },
    { id: 'show-desk', label: 'Win+D', keys: ['Meta', 'D'] },
    { id: 'refresh', label: 'F5', keys: ['F5'] },
];

const DEFAULT_ANDROID_MACROS = [
    { id: 'back', label: 'Back', keys: ['Back'] },
    { id: 'home', label: 'Home', keys: ['Home'] },
    { id: 'tasks', label: 'Overview', keys: ['Tasks'] },
    { id: 'esc', label: 'Esc', keys: ['Esc'] },
    { id: 'copy', label: 'Ctrl+C', keys: ['Ctrl', 'C'] },
    { id: 'paste', label: 'Ctrl+V', keys: ['Ctrl', 'V'] },
];

export default definePlugin({
    id: 'community.macro-bar',
    name: 'On-Screen Macro Bar',
    version: '1.1.0',
    description: 'Floating customizable shortcut & key-combo bar for touchscreens and quick desktop actions.',
    author: 'scrmux-community',
    iconPath: MACRO_BAR_ICON_PATH,
    match: {
        abilities: ['can_input'],
        platforms: ['linux', 'windows', 'android'],
        requiredPermissionMask: 0b010,
    },
    permissions: [
        PERMISSIONS.INPUT_KEYBOARD,
        PERMISSIONS.UI_TOOLBAR,
        PERMISSIONS.UI_OVERLAY,
        PERMISSIONS.STORAGE,
    ],
    toolbarButtons: [
        {
            id: 'communityMacroBarToggleBtn',
            title: 'Macro Bar',
            iconPath: MACRO_BAR_ICON_PATH,
            toggle: true,
        },
    ],
    settings: [
        {
            key: 'defaultVisible',
            label: 'Show by Default on Connect',
            description: 'Automatically expand the floating macro bar when a remote session starts.',
            type: 'boolean',
            default: false,
        },
        {
            key: 'dockPosition',
            label: 'Dock Position',
            description: 'Choose where the floating macro bar is anchored on the screen.',
            type: 'select',
            default: 'bottom',
            options: [
                { label: 'Bottom Center', value: 'bottom' },
                { label: 'Top Center', value: 'top' },
            ],
        },
        {
            key: 'pressDurationMs',
            label: 'Key Press Duration (ms)',
            description: 'Hold duration between key-down and key-up events. Increase if some apps or games miss fast combos.',
            type: 'number',
            default: 25,
            min: 10,
            max: 500,
            step: 5,
        },
        {
            key: 'showRemoveButtons',
            label: 'Show Remove Badges (×)',
            description: 'Disable to prevent accidentally deleting configured shortcuts on touchscreens.',
            type: 'boolean',
            default: true,
        },
    ],

    setup(ctx) {
        const isAndroid = Boolean(ctx.net.getCapabilities()?.isAndroid());
        const storageKey = isAndroid ? 'macros:android' : 'macros:desktop';
        const fallbackMacros = isAndroid ? DEFAULT_ANDROID_MACROS : DEFAULT_DESKTOP_MACROS;

        // 读取独立存储空间中的用户宏列表与配置项
        const savedMacros = ctx.storage.get(storageKey, null);
        let macros = Array.isArray(savedMacros) ? savedMacros : [...fallbackMacros];
        let pressDurationMs = Math.max(5, Number(ctx.storage.get('pressDurationMs', 25)) || 25);
        let showRemoveButtons = Boolean(ctx.storage.get('showRemoveButtons', true));
        let dockPosition = ctx.storage.get('dockPosition', 'bottom') === 'top' ? 'top' : 'bottom';

        const savedVisible = ctx.storage.get('visible', null);
        const defaultVisible = Boolean(ctx.storage.get('defaultVisible', false));
        let barVisible = savedVisible !== null ? Boolean(savedVisible) : defaultVisible;

        const activeTimers = new Set();

        ctx.ui.injectStyle(styles);
        const layer = ctx.ui.createOverlay('macro-bar-layer');

        const dock = document.createElement('div');
        dock.className = 'scrmux-macro-dock';
        dock.hidden = !barVisible;

        const dialog = document.createElement('div');
        dialog.className = 'scrmux-macro-dialog';
        dialog.hidden = true;
        dialog.innerHTML = `
            <input type="text" data-label placeholder="Label (e.g. Save)" maxlength="14" />
            <select data-mod>
                <option value="">No Modifier</option>
                <option value="Ctrl">Ctrl +</option>
                <option value="Alt">Alt +</option>
                <option value="Shift">Shift +</option>
                <option value="Meta">Win/Meta +</option>
            </select>
            <select data-key>
                ${Object.keys(KEY)
                    .filter((k) => !['Ctrl', 'Shift', 'Alt', 'Meta'].includes(k))
                    .map((k) => `<option value="${k}">${k}</option>`)
                    .join('')}
            </select>
            <button type="button" class="scrmux-macro-chip" data-save>Add</button>
            <button type="button" class="scrmux-macro-chip" data-cancel>Cancel</button>
        `;

        layer.append(dock, dialog);

        function applyDockPosition() {
            if (dockPosition === 'top') {
                dock.style.top = '16px';
                dock.style.bottom = 'auto';
            } else {
                dock.style.top = '';
                dock.style.bottom = '';
            }
        }

        function syncVisibility(nextVisible) {
            barVisible = Boolean(nextVisible);
            dock.hidden = !barVisible;
            if (!barVisible) dialog.hidden = true;
            toggleBtn.classList.toggle('active', barVisible);
            toggleBtn.setAttribute('aria-pressed', String(barVisible));
        }

        // 依次按下所有键，按配置的 pressDurationMs 逆序抬起
        function triggerMacro(macro) {
            const entries = (macro.keys || []).map((k) => KEY[k]).filter(Boolean);
            if (entries.length === 0) return;

            let meta = 0;
            for (const item of entries) {
                meta |= item.meta;
                ctx.net.sendKeyboard(INPUT_ACTION.DOWN, item.code, 0, meta);
            }

            const timer = setTimeout(() => {
                activeTimers.delete(timer);
                if (ctx.signal.aborted) return;
                for (let i = entries.length - 1; i >= 0; i--) {
                    meta &= ~entries[i].meta;
                    ctx.net.sendKeyboard(INPUT_ACTION.UP, entries[i].code, 0, meta);
                }
            }, pressDurationMs);
            activeTimers.add(timer);
        }

        function saveMacros() {
            ctx.storage.set(storageKey, macros);
            renderDock();
        }

        function renderDock() {
            dock.replaceChildren();
            for (const macro of macros) {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'scrmux-macro-chip';
                chip.title = macro.keys.join(' + ');

                const text = document.createElement('span');
                text.textContent = macro.label;
                chip.appendChild(text);

                if (showRemoveButtons) {
                    const del = document.createElement('span');
                    del.className = 'scrmux-macro-del';
                    del.textContent = '×';
                    del.title = 'Remove';
                    del.addEventListener('click', (e) => {
                        e.stopPropagation();
                        macros = macros.filter((m) => m.id !== macro.id);
                        saveMacros();
                    });
                    chip.appendChild(del);
                }

                chip.addEventListener('click', () => triggerMacro(macro));
                dock.appendChild(chip);
            }

            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.className = 'scrmux-macro-chip add-btn';
            addBtn.textContent = '+ Macro';
            addBtn.addEventListener('click', () => {
                dialog.hidden = !dialog.hidden;
            });
            dock.appendChild(addBtn);
        }

        dialog.querySelector('[data-save]').addEventListener(
            'click',
            () => {
                const labelInput = /** @type {HTMLInputElement} */ (dialog.querySelector('[data-label]'));
                const mod = /** @type {HTMLSelectElement} */ (dialog.querySelector('[data-mod]')).value;
                const key = /** @type {HTMLSelectElement} */ (dialog.querySelector('[data-key]')).value;
                const keys = mod ? [mod, key] : [key];
                const label = labelInput.value.trim() || keys.join('+');

                macros.push({ id: `custom-${Date.now()}`, label, keys });
                labelInput.value = '';
                dialog.hidden = true;
                saveMacros();
            },
            { signal: ctx.signal }
        );

        dialog.querySelector('[data-cancel]').addEventListener(
            'click',
            () => {
                dialog.hidden = true;
            },
            { signal: ctx.signal }
        );

        // 按 id 认领 manifest.toolbarButtons 中声明的按钮并绑定开关事件
        const toggleBtn = ctx.ui.addButton({
            id: 'communityMacroBarToggleBtn',
            onClick: () => {
                syncVisibility(!barVisible);
                ctx.storage.set('visible', barVisible);
            },
        });

        applyDockPosition();
        syncVisibility(barVisible);
        renderDock();

        // 响应插件商店齿轮设置弹窗中的实时修改与重置
        ctx.storage.onChange(({ key, newValue }) => {
            if (key === null) {
                pressDurationMs = 25;
                showRemoveButtons = true;
                dockPosition = 'bottom';
                macros = [...fallbackMacros];
                applyDockPosition();
                syncVisibility(false);
                renderDock();
                return;
            }
            if (key === 'pressDurationMs') {
                pressDurationMs = Math.max(5, Number(newValue) || 25);
            } else if (key === 'showRemoveButtons') {
                showRemoveButtons = Boolean(newValue);
                renderDock();
            } else if (key === 'dockPosition') {
                dockPosition = newValue === 'top' ? 'top' : 'bottom';
                applyDockPosition();
            } else if (key === 'defaultVisible' && ctx.storage.get('visible', null) === null) {
                syncVisibility(Boolean(newValue));
            }
        });

        // 注册服务供其他插件按 ID 调用宏
        ctx.services.register('macro-bar:trigger', (macroId) => {
            const found = macros.find((m) => m.id === macroId);
            if (!found) return false;
            triggerMacro(found);
            return true;
        });

        ctx.onCleanup(() => {
            for (const timer of activeTimers) clearTimeout(timer);
            activeTimers.clear();
        });
    },
});