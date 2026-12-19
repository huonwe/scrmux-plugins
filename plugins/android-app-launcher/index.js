// @ts-check
import { definePlugin, PACKET_TYPE } from '@scrmux/sdk';
import styles from './style.css';

const SCRCPY_MSG_TYPE_START_APP = PACKET_TYPE.START_ANDROID_APP;
const MAX_APP_NAME_BYTES = 255;
const EDGE_MARGIN = 12;

const textEncoder = new TextEncoder();

/**
 * 构造 scrcpy START_APP (0x10) 控制包：
 * [0]      uint8  type = 16 (0x10)
 * [1]      uint8  len  (0..255, UTF-8 字节长度)
 * [2..len] bytes  name (UTF-8 字符串，无 \0 结尾)
 *
 * @param {string} appName
 * @returns {Uint8Array}
 */
function buildStartAppPacket(appName) {
    const trimmed = appName.trim();
    if (!trimmed) {
        throw new Error('App name cannot be empty');
    }

    const nameBytes = textEncoder.encode(trimmed);
    if (nameBytes.length > MAX_APP_NAME_BYTES) {
        throw new Error(
            `App name exceeds ${MAX_APP_NAME_BYTES} UTF-8 bytes (${nameBytes.length} bytes)`
        );
    }

    const packet = new Uint8Array(1 + nameBytes.length);
    packet[0] = SCRCPY_MSG_TYPE_START_APP;
    packet.set(nameBytes, 1);
    return packet;
}

export default definePlugin({
    id: 'scrmux.official.android-app-launcher',

    setup(ctx) {
        const container = ctx.screen.getContainer();
        if (!container) return;

        if (getComputedStyle(container).position === 'static') {
            container.style.position = 'relative';
        }

        // 注入作用域样式表（卸载时由宿主自动移除）
        ctx.ui.injectStyle(styles);

        /**
         * 发送启动应用数据包
         * @param {string} packageName
         * @returns {boolean}
         */
        function launchApp(packageName) {
            try {
                const packet = buildStartAppPacket(packageName);
                ctx.net.sendRaw(packet, true);
                ctx.ui.toast(
                    ctx.i18n.t(
                        'app_launcher_launching',
                        { name: packageName },
                        `Launching ${packageName}`
                    ),
                    2000
                );
                return true;
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                console.error('[android-app-launcher] failed to launch app:', err);
                ctx.ui.toast(
                    ctx.i18n.t(
                        'app_launcher_launch_failed',
                        { name: packageName, msg },
                        `Launch failed: ${msg}`
                    ),
                    3500
                );
                return false;
            }
        }

        initAppLauncherPanel(ctx, container, launchApp);

        // 暴露跨插件服务，方便其他插件直接按包名启动应用
        ctx.services.register('android-apps:launch', (/** @type {string} */ appName) =>
            launchApp(appName)
        );
    },
});

/**
 * @param {import('@scrmux/sdk').PluginContext} ctx
 * @param {HTMLElement} container
 * @param {(packageName: string) => boolean} launchApp
 */
