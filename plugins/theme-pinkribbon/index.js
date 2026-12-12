// /static/capabilities/status-overlay.js
import { definePlugin } from '@scrmux/sdk';

// 顶部/底部扇形蕾丝花边（纯内联 SVG，无外部依赖）
const LACE_SVG = encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="26" viewBox="0 0 48 26">
  <path d="M0 0 H48 V10 C48 19 38 23 24 23 C10 23 0 19 0 10 Z" fill="#fffafd"/>
  <path d="M0 10 C0 19 10 23 24 23 C38 23 48 19 48 10" fill="none" stroke="#c8aeb2" stroke-width="1.6"/>
  <path d="M4 9 C4 16 12 19 24 19 C36 19 44 16 44 9" fill="none" stroke="#ffd6e5" stroke-width="1.2" stroke-dasharray="2.5 2.5"/>
  <circle cx="24" cy="11" r="2.2" fill="#ffc4d8"/>
  <circle cx="15" cy="9.5" r="1.3" fill="#ffe0eb"/>
  <circle cx="33" cy="9.5" r="1.3" fill="#ffe0eb"/>
</svg>
`);

// 进度条粉色填充内部的小蝴蝶结暗纹
const MINI_BOW_PATTERN_SVG = encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="32" height="18" viewBox="0 0 32 18">
  <path d="M16 9 L10 5.5 C8.8 4.8 8 5.6 8 7 V11 C8 12.4 8.8 13.2 10 12.5 Z" fill="#f7b6ce" opacity="0.55"/>
  <path d="M16 9 L22 5.5 C23.2 4.8 24 5.6 24 7 V11 C24 12.4 23.2 13.2 22 12.5 Z" fill="#f7b6ce" opacity="0.55"/>
  <circle cx="16" cy="9" r="2.2" fill="#f29ebb" opacity="0.65"/>
</svg>
`);

