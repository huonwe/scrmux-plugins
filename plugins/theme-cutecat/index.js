// /cutecat.js
import { definePlugin, PERMISSIONS } from '@scrmux/sdk';
import styles from './style.css';

const NEKO_MASCOT_SVG = `
<svg class="scrmux-theme-cutecat-mascot" viewBox="0 0 120 108" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- 左猫耳 -->
    <g class="scrmux-theme-cutecat-ear-l">
        <path d="M24 38 L18 12 C17 8 22 6 25 9 L44 25 Z" fill="#ffb3d1" stroke="#ffd8e8" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M25 32 L22 17 L36 27 Z" fill="#ff7ea8"/>
    </g>
    <!-- 右猫耳 -->
    <g class="scrmux-theme-cutecat-ear-r">
        <path d="M96 38 L102 12 C103 8 98 6 95 9 L76 25 Z" fill="#ffb3d1" stroke="#ffd8e8" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M95 32 L98 17 L84 27 Z" fill="#ff7ea8"/>
    </g>
    <!-- 机身外壳 -->
    <rect x="14" y="24" width="92" height="68" rx="24" fill="#2e2647" stroke="#ffb3d1" stroke-width="3"/>
    <!-- 内嵌小屏幕 -->
    <rect x="23" y="33" width="74" height="50" rx="16" fill="#181326"/>
    <!-- 腮红 -->
    <ellipse cx="36" cy="64" rx="6" ry="3.5" fill="#ff85b3" opacity="0.55"/>
    <ellipse cx="84" cy="64" rx="6" ry="3.5" fill="#ff85b3" opacity="0.55"/>

    <!-- 1. Loading 开心表情 (^ ◡ ^) -->
    <g class="scrmux-theme-cutecat-face scrmux-theme-cutecat-face-loading">
        <path d="M36 55 Q42 47 48 55" stroke="#9be7ff" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M72 55 Q78 47 84 55" stroke="#9be7ff" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M54 61 Q60 67 66 61" stroke="#ffb3d1" stroke-width="3" stroke-linecap="round"/>
        <!-- 头顶小爱心 -->
        <path d="M60 15 C58 11 52 12 52 16 C52 20 60 24 60 24 C60 24 68 20 68 16 C68 12 62 11 60 15 Z" fill="#ff85b3"/>
    </g>

    <!-- 2. No-Signal 委屈断连表情 (> ︿ < + 泪滴) -->
    <g class="scrmux-theme-cutecat-face scrmux-theme-cutecat-face-nosignal">
        <path d="M36 49 L46 54 L36 59" stroke="#ff9bb0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M84 49 L74 54 L84 59" stroke="#ff9bb0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M53 66 Q60 60 67 66" stroke="#ff9bb0" stroke-width="3" stroke-linecap="round"/>
        <path class="scrmux-theme-cutecat-tear" d="M33 61 C33 61 30 66 33 68 C36 66 33 61 33 61 Z" fill="#9be7ff"/>
    </g>

    <!-- 3. Idle 待机打瞌睡表情 (- ᴗ - + zZ) -->
    <g class="scrmux-theme-cutecat-face scrmux-theme-cutecat-face-idle">
        <path d="M36 55 L48 55" stroke="#d5b8ff" stroke-width="3" stroke-linecap="round"/>
        <path d="M72 55 L84 55" stroke="#d5b8ff" stroke-width="3" stroke-linecap="round"/>
        <path d="M55 62 Q60 66 65 62" stroke="#ffb3d1" stroke-width="2.8" stroke-linecap="round"/>
        <text class="scrmux-theme-cutecat-zzz" x="86" y="46" fill="#9be7ff" font-size="11" font-weight="800">zZ</text>
    </g>

    <!-- 底部小肉垫脚丫 -->
    <rect x="34" y="92" width="14" height="6" rx="3" fill="#ffb3d1"/>
    <rect x="72" y="92" width="14" height="6" rx="3" fill="#ffb3d1"/>
</svg>
`;

