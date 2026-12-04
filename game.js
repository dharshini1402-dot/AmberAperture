"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const LEVELS = [
    {
        name: "First Exposure",
        time: 70,
        focus: 75,
        iris: [68, 42],
        mirrors: [45, 135],
        dripInterval: Infinity
    },
    {
        name: "Resin Run",
        time: 85,
        focus: 82,
        iris: [74, 36],
        mirrors: [90, 45],
        dripInterval: 1.25
    }
];

const state = {
    level: 0,
    screen: "start",
    focus: 50,
    iris: [50, 50],
    mirrors: [0, 90],
    selectedAperture: 0,
    selectedMirror: 0,
    timeLeft: LEVELS[0].time,
    sceneTime: 0,
    drops: [],
    dust: [],
    nextDropAt: 0,
    message: "Tune both apertures and align the mirror switches.",
    messageTime: 4,
    flash: 0
};

let width = window.innerWidth;
let height = window.innerHeight;
let lastFrame = 0;
let nextDropId = 0;
let hitAreas = [];

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function currentLevel() {
    return LEVELS[state.level];
}

function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    createDust();
}

function createDust() {
    state.dust = [];
    for (let i = 0; i < 48; i++) {
        state.dust.push({
            x: Math.random() * width,
            y: Math.random() * height,
            radius: 0.7 + Math.random() * 1.4,
            speed: 5 + Math.random() * 13,
            phase: Math.random() * Math.PI * 2
        });
    }
}

function layout() {
    const centerY = clamp(height * 0.51, 205, height - 180);
    const margin = Math.min(110, width * 0.09);
    const span = Math.max(100, width - margin * 2);
    return {
        centerY,
        sourceX: margin,
        mirror1X: margin + span * 0.235,
        node1X: margin + span * 0.405,
        node2X: margin + span * 0.595,
        mirror2X: margin + span * 0.765,
        targetX: width - margin,
        topCardY: 18,
        bottomY: height - 106,
        nodeRadius: clamp(width * 0.045, 36, 54)
    };
}

function setMessage(text, duration = 2.8) {
    state.message = text;
    state.messageTime = duration;
}

function addHitArea(x, y, w, h, action, data = null) {
    hitAreas.push({ x, y, w, h, action, data });
}

function isInside(pointX, pointY, box) {
    return pointX >= box.x && pointX <= box.x + box.w
        && pointY >= box.y && pointY <= box.y + box.h;
}

function modalButtonBounds() {
    const panelH = 230;
    const panelY = (height - panelH) / 2;
    const buttonW = Math.min(188, width - 84);
    const buttonH = 48;
    return {
        x: (width - buttonW) / 2,
        y: panelY + 158,
        w: buttonW,
        h: buttonH
    };
}

function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * width / rect.width,
        y: (event.clientY - rect.top) * height / rect.height
    };
}

function setFocus(value) {
    state.focus = Math.round(clamp(value, 0, 100));
}

function setIris(index, value) {
    state.iris[index] = Math.round(clamp(value, 0, 100));
}

function toggleMirror(index) {
    state.mirrors[index] = (state.mirrors[index] + 45) % 360;
    state.selectedMirror = index;
    state.flash = 0.16;
    setMessage(`Mirror ${index + 1} rotated to ${state.mirrors[index]}°.`);
}

function resetGame() {
    state.level = 0;
    state.screen = "playing";
    state.focus = 50;
    state.iris = [50, 50];
    state.mirrors = [0, 90];
    state.selectedAperture = 0;
    state.selectedMirror = 0;
    state.timeLeft = LEVELS[0].time;
    state.drops = [];
    state.clogs = [0, 0];
    state.nextDropAt = 0;
    state.message = "Tune both apertures and align the mirror switches.";
    state.messageTime = 4;
    state.flash = 0;
}

function beginLevel(index) {
    state.level = index;
    state.screen = "playing";
    state.focus = 50;
    state.iris = [50, 50];
    state.mirrors = index === 0 ? [0, 90] : [0, 0];
    state.selectedAperture = 0;
    state.selectedMirror = 0;
    state.timeLeft = LEVELS[index].time;
    state.drops = [];
    state.clogs = [0, 0];
    state.nextDropAt = state.sceneTime + 1;
    state.message = index === 0
        ? "Tune both apertures and align the mirror switches."
        : "Tap resin drips before they hit an iris. Use CLEAR if one clogs.";
    state.messageTime = 5;
    state.flash = 0;
}

