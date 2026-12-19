// index.js
import { definePlugin, PERMISSIONS } from '@scrmux/sdk';

const SC_CONTROL_MSG_TYPE_UHID_CREATE = 12;
const SC_CONTROL_MSG_TYPE_UHID_INPUT = 13;
const SC_CONTROL_MSG_TYPE_UHID_DESTROY = 14;

const SENSITIVITY = 1.0; // 高分屏/高DPI如果觉得太快可调到 0.5 ~ 0.8
const MAX_SINGLE_DELTA = 500; // 过滤 Chromium Pointer Lock 偶发尖峰

// 自定义 UHID 设备 ID，避免与系统默认设备冲突
const UHID_DEVICE_ID = 2;
const UHID_DEVICE_NAME = 'Virtual Mouse';

// UHID Mouse HID Report Descriptor (5 buttons + X, Y, Wheel, AC Pan)
const MOUSE_REPORT_DESCRIPTOR = new Uint8Array([
    0x05, 0x01,       // Usage Page (Generic Desktop)
    0x09, 0x02,       // Usage (Mouse)
    0xA1, 0x01,       // Collection (Application)
    0x09, 0x01,       //   Usage (Pointer)
    0xA1, 0x00,       //   Collection (Physical)

    // 5 Buttons + 3 bits padding (1 byte)
    0x05, 0x09, 0x19, 0x01, 0x29, 0x05,
    0x15, 0x00, 0x25, 0x01, 0x95, 0x05, 0x75, 0x01, 0x81, 0x02,
    0x95, 0x01, 0x75, 0x03, 0x81, 0x01,

    // Relative X, Y: 升级为 16-bit signed (-32767 ~ 32767)
    0x05, 0x01,       //     Usage Page (Generic Desktop)
    0x09, 0x30,       //     Usage (X)
    0x09, 0x31,       //     Usage (Y)
    0x16, 0x01, 0x80, //     Logical Minimum (-32767, little-endian)
    0x26, 0xFF, 0x7F, //     Logical Maximum (32767, little-endian)
    0x75, 0x10,       //     Report Size (16)
    0x95, 0x02,       //     Report Count (2)
    0x81, 0x06,       //     Input (Data, Variable, Relative)

    // Wheel: 保持 8-bit signed (-127 ~ 127)
    0x09, 0x38,       //     Usage (Wheel)
    0x15, 0x81,       //     Logical Minimum (-127)
    0x25, 0x7F,       //     Logical Maximum (127)
    0x75, 0x08,       //     Report Size (8)
    0x95, 0x01,       //     Report Count (1)
    0x81, 0x06,       //     Input (Data, Variable, Relative)

    // Horizontal Wheel (AC Pan): 8-bit
    0x05, 0x0C,
    0x0A, 0x38, 0x02,
    0x15, 0x81, 0x25, 0x7F, 0x75, 0x08, 0x95, 0x01, 0x81, 0x06,

    0xC0,
    0xC0,
]);

function clampInt8(val) {
    return Math.max(-127, Math.min(127, val));
}

function clampInt16(val) {
    return Math.max(-32767, Math.min(32767, val));
}


function createUHIDCreatePacket(deviceID = UHID_DEVICE_ID) {
    const encoder = new TextEncoder();
    const nameBytes = encoder.encode(UHID_DEVICE_NAME).slice(0, 255);
    const descriptor = MOUSE_REPORT_DESCRIPTOR;

    // Header: Type(1) + ID(2) + Vendor(2) + Prod(2) + NameSize(1) + Name + DescSize(2) + Desc
    const buffer = new ArrayBuffer(8 + nameBytes.length + 2 + descriptor.length);
    const view = new DataView(buffer);
    const uint8View = new Uint8Array(buffer);

    let offset = 0;
    view.setUint8(offset, SC_CONTROL_MSG_TYPE_UHID_CREATE); offset += 1;
    view.setUint16(offset, deviceID, false); offset += 2;
    view.setUint16(offset, 0x18d1, false); offset += 2; // Vendor: Google
    view.setUint16(offset, 0x0001, false); offset += 2; // Product
    view.setUint8(offset, nameBytes.length); offset += 1;

    if (nameBytes.length > 0) {
        uint8View.set(nameBytes, offset);
        offset += nameBytes.length;
    }

    view.setUint16(offset, descriptor.length, false); offset += 2;
    uint8View.set(descriptor, offset);

    return buffer;
}

