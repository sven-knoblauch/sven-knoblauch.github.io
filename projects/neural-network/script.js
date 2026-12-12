// Neural network playground: a small multilayer perceptron, written from
// scratch (forward pass, backpropagation, Adam), trained live in the browser
// on 2D binary classification datasets.

// ================================================================= network

const ACTIVATIONS = {
    tanh: {
        f: (x) => Math.tanh(x),
        df: (y) => 1 - y * y, // derivative expressed with the output y
    },
    relu: {
        f: (x) => (x > 0 ? x : 0),
        df: (y) => (y > 0 ? 1 : 0),
    },
    sigmoid: {
        f: (x) => 1 / (1 + Math.exp(-x)),
        df: (y) => y * (1 - y),
    },
};

function gaussian() {
    // Box-Muller transform
    const u = 1 - Math.random();
    const v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

class Network {
    constructor(sizes, activation) {
        this.sizes = sizes; // e.g. [2, 8, 8, 1]
        this.act = ACTIVATIONS[activation];
        this.actName = activation;
        this.W = [];
        this.b = [];
        for (let l = 0; l < sizes.length - 1; l++) {
            const nIn = sizes[l];
            const nOut = sizes[l + 1];
            // Xavier / He initialization
            const scale = activation === "relu" ? Math.sqrt(2 / nIn) : Math.sqrt(1 / nIn);
            this.W.push(Float64Array.from({ length: nIn * nOut }, () => gaussian() * scale));
            this.b.push(new Float64Array(nOut).fill(activation === "relu" ? 0.01 : 0));
        }
        // Adam state
        this.mW = this.W.map((w) => new Float64Array(w.length));
        this.vW = this.W.map((w) => new Float64Array(w.length));
        this.mb = this.b.map((b) => new Float64Array(b.length));
        this.vb = this.b.map((b) => new Float64Array(b.length));
        this.t = 0;
    }

    // returns the activations of every layer
    forward(x) {
        const a = [Float64Array.from(x)];
        const L = this.W.length;
        for (let l = 0; l < L; l++) {
            const nIn = this.sizes[l];
            const nOut = this.sizes[l + 1];
            const W = this.W[l];
            const prev = a[l];
            const out = new Float64Array(nOut);
            for (let j = 0; j < nOut; j++) {
                let z = this.b[l][j];
                for (let i = 0; i < nIn; i++) z += W[j * nIn + i] * prev[i];
                out[j] = l === L - 1 ? ACTIVATIONS.sigmoid.f(z) : this.act.f(z);
            }
            a.push(out);
        }
        return a;
    }

    predict(x0, x1) {
        // allocation-free fast path for drawing the decision boundary
        let prev = this._buf0 || (this._buf0 = new Float64Array(64));
        let next = this._buf1 || (this._buf1 = new Float64Array(64));
        prev[0] = x0;
        prev[1] = x1;
        const L = this.W.length;
        for (let l = 0; l < L; l++) {
            const nIn = this.sizes[l];
            const nOut = this.sizes[l + 1];
            const W = this.W[l];
            const bias = this.b[l];
            for (let j = 0; j < nOut; j++) {
                let z = bias[j];
                const row = j * nIn;
                for (let i = 0; i < nIn; i++) z += W[row + i] * prev[i];
                next[j] = l === L - 1 ? 1 / (1 + Math.exp(-z)) : this.act.f(z);
            }
            const tmp = prev;
            prev = next;
            next = tmp;
        }
        return prev[0];
    }

    // one Adam step on a mini-batch, returns the mean binary cross-entropy
    trainBatch(batch, lr) {
        const L = this.W.length;
        const gW = this.W.map((w) => new Float64Array(w.length));
        const gb = this.b.map((b) => new Float64Array(b.length));
        let loss = 0;

        for (const p of batch) {
            const a = this.forward([p.x, p.y]);
            const out = a[L][0];
            const y = p.label;
            const eps = 1e-7;
            loss += -(y * Math.log(out + eps) + (1 - y) * Math.log(1 - out + eps));

            // sigmoid + cross-entropy: dL/dz = out - y
            let delta = new Float64Array([out - y]);
            for (let l = L - 1; l >= 0; l--) {
                const nIn = this.sizes[l];
                const nOut = this.sizes[l + 1];
                const prev = a[l];
                const W = this.W[l];
                for (let j = 0; j < nOut; j++) {
                    gb[l][j] += delta[j];
                    for (let i = 0; i < nIn; i++) gW[l][j * nIn + i] += delta[j] * prev[i];
                }
                if (l > 0) {
                    const newDelta = new Float64Array(nIn);
                    for (let i = 0; i < nIn; i++) {
                        let s = 0;
                        for (let j = 0; j < nOut; j++) s += W[j * nIn + i] * delta[j];
                        newDelta[i] = s * this.act.df(prev[i]);
                    }
                    delta = newDelta;
                }
            }
        }

        // Adam update
        const beta1 = 0.9;
        const beta2 = 0.999;
        const eps = 1e-8;
        this.t++;
        const c1 = 1 - Math.pow(beta1, this.t);
        const c2 = 1 - Math.pow(beta2, this.t);
        const n = batch.length;
        const update = (param, grad, m, v) => {
            for (let k = 0; k < param.length; k++) {
                const g = grad[k] / n;
                m[k] = beta1 * m[k] + (1 - beta1) * g;
                v[k] = beta2 * v[k] + (1 - beta2) * g * g;
                param[k] -= (lr * (m[k] / c1)) / (Math.sqrt(v[k] / c2) + eps);
            }
        };
        for (let l = 0; l < L; l++) {
            update(this.W[l], gW[l], this.mW[l], this.vW[l]);
            update(this.b[l], gb[l], this.mb[l], this.vb[l]);
        }
        return loss / n;
    }
}

// ================================================================= datasets
// all points live in [-1, 1]², label 1 = red, label 0 = teal

const DATASETS = {
    circle(n, noise) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            const inner = i % 2 === 0;
            const r = inner ? Math.random() * 0.45 : 0.65 + Math.random() * 0.3;
            const a = Math.random() * 2 * Math.PI;
            pts.push({ x: r * Math.cos(a) + gaussian() * noise, y: r * Math.sin(a) + gaussian() * noise, label: inner ? 1 : 0 });
        }
        return pts;
    },
    xor(n, noise) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            let x = Math.random() * 1.8 - 0.9;
            let y = Math.random() * 1.8 - 0.9;
            // keep a small gap around the axes
            x += x > 0 ? 0.05 : -0.05;
            y += y > 0 ? 0.05 : -0.05;
            pts.push({ x: x + gaussian() * noise, y: y + gaussian() * noise, label: x * y > 0 ? 1 : 0 });
        }
        return pts;
    },
    spiral(n, noise) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            const label = i % 2;
            const t = (Math.floor(i / 2) / (n / 2)) * 1.75 * Math.PI;
            const r = 0.08 + (t / (1.75 * Math.PI)) * 0.85;
            const a = t + label * Math.PI;
            pts.push({ x: r * Math.cos(a) + gaussian() * noise, y: r * Math.sin(a) + gaussian() * noise, label });
        }
        return pts;
    },
    moons(n, noise) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            const label = i % 2;
            const t = Math.random() * Math.PI;
            let x, y;
            if (label === 0) {
                x = Math.cos(t) * 0.6 - 0.25;
                y = Math.sin(t) * 0.6 - 0.15;
            } else {
                x = 0.35 - Math.cos(t) * 0.6;
                y = 0.15 - Math.sin(t) * 0.6;
            }
            pts.push({ x: x + gaussian() * noise, y: y + gaussian() * noise, label });
        }
        return pts;
    },
    gaussian(n, noise) {
        const pts = [];
        for (let i = 0; i < n; i++) {
            const label = i % 2;
            const c = label ? 0.45 : -0.45;
            const s = 0.18 + noise;
            pts.push({ x: c + gaussian() * s, y: c + gaussian() * s, label });
        }
        return pts;
    },
};