function initAppLauncherPanel(ctx, container, launchApp) {
    const titleText = ctx.i18n.t('app_launcher', 'App Launcher');

    const panel = document.createElement('section');
    panel.className = 'scrmux-android-app-launcher-panel';
    panel.hidden = true;
    panel.setAttribute('aria-label', titleText);
    panel.innerHTML = `
        <div class="scrmux-android-app-launcher-header">
            <strong class="scrmux-android-app-launcher-title" data-title></strong>
            <div class="scrmux-android-app-launcher-header-actions">
                <button type="button" class="scrmux-android-app-launcher-icon-btn" data-refresh></button>
                <button type="button" class="scrmux-android-app-launcher-icon-btn" data-close></button>
            </div>
        </div>
        <div class="scrmux-android-app-launcher-search-bar">
            <input type="search" class="scrmux-android-app-launcher-search" data-search autocomplete="off" spellcheck="false" />
            <span class="scrmux-android-app-launcher-count" data-count></span>
        </div>
        <div class="scrmux-android-app-launcher-status" role="status" data-status></div>
        <div class="scrmux-android-app-launcher-list" data-list></div>`;
    container.appendChild(panel);
    ctx.onCleanup(() => panel.remove());

    // 阻断面板内的指针、滚轮与键盘事件向底层 #input-surface 或全局快捷键穿透
    for (const evt of ['pointerdown', 'wheel', 'touchstart', 'keydown', 'keyup', 'keypress']) {
        panel.addEventListener(evt, (e) => e.stopPropagation(), { signal: ctx.signal });
    }

    const header = /** @type {HTMLElement} */ (
        panel.querySelector('.scrmux-android-app-launcher-header')
    );
    const titleEl = /** @type {HTMLElement} */ (panel.querySelector('[data-title]'));
    const refreshBtn = /** @type {HTMLButtonElement} */ (panel.querySelector('[data-refresh]'));
    const closeBtn = /** @type {HTMLButtonElement} */ (panel.querySelector('[data-close]'));
    const searchInput = /** @type {HTMLInputElement} */ (panel.querySelector('[data-search]'));
    const countEl = /** @type {HTMLElement} */ (panel.querySelector('[data-count]'));
    const statusEl = /** @type {HTMLElement} */ (panel.querySelector('[data-status]'));
    const listEl = /** @type {HTMLElement} */ (panel.querySelector('[data-list]'));

    titleEl.textContent = titleText;

    refreshBtn.textContent = '↻';
    refreshBtn.title = ctx.i18n.t('app_launcher_refresh', 'Refresh');
    refreshBtn.setAttribute('aria-label', refreshBtn.title);

    closeBtn.textContent = '×';
    closeBtn.title = ctx.i18n.t('app_launcher_close', 'Close');
    closeBtn.setAttribute('aria-label', closeBtn.title);

    searchInput.placeholder = ctx.i18n.t('app_launcher_search', 'Filter package name...');

    /** @type {string[]} */
    let allApps = [];
    let requestID = 0;
    /** @type {AbortController | null} */
    let activeFetchController = null;

    ctx.onCleanup(() => {
        activeFetchController?.abort();
        activeFetchController = null;
    });

    // 拖拽位移状态
    let posX = 0;
    let posY = 0;
    let hasCustomPosition = false;

    /**
     * @param {number} rawX
     * @param {number} rawY
     */
    function applyPosition(rawX, rawY) {
        const rect = panel.getBoundingClientRect();
        const w = rect.width || 360;
        const h = rect.height || 320;
        const maxX = Math.max(EDGE_MARGIN, window.innerWidth - w - EDGE_MARGIN);
        const maxY = Math.max(EDGE_MARGIN, window.innerHeight - h - EDGE_MARGIN);

        posX = Math.round(Math.max(EDGE_MARGIN, Math.min(maxX, rawX)));
        posY = Math.round(Math.max(EDGE_MARGIN, Math.min(maxY, rawY)));
        panel.style.transform = `translate3d(${posX}px, ${posY}px, 0)`;
    }

    function bindPanelDrag() {
        /** @type {number | null} */
        let pointerId = null;
        let startClientX = 0;
        let startClientY = 0;
        let originX = 0;
        let originY = 0;

        header.addEventListener(
            'pointerdown',
            (e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                if (e.target instanceof Element && e.target.closest('button')) return;

                pointerId = e.pointerId;
                startClientX = e.clientX;
                startClientY = e.clientY;
                originX = posX;
                originY = posY;
                panel.classList.add('is-dragging');
                header.setPointerCapture(pointerId);
            },
            { signal: ctx.signal }
        );

        header.addEventListener(
            'pointermove',
            (e) => {
                if (e.pointerId !== pointerId) return;
                hasCustomPosition = true;
                applyPosition(
                    originX + (e.clientX - startClientX),
                    originY + (e.clientY - startClientY)
                );
            },
            { signal: ctx.signal }
        );

        /** @param {PointerEvent} e */
        const endDrag = (e) => {
            if (e.pointerId !== pointerId) return;
            if (header.hasPointerCapture(pointerId)) {
                header.releasePointerCapture(pointerId);
            }
            pointerId = null;
            panel.classList.remove('is-dragging');
        };

        header.addEventListener('pointerup', endDrag, { signal: ctx.signal });
        header.addEventListener('pointercancel', endDrag, { signal: ctx.signal });

        window.addEventListener(
            'resize',
            () => {
                if (!panel.hidden) {
                    applyPosition(posX, posY);
                }
            },
            { signal: ctx.signal }
        );

        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(() => {
                if (!panel.hidden) {
                    applyPosition(posX, posY);
                }
            });
            ro.observe(panel);
            ctx.signal.addEventListener('abort', () => ro.disconnect(), { once: true });
        }
    }

    bindPanelDrag();

    /** @param {Response} response */
    async function responseError(response) {
        if (response.status === 403) {
            return ctx.i18n.t('app_launcher_access_denied', 'Access denied (requires ADB permission)');
        }
        const data = await response.json().catch(() => null);
        return data?.error || `HTTP ${response.status}`;
    }

    function renderList() {
        const keyword = searchInput.value.trim().toLowerCase();
        const filtered = keyword
            ? allApps.filter((pkg) => pkg.toLowerCase().includes(keyword))
            : allApps;

        listEl.replaceChildren();
        countEl.textContent = allApps.length
            ? keyword
                ? `${filtered.length}/${allApps.length}`
                : `${allApps.length}`
            : '';

        if (allApps.length === 0) {
            statusEl.textContent = ctx.i18n.t('app_launcher_empty', 'No third-party apps found.');
            return;
        }

        if (filtered.length === 0) {
            statusEl.textContent = ctx.i18n.t('app_launcher_no_match', 'No matching apps.');
            return;
        }

        statusEl.textContent = '';

        const fragment = document.createDocumentFragment();
        for (const pkg of filtered) {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'scrmux-android-app-launcher-item';
            item.title = pkg;

            const nameSpan = document.createElement('span');
            nameSpan.className = 'scrmux-android-app-launcher-item-name';
            nameSpan.textContent = pkg;

            const actionSpan = document.createElement('span');
            actionSpan.className = 'scrmux-android-app-launcher-item-action';
            actionSpan.textContent = '▶';

            item.append(nameSpan, actionSpan);
            item.addEventListener(
                'click',
                () => {
                    if (launchApp(pkg)) {
                        setPanelOpen(false);
                    }
                },
                { signal: ctx.signal }
            );
            fragment.appendChild(item);
        }
        listEl.appendChild(fragment);
    }

    async function loadApps() {
        const sessionID = ctx.net.getSessionId();
        if (!sessionID) {
            allApps = [];
            listEl.replaceChildren();
            countEl.textContent = '';
            statusEl.textContent = ctx.i18n.t(
                'app_launcher_session_not_ready',
                'Session not ready.'
            );
            return;
        }

        const id = ++requestID;
        activeFetchController?.abort();
        const controller = new AbortController();
        activeFetchController = controller;

        refreshBtn.disabled = true;
        listEl.replaceChildren();
        countEl.textContent = '';
        statusEl.textContent = ctx.i18n.t('app_launcher_loading', 'Loading apps...');

        try {
            const params = new URLSearchParams({ session_id: sessionID });
            const response = await fetch(`/api/android/listapps?${params}`, {
                signal: controller.signal,
            });
            if (!response.ok) {
                throw new Error(await responseError(response));
            }

            const data = await response.json();
            if (id !== requestID || ctx.signal.aborted) return;

            const rawApps = Array.isArray(data?.apps) ? data.apps : [];
            allApps = rawApps
                .filter((/** @type {unknown} */ item) => typeof item === 'string' && item.trim())
                .sort((a, b) => a.localeCompare(b));

            renderList();
        } catch (err) {
            if (id !== requestID || ctx.signal.aborted) return;
            if (err instanceof DOMException && err.name === 'AbortError') return;

            const msg = err instanceof Error ? err.message : String(err);
            console.error('[android-app-launcher] failed to list apps:', err);
            statusEl.textContent = ctx.i18n.t(
                'app_launcher_error',
                { msg },
                `Failed to load apps: ${msg}`
            );
        } finally {
            if (id === requestID) {
                refreshBtn.disabled = false;
                if (activeFetchController === controller) {
                    activeFetchController = null;
                }
            }
        }
    }

    /** @param {boolean} open */
    const setPanelOpen = (open) => {
        panel.hidden = !open;
        toggleBtn.classList.toggle('is-active', open);
        toggleBtn.classList.toggle('active', open);
        toggleBtn.setAttribute('aria-pressed', String(open));

        if (open) {
            if (!hasCustomPosition) {
                const rect = panel.getBoundingClientRect();
                applyPosition(
                    (window.innerWidth - rect.width) / 2,
                    (window.innerHeight - rect.height) / 2
                );
            } else {
                applyPosition(posX, posY);
            }
            searchInput.focus();
        }
    };

    const toggleBtn = ctx.ui.addButton({
        id: 'android-apps-btn',
        onClick: () => {
            const nextOpen = Boolean(panel.hidden);
            setPanelOpen(nextOpen);
            if (nextOpen) {
                loadApps();
            }
        },
    });
    toggleBtn.setAttribute('aria-pressed', 'false');

    closeBtn.addEventListener('click', () => setPanelOpen(false), { signal: ctx.signal });
    refreshBtn.addEventListener('click', () => loadApps(), { signal: ctx.signal });
    searchInput.addEventListener('input', () => renderList(), { signal: ctx.signal });

    panel.addEventListener(
        'keydown',
        (e) => {
            if (e.key === 'Escape') {
                setPanelOpen(false);
            }
        },
        { signal: ctx.signal }
    );
}