function adjustFocus(amount) {
    setFocus(state.focus + amount);
}

function adjustSelectedIris(amount) {
    const index = state.selectedAperture;
    setIris(index, state.iris[index] + amount);
}

function handleKeyDown(event) {
    if (event.code === "Space") {
        event.preventDefault();
    }
    if (event.repeat) {
        return;
    }

    if (state.screen === "start") {
        if (event.code === "Space" || event.code === "Enter") {
            resetGame();
        }
        return;
    }

    if (event.code === "KeyP" || event.code === "Escape") {
        if (state.screen === "playing") {
            state.screen = "paused";
        } else if (state.screen === "paused") {
            state.screen = "playing";
        }
        return;
    }

    if (event.code === "KeyR") {
        if (state.screen === "won") {
            resetGame();
        } else {
            beginLevel(state.level);
        }
        return;
    }

    if (state.screen === "paused") {
        if (event.code === "Space" || event.code === "Enter") {
            state.screen = "playing";
        }
        return;
    }

    if (state.screen === "levelComplete") {
        if (event.code === "Space" || event.code === "Enter") {
            beginLevel(state.level + 1);
        }
        return;
    }
    if (state.screen === "won") {
        if (event.code === "Space" || event.code === "Enter") {
            resetGame();
        }
        return;
    }
    if (state.screen === "lost") {
        if (event.code === "Space" || event.code === "Enter") {
            beginLevel(state.level);
        }
        return;
    }

    if (event.code === "KeyA" || event.code === "ArrowLeft") {
        adjustFocus(-1);
    } else if (event.code === "KeyD" || event.code === "ArrowRight") {
        adjustFocus(1);
    } else if (event.code === "KeyW" || event.code === "ArrowUp") {
        adjustSelectedIris(2);
    } else if (event.code === "KeyS" || event.code === "ArrowDown") {
        adjustSelectedIris(-2);
    } else if (event.code === "Tab") {
        event.preventDefault();
        state.selectedAperture = 1 - state.selectedAperture;
    } else if (event.code === "KeyM" || event.code === "KeyE") {
        toggleMirror(state.selectedMirror);
    } else if (event.code === "KeyQ") {
        state.selectedMirror = 0;
        toggleMirror(0);
    } else if (event.code === "KeyF") {
        state.selectedMirror = 1;
        toggleMirror(1);
    } else if (event.code === "Space" || event.code === "Enter") {
        attemptCapture();
    } else if (event.code === "KeyC") {
        clearSelectedClog();
    }
}

function handlePointerDown(event) {
    const point = pointerPosition(event);

    if (state.screen === "start") {
        if (isInside(point.x, point.y, modalButtonBounds())) {
            resetGame();
        }
        return;
    }

    if (state.screen === "paused") {
        if (isInside(point.x, point.y, modalButtonBounds())) {
            state.screen = "playing";
        }
        return;
    }

    if (state.screen === "levelComplete") {
        if (isInside(point.x, point.y, modalButtonBounds())) {
            beginLevel(state.level + 1);
        }
        return;
    }
    if (state.screen === "won") {
        if (isInside(point.x, point.y, modalButtonBounds())) {
            resetGame();
        }
        return;
    }
    if (state.screen === "lost") {
        if (isInside(point.x, point.y, modalButtonBounds())) {
            beginLevel(state.level);
        }
        return;
    }

    for (const drop of state.drops) {
        if (Math.hypot(point.x - drop.x, point.y - drop.y) < drop.radius + 12) {
            state.drops = state.drops.filter((item) => item.id !== drop.id);
            state.timeLeft = Math.min(currentLevel().time, state.timeLeft + 1);
            state.flash = 0.2;
            setMessage("Resin drip cleared before impact. +1 second.");
            return;
        }
    }

    for (let i = hitAreas.length - 1; i >= 0; i--) {
        const area = hitAreas[i];
        if (isInside(point.x, point.y, area)) {
            runAction(area.action, area.data, point);
            return;
        }
    }

    const scene = layout();
    for (let i = 0; i < 2; i++) {
        const nodeX = i === 0 ? scene.node1X : scene.node2X;
        if (Math.hypot(point.x - nodeX, point.y - scene.centerY) < scene.nodeRadius + 10) {
            state.selectedAperture = i;
            return;
        }
    }
    for (let i = 0; i < 2; i++) {
        const mirrorX = i === 0 ? scene.mirror1X : scene.mirror2X;
        if (Math.hypot(point.x - mirrorX, point.y - scene.centerY) < 44) {
            toggleMirror(i);
            return;
        }
    }
}