function createUHIDInputPacket(buttons, deltaX, deltaY, wheel = 0, hWheel = 0, deviceID = UHID_DEVICE_ID) {
    // 1B buttons + 2B X + 2B Y + 1B wheel + 1B hWheel = 7 bytes
    const reportSize = 7;
    const buffer = new ArrayBuffer(1 + 2 + 2 + reportSize);
    const view = new DataView(buffer);

    let offset = 0;
    view.setUint8(offset, SC_CONTROL_MSG_TYPE_UHID_INPUT); offset += 1;
    view.setUint16(offset, deviceID, false); offset += 2;   // scrcpy header: big-endian
    view.setUint16(offset, reportSize, false); offset += 2; // scrcpy header: big-endian

    view.setUint8(offset, buttons); offset += 1;
    view.setInt16(offset, clampInt16(deltaX), true); offset += 2; // HID payload: little-endian
    view.setInt16(offset, clampInt16(deltaY), true); offset += 2; // HID payload: little-endian
    view.setInt8(offset, clampInt8(wheel)); offset += 1;
    view.setInt8(offset, clampInt8(hWheel)); offset += 1;

    return buffer;
}

function createUHIDDestroyPacket(deviceID = UHID_DEVICE_ID) {
    const buffer = new ArrayBuffer(3);
    const view = new DataView(buffer);
    view.setUint8(0, SC_CONTROL_MSG_TYPE_UHID_DESTROY);
    view.setUint16(1, deviceID, false);
    return buffer;
}