const TOOLBAR_THEME_VARS = Object.freeze({
    bg: 'linear-gradient(180deg, rgba(46, 38, 71, 0.92) 0%, rgba(28, 22, 46, 0.94) 100%)',
    backdrop: 'blur(12px)',
    border: '2px solid #ffb3d1',
    radius: '20px',
    shadow: '0 8px 24px rgba(8, 6, 18, 0.55), 0 0 12px rgba(255, 179, 209, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
    padding: '8px 6px',
    gap: '6px',
    'btn-size': '36px',
    'icon-size': '18px',
    'btn-bg': 'rgba(255, 255, 255, 0.07)',
    'btn-border': '1px solid rgba(255, 179, 209, 0.22)',
    'btn-color': '#f8f4ff',
    'btn-hover-bg': 'rgba(255, 179, 209, 0.24)',
    'btn-active-bg': 'linear-gradient(135deg, #ff9ec7 0%, #ff7ea8 100%)',
    'btn-active-color': '#241320',
    'sep-color': 'rgba(255, 179, 209, 0.3)',
});

/**
 * 解析内联 SVG 字符串并返回根 SVG 元素
 * @param {string} svgMarkup
 * @returns {SVGSVGElement}
 */
function parseSvgElement(svgMarkup) {
    const wrap = document.createElement('div');
    wrap.innerHTML = svgMarkup.trim();
    return /** @type {SVGSVGElement} */ (wrap.firstElementChild);
}

/**
 * 生成工具栏顶部的猫耳装饰徽章
 * @returns {SVGSVGElement}
 */
function createToolbarCatEars() {
    return parseSvgElement(`
        <svg class="scrmux-theme-cutecat-ears" viewBox="0 0 68 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M8 29 L4 6 C3.4 2.5 7.5 1 10.5 3.5 L26 17 Z" fill="#ffb3d1" stroke="#ffd8e8" stroke-width="2" stroke-linejoin="round"/>
            <path d="M10 24 L7.5 10 L19 19 Z" fill="#ff7ea8"/>
            <path d="M60 29 L64 6 C64.6 2.5 60.5 1 57.5 3.5 L42 17 Z" fill="#ffb3d1" stroke="#ffd8e8" stroke-width="2" stroke-linejoin="round"/>
            <path d="M58 24 L60.5 10 L49 19 Z" fill="#ff7ea8"/>
            <path d="M34 11 C32.5 8 28 8.8 28 12 C28 15.2 34 18.5 34 18.5 C34 18.5 40 15.2 40 12 C40 8.8 35.5 8 34 11 Z" fill="#ff85b3"/>
        </svg>
    `);
}