function runAction(action, data, point) {
    if (action === "focusSlider") {
        const ratio = clamp((point.x - data.x) / data.w, 0, 1);
        setFocus(ratio * 100);
    } else if (action === "irisSlider") {
        const ratio = clamp((point.x - data.x) / data.w, 0, 1);
        setIris(data.index, ratio * 100);
    } else if (action === "focusDown") {
        adjustFocus(-1);
    } else if (action === "focusUp") {
        adjustFocus(1);
    } else if (action === "irisDown") {
        adjustSelectedIris(-2);
    } else if (action === "irisUp") {
        adjustSelectedIris(2);
    } else if (action === "selectAperture") {
        state.selectedAperture = data;
    } else if (action === "toggleMirror") {
        toggleMirror(data);
    } else if (action === "capture") {
        attemptCapture();
    } else if (action === "clearClog") {
        clearSelectedClog();
    } else if (action === "pause") {
        state.screen = "paused";
    }
}

function clearSelectedClog() {
    const node = state.selectedAperture;
    if (state.clogs && state.clogs[node] > state.sceneTime) {
        state.clogs[node] = state.sceneTime;
        state.timeLeft = Math.max(0, state.timeLeft - 3);
        setMessage("Hardened resin cleared. 3 seconds lost.");
    } else {
        setMessage(`Aperture ${node + 1} is clear.`);
    }
}

function attemptCapture() {
    const level = currentLevel();
    const focusReady = Math.abs(state.focus - level.focus) <= 1;
    const irisReady = state.iris.every((value, index) => Math.abs(value - level.iris[index]) <= 2);
    const mirrorsReady = state.mirrors.every((value, index) => value === level.mirrors[index]);
    const aperturesClear = !state.clogs || state.clogs.every((endTime) => endTime <= state.sceneTime);

    if (focusReady && irisReady && mirrorsReady && aperturesClear) {
        state.flash = 0.75;
        state.screen = state.level === 0 ? "levelComplete" : "won";
        setMessage(state.level === 0 ? "Silhouette captured. Level 2 is ready." : "Both silhouettes captured!");
        return;
    }

    const missing = [];
    if (!focusReady) missing.push("focus");
    if (!irisReady) missing.push("iris");
    if (!mirrorsReady) missing.push("mirror switches");
    if (!aperturesClear) missing.push("clear apertures");
    setMessage(`Not ready: adjust ${missing.join(", ")}.`);
    state.flash = 0.18;
}

function circleCollision(ax, ay, ar, bx, by, br) {
    const dx = ax - bx;
    const dy = ay - by;
    const radius = ar + br;
    return dx * dx + dy * dy <= radius * radius;
}

function updateDrips(delta, scene) {
    const level = currentLevel();
    if (!Number.isFinite(level.dripInterval)) {
        return;
    }

    if (state.sceneTime >= state.nextDropAt) {
        const xOptions = [
            scene.node1X - 20,
            scene.node1X + 16,
            scene.node2X - 14,
            scene.node2X + 20,
            (scene.node1X + scene.node2X) / 2
        ];
        state.drops.push({
            id: nextDropId++,
            x: xOptions[Math.floor(Math.random() * xOptions.length)],
            y: -20,
            radius: 8 + Math.random() * 5,
            speed: 65 + Math.random() * 45,
            wobble: Math.random() * Math.PI * 2
        });
        state.nextDropAt = state.sceneTime + level.dripInterval + Math.random() * 0.55;
    }

    const updatedDrops = [];
    for (const drop of state.drops) {
        drop.y += drop.speed * delta;
        drop.x += Math.sin(state.sceneTime * 2.4 + drop.wobble) * 10 * delta;

        let hitNode = -1;
        for (let i = 0; i < 2; i++) {
            const nodeX = i === 0 ? scene.node1X : scene.node2X;
            if (circleCollision(drop.x, drop.y, drop.radius, nodeX, scene.centerY, scene.nodeRadius * 0.62)) {
                hitNode = i;
                break;
            }
        }

        if (hitNode !== -1) {
            if (!state.clogs) state.clogs = [0, 0];
            state.clogs[hitNode] = state.sceneTime + 4;
            state.timeLeft = Math.max(0, state.timeLeft - 4);
            state.flash = 0.3;
            setMessage(`Aperture ${hitNode + 1} clogged! Press C to clear it (cost: 3 sec).`);
            continue;
        }

        if (drop.y < height + 24) {
            updatedDrops.push(drop);
        }
    }
    state.drops = updatedDrops;
}

