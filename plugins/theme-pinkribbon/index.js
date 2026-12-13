// /pinkribbon.js
import { definePlugin, PERMISSIONS } from '@scrmux/sdk';
import styles from './style.css';

// 蝴蝶结 SVG 生成（支持粉色与奶白色两种填充）
/**
 * @param {string} className
 * @param {string} fillHex
 * @param {string} innerHex
 * @param {boolean} [withTails]
 * @returns {SVGSVGElement}
 */
function createBowSvg(className, fillHex, innerHex, withTails = false) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
        <svg class="scrmux-lace-bow ${className}" viewBox="0 0 46 34" fill="none" xmlns="http://www.w3.org/2000/svg">
            ${withTails ? `
                <path d="M19 17 L11 30 L16 28 L19 31 L22 18 Z" fill="${fillHex}" stroke="#b89a9e" stroke-width="1.8" stroke-linejoin="round"/>
                <path d="M27 17 L35 30 L30 28 L27 31 L24 18 Z" fill="${fillHex}" stroke="#b89a9e" stroke-width="1.8" stroke-linejoin="round"/>
            ` : ''}
            <path d="M22 14 L8 6 C5.5 4.8 4 6.8 4 10 V18 C4 21.2 5.5 23.2 8 22 L22 14 Z" fill="${fillHex}" stroke="#b89a9e" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M24 14 L38 6 C40.5 4.8 42 6.8 42 10 V18 C42 21.2 40.5 23.2 38 22 L24 14 Z" fill="${fillHex}" stroke="#b89a9e" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M18 14 L9 9.5 V18.5 Z" fill="${innerHex}"/>
            <path d="M28 14 L37 9.5 V18.5 Z" fill="${innerHex}"/>
            <rect x="19.5" y="10" width="7" height="8" rx="3.5" fill="${fillHex}" stroke="#b89a9e" stroke-width="1.8"/>
        </svg>
    `.trim();
    return /** @type {SVGSVGElement} */ (wrap.firstElementChild);
}

const TOOLBAR_THEME_VARS = {
    bg: 'linear-gradient(180deg, rgba(255, 250, 252, 0.94) 0%, rgba(255, 235, 243, 0.94) 100%)',
    backdrop: 'blur(10px)',
    border: '2px solid #bfa3a7',
    radius: '22px',
    shadow: '0 0 0 3px #ffffff, 0 8px 22px rgba(191, 163, 167, 0.35)',
    'btn-size': '36px',
    'icon-size': '18px',
    'btn-bg': 'rgba(255, 255, 255, 0.72)',
    'btn-color': '#8c6b70',
    'btn-hover-bg': '#ffe0ec',
    'btn-active-bg': '#ffb8d1',
    'btn-active-color': '#6e4e53',
    'sep-color': 'rgba(191, 163, 167, 0.45)',
};

export default definePlugin({
    id: 'scrmux.theme.pinkribbon',
    name: 'Pink Ribbon & Lace',
    version: '1.1.0',
    scope: 'global',
    exclusiveSlots: ['status-overlay', 'toolbar-theme'],
    permissions: [PERMISSIONS.UI_OVERLAY, PERMISSIONS.UI_TOOLBAR],

    setup(ctx) {
        ctx.ui.injectStyle(styles);

        // =====================================================================
        // 1. 全屏状态遮罩层（status-overlay 槽位）
        // =====================================================================
        const layer = ctx.ui.createOverlay('scrmux-lace-layer');
        layer.style.cssText = '';

        const topTrim = document.createElement('div');
        topTrim.className = 'scrmux-lace-trim top';

        const bottomTrim = document.createElement('div');
        bottomTrim.className = 'scrmux-lace-trim bottom';

        const center = document.createElement('div');
        center.className = 'scrmux-lace-center';

        // 进度条 + 三枚蝴蝶结
        const barWrap = document.createElement('div');
        barWrap.className = 'scrmux-lace-bar-wrap';

        const barTrack = document.createElement('div');
        barTrack.className = 'scrmux-lace-bar-track';
        const barFill = document.createElement('div');
        barFill.className = 'scrmux-lace-bar-fill';
        barTrack.appendChild(barFill);

        const leftBow = createBowSvg('left', '#ffd3e3', '#ffebf2', false);
        const rightBow = createBowSvg('right', '#ffd3e3', '#ffebf2', false);
        const bottomBow = createBowSvg('bottom-center', '#fffcfe', '#ffe8f0', true);

        barWrap.append(barTrack, leftBow, rightBow, bottomBow);

        // 气泡文字行
        const labelRow = document.createElement('div');
        labelRow.className = 'scrmux-lace-label-row';

        const leftSparkle = document.createElement('span');
        leftSparkle.className = 'scrmux-lace-sparkle left';
        leftSparkle.textContent = '✦';

        const titleEl = document.createElement('span');
        titleEl.className = 'scrmux-lace-title';
        titleEl.textContent = 'NOW LOADING';

        const rightSparkle = document.createElement('span');
        rightSparkle.className = 'scrmux-lace-sparkle right';
        rightSparkle.textContent = '✦';

        labelRow.append(leftSparkle, titleEl, rightSparkle);

        const subEl = document.createElement('div');
        subEl.className = 'scrmux-lace-sub';

        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'scrmux-lace-btn';
        reloadBtn.textContent = 'RECONNECT';
        reloadBtn.hidden = true;
        reloadBtn.addEventListener(
            'click',
            () => {
                window.location.reload();
            },
            { signal: ctx.signal }
        );

        center.append(barWrap, labelRow, subEl, reloadBtn);
        layer.append(topTrim, center, bottomTrim);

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
                titleEl.textContent = 'NOW LOADING';
                subEl.textContent = '';
                reloadBtn.hidden = true;
            } else if (state === 'no-signal') {
                if (ctx.screen.isPointerLocked()) {
                    ctx.screen.exitPointerLock();
                }
                titleEl.textContent = 'NO SIGNAL';
                subEl.textContent = detail?.message || (detail?.code ? `DISCONNECTED (${detail.code})` : '');
                reloadBtn.hidden = false;
            } else {
                titleEl.textContent = 'STANDBY';
                subEl.textContent = '';
                reloadBtn.hidden = true;
            }
        }

        const overlayMode = ctx.input.registerMode(
            'pastel-lace-overlay',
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
        let disposeToolbarBow = null;

        const toolbarMode = ctx.input.registerMode(
            'pastel-lace-toolbar',
            {
                onActivate() {
                    ctx.ui.toolbar.addClass('scrmux-theme-pinkribbon-toolbar');
                    ctx.ui.toolbar.setVars(TOOLBAR_THEME_VARS);

                    // 在工具栏顶部（横排时为左侧）挂载带飘带的小蝴蝶结装饰
                    const crestBow = createBowSvg('scrmux-theme-pinkribbon-crest', '#ffd3e3', '#ffebf2', true);
                    disposeToolbarBow = ctx.ui.toolbar.addChrome(crestBow, 'before');
                },
                onDeactivate() {
                    ctx.ui.toolbar.removeClass('scrmux-theme-pinkribbon-toolbar');
                    const resetVars = Object.fromEntries(
                        Object.keys(TOOLBAR_THEME_VARS).map((k) => [k, null])
                    );
                    ctx.ui.toolbar.setVars(resetVars);
                    disposeToolbarBow?.();
                    disposeToolbarBow = null;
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