// /pinkribbon.js
import { definePlugin } from '@scrmux/sdk';
import styles from './style.css';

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
    id: 'scrmux.theme.pinkribbon',

    setup(ctx) {
        ctx.ui.injectStyle(styles);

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
            if (!slotActive) {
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

        // 外部主题直接抢占激活权，覆盖内置默认层
        overlayMode.activate();

        ctx.session.onStateChange(
            (snapshot) => renderSnapshot(snapshot),
            { immediate: true }
        );

        ctx.onCleanup(() => {
            isUnmounting = true;
        });
    },
});