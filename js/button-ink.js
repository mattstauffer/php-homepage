const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function readInkColor(styles, property, fallback) {
    const value = styles.getPropertyValue(property).trim();
    const hex = /^#[\da-f]{6}$/i.test(value) ? value.slice(1) : fallback;

    return [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

function createButtonInk(canvas) {
    const bounds = canvas.getBoundingClientRect();
    const context = canvas.getContext('2d');

    if (!context || bounds.width <= 0 || bounds.height <= 0) {
        return null;
    }

    const scale = Math.min(1, 256 / bounds.width, 76 / bounds.height);
    const visibleWidth = Math.max(2, Math.round(bounds.width * scale));
    const visibleHeight = Math.max(2, Math.round(bounds.height * scale));
    const brush = clamp(visibleHeight * 0.205, 4, 13);
    // Simulate ink on both sides of the rim. Only the center is painted into the button.
    const margin = Math.ceil(brush * 2);
    const width = visibleWidth + margin * 2;
    const height = visibleHeight + margin * 2;
    const cells = width * height;

    canvas.width = visibleWidth;
    canvas.height = visibleHeight;

    const styles = getComputedStyle(canvas);
    const low = readInkColor(styles, '--button-ink-low', '312073');
    const high = readInkColor(styles, '--button-ink-high', '9079ec');
    const frame = context.createImageData(width, height);
    const flowX = new Float32Array(cells);
    const flowY = new Float32Array(cells);
    const dragX = new Float32Array(cells);
    const dragY = new Float32Array(cells);
    const eddies = [];

    // Each cell carries both the amount of ink and the lighter pigment suspended in it.
    let ink = new Float32Array(cells * 2);
    let nextInk = new Float32Array(cells * 2);
    let traveled = 0;
    let untilNextPair = 0;
    let inkLoad = 1;

    function pullStroke(x, y, tangentX, tangentY, step, speed) {
        const radius = brush * 1.5;
        const ribbonOffset = Math.sin(traveled / (brush * 3.5)) * 0.18;
        const coverage = step / brush;
        const minX = Math.max(0, Math.floor(x - radius));
        const maxX = Math.min(width - 1, Math.ceil(x + radius));
        const minY = Math.max(0, Math.floor(y - radius));
        const maxY = Math.min(height - 1, Math.ceil(y + radius));

        for (let row = minY; row <= maxY; row++) {
            for (let col = minX; col <= maxX; col++) {
                const offsetX = col - x;
                const offsetY = row - y;
                const along = (offsetX * tangentX + offsetY * tangentY) / brush;
                const across = (offsetY * tangentX - offsetX * tangentY) / brush;
                const falloff = Math.max(0, 1 - (along * along + across * across) / 2.25);
                if (!falloff) {
                    continue;
                }

                // Pull the existing mixture along the stroke, including on a sharp reversal.
                const cell = row * width + col;
                const grip = falloff * falloff * Math.min(1, coverage * 2.4);
                dragX[cell] += (tangentX * speed * 0.62 - dragX[cell]) * grip;
                dragY[cell] += (tangentY * speed * 0.62 - dragY[cell]) * grip;

                const index = cell * 2;
                const tip = Math.max(0, 1 - along * along);
                const bellyOffset = (across + 0.15) / 0.98;
                const lightOffset = (across - 0.30 - ribbonOffset) / 0.46;
                const belly = Math.max(0, 1 - bellyOffset * bellyOffset);
                const filament = Math.max(0, 1 - lightOffset * lightOffset);
                const fresh = (1 - ink[index]) * coverage * (0.38 + inkLoad) * tip * tip;
                const dark = belly * belly * 0.85;
                const light = filament * filament * 0.8;
                const added = Math.min(1 - ink[index], (dark + light) * fresh);

                ink[index] += added;
                if (light > 0) {
                    ink[index + 1] += added * light / (dark + light);
                }
            }
        }
    }

    function addPair(x, y, tangentX, tangentY, speed) {
        const bend = Math.sin(traveled / (brush * 4.5));

        for (const side of [-1, 1]) {
            const offset = brush * side * (0.8 + side * bend * 0.22);
            const stagger = side * brush * (0.32 + bend * 0.25);
            eddies.push({
                x: x - tangentY * offset + tangentX * stagger,
                y: y + tangentX * offset + tangentY * stagger,
                radius: brush * (2.7 + side * bend * 0.4),
                spin: side * (7 + speed * 0.009) * (1 + side * bend * 0.22),
                driftX: tangentX * speed * 0.13,
                driftY: tangentY * speed * 0.13,
                age: 0,
            });
        }

        if (eddies.length > 32) {
            eddies.splice(0, 2);
        }
    }

    function stir(x, y, dx, dy, elapsedMs) {
        const endX = clamp(x * scale + margin, 0, width - 1);
        const endY = clamp(y * scale + margin, 0, height - 1);
        const startX = clamp((x - dx) * scale + margin, 0, width - 1);
        const startY = clamp((y - dy) * scale + margin, 0, height - 1);
        const length = Math.hypot(endX - startX, endY - startY);

        if (length < 0.01) {
            return;
        }

        const tangentX = (endX - startX) / length;
        const tangentY = (endY - startY) / length;
        const speed = Math.min(420, length * 1000 / clamp(elapsedMs, 8, 100));
        const steps = Math.ceil(length / Math.max(1, brush * 0.35));
        const step = length / steps;
        const unload = Math.exp(-step / (brush * 9));

        for (let i = 1; i <= steps; i++) {
            const sampleX = startX + tangentX * step * i;
            const sampleY = startY + tangentY * step * i;
            traveled += step;
            untilNextPair -= step;

            if (untilNextPair <= 0) {
                addPair(sampleX, sampleY, tangentX, tangentY, speed);
                untilNextPair += brush * 3.6;
            }

            pullStroke(sampleX, sampleY, tangentX, tangentY, step, speed);
            inkLoad *= unload;
        }
    }

    function enter(x, y, dx, dy, elapsedMs) {
        // Project the approach back to the rim and pick up fresh ink just outside it.
        if (!dx && !dy) {
            const nearestX = x < bounds.width / 2 ? x : x - bounds.width;
            const nearestY = y < bounds.height / 2 ? y : y - bounds.height;
            if (Math.abs(nearestX) < Math.abs(nearestY)) {
                dx = x < bounds.width / 2 ? 1 : -1;
            } else {
                dy = y < bounds.height / 2 ? 1 : -1;
            }
        }

        const distance = Math.hypot(dx, dy);
        const ux = dx / distance;
        const uy = dy / distance;
        const toSide = ux === 0 ? Infinity : (ux > 0 ? x : x - bounds.width) / ux;
        const toEnd = uy === 0 ? Infinity : (uy > 0 ? y : y - bounds.height) / uy;
        const reach = Math.max(0, Math.min(toSide, toEnd)) + brush * 1.6 / scale;
        const speed = clamp(distance / Math.max(1, elapsedMs), 0.16, 0.85);

        inkLoad = 1.8;
        untilNextPair = 0;
        stir(x, y, ux * reach, uy * reach, reach / speed);
    }

    function moveEddies(dt) {
        const friction = Math.exp(-7 * dt);
        for (let cell = 0; cell < cells; cell++) {
            dragX[cell] *= friction;
            dragY[cell] *= friction;
            flowX[cell] = dragX[cell];
            flowY[cell] = dragY[cell];
        }

        const damping = Math.exp(-3 * dt);

        for (let i = eddies.length - 1; i >= 0; i--) {
            const eddy = eddies[i];
            eddy.age += dt;

            if (eddy.age > 1.5) {
                eddies.splice(i, 1);
                continue;
            }

            eddy.x += eddy.driftX * dt;
            eddy.y += eddy.driftY * dt;
            eddy.driftX *= damping;
            eddy.driftY *= damping;
            const spin = eddy.spin * Math.exp(-eddy.age * 2.2);
            const radius = eddy.radius * (1 + eddy.age * 0.35);
            const inverseRadiusSquared = 1 / (radius * radius);
            const minX = Math.max(0, Math.floor(eddy.x - radius));
            const maxX = Math.min(width - 1, Math.ceil(eddy.x + radius));
            const minY = Math.max(0, Math.floor(eddy.y - radius));
            const maxY = Math.min(height - 1, Math.ceil(eddy.y + radius));

            for (let row = minY; row <= maxY; row++) {
                const offsetY = row - eddy.y;

                for (let col = minX; col <= maxX; col++) {
                    const offsetX = col - eddy.x;
                    const falloff = Math.max(0, 1 - (offsetX * offsetX + offsetY * offsetY) * inverseRadiusSquared);
                    const weight = falloff * falloff;
                    const index = row * width + col;
                    flowX[index] += (eddy.driftX - offsetY * spin) * weight;
                    flowY[index] += (eddy.driftY + offsetX * spin) * weight;
                }
            }
        }
    }

    function draw(dtSeconds) {
        const dt = clamp(dtSeconds, 0, 0.05);
        const decay = Math.exp(-1.4 * dt);
        moveEddies(dt);

        // Trace both pigments upstream through the same current to preserve the marbling.
        for (let row = 0; row < height; row++) {
            for (let col = 0; col < width; col++) {
                const cell = row * width + col;
                const x = clamp(col - clamp(flowX[cell], -210, 210) * dt, 0, width - 1.001);
                const y = clamp(row - clamp(flowY[cell], -210, 210) * dt, 0, height - 1.001);
                const left = Math.floor(x);
                const top = Math.floor(y);
                const fx = x - left;
                const fy = y - top;
                const a = (top * width + left) * 2;
                const b = a + width * 2;
                const upper = ink[a] + (ink[a + 2] - ink[a]) * fx;
                const lower = ink[b] + (ink[b + 2] - ink[b]) * fx;
                const upperLight = ink[a + 1] + (ink[a + 3] - ink[a + 1]) * fx;
                const lowerLight = ink[b + 1] + (ink[b + 3] - ink[b + 1]) * fx;

                nextInk[cell * 2] = (upper + (lower - upper) * fy) * decay;
                nextInk[cell * 2 + 1] = (upperLight + (lowerLight - upperLight) * fy) * decay;
            }
        }

        const previous = ink;
        ink = nextInk;
        nextInk = previous;

        for (let cell = 0; cell < cells; cell++) {
            const density = ink[cell * 2];
            const pixel = cell * 4;

            if (density < 0.017) {
                frame.data[pixel + 3] = 0;
                continue;
            }

            const highlight = ink[cell * 2 + 1] / density;
            const above = cell < width ? cell : cell - width;
            const edge = (density - ink[above * 2]) * 0.45;
            const tone = clamp(0.08 + highlight * 1.25 + edge, 0, 1);
            frame.data[pixel] = low[0] + (high[0] - low[0]) * tone;
            frame.data[pixel + 1] = low[1] + (high[1] - low[1]) * tone;
            frame.data[pixel + 2] = low[2] + (high[2] - low[2]) * tone;
            frame.data[pixel + 3] = Math.min(245, (density - 0.017) * 355);
        }

        context.putImageData(frame, -margin, -margin, margin, margin, visibleWidth, visibleHeight);
    }

    return { enter, stir, draw };
}

const allowInk = window.matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
let lastMouse;

// One viewport sample gives every button its incoming direction, without drawing outside it.
document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' && allowInk.matches) {
        lastMouse = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    }
}, { passive: true });

