// Animated particle background shared by the main pages.
// Particles drift slowly, connect to close neighbours with faint lines
// and are gently pushed away by the mouse.

const BG_COLORS = ["#1a7788", "#e04257"];
const BG_LINK_DISTANCE = 120;
const BG_MOUSE_RADIUS = 140;

const bgBox = document.getElementById("color-box") || document.getElementById("background");
const bgReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let bgParticles = [];

function bgSize() {
    return { w: bgBox.offsetWidth, h: bgBox.offsetHeight };
}

function bgCount(w, h) {
    // roughly one particle per 22000 px², bounded
    return Math.max(15, Math.min(70, Math.round((w * h) / 22000)));
}

function bgCreateParticles() {
    const { w, h } = bgSize();
    bgParticles = [];
    for (let i = 0; i < bgCount(w, h); i++) {
        bgParticles.push({
            x: random(w),
            y: random(h),
            vx: random(-0.3, 0.3),
            vy: random(-0.3, 0.3),
            size: random(5, 13),
            color: color(random(BG_COLORS)),
        });
    }
}

function setup() {
    const { w, h } = bgSize();
    pixelDensity(1);
    createCanvas(w, h).parent(bgBox);
    noStroke();
    bgCreateParticles();
    if (bgReducedMotion) {
        noLoop();
    }
    window.addEventListener("resize", bgResize);
}

function bgResize() {
    const { w, h } = bgSize();
    if (w < 1 || h < 1) return;
    resizeCanvas(w, h);
    bgCreateParticles();
    redraw();
}

function draw() {
    clear();
    // canvas position relative to the viewport, so the mouse also works
    // when the canvas sits behind other content
    const rect = bgBox.getBoundingClientRect();
    const mx = winMouseX - rect.left;
    const my = winMouseY - rect.top;

    for (const p of bgParticles) {
        if (!bgReducedMotion) {
            const dx = p.x - mx;
            const dy = p.y - my;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < BG_MOUSE_RADIUS && d > 0) {
                const force = (BG_MOUSE_RADIUS - d) / BG_MOUSE_RADIUS;
                p.vx += (dx / d) * force * 0.6;
                p.vy += (dy / d) * force * 0.6;
            }
            p.vx *= 0.96;
            p.vy *= 0.96;
            // keep a minimum drift
            if (Math.abs(p.vx) < 0.1) p.vx += random(-0.05, 0.05);
            if (Math.abs(p.vy) < 0.1) p.vy += random(-0.05, 0.05);
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0) p.x += width;
            if (p.x > width) p.x -= width;
            if (p.y < 0) p.y += height;
            if (p.y > height) p.y -= height;
        }
    }

    strokeWeight(1);
    for (let i = 0; i < bgParticles.length; i++) {
        for (let j = i + 1; j < bgParticles.length; j++) {
            const a = bgParticles[i];
            const b = bgParticles[j];
            const d = dist(a.x, a.y, b.x, b.y);
            if (d < BG_LINK_DISTANCE) {
                stroke(26, 119, 136, map(d, 0, BG_LINK_DISTANCE, 90, 0));
                line(a.x, a.y, b.x, b.y);
            }
        }
    }

    noStroke();
    for (const p of bgParticles) {
        fill(p.color);
        ellipse(p.x, p.y, p.size);
    }
}