// ================================================================= state

const COLOR_POS = [224, 66, 87];   // label 1, site red
const COLOR_NEG = [26, 119, 136];  // label 0, site teal
const GRID = 64;                   // resolution of the decision boundary
const BATCH_SIZE = 16;

const boundaryCanvas = document.getElementById("boundary");
const networkCanvas = document.getElementById("network");
const lossCanvas = document.getElementById("loss_chart");
const bctx = boundaryCanvas.getContext("2d");
const nctx = networkCanvas.getContext("2d");
const lctx = lossCanvas.getContext("2d");

const gridCanvas = document.createElement("canvas");
gridCanvas.width = GRID;
gridCanvas.height = GRID;
const gctx = gridCanvas.getContext("2d");
const gridImage = gctx.createImageData(GRID, GRID);

let points = [];
let net;
let epoch = 0;
let lossHistory = [];
let running = false;

function el(id) {
    return document.getElementById(id);
}

function setupCanvas(canvas) {
    // render sharp on high-dpi screens
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
}

let bSize, nSize, lSize;
function resizeAll() {
    bSize = setupCanvas(boundaryCanvas);
    nSize = setupCanvas(networkCanvas);
    lSize = setupCanvas(lossCanvas);
    render();
}

function hiddenLayers() {
    const v = el("layers_select").value.trim();
    return v === "0" ? [] : v.split("-").map(Number);
}