function attachInk(button) {
    let canvas;
    let ink;
    let frame;
    let previousPointer;
    let lastFrame = 0;
    let stopAt = 0;

    function stop() {
        cancelAnimationFrame(frame);
        canvas?.remove();
        canvas = null;
        ink = null;
        frame = null;
    }

    function animate(now) {
        if (now >= stopAt || document.hidden) {
            stop();
            return;
        }

        ink.draw((now - lastFrame) / 1000);
        lastFrame = now;
        frame = requestAnimationFrame(animate);
    }

    function move(event) {
        if (!allowInk.matches || event.pointerType !== 'mouse' || button.matches(':disabled, [aria-disabled="true"]')) {
            return;
        }

        const bounds = button.getBoundingClientRect();
        const x = event.clientX - bounds.left - button.clientLeft;
        const y = event.clientY - bounds.top - button.clientTop;
        const now = performance.now();
        if (previousPointer && x === previousPointer.x && y === previousPointer.y) {
            return;
        }

        if (!ink) {
            canvas = document.createElement('canvas');
            canvas.setAttribute('aria-hidden', 'true');
            button.prepend(canvas);
            ink = createButtonInk(canvas);

            if (!ink) {
                stop();
                return;
            }
        }

        if (previousPointer) {
            ink.stir(x, y, x - previousPointer.x, y - previousPointer.y, now - previousPointer.time);
        } else {
            const hasApproach = lastMouse && event.timeStamp - lastMouse.time < 250;
            const dx = hasApproach ? event.clientX - lastMouse.x : event.movementX;
            const dy = hasApproach ? event.clientY - lastMouse.y : event.movementY;
            const elapsed = hasApproach ? event.timeStamp - lastMouse.time : 16;
            ink.enter(x, y, dx, dy, elapsed);
        }

        previousPointer = { x, y, time: now };
        stopAt = now + 3000;
        canvas.classList.remove('is-fading');

        if (frame == null) {
            lastFrame = now;
            frame = requestAnimationFrame(animate);
        }
    }

    function leave() {
        previousPointer = null;
        if (canvas) {
            canvas.classList.add('is-fading');
            stopAt = Math.min(stopAt, performance.now() + 850);
        }
    }

    button.addEventListener('pointerenter', move);
    button.addEventListener('pointermove', move);
    button.addEventListener('pointerleave', leave);
    button.addEventListener('pointercancel', leave);
    allowInk.addEventListener('change', () => {
        previousPointer = null;
        stop();
    });
}

document.querySelectorAll('[data-ink-button]').forEach(attachInk);
