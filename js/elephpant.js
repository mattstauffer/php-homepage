const main = document.querySelector('.page-guides');
const artwork = document.querySelector('#elephpant-actor').content;
const walkerTemplate = artwork.querySelector('.elephpant-walker');
const footprint = artwork.querySelector('.elephpant-print');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const stops = [...main.querySelectorAll('.elephpant-stop')].map((element) => {
    const path = document.createElement('div');
    path.className = 'elephpant-path';
    path.setAttribute('aria-hidden', 'true');
    element.querySelector('p').before(path);

    const route = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    route.setAttribute('d', element.dataset.route ?? 'M0 50 Q50 38 100 50');
    return { element, path, route, length: route.getTotalLength(), progress: 0 };
});

let frame;

function schedule() {
    if (!frame && !document.hidden) {
        frame = requestAnimationFrame(render);
    }
}

function clearStop(stop) {
    if (stop.walker) {
        stop.element.classList.remove('is-speaking');
        stop.path.replaceChildren();
        stop.walker = null;
        stop.prints = [];
        stop.progress = 0;
        stop.width = 0;
    }
}

function pointAt(stop, progress) {
    const point = stop.route.getPointAtLength(progress * stop.length);
    return {
        x: point.x / 100 * stop.width - stop.spriteWidth / 2,
        y: stop.height / 2 + 4 + (point.y / 100 - 0.5) * stop.verticalTravel,
    };
}

function measurePath(stop) {
    const width = stop.path.clientWidth;
    const height = stop.path.clientHeight;
    const spriteWidth = stop.walker.offsetWidth;
    const spriteHeight = stop.walker.offsetHeight;
    if (width === stop.width && height === stop.height && spriteWidth === stop.spriteWidth && spriteHeight === stop.spriteHeight) {
        return false;
    }

    stop.width = width;
    stop.height = height;
    stop.spriteWidth = spriteWidth;
    stop.spriteHeight = spriteHeight;
    stop.verticalTravel = Math.max(0, height - spriteHeight - 12);
    stop.stride = Math.max(1, spriteWidth * 0.36);
    stop.prints.forEach(({ element }) => element.remove());
    stop.prints = [];

    // A fast flick reveals the same footprints as a slow walk along the route.
    for (let step = stop.stride; step < width; step += stop.stride) {
        const at = step / width;
        const point = pointAt(stop, at);
        const behind = pointAt(stop, Math.max(0, at - 0.005));
        const x = point.x - spriteWidth * 0.19;
        if (x < 0) {
            continue;
        }

        const nearFoot = stop.prints.length % 2 === 0;
        const y = point.y + spriteHeight * 0.34 + (nearFoot ? 2 : -2);
        const angle = Math.atan2(point.y - behind.y, point.x - behind.x);
        const print = footprint.cloneNode();
        print.style.left = `${x}px`;
        print.style.top = `${y}px`;
        print.style.transform = `translate(-50%, -50%) rotate(${angle}rad)`;
        stop.path.insertBefore(print, stop.walker);
        stop.prints.push({ element: print, at });
    }

    return true;
}

function place(stop, progress) {
    if (!stop.walker) {
        stop.walker = walkerTemplate.cloneNode(true);
        stop.path.append(stop.walker);
        stop.prints = [];
    }

    const resized = measurePath(stop);
    if (!resized && progress === stop.progress) {
        return;
    }

    stop.progress = progress;
    const point = pointAt(stop, progress);
    const x = point.x - stop.spriteWidth / 2;
    const y = point.y - stop.spriteHeight / 2;
    stop.walker.style.transform = `translate(${x}px, ${y}px)`;
    stop.walker.style.setProperty('--gait-delay', `${-660 * progress * stop.width / stop.stride}ms`);
    stop.walker.classList.toggle('is-walking', progress < 1);
    stop.element.classList.toggle('is-speaking', progress === 1);

    for (const { element, at } of stop.prints) {
        element.hidden = progress < at;
    }
}

function render() {
    frame = null;
    const scroll = Math.max(0, window.scrollY);
    const viewport = window.innerHeight;
    const entryDistance = Math.min(240, viewport * 0.3);
    let previousArrival;

    for (const stop of stops) {
        const rect = stop.element.getBoundingClientRect();
        const center = window.scrollY + rect.top + rect.height / 2;
        const arrival = center - Math.min(viewport * 0.52, center / 2);
        const earliest = previousArrival === undefined ? -arrival * 0.65 : (previousArrival + arrival) / 2;
        const start = Math.max(earliest, arrival - entryDistance);
        previousArrival = arrival;

        if (rect.bottom <= 0 || rect.top >= viewport) {
            clearStop(stop);
            continue;
        }

        // Each stop holds its furthest step until its whole lane leaves the viewport.
        const entrance = Math.min(1, (scroll - start) / (arrival - start));
        const progress = Math.max(stop.progress, entrance);
        if (progress > 0) {
            place(stop, reducedMotion.matches ? 1 : progress);
        }
    }
}

const sizeObserver = new ResizeObserver(schedule);
sizeObserver.observe(main);
stops.forEach(({ element }) => sizeObserver.observe(element));
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', schedule);
window.addEventListener('pageshow', schedule);
reducedMotion.addEventListener('change', schedule);
document.addEventListener('visibilitychange', schedule);

main.classList.add('has-elephpant');
schedule();
