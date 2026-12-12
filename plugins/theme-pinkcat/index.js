// /static/capabilities/status-overlay.js
import { definePlugin } from '@scrmux/sdk';

const KAWAII_OVERLAY_CSS = `
    .scrmux-kawaii-layer {
        position: absolute;
        inset: 0;
        z-index: 45;
        display: flex;
        align-items: center;
        justify-content: center;
        background: radial-gradient(circle at 50% 42%, #261f3d 0%, #151221 75%, #0f0d18 100%);
        color: #f8f4ff;
        font-family: "Quicksand", "Nunito", "Hiragino Maru Gothic ProN", "Yu Gothic", "PingFang SC", system-ui, sans-serif;
        user-select: none;
        overflow: hidden;
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transition: opacity 0.3s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.3s ease;
    }

    .scrmux-kawaii-layer.is-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
    }

    /* 柔和波点背景纹理 */
    .scrmux-kawaii-layer::before {
        content: "";
        position: absolute;
        inset: 0;
        background-image:
            radial-gradient(rgba(255, 182, 213, 0.14) 1.5px, transparent 1.5px),
            radial-gradient(rgba(155, 231, 255, 0.12) 1.5px, transparent 1.5px);
        background-size: 36px 36px;
        background-position: 0 0, 18px 18px;
        pointer-events: none;
    }

    /* 漂浮星光装饰 */
    .scrmux-kawaii-sparkles {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .scrmux-kawaii-sparkles span {
        position: absolute;
        font-size: 16px;
        opacity: 0.55;
        animation: scrmux-twinkle 2.8s infinite ease-in-out;
    }

    .scrmux-kawaii-sparkles span:nth-child(1) { top: 22%; left: 26%; color: #ffb3d1; animation-delay: 0s; }
    .scrmux-kawaii-sparkles span:nth-child(2) { top: 26%; right: 27%; color: #9be7ff; animation-delay: 0.7s; font-size: 14px; }
    .scrmux-kawaii-sparkles span:nth-child(3) { bottom: 25%; left: 29%; color: #ffe599; animation-delay: 1.4s; font-size: 13px; }
    .scrmux-kawaii-sparkles span:nth-child(4) { bottom: 23%; right: 25%; color: #d5b8ff; animation-delay: 2.1s; }

    .scrmux-kawaii-card {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        padding: 28px 40px;
        border-radius: 26px;
        background: rgba(255, 255, 255, 0.05);
        border: 1.5px solid rgba(255, 194, 222, 0.24);
        box-shadow:
            0 18px 42px rgba(8, 6, 18, 0.55),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        text-align: center;
        max-width: 84%;
    }

    /* 猫耳小电视角色容器 */
    .scrmux-kawaii-mascot {
        width: 96px;
        height: 86px;
        margin-bottom: 2px;
        filter: drop-shadow(0 8px 16px rgba(255, 158, 199, 0.2));
    }

    .scrmux-kawaii-layer[data-state="loading"] .scrmux-kawaii-mascot {
        animation: scrmux-neko-bounce 1.15s infinite ease-in-out;
    }

    .scrmux-kawaii-layer[data-state="no-signal"] .scrmux-kawaii-mascot {
        animation: scrmux-neko-wobble 2.6s infinite ease-in-out;
        filter: drop-shadow(0 8px 16px rgba(255, 130, 155, 0.22));
    }

    .scrmux-kawaii-layer[data-state="idle"] .scrmux-kawaii-mascot {
        animation: scrmux-neko-breathe 3s infinite ease-in-out;
    }

    .neko-ear-l, .neko-ear-r {
        transform-box: fill-box;
        transform-origin: bottom center;
    }

    .scrmux-kawaii-layer[data-state="loading"] .neko-ear-l {
        animation: scrmux-ear-wiggle-l 1.15s infinite ease-in-out;
    }
    .scrmux-kawaii-layer[data-state="loading"] .neko-ear-r {
        animation: scrmux-ear-wiggle-r 1.15s infinite ease-in-out;
    }

    /* 按状态切换 SVG 表情分组 */
    .neko-face { display: none; }
    .scrmux-kawaii-layer[data-state="loading"] .neko-face-loading { display: block; }
    .scrmux-kawaii-layer[data-state="no-signal"] .neko-face-nosignal { display: block; }
    .scrmux-kawaii-layer[data-state="idle"] .neko-face-idle { display: block; }

    .neko-tear {
        animation: scrmux-tear-drop 1.6s infinite ease-in;
    }

    .neko-zzz {
        animation: scrmux-zzz-float 2.2s infinite ease-in-out;
    }

    /* 标题与跳动省略号 */
    .scrmux-kawaii-title-row {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font-size: 19px;
        font-weight: 800;
        letter-spacing: 0.12em;
        color: #fff2f7;
    }

    .scrmux-kawaii-layer[data-state="loading"] .scrmux-kawaii-title-row {
        color: #ffd1e6;
    }

    .scrmux-kawaii-layer[data-state="no-signal"] .scrmux-kawaii-title-row {
        color: #ff9bb0;
    }

    .scrmux-kawaii-dots {
        display: inline-flex;
        gap: 4px;
        margin-left: 2px;
    }

    .scrmux-kawaii-dots[hidden] {
        display: none;
    }

    .scrmux-kawaii-dots span {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #9be7ff;
        animation: scrmux-dot-hop 1s infinite ease-in-out;
    }
    .scrmux-kawaii-dots span:nth-child(2) { background: #ffb3d1; animation-delay: 0.16s; }
    .scrmux-kawaii-dots span:nth-child(3) { background: #ffe599; animation-delay: 0.32s; }

    /* 胶囊副标题 */
    .scrmux-kawaii-pill {
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: #d7cde8;
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.09);
        padding: 5px 14px;
        border-radius: 999px;
        line-height: 1.4;
        word-break: break-word;
    }

    .scrmux-kawaii-actions {
        margin-top: 6px;
        display: flex;
        gap: 10px;
    }

    .scrmux-kawaii-actions[hidden] {
        display: none;
    }

    /* 糖果胶囊重连按钮 */
    .scrmux-kawaii-btn {
        appearance: none;
        border: none;
        background: linear-gradient(135deg, #ff9ec7 0%, #ff7ea8 100%);
        color: #241320;
        font-family: inherit;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        padding: 9px 22px;
        border-radius: 999px;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(255, 134, 178, 0.35);
        transition: transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease, filter 0.18s ease;
    }

    .scrmux-kawaii-btn:hover {
        transform: translateY(-2px) scale(1.03);
        box-shadow: 0 8px 22px rgba(255, 134, 178, 0.5);
        filter: brightness(1.05);
    }

    .scrmux-kawaii-btn:active {
        transform: translateY(0) scale(0.96);
    }

    @keyframes scrmux-neko-bounce {
        0%, 100% { transform: translateY(0) scale(1, 1); }
        35% { transform: translateY(-9px) scale(0.97, 1.04); }
        70% { transform: translateY(1px) scale(1.03, 0.96); }
    }

    @keyframes scrmux-neko-wobble {
        0%, 100% { transform: rotate(0deg); }
        25% { transform: rotate(-3deg); }
        75% { transform: rotate(3deg); }
    }

    @keyframes scrmux-neko-breathe {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.03); }
    }

    @keyframes scrmux-ear-wiggle-l {
        0%, 100% { transform: rotate(0deg); }
        35% { transform: rotate(-8deg); }
    }

    @keyframes scrmux-ear-wiggle-r {
        0%, 100% { transform: rotate(0deg); }
        35% { transform: rotate(8deg); }
    }

    @keyframes scrmux-dot-hop {
        0%, 80%, 100% { transform: translateY(0); opacity: 0.55; }
        40% { transform: translateY(-5px); opacity: 1; }
    }

    @keyframes scrmux-twinkle {
        0%, 100% { transform: scale(0.85) rotate(0deg); opacity: 0.3; }
        50% { transform: scale(1.15) rotate(12deg); opacity: 0.85; }
    }

    @keyframes scrmux-tear-drop {
        0% { transform: translateY(0); opacity: 0.95; }
        80% { transform: translateY(7px); opacity: 0.7; }
        100% { transform: translateY(10px); opacity: 0; }
    }

    @keyframes scrmux-zzz-float {
        0%, 100% { transform: translate(0, 0); opacity: 0.5; }
        50% { transform: translate(3px, -4px); opacity: 1; }
    }
`;