function update(delta) {
    if (state.screen === "paused") {
        return;
    }

    state.sceneTime += delta;
    state.flash = Math.max(0, state.flash - delta);
    state.messageTime = Math.max(0, state.messageTime - delta);

    if (state.screen !== "playing") {
        return;
    }

    const previousTimeLeft = state.timeLeft;
    state.timeLeft = Math.max(0, state.timeLeft - delta);
    if (previousTimeLeft > 15 && state.timeLeft <= 15 && state.timeLeft > 0) {
        setMessage("15 seconds left! Capture soon.");
    }
    if (state.timeLeft <= 0) {
        state.screen = "lost";
        setMessage("The light faded before the silhouette could be captured.");
        return;
    }
    updateDrips(delta, layout());
}

function roundedRect(x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#533018");
    sky.addColorStop(0.47, "#29150c");
    sky.addColorStop(1, "#100805");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = "#d18c42";
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
        const x = width * i / 8;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.sin(i * 2) * 25, height * 0.18);
        ctx.stroke();
    }
    ctx.restore();

    drawRockSilhouette(0, 0, width * 0.18, height * 0.28, true);
    drawRockSilhouette(width * 0.82, 0, width * 0.18, height * 0.3, true);

    const floorY = height * 0.79;
    const floor = ctx.createLinearGradient(0, floorY, 0, height);
    floor.addColorStop(0, "rgba(132,79,37,.7)");
    floor.addColorStop(1, "rgba(18,8,4,.98)");
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.moveTo(0, floorY + 10);
    ctx.quadraticCurveTo(width * 0.48, floorY - 38, width, floorY + 10);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#d28a3b";
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
        const x = width * i / 6;
        ctx.beginPath();
        ctx.moveTo(x, floorY + 30);
        ctx.lineTo(x + 24, height);
        ctx.stroke();
    }
    ctx.restore();
}

