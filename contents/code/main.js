/*
    KWin Shade
    Copyright (c) 2026 John Dowling
    SPDX-License-Identifier: MIT

    Roll a window up to its titlebar when the mouse wheel is used on
    that titlebar, and restore it on the opposite scroll.

    Plasma 6.8 does not shade Wayland windows, and the titlebar wheel
    actions no longer include shade. KWin still handles a vertical wheel
    on the titlebar itself. With CommandTitlebarWheel set to
    "Change opacity", scroll up raises opacity and scroll down lowers it.
    This script treats that step as the wheel direction, puts the opacity
    back, and resizes the window to its titlebar or restores the size it
    had before.

    A fully opaque window cannot become more opaque, so while the pointer
    is on its titlebar the script nudges opacity to 0.999. That step is
    below one 8-bit opacity level, and it is restored when the pointer
    leaves the titlebar.
*/

var rolled = {};
var nudgedWindow = null;
var nudgedFrom = null;
var suppress = null;
var gestureDir = 0;
var gestureAt = 0;
var depth = 0;

var HEADROOM = 0.999;
var FLOOR = 0.2;
var DELTA_MIN = 0.00005;
var REVERSE_LOCK_MS = 160;

function idOf(window) {
    return String(window.internalId);
}

function eligible(window) {
    if (!window || window.deleted || window.minimized) {
        return false;
    }
    if (window.fullScreen || window.noBorder || !window.resizeable) {
        return false;
    }
    if (window.dock || window.desktopWindow || window.popupWindow || window.tooltip
        || window.notification || window.criticalNotification || window.appletPopup
        || window.menu || window.dropdownMenu || window.comboBox || window.splash
        || window.onScreenDisplay || window.utility) {
        return false;
    }
    return window.normalWindow || window.dialog;
}

function barHeight(window) {
    var frame = window.frameGeometry;
    var client = window.clientGeometry;
    var height = frame.height - client.height;
    if (!(height >= 20 && height <= 120)) {
        height = 40;
    }
    return height;
}

function pointerOnTitlebar(window) {
    if (!window) {
        return false;
    }
    var saved = rolled[idOf(window)];
    if (!eligible(window) && !saved) {
        return false;
    }
    var pos = workspace.cursorPos;
    var frame = window.frameGeometry;
    if (pos.x < frame.x - 2 || pos.x > frame.x + frame.width + 2) {
        return false;
    }
    if (pos.y < frame.y - 2 || pos.y > frame.y + frame.height + 2) {
        return false;
    }
    var bar = saved ? saved.bar : barHeight(window);
    if (saved && saved.applied && frame.height <= bar + 20) {
        return true;
    }
    return pos.y <= frame.y + bar + 6;
}

function windowUnderPointer() {
    var list = workspace.windowAt(workspace.cursorPos, 1);
    if (!list || list.length < 1) {
        return null;
    }
    return list[0];
}

function writeOpacity(window, value) {
    if (!window || window.deleted) {
        return;
    }
    if (Math.abs(window.opacity - value) < 0.0002) {
        return;
    }
    suppress = {
        id: idOf(window),
        value: value,
        until: Date.now() + 300
    };
    window.opacity = value;
}

function ownOpacityChange(window) {
    if (!suppress || suppress.id !== idOf(window)) {
        return false;
    }
    if (Date.now() > suppress.until) {
        suppress = null;
        return false;
    }
    if (Math.abs(window.opacity - suppress.value) < 0.0015) {
        suppress = null;
        return true;
    }
    return false;
}

function acceptGesture(dir) {
    var now = Date.now();
    if (gestureDir === -dir && now - gestureAt < REVERSE_LOCK_MS) {
        return false;
    }
    gestureDir = dir;
    gestureAt = now;
    return true;
}

function writeFrame(window, rect) {
    window.frameGeometry = rect;
}

function clearNudge() {
    var window = nudgedWindow;
    var from = nudgedFrom;
    nudgedWindow = null;
    nudgedFrom = null;
    if (!window || window.deleted || from === null) {
        return;
    }
    writeOpacity(window, from);
}

function syncNudge() {
    var window = null;
    try {
        window = windowUnderPointer();
    } catch (e) {
        window = null;
    }
    var onBar = window && pointerOnTitlebar(window);
    if (onBar && nudgedWindow === window) {
        return;
    }
    if (nudgedWindow) {
        clearNudge();
    }
    if (!onBar) {
        return;
    }
    var opacity = window.opacity;
    if (opacity >= 0.998) {
        nudgedWindow = window;
        nudgedFrom = opacity;
        writeOpacity(window, HEADROOM);
    } else if (opacity <= 0.1) {
        nudgedWindow = window;
        nudgedFrom = opacity;
        writeOpacity(window, FLOOR);
    }
}

function maximizedFlags(window) {
    var horizontal = false;
    var vertical = false;
    try {
        horizontal = window.maximizeHorizontal === true;
        vertical = window.maximizeVertical === true;
    } catch (e) {
        horizontal = false;
        vertical = false;
    }
    return { horizontal: horizontal, vertical: vertical };
}