function newNetwork() {
    net = new Network([2, ...hiddenLayers(), 1], el("activation_select").value);
    epoch = 0;
    lossHistory = [];
    order = [];
    cursor = 0;
    stepLosses = [];
    updateStats();
    render();
}

function newData() {
    const noise = parseFloat(el("noise_slider").value);
    points = DATASETS[el("dataset_select").value](200, noise);
    newNetwork();
}

let order = [];
let cursor = 0;
let stepLosses = [];

// one Adam step on the next mini-batch; a full pass over the data is one epoch
function trainStep() {
    if (points.length === 0) return;
    if (cursor >= order.length) {
        // reshuffle for the next epoch
        order = points.slice();
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }
        cursor = 0;
    }
    const lr = parseFloat(el("lr_select").value);
    stepLosses.push(net.trainBatch(order.slice(cursor, cursor + BATCH_SIZE), lr));
    cursor += BATCH_SIZE;
    if (cursor >= order.length) finishEpoch();
}

function finishEpoch() {
    epoch++;
    const mean = stepLosses.reduce((a, b) => a + b, 0) / Math.max(1, stepLosses.length);
    lossHistory.push(mean);
    if (lossHistory.length > 2000) lossHistory.shift();
    stepLosses = [];
}

function trainEpoch() {
    const target = epoch + 1;
    while (epoch < target) trainStep();
}

function accuracy() {
    if (points.length === 0) return 0;
    let correct = 0;
    for (const p of points) {
        if ((net.predict(p.x, p.y) >= 0.5 ? 1 : 0) === p.label) correct++;
    }
    return correct / points.length;
}

function updateStats() {
    el("epoch").textContent = epoch;
    const last = lossHistory[lossHistory.length - 1];
    el("loss_value").textContent = last === undefined ? "–" : last.toFixed(4);
    el("accuracy").textContent = points.length ? (accuracy() * 100).toFixed(0) + " %" : "–";
}

// ================================================================= drawing

function toCanvas(v, size) {
    return ((v + 1) / 2) * size;
}

function drawBoundary() {
    const data = gridImage.data;
    for (let gy = 0; gy < GRID; gy++) {
        for (let gx = 0; gx < GRID; gx++) {
            const x = (gx + 0.5) / GRID * 2 - 1;
            const y = 1 - (gy + 0.5) / GRID * 2;
            const p = net.predict(x, y);
            // blend from teal (0) over white (0.5) to red (1)
            const t = Math.abs(p - 0.5) * 2;
            const c = p >= 0.5 ? COLOR_POS : COLOR_NEG;
            const k = (gy * GRID + gx) * 4;
            data[k] = 255 + (c[0] - 255) * t * 0.55;
            data[k + 1] = 255 + (c[1] - 255) * t * 0.55;
            data[k + 2] = 255 + (c[2] - 255) * t * 0.55;
            data[k + 3] = 255;
        }
    }
    gctx.putImageData(gridImage, 0, 0);
    bctx.imageSmoothingEnabled = true;
    bctx.drawImage(gridCanvas, 0, 0, bSize.w, bSize.h);

    for (const p of points) {
        const c = p.label ? COLOR_POS : COLOR_NEG;
        bctx.beginPath();
        bctx.arc(toCanvas(p.x, bSize.w), toCanvas(-p.y, bSize.h), 4, 0, 2 * Math.PI);
        bctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        bctx.fill();
        bctx.lineWidth = 1;
        bctx.strokeStyle = "rgba(255,255,255,0.9)";
        bctx.stroke();
    }
}