const PASTEL_LACE_CSS = `
    .scrmux-lace-layer {
        position: absolute;
        inset: 0;
        z-index: 45;
        display: flex;
        align-items: center;
        justify-content: center;
        background: radial-gradient(circle at 50% 48%, #fffafc 0%, #ffedf3 68%, #ffe3ed 100%);
        font-family: "Hiragino Maru Gothic ProN", "Quicksand", "Nunito", "PingFang SC", "Microsoft YaHei", rounded, sans-serif;
        user-select: none;
        overflow: hidden;
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transition: opacity 0.28s ease, visibility 0.28s ease;
    }

    .scrmux-lace-layer.is-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
    }

    /* 上下蕾丝边 */
    .scrmux-lace-trim {
        position: absolute;
        left: 0;
        right: 0;
        height: 26px;
        background-image: url("data:image/svg+xml,${LACE_SVG}");
        background-repeat: repeat-x;
        background-size: 48px 26px;
        filter: drop-shadow(0 2px 3px rgba(196, 165, 170, 0.18));
        pointer-events: none;
    }

    .scrmux-lace-trim.top {
        top: 0;
    }

    .scrmux-lace-trim.bottom {
        bottom: 0;
        transform: scaleY(-1);
    }

    /* 中央主区域（仅保留进度条与状态文字） */
    .scrmux-lace-center {
        position: relative;
        z-index: 1;
        width: min(560px, 80%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 24px;
    }

    /* 进度条外框 */
    .scrmux-lace-bar-wrap {
        position: relative;
        width: 100%;
        height: 20px;
        padding: 2px;
        border-radius: 999px;
        background: #fffdfe;
        border: 2px solid #bfa3a7;
        box-shadow:
            0 0 0 4px #ffffff,
            0 6px 16px rgba(191, 163, 167, 0.22);
        box-sizing: border-box;
    }

    .scrmux-lace-bar-track {
        width: 100%;
        height: 100%;
        border-radius: 999px;
        overflow: hidden;
        background: #fff8fa;
        position: relative;
    }

    .scrmux-lace-bar-fill {
        height: 100%;
        width: 18%;
        border-radius: 999px;
        background-color: #ffd5e4;
        background-image: url("data:image/svg+xml,${MINI_BOW_PATTERN_SVG}");
        background-repeat: repeat-x;
        background-position: left center;
        transition: width 0.35s ease, background-color 0.25s ease;
    }

    /* Loading 状态下的平滑推进动画 */
    .scrmux-lace-layer[data-state="loading"] .scrmux-lace-bar-fill {
        animation: scrmux-lace-progress 2.6s cubic-bezier(0.35, 0.05, 0.25, 1) infinite;
    }

    .scrmux-lace-layer[data-state="no-signal"] .scrmux-lace-bar-fill {
        width: 100%;
        background-color: #ece2e6;
        background-image: none;
    }

    /* 进度条两侧及底部中央蝴蝶结 */
    .scrmux-lace-bow {
        position: absolute;
        pointer-events: none;
        filter:
            drop-shadow(0 0 1.5px #ffffff)
            drop-shadow(0 0 1.5px #ffffff)
            drop-shadow(0 2px 4px rgba(185, 152, 157, 0.25));
    }

    .scrmux-lace-bow.left {
        width: 38px;
        height: 26px;
        left: -15px;
        top: 50%;
        transform: translateY(-50%) rotate(-8deg);
    }

    .scrmux-lace-bow.right {
        width: 38px;
        height: 26px;
        right: -15px;
        top: 50%;
        transform: translateY(-50%) rotate(8deg);
    }

    .scrmux-lace-bow.bottom-center {
        width: 44px;
        height: 32px;
        left: 50%;
        bottom: -21px;
        transform: translateX(-50%);
    }

    /* 贴纸气泡文字行（NOW LOADING / NO SIGNAL） */
    .scrmux-lace-label-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }

    .scrmux-lace-sparkle {
        font-size: 16px;
        line-height: 1;
        color: #ffe28a;
        -webkit-text-stroke: 1.5px #c5a898;
        paint-order: stroke fill;
        filter: drop-shadow(0 0 2px #ffffff) drop-shadow(0 0 2px #ffffff);
        animation: scrmux-sparkle-pulse 1.8s infinite ease-in-out;
    }

    .scrmux-lace-sparkle.right {
        animation-delay: 0.9s;
    }

    .scrmux-lace-title {
        font-size: 20px;
        font-weight: 900;
        letter-spacing: 0.14em;
        color: #ffc2d7;
        -webkit-text-stroke: 4.5px #b89a9e;
        paint-order: stroke fill;
        filter:
            drop-shadow(0 0 2px #ffffff)
            drop-shadow(0 0 2px #ffffff)
            drop-shadow(0 0 2px #ffffff)
            drop-shadow(0 3px 6px rgba(184, 154, 158, 0.28));
    }

    .scrmux-lace-layer[data-state="no-signal"] .scrmux-lace-title {
        color: #ff9eb5;
    }

    /* 断连时的副提示与重连贴纸按钮 */
    .scrmux-lace-sub {
        margin-top: -12px;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: #a88b90;
    }

    .scrmux-lace-sub:empty {
        display: none;
    }

    .scrmux-lace-btn {
        appearance: none;
        margin-top: -6px;
        padding: 7px 22px;
        border-radius: 999px;
        background: #ffd3e3;
        border: 2px solid #b89a9e;
        box-shadow:
            0 0 0 3px #ffffff,
            0 4px 12px rgba(184, 154, 158, 0.25);
        color: #8c6b70;
        font-family: inherit;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.1em;
        cursor: pointer;
        transition: transform 0.15s ease, background 0.18s ease;
    }

    .scrmux-lace-btn[hidden] {
        display: none;
    }

    .scrmux-lace-btn:hover {
        background: #ffc2d8;
        transform: translateY(-1px);
    }

    .scrmux-lace-btn:active {
        transform: scale(0.97);
    }

    @keyframes scrmux-lace-progress {
        0% { width: 12%; }
        55% { width: 78%; }
        85% { width: 92%; }
        100% { width: 12%; }
    }

    @keyframes scrmux-sparkle-pulse {
        0%, 100% { transform: scale(0.88); opacity: 0.75; }
        50% { transform: scale(1.12); opacity: 1; }
    }
`;

// 蝴蝶结 SVG 生成（支持粉色与奶白色两种填充）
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
    return wrap.firstElementChild;
}

export default definePlugin({
    id: 'scrmux.official.status-overlay',
    name: 'Pastel Lace Status Overlay',
    version: '1.0.0',
    description: 'Soft pastel ribbon & lace NOW LOADING / NO SIGNAL overlay.',
    author: 'scrmux',
    scope: 'global',
    permissions: ['ui:overlay'],

    setup(ctx) {
        ctx.ui.injectStyle(PASTEL_LACE_CSS);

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

        let slotActive = false;
        let isUnmounting = false;

        function renderSnapshot(snapshot) {
            if (!slotActive) return;

            const state = snapshot?.state || 'idle';
            const detail = snapshot?.detail || null;
            layer.dataset.state = state;

            if (state === 'streaming') {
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
            'pastel-lace',
            {
                onActivate() {
                    slotActive = true;
                    renderSnapshot(ctx.session.getState());
                },
                onDeactivate() {
                    slotActive = false;
                    layer.classList.add('is-hidden');
                },
            },
            'status-overlay'
        );

        if (!ctx.input.getActiveMode('status-overlay')) {
            overlayMode.activate();
        }

        ctx.input.onSlotChange('status-overlay', (activeFullId) => {
            if (!activeFullId && !isUnmounting) {
                overlayMode.activate();
            }
        });

        ctx.session.onStateChange(
            (snapshot) => {
                renderSnapshot(snapshot);
            },
            { immediate: true }
        );

        ctx.onCleanup(() => {
            isUnmounting = true;
        });
    },
});