export default definePlugin({
    id: 'scrmux.theme.cutecat',
    name: 'CuteCat Neko TV',
    version: '1.1.0',
    scope: 'global',
    exclusiveSlots: ['status-overlay', 'toolbar-theme'],
    permissions: [PERMISSIONS.UI_OVERLAY, PERMISSIONS.UI_TOOLBAR],

    setup(ctx) {
        ctx.ui.injectStyle(styles);

        // =====================================================================
        // 1. 全屏状态遮罩层（status-overlay 槽位）
        // =====================================================================
        const layer = ctx.ui.createOverlay('scrmux-theme-cutecat-overlay');
        layer.style.cssText = '';
        layer.classList.add('is-hidden');

        const sparkles = document.createElement('div');
        sparkles.className = 'scrmux-theme-cutecat-sparkles';
        sparkles.innerHTML = '<span>✦</span><span>♡</span><span>★</span><span>✦</span>';

        const card = document.createElement('div');
        card.className = 'scrmux-theme-cutecat-card';

        const mascotEl = parseSvgElement(NEKO_MASCOT_SVG);

        const titleRow = document.createElement('div');
        titleRow.className = 'scrmux-theme-cutecat-title-row';
        const titleText = document.createElement('span');
        const dots = document.createElement('span');
        dots.className = 'scrmux-theme-cutecat-dots';
        dots.innerHTML = '<span></span><span></span><span></span>';
        titleRow.append(titleText, dots);

        const subPill = document.createElement('div');
        subPill.className = 'scrmux-theme-cutecat-pill';

        const actions = document.createElement('div');
        actions.className = 'scrmux-theme-cutecat-actions';
        actions.hidden = true;

        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'scrmux-theme-cutecat-btn';
        reloadBtn.textContent = '✿ RECONNECT';
        reloadBtn.addEventListener(
            'click',
            () => {
                window.location.reload();
            },
            { signal: ctx.signal }
        );
        actions.appendChild(reloadBtn);

        card.append(mascotEl, titleRow, subPill, actions);
        layer.append(sparkles, card);

        let overlaySlotActive = false;

        function renderSnapshot(snapshot) {
            if (!overlaySlotActive) {
                layer.classList.add('is-hidden');
                return;
            }

            const state = snapshot?.state || 'idle';
            const detail = snapshot?.detail || null;
            layer.dataset.state = state;

            if (state === 'idle' || state === 'streaming') {
                layer.classList.add('is-hidden');
                return;
            }

            layer.classList.remove('is-hidden');

            if (state === 'loading') {
                titleText.textContent = 'NOW LOADING';
                dots.hidden = false;
                subPill.textContent = detail?.deviceUuid
                    ? `✦ Linking ${detail.deviceUuid.slice(0, 8)}...`
                    : '✦ Summoning remote screen...';
                actions.hidden = true;
            } else if (state === 'no-signal') {
                if (ctx.screen.isPointerLocked()) {
                    ctx.screen.exitPointerLock();
                }
                titleText.textContent = 'NO SIGNAL';
                dots.hidden = true;
                if (detail?.message) {
                    subPill.textContent = `✕ ${detail.message}`;
                } else if (detail?.code) {
                    subPill.textContent = `✕ Stream disconnected (Code ${detail.code})`;
                } else {
                    subPill.textContent = '✕ Signal lost or device unreachable';
                }
                actions.hidden = false;
            } else {
                titleText.textContent = 'STANDBY';
                dots.hidden = true;
                subPill.textContent = 'zzZ Waiting for session...';
                actions.hidden = true;
            }
        }

        const overlayMode = ctx.input.registerMode(
            'cute-cat-overlay',
            {
                onActivate() {
                    overlaySlotActive = true;
                    renderSnapshot(ctx.session.getState());
                },
                onDeactivate() {
                    overlaySlotActive = false;
                    layer.classList.add('is-hidden');
                },
            },
            'status-overlay'
        );

        // =====================================================================
        // 2. 浮动工具栏外观定制（toolbar-theme 槽位）
        // =====================================================================
        let disposeToolbarEars = null;

        const toolbarMode = ctx.input.registerMode(
            'cute-cat-toolbar',
            {
                onActivate() {
                    ctx.ui.toolbar.addClass('scrmux-theme-cutecat-toolbar');
                    ctx.ui.toolbar.setVars(TOOLBAR_THEME_VARS);

                    const earsEl = createToolbarCatEars();
                    disposeToolbarEars = ctx.ui.toolbar.addChrome(earsEl, 'before');
                },
                onDeactivate() {
                    ctx.ui.toolbar.removeClass('scrmux-theme-cutecat-toolbar');
                    const resetVars = Object.fromEntries(
                        Object.keys(TOOLBAR_THEME_VARS).map((k) => [k, null])
                    );
                    ctx.ui.toolbar.setVars(resetVars);
                    disposeToolbarEars?.();
                    disposeToolbarEars = null;
                },
            },
            'toolbar-theme'
        );

        // 外部主题同时抢占 status-overlay 与 toolbar-theme 两个槽位
        overlayMode.activate();
        toolbarMode.activate();

        ctx.session.onStateChange(
            (snapshot) => renderSnapshot(snapshot),
            { immediate: true }
        );
    },
});