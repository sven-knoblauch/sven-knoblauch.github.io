// Interactive k-means clustering (Lloyd's algorithm with k-means++ initialization)

const box = document.getElementById("canvas_container");
const W = box.offsetWidth - 2;
const H = box.offsetHeight - 2;

const CLUSTER_COLORS = [
    [26, 119, 136],   // teal
    [224, 66, 87],    // red
    [242, 169, 0],    // amber
    [111, 76, 155],   // purple
    [76, 175, 80],    // green
    [33, 150, 243],   // blue
    [255, 112, 67],   // orange
    [96, 125, 139],   // slate
];
const REGION_CELL = 8;      // resolution of the shaded regions in px
const STEP_INTERVAL = 600;  // ms between steps while running

let k = 4;
let points = [];          // {x, y, cluster}
let centroids = [];       // {x, y, tx, ty} (tx/ty = target for animation)
let iteration = 0;
let phase = "assign";     // next step: "assign" or "update"
let converged = false;
let running = false;
let lastStep = 0;

function setup() {
    createCanvas(W, H).parent("canvas_container");
    newData();
}

// ---------------------------------------------------------------- data

function newData() {
    points = [];
    const blobs = floor(random(3, 7));
    for (let b = 0; b < blobs; b++) {
        const cx = random(0.15, 0.85) * W;
        const cy = random(0.15, 0.85) * H;
        const spread = random(0.04, 0.09) * W;
        const n = floor(random(25, 50));
        for (let i = 0; i < n; i++) {
            const x = constrain(randomGaussian(cx, spread), 4, W - 4);
            const y = constrain(randomGaussian(cy, spread), 4, H - 4);
            points.push({ x, y, cluster: -1 });
        }
    }
    resetCentroids();
}

function resetCentroids() {
    centroids = kMeansPlusPlus(points, k);
    for (const p of points) p.cluster = -1;
    iteration = 0;
    phase = "assign";
    converged = false;
    updateStats();
}

function kMeansPlusPlus(data, count) {
    if (data.length === 0) return [];
    const result = [];
    const first = random(data);
    result.push({ x: first.x, y: first.y, tx: first.x, ty: first.y });
    while (result.length < count) {
        const d2 = data.map(p => min(result.map(c => sq(p.x - c.tx) + sq(p.y - c.ty))));
        const total = d2.reduce((a, b) => a + b, 0);
        let r = random(total);
        let idx = 0;
        while (idx < d2.length - 1 && r > d2[idx]) {
            r -= d2[idx];
            idx++;
        }
        const p = data[idx];
        result.push({ x: p.x, y: p.y, tx: p.x, ty: p.y });
    }
    return result;
}

// ---------------------------------------------------------------- algorithm

function nearestCentroid(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let j = 0; j < centroids.length; j++) {
        const d = sq(x - centroids[j].tx) + sq(y - centroids[j].ty);
        if (d < bestD) {
            bestD = d;
            best = j;
        }
    }
    return best;
}

function assignStep() {
    let changed = false;
    for (const p of points) {
        const c = nearestCentroid(p.x, p.y);
        if (c !== p.cluster) {
            p.cluster = c;
            changed = true;
        }
    }
    return changed;
}

function updateStep() {
    for (let j = 0; j < centroids.length; j++) {
        const members = points.filter(p => p.cluster === j);
        if (members.length === 0) continue; // empty cluster keeps its position
        centroids[j].tx = members.reduce((s, p) => s + p.x, 0) / members.length;
        centroids[j].ty = members.reduce((s, p) => s + p.y, 0) / members.length;
    }
}

function stepKMeans() {
    if (converged || points.length === 0) return;
    if (phase === "assign") {
        const changed = assignStep();
        if (!changed && iteration > 0) {
            converged = true;
            setRunning(false);
        }
        phase = "update";
    } else {
        updateStep();
        iteration++;
        phase = "assign";
    }
    updateStats();
}

function inertia() {
    if (points.length === 0 || points[0].cluster === -1) return null;
    let sum = 0;
    for (const p of points) {
        if (p.cluster === -1) continue; // newly added, not assigned yet
        const c = centroids[p.cluster];
        sum += sq(p.x - c.tx) + sq(p.y - c.ty);
    }
    // report in unit square coordinates so the number stays readable
    return sum / (W * H);
}

// ---------------------------------------------------------------- controls

function toggleRun() {
    if (converged) resetCentroids();
    setRunning(!running);
}

function setRunning(value) {
    running = value;
    document.getElementById("run_button").textContent = running ? "Pause" : "Run";
}

function changeK() {
    k = parseInt(document.getElementById("k_slider").value);
    document.getElementById("k_value").textContent = k;
    resetCentroids();
}

function mousePressed() {
    if (mouseX < 0 || mouseY < 0 || mouseX > W || mouseY > H) return;
    points.push({ x: mouseX, y: mouseY, cluster: -1 });
    if (centroids.length < k) {
        resetCentroids();
    } else {
        // new data: continue the algorithm from the current centroids
        converged = false;
        phase = "assign";
    }
    updateStats();
}

function updateStats() {
    document.getElementById("iteration").textContent = iteration;
    const j = inertia();
    document.getElementById("inertia").textContent =
        j === null ? "–" : j.toFixed(4) + (converged ? " ✓ converged" : "");
}

// ---------------------------------------------------------------- drawing

function draw() {
    if (running && millis() - lastStep > STEP_INTERVAL) {
        stepKMeans();
        lastStep = millis();
    }

    // animate centroids towards their targets
    // frame-rate independent easing
    const t = 1 - Math.pow(0.85, deltaTime / 16.7);
    for (const c of centroids) {
        c.x = lerp(c.x, c.tx, t);
        c.y = lerp(c.y, c.ty, t);
    }

    background(255);
    drawRegions();
    drawPoints();
    drawCentroids();
}

function drawRegions() {
    if (centroids.length === 0) return;
    noStroke();
    for (let x = 0; x < W; x += REGION_CELL) {
        for (let y = 0; y < H; y += REGION_CELL) {
            const c = CLUSTER_COLORS[nearestAnimated(x + REGION_CELL / 2, y + REGION_CELL / 2)];
            fill(c[0], c[1], c[2], 28);
            rect(x, y, REGION_CELL, REGION_CELL);
        }
    }
}

function nearestAnimated(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let j = 0; j < centroids.length; j++) {
        const d = sq(x - centroids[j].x) + sq(y - centroids[j].y);
        if (d < bestD) {
            bestD = d;
            best = j;
        }
    }
    return best;
}

function drawPoints() {
    strokeWeight(1);
    stroke(40, 40, 40, 150);
    for (const p of points) {
        if (p.cluster === -1) {
            fill(200);
        } else {
            const c = CLUSTER_COLORS[p.cluster];
            fill(c[0], c[1], c[2], 200);
        }
        ellipse(p.x, p.y, 8);
    }
}

function drawCentroids() {
    for (let j = 0; j < centroids.length; j++) {
        const c = centroids[j];
        const col = CLUSTER_COLORS[j];
        stroke(255);
        strokeWeight(5);
        line(c.x - 8, c.y - 8, c.x + 8, c.y + 8);
        line(c.x - 8, c.y + 8, c.x + 8, c.y - 8);
        stroke(col[0], col[1], col[2]);
        strokeWeight(3);
        line(c.x - 8, c.y - 8, c.x + 8, c.y + 8);
        line(c.x - 8, c.y + 8, c.x + 8, c.y - 8);
    }
}