function drawNetwork() {
    const { w, h } = nSize;
    nctx.clearRect(0, 0, w, h);
    const sizes = net.sizes;
    const padX = 30;
    const padY = 18;
    const pos = sizes.map((n, l) => {
        const x = padX + (l / (sizes.length - 1)) * (w - 2 * padX);
        return Array.from({ length: n }, (_, i) => ({
            x,
            y: n === 1 ? h / 2 : padY + (i / (n - 1)) * (h - 2 * padY),
        }));
    });

    // weights: color = sign, width/alpha = magnitude
    let maxW = 1e-6;
    net.W.forEach((W) => W.forEach((v) => (maxW = Math.max(maxW, Math.abs(v)))));
    for (let l = 0; l < net.W.length; l++) {
        const nIn = sizes[l];
        for (let j = 0; j < sizes[l + 1]; j++) {
            for (let i = 0; i < nIn; i++) {
                const v = net.W[l][j * nIn + i];
                const m = Math.abs(v) / maxW;
                const c = v >= 0 ? COLOR_POS : COLOR_NEG;
                nctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.15 + 0.75 * m})`;
                nctx.lineWidth = 0.5 + 3 * m;
                nctx.beginPath();
                nctx.moveTo(pos[l][i].x, pos[l][i].y);
                nctx.lineTo(pos[l + 1][j].x, pos[l + 1][j].y);
                nctx.stroke();
            }
        }
    }

    // neurons
    const r = Math.max(4, Math.min(9, (h - 2 * padY) / (Math.max(...sizes) * 2.6)));
    pos.forEach((layer, l) => {
        layer.forEach((p) => {
            nctx.beginPath();
            nctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
            nctx.fillStyle = l === 0 || l === pos.length - 1 ? "#333" : "#fff";
            nctx.fill();
            nctx.lineWidth = 1.5;
            nctx.strokeStyle = "#333";
            nctx.stroke();
        });
    });

    nctx.fillStyle = "#555";
    nctx.font = "11px 'Open Sans', sans-serif";
    nctx.textAlign = "center";
    nctx.fillText("x, y", pos[0][0].x, h - 2);
    nctx.fillText("output", pos[pos.length - 1][0].x, h - 2);
}

function drawLoss() {
    const { w, h } = lSize;
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = "#555";
    lctx.font = "11px 'Open Sans', sans-serif";
    lctx.textAlign = "left";
    lctx.fillText("loss", 4, 12);
    if (lossHistory.length < 2) return;
    const max = Math.max(...lossHistory, 0.1);
    lctx.beginPath();
    lossHistory.forEach((v, i) => {
        const x = (i / (lossHistory.length - 1)) * (w - 4) + 2;
        const y = h - 4 - (v / max) * (h - 18);
        if (i === 0) lctx.moveTo(x, y);
        else lctx.lineTo(x, y);
    });
    lctx.strokeStyle = "rgb(224,66,87)";
    lctx.lineWidth = 1.5;
    lctx.stroke();
}

function render() {
    if (!net || !bSize) return;
    drawBoundary();
    drawNetwork();
    drawLoss();
}

// ================================================================= controls

function toggleRun() {
    running = !running;
    el("run_button").textContent = running ? "Pause" : "Train";
    if (running) requestAnimationFrame(loop);
}

function stepOnce() {
    trainEpoch();
    updateStats();
    render();
}

function loop() {
    if (!running) return;
    // a few mini-batch steps per frame keeps it fast but still watchable
    const speed = parseInt(el("speed_slider").value);
    for (let i = 0; i < speed; i++) trainStep();
    updateStats();
    render();
    requestAnimationFrame(loop);
}

boundaryCanvas.addEventListener("click", (e) => {
    const rect = boundaryCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    points.push({ x, y, label: e.shiftKey ? 0 : 1 });
    updateStats();
    render();
});

el("dataset_select").addEventListener("change", newData);
el("noise_slider").addEventListener("change", newData);
el("layers_select").addEventListener("change", newNetwork);
el("activation_select").addEventListener("change", newNetwork);
window.addEventListener("resize", resizeAll);

newData();
resizeAll();