export default definePlugin({
    id: 'scrmux.official.mouse-uhid',

    setup(ctx) {
        const surface = ctx.screen.getInputSurface();
        if (!surface) return;

        let enabled = false;
        let mouseButtons = 0; // bit 0=左键, bit 1=右键, bit 2=中键
        const pendingMouseMove = { deltaX: 0, deltaY: 0, wheel: 0, hWheel: 0 };
        let rafId = null;

        function sendUHID(packet) {
            ctx.net.sendUHID(packet, PERMISSIONS.INPUT_MOUSE);
        }

        function resetMovementAndButtons(sendReleaseReport = false) {
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            pendingMouseMove.deltaX = 0;
            pendingMouseMove.deltaY = 0;
            pendingMouseMove.wheel = 0;
            pendingMouseMove.hWheel = 0;

            if (mouseButtons !== 0) {
                mouseButtons = 0;
                if (sendReleaseReport && enabled) {
                    sendUHID(createUHIDInputPacket(0, 0, 0, 0, 0));
                }
            }
        }

        function flushMouse(forceSendButtons = false) {
            const dx = clampInt16(Math.trunc(pendingMouseMove.deltaX));
            const dy = clampInt16(Math.trunc(pendingMouseMove.deltaY));
            const wheel = clampInt8(Math.trunc(pendingMouseMove.wheel));
            const hWheel = clampInt8(Math.trunc(pendingMouseMove.hWheel));

            if (forceSendButtons || dx !== 0 || dy !== 0 || wheel !== 0 || hWheel !== 0) {
                sendUHID(createUHIDInputPacket(mouseButtons, dx, dy, wheel, hWheel));
                pendingMouseMove.deltaX -= dx;
                pendingMouseMove.deltaY -= dy;
                pendingMouseMove.wheel -= wheel;
                pendingMouseMove.hWheel -= hWheel;
            }
        }


        // 1. 注册到 'pointer' 互斥槽位（激活时自动通知 touch 与 scroll 让出鼠标/滚轮控制权）
        const uhidMouseMode = ctx.input.registerMode(
            'uhid',
            {
                onActivate() {
                    enabled = true;
                    btn.classList.add('active');
                    btn.setAttribute('aria-pressed', 'true');
                    resetMovementAndButtons(false);
                    sendUHID(createUHIDDestroyPacket());
                    sendUHID(createUHIDCreatePacket());
                    ctx.screen.requestPointerLock();
                },
                onDeactivate() {
                    if (!enabled) return;
                    resetMovementAndButtons(false);
                    enabled = false;
                    btn.classList.remove('active');
                    btn.setAttribute('aria-pressed', 'false');
                    sendUHID(createUHIDDestroyPacket());
                    if (ctx.screen.isPointerLocked()) {
                        ctx.screen.exitPointerLock();
                    }
                },
            },
            'pointer'
        );

        // 2. 按 id 认领 manifest.toolbarButtons 中声明的按钮并绑定切换事件
        const btn = ctx.ui.addButton({
            id: 'uhidToggleBtn',
            onClick: () => uhidMouseMode.toggle(),
        });
        btn.setAttribute('aria-pressed', 'false');

        // 3. 画布与指针锁定事件监听（全部绑定 ctx.signal，卸载时自动销毁）
        surface.addEventListener(
            'mousedown',
            (event) => {
                if (!enabled) return;
                event.preventDefault();
                event.stopPropagation();

                // 若刚按过 Esc 退出指针锁定，本次点击仅重新捕获光标，不触发远程误点击
                if (!ctx.screen.isPointerLocked()) {
                    ctx.screen.requestPointerLock();
                    return;
                }

                if (event.button === 0) mouseButtons |= 0x01; // 左键
                if (event.button === 1) mouseButtons |= 0x04; // 中键
                if (event.button === 2) mouseButtons |= 0x02; // 右键

                flushMouse(true);
            },
            { signal: ctx.signal }
        );

        surface.addEventListener(
            'mouseup',
            (event) => {
                if (!enabled) return;
                event.preventDefault();
                event.stopPropagation();

                if (event.button === 0) mouseButtons &= ~0x01;
                if (event.button === 1) mouseButtons &= ~0x04;
                if (event.button === 2) mouseButtons &= ~0x02;

                flushMouse(true);
            },
            { signal: ctx.signal }
        );

        surface.addEventListener('mousemove', (event) => {
            if (!enabled || !ctx.screen.isPointerLocked()) return;

            const mx = event.movementX || 0;
            const my = event.movementY || 0;
            if (Math.abs(mx) > MAX_SINGLE_DELTA || Math.abs(my) > MAX_SINGLE_DELTA) return;

            pendingMouseMove.deltaX += mx * SENSITIVITY;
            pendingMouseMove.deltaY += my * SENSITIVITY;
            flushMouse(false); // 立刻发送，不经过 rAF 额外等一帧
        }, { signal: ctx.signal });

        surface.addEventListener(
            'contextmenu',
            (event) => {
                if (enabled) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            },
            { signal: ctx.signal }
        );

        function normalizeWheelDelta(delta, deltaMode) {
            if (deltaMode === WheelEvent.DOM_DELTA_LINE) return delta / 3; // Firefox 默认每格约 3 行
            if (deltaMode === WheelEvent.DOM_DELTA_PAGE) return delta * 3;
            return delta / 100; // DOM_DELTA_PIXEL：Chrome/Edge 每格通常为 100~120px
        }
        surface.addEventListener(
            'wheel',
            (event) => {
                if (!enabled) return;
                event.preventDefault();
                event.stopPropagation();

                // HID Wheel 正值向上（与浏览器 deltaY 相反）
                pendingMouseMove.wheel += normalizeWheelDelta(-event.deltaY, event.deltaMode);
                // HID AC Pan 正值向右（与浏览器 deltaX 同向）
                pendingMouseMove.hWheel += normalizeWheelDelta(event.deltaX, event.deltaMode);

                flushMouse(false);
            },
            { passive: false, signal: ctx.signal }
        );

        // 用户按 Esc 退出指针锁定时，若仍有按键处于按下状态，补发释放包防止卡键
        document.addEventListener(
            'pointerlockchange',
            () => {
                if (enabled && !ctx.screen.isPointerLocked()) {
                    resetMovementAndButtons(true);
                }
            },
            { signal: ctx.signal }
        );

        document.addEventListener(
            'pointerlockerror',
            (e) => {
                console.error('Pointer lock failed', e);
            },
            { signal: ctx.signal }
        );

        // 4. 插件禁用或卸载兜底
        ctx.onCleanup(() => {
            resetMovementAndButtons(false);
            if (enabled) {
                enabled = false;
                sendUHID(createUHIDDestroyPacket());
                if (ctx.screen.isPointerLocked()) {
                    ctx.screen.exitPointerLock();
                }
            }
        });
    },
});