function rollUp(window) {
    if (!eligible(window) || !acceptGesture(1)) {
        return;
    }
    var id = idOf(window);
    if (rolled[id]) {
        return;
    }
    var frame = window.frameGeometry;
    var bar = barHeight(window);
    if (frame.height < bar + 48) {
        return;
    }
    var max = maximizedFlags(window);
    rolled[id] = {
        x: frame.x,
        y: frame.y,
        width: frame.width,
        height: frame.height,
        bar: bar,
        maxH: max.horizontal,
        maxV: max.vertical,
        applied: false,
        tries: 0,
        since: Date.now()
    };
    if (max.horizontal || max.vertical) {
        try {
            window.setMaximize(false, false);
        } catch (e) {
        }
    }
    writeFrame(window, {
        x: frame.x,
        y: frame.y,
        width: frame.width,
        height: bar
    });
}

function rollDown(window) {
    if (!acceptGesture(-1)) {
        return;
    }
    var id = idOf(window);
    var saved = rolled[id];
    if (!saved) {
        return;
    }
    delete rolled[id];
    if (saved.maxH || saved.maxV) {
        try {
            window.setMaximize(saved.maxV, saved.maxH);
            return;
        } catch (e) {
        }
    }
    writeFrame(window, {
        x: saved.x,
        y: saved.y,
        width: saved.width,
        height: saved.height
    });
}

function oldOpacityOf(first, second) {
    if (typeof first === "number") {
        return first;
    }
    if (typeof second === "number") {
        return second;
    }
    return null;
}

function onOpacityChanged(window, first, second) {
    if (depth > 3 || !window || window.deleted) {
        return;
    }
    depth = depth + 1;
    try {
        if (ownOpacityChange(window)) {
            return;
        }
        if (!pointerOnTitlebar(window)) {
            return;
        }
        var previous = oldOpacityOf(first, second);
        if (previous === null) {
            return;
        }
        var delta = window.opacity - previous;
        writeOpacity(window, previous);
        if (delta > DELTA_MIN) {
            rollUp(window);
        } else if (delta < -DELTA_MIN) {
            rollDown(window);
        }
        syncNudge();
    } finally {
        depth = depth - 1;
    }
}

function reinforce(window, saved, frame) {
    writeFrame(window, {
        x: frame.x,
        y: frame.y,
        width: frame.width,
        height: saved.bar
    });
}

function onFrameGeometryChanged(window) {
    if (!window || window.deleted) {
        return;
    }
    var saved = rolled[idOf(window)];
    if (!saved) {
        return;
    }
    var frame = window.frameGeometry;
    if (frame.height <= saved.bar + 20) {
        if (!saved.applied) {
            saved.applied = true;
            saved.tries = 0;
            saved.anchorX = frame.x;
            saved.anchorY = frame.y;
            saved.anchorW = frame.width;
            return;
        }
        var dx = frame.x - saved.anchorX;
        var dy = frame.y - saved.anchorY;
        var dw = frame.width - saved.anchorW;
        if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1 || Math.abs(dw) >= 1) {
            saved.x = saved.x + dx;
            saved.y = saved.y + dy;
            saved.width = saved.width + dw;
            saved.anchorX = frame.x;
            saved.anchorY = frame.y;
            saved.anchorW = frame.width;
        }
        return;
    }
    if (!saved.applied) {
        if (Date.now() - saved.since < 500 && saved.tries < 3) {
            saved.tries = saved.tries + 1;
            reinforce(window, saved, frame);
            return;
        }
        delete rolled[idOf(window)];
        return;
    }
    saved.tries = saved.tries + 1;
    if (saved.tries > 5) {
        delete rolled[idOf(window)];
        return;
    }
    reinforce(window, saved, frame);
}

function forget(window) {
    if (!window) {
        return;
    }
    delete rolled[idOf(window)];
    if (nudgedWindow === window) {
        nudgedWindow = null;
        nudgedFrom = null;
    }
}

function watch(window) {
    if (!window) {
        return;
    }
    try {
        window.opacityChanged.connect(function (first, second) {
            onOpacityChanged(window, first, second);
        });
    } catch (e) {
    }
    try {
        window.frameGeometryChanged.connect(function () {
            onFrameGeometryChanged(window);
        });
    } catch (e2) {
    }
    try {
        window.closed.connect(function () {
            forget(window);
        });
    } catch (e3) {
    }
}

function watchExisting() {
    var windows = workspace.stackingOrder;
    for (var i = 0; i < windows.length; i++) {
        watch(windows[i]);
    }
}

workspace.windowAdded.connect(watch);
try {
    workspace.cursorPosChanged.connect(syncNudge);
} catch (e) {
}
try {
    workspace.windowRemoved.connect(forget);
} catch (e2) {
}
watchExisting();
syncNudge();