const NEKO_MASCOT_SVG = `
<svg class="scrmux-kawaii-mascot" viewBox="0 0 120 108" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- 左猫耳 -->
    <g class="neko-ear-l">
        <path d="M24 38 L18 12 C17 8 22 6 25 9 L44 25 Z" fill="#ffb3d1" stroke="#ffd8e8" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M25 32 L22 17 L36 27 Z" fill="#ff7ea8"/>
    </g>
    <!-- 右猫耳 -->
    <g class="neko-ear-r">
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
    <g class="neko-face neko-face-loading">
        <path d="M36 55 Q42 47 48 55" stroke="#9be7ff" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M72 55 Q78 47 84 55" stroke="#9be7ff" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M54 61 Q60 67 66 61" stroke="#ffb3d1" stroke-width="3" stroke-linecap="round"/>
        <!-- 头顶小爱心 -->
        <path d="M60 15 C58 11 52 12 52 16 C52 20 60 24 60 24 C60 24 68 20 68 16 C68 12 62 11 60 15 Z" fill="#ff85b3"/>
    </g>

    <!-- 2. No-Signal 委屈断连表情 (> ︿ < + 泪滴) -->
    <g class="neko-face neko-face-nosignal">
        <path d="M36 49 L46 54 L36 59" stroke="#ff9bb0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M84 49 L74 54 L84 59" stroke="#ff9bb0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M53 66 Q60 60 67 66" stroke="#ff9bb0" stroke-width="3" stroke-linecap="round"/>
        <path class="neko-tear" d="M33 61 C33 61 30 66 33 68 C36 66 33 61 33 61 Z" fill="#9be7ff"/>
    </g>

    <!-- 3. Idle 待机打瞌睡表情 (- ᴗ - + zZ) -->
    <g class="neko-face neko-face-idle">
        <path d="M36 55 L48 55" stroke="#d5b8ff" stroke-width="3" stroke-linecap="round"/>
        <path d="M72 55 L84 55" stroke="#d5b8ff" stroke-width="3" stroke-linecap="round"/>
        <path d="M55 62 Q60 66 65 62" stroke="#ffb3d1" stroke-width="2.8" stroke-linecap="round"/>
        <text class="neko-zzz" x="86" y="46" fill="#9be7ff" font-size="11" font-weight="800">zZ</text>
    </g>

    <!-- 底部小肉垫脚丫 -->
    <rect x="34" y="92" width="14" height="6" rx="3" fill="#ffb3d1"/>
    <rect x="72" y="92" width="14" height="6" rx="3" fill="#ffb3d1"/>
</svg>
`;

