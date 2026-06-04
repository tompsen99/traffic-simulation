// simulation.js — 仿真主循环（时间管理、碰撞检测）
const sim = {
    road: null,
    vehicles: [],
    time: 0,
    timeScale: 1.0,
    weather: 'clear',
    running: false,
    collisions: [],
    history: [],

    init(road, vehicles) {
        this.road = road;
        this.vehicles = vehicles;
        this.time = 0;
        this.collisions = [];
        this.history = [];
        for (const v of vehicles) v.weather = this.weather;
    },

    spawnVehicles(count, types) {
        const S = this.road.segments;
        if (!S.length) return;
        const maxD = this.road.totalLength;

        // 在起点附近密集放置车辆（模拟真实车流）
        const nearCount = Math.min(20, Math.floor(count * 0.3));
        for (let i = 0; i < nearCount; i++) {
            const t = types[Math.floor(Math.random() * types.length)];
            const x = 30 + i * (25 + Math.random() * 15);
            if (x > maxD) break;
            const seg = this.road.getSegmentAt(x);
            const lane = seg ? Math.floor(Math.random() * seg.lanes) : 0;
            const v = new Vehicle(t, x, lane);
            v.desiredSpeed = seg ? seg.speedLimit * (0.8 + Math.random() * 0.4) : 30;
            v.driverType = i < 3 ? 'aggressive' : (i < 10 ? 'normal' : 'defensive');
            v.weather = this.weather;
            this.vehicles.push(v);
        }

        // 其余车辆均匀分布
        for (let i = nearCount; i < count; i++) {
            const t = types[Math.floor(Math.random() * types.length)];
            const ratio = i / count;
            const x = ratio * maxD * 0.95 + Math.random() * maxD * 0.05;
            const seg = this.road.getSegmentAt(x);
            const lane = seg ? Math.floor(Math.random() * seg.lanes) : 0;
            const v = new Vehicle(t, x, lane);
            v.desiredSpeed = seg ? seg.speedLimit * (0.8 + Math.random() * 0.4) : 30;
            v.driverType = Math.random() < 0.15 ? 'aggressive' : (Math.random() < 0.3 ? 'defensive' : 'normal');
            v.weather = this.weather;
            this.vehicles.push(v);
        }
        this._sortVehicles();
    },

    _sortVehicles() {
        this.vehicles.sort((a, b) => a.worldX - b.worldX);
    },

    _findAhead(veh) {
        let best = null, bestDist = Infinity;
        for (const v of this.vehicles) {
            if (v === veh) continue;
            const dx = v.worldX - veh.worldX;
            if (dx > 0 && dx < bestDist && Math.abs(v.worldY - veh.worldY) < 4) {
                bestDist = dx;
                best = v;
            }
        }
        return best;
    },

    step(dt) {
        if (!this.running || !this.road) return;
        const t = dt * this.timeScale;
        this.time += t;

        this._sortVehicles();
        for (const v of this.vehicles) {
            v.weather = this.weather;
            const ahead = this._findAhead(v);
            v.update(t, ahead, this.road, this.vehicles);
        }

        // 边界处理
        for (const v of this.vehicles) {
            if (v.worldX >= this.road.totalLength - 30) {
                v.worldX = this.road.totalLength - 30;
                v.speed = Math.min(v.speed, 3);
            }
            if (v.worldX < 0) { v.worldX = 0; v.speed = Math.max(0, v.speed); }
        }

        this._checkCollisions();

        // 定期更新仪表盘
        if (Math.floor(this.time * 2) !== Math.floor((this.time - t) * 2)) {
            Dashboard.update(this.vehicles, this.time);
        }
    },

    _checkCollisions() {
        for (let i = 0; i < this.vehicles.length; i++) {
            for (let j = i + 1; j < this.vehicles.length; j++) {
                const a = this.vehicles[i], b = this.vehicles[j];
                const dx = Math.abs(a.worldX - b.worldX);
                const dy = Math.abs(a.worldY - b.worldY);
                const minD = (a.length + b.length) / 2 * 0.7;
                const minDy = (a.width + b.width) / 2 * 0.7;
                if (dx < minD && dy < minDy) {
                    const relV = Math.abs(a.speed - b.speed);
                    if (relV > 1.5) {
                        const col = {
                            time: this.time,
                            pos: (a.worldX + b.worldX) / 2,
                            v1: a.name, v2: b.name,
                            relV: relV, id1: a.id, id2: b.id
                        };
                        this.collisions.push(col);
                        const log = document.getElementById('logContent');
                        if (log) {
                            const div = document.createElement('div');
                            div.className = 'log-entry';
                            div.innerHTML = `<b>💥 碰撞</b> ${col.v1} ↔ ${col.v2} @ ${(col.pos / 1000).toFixed(2)}km`;
                            log.prepend(div);
                        }
                        a.speed *= 0.2;
                        b.speed *= 0.2;
                        a.accel = -8;
                        b.accel = -8;
                    }
                }
            }
        }
    },

    reset() {
        this.running = false;
        this.vehicles = [];
        this.time = 0;
        this.collisions = [];
        this.history = [];
        Vehicle._nextId = 1;
    }
};
