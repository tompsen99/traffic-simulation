// editor.js — 道路编辑器与控制面板（含手绘模式）
const Editor = {
    init() {
        this._bindInputs();
    },

    _bindInputs() {
        const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('change', fn); };
        const bindInput = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('input', fn); };

        bind('roadType', () => this._applyRoad());
        bind('laneCount', () => this._applyRoad());
        bind('speedLimit', () => this._applyRoad());
        bind('curveIntensity', () => this._applyRoad());

        bindInput('vehicleCount', e => { document.getElementById('vehicleCountVal').textContent = e.target.value; });
        bindInput('laneCount', e => { document.getElementById('laneCountVal').textContent = e.target.value; });
        bindInput('speedLimit', e => { document.getElementById('speedLimitVal').textContent = e.target.value; });
        bindInput('curveIntensity', e => { document.getElementById('curveIntensityVal').textContent = e.target.value; });
        bindInput('brakeSensitivity', e => {
            document.getElementById('brakeSensitivityVal').textContent = e.target.value;
            const sens = parseFloat(e.target.value);
            if (sim) sim.vehicles.forEach(v => { v.comfortableDecel = CONFIG.IDM.comfortableDecel * sens; });
        });
        bindInput('timeScale', e => {
            document.getElementById('timeScaleVal').textContent = e.target.value + 'x';
            if (sim) sim.timeScale = parseFloat(e.target.value);
        });
        bind('weather', e => { if (sim) sim.weather = e.target.value; });

        // 速度按钮
        document.querySelectorAll('.speed-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const spd = parseFloat(btn.dataset.speed);
                document.getElementById('timeScale').value = spd;
                document.getElementById('timeScaleVal').textContent = spd + 'x';
                if (sim) sim.timeScale = spd;
            });
        });

        // 仿真控制
        document.getElementById('btnStart').addEventListener('click', () => {
            if (!sim.road) this._applyRoad();
            if (sim.vehicles.length === 0) {
                const count = parseInt(document.getElementById('vehicleCount').value);
                sim.spawnVehicles(count, ['car', 'car', 'car', 'truck', 'suv', 'sports']);
            }
            sim.running = true;
            this._log('▶ 仿真开始');
        });

        document.getElementById('btnPause').addEventListener('click', () => {
            sim.running = !sim.running;
            document.getElementById('btnPause').textContent = sim.running ? '⏸ 暂停' : '▶ 继续';
            this._log(sim.running ? '▶ 继续' : '⏸ 暂停');
        });

        document.getElementById('btnReset').addEventListener('click', () => {
            sim.reset();
            Dashboard.reset();
            document.getElementById('btnPause').textContent = '⏸ 暂停';
            document.getElementById('logContent').innerHTML = '';
            this._log('🔄 已重置');
        });

        document.getElementById('btnAddVehicle').addEventListener('click', () => {
            if (!sim.road) return;
            const types = ['car', 'car', 'truck', 'suv', 'sports'];
            const t = types[Math.floor(Math.random() * types.length)];
            const v = new Vehicle(t, Renderer.camera.x + 50, 0);
            v.driverType = document.getElementById('driverType').value;
            sim.vehicles.push(v);
            this._log(`🚗 添加 ${v.name} (${t})`);
        });

        document.getElementById('btnMarkVehicle').addEventListener('click', () => {
            const v = this._findNearest();
            if (v) {
                Renderer.camera.selectedId = v.id;
                this._log(`⭐ 标记 ${v.name}`);
            }
        });

        // 预设路线
        document.getElementById('btnMountain').addEventListener('click', () => {
            this._exitDrawingMode();
            sim.reset();
            sim.road = createDefaultMountainRoad();
            sim.spawnVehicles(100, ['car', 'car', 'car', 'truck', 'suv']);
            this._setupCamera();
            this._log('🏔 已加载盘山公路 (15km, 100辆车)');
        });

        document.getElementById('btnHighway').addEventListener('click', () => {
            this._exitDrawingMode();
            sim.reset();
            sim.road = createDefaultHighway();
            sim.spawnVehicles(120, ['car', 'car', 'car', 'car', 'truck', 'suv', 'sports']);
            this._setupCamera();
            this._log('🛣 已加载高速公路 (15km, 120辆车)');
        });

        // 手绘模式
        document.getElementById('btnDrawMode').addEventListener('click', () => {
            this._toggleDrawingMode();
        });

        document.getElementById('btnClearDraw').addEventListener('click', () => {
            Renderer.drawPoints = [];
            Renderer.drawPreview = null;
            this._log('🗑 清除手绘节点');
        });

        document.getElementById('btnFinishDraw').addEventListener('click', () => {
            this._finishDrawing();
        });

        // 缩放按钮
        document.getElementById('btnZoomIn').addEventListener('click', () => {
            Renderer.camera.zoom = Math.min(5, Renderer.camera.zoom * 1.3);
        });
        document.getElementById('btnZoomOut').addEventListener('click', () => {
            Renderer.camera.zoom = Math.max(0.15, Renderer.camera.zoom / 1.3);
        });
        document.getElementById('btnZoomFit').addEventListener('click', () => {
            if (sim.road) {
                const roadLen = sim.road.totalLength;
                const canvasW = Renderer.width;
                Renderer.camera.zoom = canvasW / (roadLen * CONFIG.PIXELS_PER_METER) * 0.9;
                Renderer.camera.x = roadLen / 2;
                Renderer.camera.y = 0;
                Renderer.camera.selectedId = null;
            }
        });

        // 车辆列表点击
        document.getElementById('vehicleList').addEventListener('click', e => {
            const item = e.target.closest('.vehicle-item');
            if (item) {
                const id = parseInt(item.dataset.id);
                Renderer.camera.selectedId = id;
            }
        });
    },

    _setupCamera() {
        if (sim.vehicles.length > 0) {
            // 相机对准第一辆车
            const v = sim.vehicles[0];
            Renderer.camera.selectedId = v.id;
            Renderer.camera.x = v.worldX;
            Renderer.camera.y = v.worldY;
            Renderer.camera.zoom = 0.7;
        }
    },

    _applyRoad() {
        const type = document.getElementById('roadType').value;
        const lanes = parseInt(document.getElementById('laneCount').value);
        const speed = parseInt(document.getElementById('speedLimit').value);
        const curve = parseInt(document.getElementById('curveIntensity').value);

        sim.reset();
        if (type === 'mountain') {
            const road = new Road();
            const S = [];
            for (let i = 0; i < 20; i++) {
                S.push({
                    length: 750,
                    curve: Math.sin(i * 0.5) * curve + (Math.random() - 0.5) * 10,
                    slope: Math.sin(i * 0.3) * 5,
                    lanes: lanes,
                    speedLimit: speed
                });
            }
            road.generateFromConfig({ segments: S });
            sim.road = road;
        } else if (type === 'highway') {
            sim.road = createDefaultHighway();
        } else {
            const road = new Road();
            road.generateFromConfig({
                segments: [{ length: 15000, curve: 0, slope: 0, lanes: lanes, speedLimit: speed }]
            });
            sim.road = road;
        }
        const count = parseInt(document.getElementById('vehicleCount').value);
        sim.spawnVehicles(count, ['car', 'car', 'car', 'truck', 'suv', 'sports']);
        this._setupCamera();
        this._log(`🛣 道路已更新: ${type}, ${lanes}车道, ${speed}km/h`);
    },

    // 手绘模式
    _toggleDrawingMode() {
        if (Renderer.drawingMode) {
            this._exitDrawingMode();
        } else {
            Renderer.drawingMode = true;
            Renderer.drawPoints = [];
            Renderer.drawPreview = null;
            Renderer.camera.selectedId = null;
            document.getElementById('btnDrawMode').classList.add('active');
            document.getElementById('btnDrawMode').textContent = '✋ 退出手绘';
            document.getElementById('drawTools').style.display = 'block';
            this._log('🖊 进入手绘模式 — 点击地图绘制道路');
        }
    },

    _exitDrawingMode() {
        Renderer.drawingMode = false;
        Renderer.drawPoints = [];
        Renderer.drawPreview = null;
        document.getElementById('btnDrawMode').classList.remove('active');
        document.getElementById('btnDrawMode').textContent = '🖊 手绘道路';
        document.getElementById('drawTools').style.display = 'none';
    },

    _finishDrawing() {
        const pts = Renderer.drawPoints;
        if (pts.length < 2) {
            this._log('⚠ 至少需要2个节点');
            return;
        }

        const road = this._pointsToRoad(pts);
        this._exitDrawingMode();
        sim.reset();
        sim.road = road;
        const count = parseInt(document.getElementById('vehicleCount').value);
        sim.spawnVehicles(count, ['car', 'car', 'car', 'truck', 'suv', 'sports']);
        this._setupCamera();
        this._log(`🖊 手绘道路已创建 (${(road.totalLength / 1000).toFixed(1)}km, ${count}辆车)`);
    },

    _pointsToRoad(pts) {
        const road = new Road();
        const P = CONFIG.PIXELS_PER_METER;
        const segments = [];

        for (let i = 0; i < pts.length - 1; i++) {
            const dx = pts[i + 1].x - pts[i].x;
            const dy = pts[i + 1].y - pts[i].y;
            const dist = Math.sqrt(dx * dx + dy * dy) / P;
            const angle = Math.atan2(dx, -dy);

            let curve = 0;
            if (i < pts.length - 2) {
                const dx2 = pts[i + 2].x - pts[i + 1].x;
                const dy2 = pts[i + 2].y - pts[i + 1].y;
                const angle2 = Math.atan2(dx2, -dy2);
                let dAngle = (angle2 - angle) * 180 / Math.PI;
                if (dAngle > 180) dAngle -= 360;
                if (dAngle < -180) dAngle += 360;
                curve = dAngle * 2;
            }

            const lanes = dist > 3000 ? 2 : (dist > 1000 ? 2 : 1);
            const speed = lanes > 1 ? 40 : 30;

            segments.push({
                length: Math.max(20, dist),
                curve: Math.max(-60, Math.min(60, curve)),
                slope: Math.sin(i * 0.7) * 3,
                lanes: lanes,
                speedLimit: speed,
                type: i === 0 ? 'entry' : (i === pts.length - 2 ? 'exit' : 'normal')
            });
        }

        road.generateFromConfig({ segments });
        return road;
    },

    _findNearest() {
        let best = null, bestD = Infinity;
        for (const v of sim.vehicles) {
            const d = Math.abs(v.worldX - Renderer.camera.x);
            if (d < bestD) { bestD = d; best = v; }
        }
        return best;
    },

    updateVehicleList() {
        const list = document.getElementById('vehicleList');
        if (!list || !sim.vehicles.length) return;
        const cam = Renderer.camera;
        const sorted = [...sim.vehicles].sort((a, b) => Math.abs(a.worldX - cam.x) - Math.abs(b.worldX - cam.x));
        const top = sorted.slice(0, 20);
        list.innerHTML = top.map(v => {
            const sel = v.id === cam.selectedId ? ' selected' : '';
            const brk = v.brakeLight ? ' 🔴' : '';
            const spd = (v.speed * 3.6).toFixed(0);
            const prof = getDriverParams(v.driverType);
            return `<div class="vehicle-item${sel}" data-id="${v.id}">
                <b>${v.name}</b> <span style="color:${v.color}">●</span> ${v.type} ${spd}km/h ${prof.label}${brk}
            </div>`;
        }).join('');
    },

    _log(msg) {
        const log = document.getElementById('logContent');
        if (!log) return;
        const div = document.createElement('div');
        div.className = 'log-entry';
        div.textContent = msg;
        log.prepend(div);
        while (log.children.length > 50) log.removeChild(log.lastChild);
    }
};