export default definePlugin({
    id: 'scrmux.official.status-overlay',
    name: 'Kawaii Session Status Overlay',
    version: '1.0.0',
    description: 'Cute neko-monitor NOW LOADING and NO SIGNAL overlay for connection states.',
    author: 'scrmux',
    scope: 'global',
    permissions: ['ui:overlay'],

    setup(ctx) {
        ctx.ui.injectStyle(KAWAII_OVERLAY_CSS);

        const layer = ctx.ui.createOverlay('scrmux-kawaii-layer');
        layer.style.cssText = '';

        const sparkles = document.createElement('div');
        sparkles.className = 'scrmux-kawaii-sparkles';
        sparkles.innerHTML = '<span>✦</span><span>♡</span><span>★</span><span>✦</span>';

        const card = document.createElement('div');
        card.className = 'scrmux-kawaii-card';

        const mascotWrap = document.createElement('div');
        mascotWrap.innerHTML = NEKO_MASCOT_SVG.trim();
        const mascotEl = mascotWrap.firstElementChild;

        const titleRow = document.createElement('div');
        titleRow.className = 'scrmux-kawaii-title-row';
        const titleText = document.createElement('span');
        const dots = document.createElement('span');
        dots.className = 'scrmux-kawaii-dots';
        dots.innerHTML = '<span></span><span></span><span></span>';
        titleRow.append(titleText, dots);

        const subPill = document.createElement('div');
        subPill.className = 'scrmux-kawaii-pill';

        const actions = document.createElement('div');
        actions.className = 'scrmux-kawaii-actions';
        actions.hidden = true;

        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.className = 'scrmux-kawaii-btn';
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
            'kawaii',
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