function drawRockSilhouette(x, y, w, h, ceiling) {
    ctx.save();
    ctx.fillStyle = "rgba(12,7,5,.82)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    if (ceiling) {
        ctx.lineTo(x + w, y + h * 0.45);
        ctx.lineTo(x + w * 0.76, y + h * 0.55);
        ctx.lineTo(x + w * 0.63, y + h * 0.34);
        ctx.lineTo(x + w * 0.48, y + h * 0.72);
        ctx.lineTo(x + w * 0.34, y + h * 0.46);
        ctx.lineTo(x + w * 0.17, y + h * 0.66);
        ctx.lineTo(x, y + h * 0.42);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawAmbient(delta) {
    for (const mote of state.dust) {
        mote.y -= mote.speed * delta;
        if (mote.y < -4) {
            mote.y = height + 4;
            mote.x = Math.random() * width;
        }
        ctx.globalAlpha = 0.12 + (Math.sin(state.sceneTime * 1.6 + mote.phase) + 1) * 0.12;
        ctx.fillStyle = mote.phase > 3 ? "#ffe8a6" : "#df963e";
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    const glow = ctx.createRadialGradient(width * 0.5, height * 0.46, 10, width * 0.5, height * 0.46, width * 0.65);
    glow.addColorStop(0, "rgba(222,143,54,.05)");
    glow.addColorStop(1, "rgba(0,0,0,.52)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
}

function drawCrystal(x, y) {
    const pulse = 1 + Math.sin(state.sceneTime * 3) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = "#ffd45b";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#d89b37";
    ctx.beginPath();
    ctx.moveTo(0, -38 * pulse);
    ctx.lineTo(30, -10);
    ctx.lineTo(22, 32);
    ctx.lineTo(-22, 32);
    ctx.lineTo(-30, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffedb2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(0, 30);
    ctx.moveTo(-25, -8);
    ctx.lineTo(0, 9);
    ctx.lineTo(25, -8);
    ctx.stroke();
    ctx.restore();
}

function mirrorReady(index) {
    return state.mirrors[index] === currentLevel().mirrors[index];
}

function drawMirror(x, y, index) {
    const selected = state.selectedMirror === index;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = selected ? "rgba(255,215,132,.72)" : "rgba(235,202,153,.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 37, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(state.mirrors[index] * Math.PI / 180);
    ctx.shadowColor = mirrorReady(index) ? "#fff0a8" : "#c57a35";
    ctx.shadowBlur = 13;
    ctx.strokeStyle = mirrorReady(index) ? "#fff5db" : "#c7a77e";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(28, 0);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(255,241,207,.82)";
    ctx.font = "600 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`SWITCH ${index + 1}  ${state.mirrors[index]}°`, x, y + 60);
    ctx.textAlign = "left";
}

function drawIrisNode(x, y, index, radius) {
    const open = state.iris[index] / 100;
    const innerRadius = radius * (0.18 + open * 0.56);
    const jammed = Boolean(state.clogs && state.clogs[index] > state.sceneTime);
    const ready = Math.abs(state.iris[index] - currentLevel().iris[index]) <= 2;
    const selected = state.selectedAperture === index;

    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = jammed ? "#ff674c" : "#eab35c";
    ctx.shadowBlur = selected ? 20 : 10;

    ctx.fillStyle = jammed ? "#743b2b" : "#654b35";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = selected ? "#ffe5a0" : "rgba(255,224,168,.62)";
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
    ctx.stroke();

    for (let blade = 0; blade < 8; blade++) {
        const angle = blade * Math.PI / 4 + state.sceneTime * 0.025;
        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle = jammed ? "#cb6850" : (ready ? "#d9a85d" : "#9c7951");
        ctx.beginPath();
        ctx.moveTo(innerRadius * 0.72, -3);
        ctx.lineTo(radius * 0.87, -radius * 0.22);
        ctx.lineTo(radius * 0.87, radius * 0.22);
        ctx.lineTo(innerRadius * 0.72, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    ctx.fillStyle = "#130b07";
    ctx.beginPath();
    ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
    ctx.fill();

    if (jammed) {
        ctx.fillStyle = "#ffd0a1";
        ctx.font = "700 11px Arial";
        ctx.textAlign = "center";
        ctx.fillText(`CLOGGED ${Math.ceil(state.clogs[index] - state.sceneTime)}s`, 0, radius + 23);
        ctx.textAlign = "left";
    }
    ctx.restore();

    ctx.fillStyle = ready ? "#a5e3b1" : "#f2cb85";
    ctx.font = "700 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`APERTURE ${index + 1}`, x, y + radius + 24);
    ctx.fillStyle = "rgba(255,255,255,.82)";
    ctx.font = "12px Arial";
    ctx.fillText(`IRIS ${state.iris[index]}%  /  TARGET ${currentLevel().iris[index]}%`, x, y + radius + 41);
    ctx.textAlign = "left";
}

function drawTarget(x, y) {
    const ready = Math.abs(state.focus - currentLevel().focus) <= 1;
    const silhouetteBlur = clamp(Math.abs(state.focus - currentLevel().focus) / 7, 0, 7);
    ctx.save();
    ctx.translate(x, y);
    ctx.filter = `blur(${silhouetteBlur}px)`;
    ctx.shadowColor = "#f4c16d";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#bd8b48";
    roundedRect(-34, -52, 68, 104, 10);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#28170c";
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ready ? "#a4e7b5" : "rgba(255,230,179,.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 35, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#ffe1a0";
    ctx.font = "700 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("SILHOUETTE", x, y + 72);
    ctx.textAlign = "left";
}

function drawBeam(scene) {
    const firstMirror = mirrorReady(0);
    const secondMirror = mirrorReady(1);
    const firstIris = Math.abs(state.iris[0] - currentLevel().iris[0]) <= 2;
    const secondIris = Math.abs(state.iris[1] - currentLevel().iris[1]) <= 2;
    const focusGood = Math.abs(state.focus - currentLevel().focus) <= 1;
    const points = [
        [scene.sourceX + 29, scene.centerY],
        [scene.mirror1X - 32, scene.centerY],
        [scene.mirror1X + 32, scene.centerY],
        [scene.node1X - scene.nodeRadius, scene.centerY],
        [scene.node1X + scene.nodeRadius, scene.centerY],
        [scene.node2X - scene.nodeRadius, scene.centerY],
        [scene.node2X + scene.nodeRadius, scene.centerY],
        [scene.mirror2X - 32, scene.centerY],
        [scene.mirror2X + 32, scene.centerY],
        [scene.targetX - 38, scene.centerY]
    ];
    const segmentReady = [true, firstMirror, firstMirror, firstMirror && firstIris,
        firstMirror && firstIris, firstMirror && firstIris && secondIris,
        firstMirror && firstIris && secondIris, firstMirror && firstIris && secondIris && secondMirror,
        firstMirror && firstIris && secondIris && secondMirror,
        firstMirror && firstIris && secondIris && secondMirror && focusGood];

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    for (let i = 0; i < points.length - 1; i++) {
        const ready = segmentReady[Math.min(i, segmentReady.length - 1)];
        ctx.strokeStyle = ready ? "rgba(255,220,116,.88)" : "rgba(176,126,69,.28)";
        ctx.shadowColor = ready ? "#ffd34e" : "transparent";
        ctx.shadowBlur = ready ? 15 : 0;
        ctx.beginPath();
        ctx.moveTo(points[i][0], points[i][1]);
        ctx.lineTo(points[i + 1][0], points[i + 1][1]);
        ctx.stroke();
    }
    ctx.restore();
}

function drawDrops() {
    for (const drop of state.drops) {
        ctx.save();
        ctx.shadowColor = "#ff9c45";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#f4a347";
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y - drop.radius * 1.5);
        ctx.bezierCurveTo(
            drop.x + drop.radius,
            drop.y - drop.radius * 0.45,
            drop.x + drop.radius * 0.9,
            drop.y + drop.radius,
            drop.x,
            drop.y + drop.radius
        );
        ctx.bezierCurveTo(
            drop.x - drop.radius * 0.9,
            drop.y + drop.radius,
            drop.x - drop.radius,
            drop.y - drop.radius * 0.45,
            drop.x,
            drop.y - drop.radius * 1.5
        );
        ctx.fill();
        ctx.restore();
    }
}

function drawBar(x, y, w, value, target, label, action, data = null) {
    ctx.fillStyle = "rgba(255,255,255,.1)";
    roundedRect(x, y, w, 9, 5);
    ctx.fill();
    ctx.fillStyle = "#e7b55f";
    roundedRect(x, y, w * value / 100, 9, 5);
    ctx.fill();
    const markerX = x + w * target / 100;
    ctx.strokeStyle = "#a7e4b7";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(markerX, y - 4);
    ctx.lineTo(markerX, y + 13);
    ctx.stroke();
    ctx.fillStyle = "#fff4d8";
    ctx.font = "12px Arial";
    ctx.fillText(label, x, y - 8);
    addHitArea(x, y - 8, w, 22, action, data || { x, w });
}

function drawButton(x, y, w, label, action, data = null, active = false) {
    ctx.fillStyle = active ? "rgba(185,126,55,.85)" : "rgba(255,255,255,.1)";
    roundedRect(x, y, w, 28, 8);
    ctx.fill();
    ctx.strokeStyle = active ? "rgba(255,225,164,.75)" : "rgba(255,255,255,.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#fff2d6";
    ctx.font = "600 11px Arial";
    ctx.textAlign = "center";
    ctx.fillText(label, x + w / 2, y + 18);
    ctx.textAlign = "left";
    addHitArea(x, y, w, 28, action, data);
}

function drawCheck(x, y, ready, label) {
    ctx.fillStyle = ready ? "#a7e4b7" : "#b9814c";
    ctx.beginPath();
    ctx.arc(x, y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,244,221,.82)";
    ctx.font = "11px Arial";
    ctx.fillText(label, x + 9, y);
}

function drawHud(scene) {
    hitAreas = [];
    const leftX = 18;
    const topY = 18;
    const panelW = Math.min(370, width * 0.43);
    const panelH = 174;

    ctx.fillStyle = "rgba(23,11,6,.86)";
    roundedRect(leftX, topY, panelW, panelH, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(245,198,120,.27)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#ffe1a0";
    ctx.font = "700 19px Georgia";
    ctx.fillText("AMBER APERTURE", leftX + 16, topY + 27);
    ctx.fillStyle = "rgba(255,255,255,.68)";
    ctx.font = "600 11px Arial";
    ctx.fillText(`LEVEL ${state.level + 1}/${LEVELS.length}  ${currentLevel().name.toUpperCase()}`, leftX + 16, topY + 47);

    const timerRatio = clamp(state.timeLeft / currentLevel().time, 0, 1);
    ctx.fillStyle = state.timeLeft < 16 ? "#ff8065" : "#fff3d4";
    ctx.font = "700 15px Arial";
    ctx.textAlign = "right";
    ctx.fillText(`${Math.ceil(state.timeLeft)}s`, leftX + panelW - 16, topY + 28);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.12)";
    roundedRect(leftX + 16, topY + 57, panelW - 32, 5, 3);
    ctx.fill();
    ctx.fillStyle = state.timeLeft < 16 ? "#ef6e55" : "#d69a4c";
    roundedRect(leftX + 16, topY + 57, (panelW - 32) * timerRatio, 5, 3);
    ctx.fill();

    const barX = leftX + 16;
    const barW = panelW - 32;
    drawBar(barX, topY + 88, barW, state.focus, currentLevel().focus,
        `FOCUS  ${state.focus}%  /  TARGET ${currentLevel().focus}%`, "focusSlider", { x: barX, w: barW });

    const aperture = state.selectedAperture;
    drawBar(barX, topY + 129, barW, state.iris[aperture], currentLevel().iris[aperture],
        `IRIS ${aperture + 1}  ${state.iris[aperture]}%  /  TARGET ${currentLevel().iris[aperture]}%`,
        "irisSlider", { x: barX, w: barW, index: aperture });

    const rightW = Math.min(260, width * 0.3);
    const rightX = width - rightW - 18;
    ctx.fillStyle = "rgba(23,11,6,.78)";
    roundedRect(rightX, topY, rightW, 92, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(245,198,120,.2)";
    ctx.stroke();
    ctx.fillStyle = "#f2d39d";
    ctx.font = "700 12px Arial";
    ctx.fillText("CAPTURE CHECK", rightX + 14, topY + 23);
    ctx.font = "12px Arial";
    const focusReady = Math.abs(state.focus - currentLevel().focus) <= 1;
    const irisReady = state.iris.every((value, index) => Math.abs(value - currentLevel().iris[index]) <= 2);
    const mirrorsReady = state.mirrors.every((value, index) => value === currentLevel().mirrors[index]);
    const resinClear = !state.clogs || state.clogs.every((endTime) => endTime <= state.sceneTime);
    const captureReady = focusReady && irisReady && mirrorsReady && resinClear;
    drawCheck(rightX + 16, topY + 45, focusReady, "Focus aligned");
    drawCheck(rightX + 16, topY + 64, irisReady, "Both irises set");
    drawCheck(rightX + 142, topY + 45, mirrorsReady, "Mirrors set");
    drawCheck(rightX + 142, topY + 64, resinClear, "Resin clear");
    drawButton(width - 126, topY + 100, 108, "PAUSE [P/ESC]", "pause");

    drawButton(scene.node1X - 35, scene.centerY + scene.nodeRadius + 54, 70, "SELECT 1", "selectAperture", 0, state.selectedAperture === 0);
    drawButton(scene.node2X - 35, scene.centerY + scene.nodeRadius + 54, 70, "SELECT 2", "selectAperture", 1, state.selectedAperture === 1);
    drawButton(scene.mirror1X - 39, scene.centerY + 78, 78, "TOGGLE 45°", "toggleMirror", 0, state.selectedMirror === 0);
    drawButton(scene.mirror2X - 39, scene.centerY + 78, 78, "TOGGLE 45°", "toggleMirror", 1, state.selectedMirror === 1);

    const captureW = 136;
    const captureX = width - captureW - 20;
    const captureY = height - 68;
    drawButton(captureX, captureY, captureW, captureReady ? "CAPTURE NOW!" : "CAPTURE  [SPACE]", "capture", null, captureReady);
    drawButton(captureX - 104, captureY, 94, "CLEAR  [C]", "clearClog");
}

function drawBottomInstructions() {
    const text = state.level === 0
        ? "Click bars to tune   •   A/D focus   •   W/S iris   •   TAB aperture   •   M or click switch   •   SPACE capture"
        : "Click bars to tune   •   A/D focus   •   W/S iris   •   TAB aperture   •   click switches and drips   •   C clear clog";
    ctx.fillStyle = "rgba(255,239,210,.76)";
    ctx.font = "600 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, width / 2, height - 24);
    ctx.textAlign = "left";

    if (state.messageTime > 0) {
        const messageWidth = Math.min(width - 36, Math.max(280, ctx.measureText(state.message).width + 34));
        const x = (width - messageWidth) / 2;
        const y = Math.max(198, height * 0.19);
        ctx.fillStyle = "rgba(24,12,6,.78)";
        roundedRect(x, y, messageWidth, 34, 10);
        ctx.fill();
        ctx.fillStyle = "#ffe5b1";
        ctx.font = "600 13px Arial";
        ctx.textAlign = "center";
        ctx.fillText(state.message, width / 2, y + 22);
        ctx.textAlign = "left";
    }
}

function drawModal(title, subtitle, actionText, color, buttonLabel = null) {
    ctx.fillStyle = "rgba(8,4,2,.8)";
    ctx.fillRect(0, 0, width, height);
    const panelW = Math.min(520, width - 36);
    const panelH = 230;
    const x = (width - panelW) / 2;
    const y = (height - panelH) / 2;
    ctx.fillStyle = "rgba(34,18,9,.97)";
    roundedRect(x, y, panelW, panelH, 22);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.font = `700 ${Math.min(46, width * 0.09)}px Georgia`;
    ctx.fillText(title, width / 2, y + 76);
    ctx.fillStyle = "#f5dba8";
    ctx.font = "17px Arial";
    ctx.fillText(subtitle, width / 2, y + 119);
    if (buttonLabel) {
        const button = modalButtonBounds();
        ctx.fillStyle = "#98652f";
        roundedRect(button.x, button.y, button.w, button.h, 12);
        ctx.fill();
        ctx.strokeStyle = "#ffe1a0";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#fff4d8";
        ctx.font = "700 16px Arial";
        ctx.fillText(buttonLabel, width / 2, button.y + 30);
    } else {
        ctx.fillStyle = "rgba(255,255,255,.75)";
        ctx.font = "600 14px Arial";
        ctx.fillText(actionText, width / 2, y + 171);
    }
    ctx.textAlign = "left";
}

function draw(scene, delta) {
    drawBackground();
    drawAmbient(delta);
    if (state.screen === "start") {
        drawModal("AMBER APERTURE", "Tap START or press Enter.", "", "#a9e8b8", "START GAME");
        return;
    }

    drawBeam(scene);
    drawCrystal(scene.sourceX, scene.centerY);
    drawMirror(scene.mirror1X, scene.centerY, 0);
    drawIrisNode(scene.node1X, scene.centerY, 0, scene.nodeRadius);
    drawIrisNode(scene.node2X, scene.centerY, 1, scene.nodeRadius);
    drawMirror(scene.mirror2X, scene.centerY, 1);
    drawTarget(scene.targetX, scene.centerY);
    drawDrops();
    drawHud(scene);
    drawBottomInstructions();

    if (state.flash > 0) {
        ctx.fillStyle = `rgba(255,215,123,${state.flash * 0.11})`;
        ctx.fillRect(0, 0, width, height);
    }

    if (state.screen === "levelComplete") {
        drawModal("LEVEL 1 CLEAR", `Captured with ${Math.ceil(state.timeLeft)}s remaining.`, "", "#a9e8b8", "LEVEL 2");
    } else if (state.screen === "paused") {
        drawModal("PAUSED", "Tap RESUME, P, or Esc to continue.", "", "#ffe1a0", "RESUME");
    } else if (state.screen === "won") {
        drawModal("GAME COMPLETE", `Level 2 captured with ${Math.ceil(state.timeLeft)}s remaining.`, "", "#a9e8b8", "PLAY AGAIN");
    } else if (state.screen === "lost") {
        drawModal("LIGHT FADED", "The cavern fell dark before capture.", "", "#f08065", "RETRY LEVEL");
    }
}

function gameLoop(timestamp) {
    const delta = Math.min((timestamp - lastFrame) / 1000 || 0, 0.05);
    lastFrame = timestamp;
    update(delta);
    const scene = layout();
    draw(scene, delta);
    window.requestAnimationFrame(gameLoop);
}

state.clogs = [0, 0];
canvas.addEventListener("pointerdown", handlePointerDown);
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("resize", resizeCanvas);
document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.screen === "playing") {
        state.screen = "paused";
    }
});
resizeCanvas();
window.requestAnimationFrame(gameLoop);
