// vehicle.js — 车辆实体类
class Vehicle {
    constructor(type, worldX, lane) {
        const spec = CONFIG.VEHICLE_TYPES[type] || CONFIG.VEHICLE_TYPES.car;
        this.type = type;
        this.worldX = worldX;
        this.lane = lane;
        this.worldY = 0;
        this.speed = spec.maxSpeed * 0.6 * (0.8 + Math.random() * 0.4);
        this.accel = 0;
        this.length = spec.length;
        this.width = spec.width;
        this.height = spec.height;
        this.maxSpeed = spec.maxSpeed;
        this.color = spec.color;
        this.name = this._genName();
        this.id = Vehicle._nextId++;
        this.driverType = 'normal';
        this.desiredSpeed = CONFIG.IDM.desiredSpeed;
        this.safeTimeGap = CONFIG.IDM.safeTimeGap;
        this.maxAccel = CONFIG.IDM.maxAccel;
        this.comfortableDecel = CONFIG.IDM.comfortableDecel;
        this.minGap = CONFIG.IDM.minGap;
        this.brakeLight = false;
        this.turnSignal = 0;
        this.wantOvertake = false;
        this.laneChangeTimer = 0;
        this.weather = 'clear';
        this.trail = [];
        this.maxTrail = 600;
        this.startX = worldX;
        this.startTime = Date.now();
        this.hardBrakeCount = 0;
        this.maxTTC = Infinity;
        this.minTTC = Infinity;
        this.collisionRisk = 0;
    }

    _genName() {
        const C = ['京', '沪', '粤', '苏', '浙', '川', '鄂', '湘'];
        const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        return C[Math.floor(Math.random() * C.length)] +
            L[Math.floor(Math.random() * L.length)] + '·' +
            Math.floor(10000 + Math.random() * 90000);
    }

    update(dt, vAhead, road, vehicles) {
        const prof = getDriverParams(this.driverType);
        const v0 = this.desiredSpeed * prof.speedFactor;
        const s0 = this.minGap * prof.minGapFactor;
        const T = this.safeTimeGap * prof.timeGapFactor;
        const aMax = this.maxAccel;
        const bComf = this.comfortableDecel * prof.decelFactor;

        let s = 1000, dv = 0;
        if (vAhead) {
            s = Math.max(0.1, vAhead.worldX - this.worldX - vAhead.length / 2 - this.length / 2);
            dv = this.speed - vAhead.speed;
        }

        const sStar = s0 + Math.max(0, this.speed * T + (this.speed * dv) / (2 * Math.sqrt(aMax * bComf)));
        const aFree = 1 - Math.pow(this.speed / Math.max(v0, 0.1), CONFIG.IDM.delta);
        const aInt = -Math.pow(sStar / Math.max(s, 0.1), 2);
        this.accel = aMax * (aFree + aInt);

        const seg = road.getSegmentAt(this.worldX);
        if (seg && seg.slope !== 0) {
            this.accel -= CONFIG.GRAVITY * seg.slope / 100 * 0.5;
        }

        const friction = this.weather === 'snow' ? CONFIG.FRICTION_SNOW :
                         this.weather === 'rain' ? CONFIG.FRICTION_WET : CONFIG.FRICTION_DRY;
        const maxBrake = friction * CONFIG.GRAVITY;
        this.accel = Math.max(-maxBrake, Math.min(aMax, this.accel));

        this.speed = Math.max(0, this.speed + this.accel * dt);
        if (seg) this.speed = Math.min(this.speed, seg.speedLimit * prof.speedFactor * 1.1);
        this.speed = Math.min(this.speed, this.maxSpeed);

        this.worldX += this.speed * dt;
        this.brakeLight = isBraking(this.accel);

        if (this.brakeLight) this.hardBrakeCount++;

        const targetY = road.getLaneOffset(this.lane, seg ? seg.lanes : 2);
        this.worldY += (targetY - this.worldY) * Math.min(1, dt * 4);

        this.trail.push({ x: this.worldX, y: this.worldY, speed: this.speed, t: Date.now() });
        if (this.trail.length > this.maxTrail) this.trail.shift();

        const pressure = calcPressure(this, vAhead, road);
        driverDecision(this, vAhead, road, pressure);

        if (this.wantOvertake && this.laneChangeTimer <= 0) {
            const dir = Math.random() < 0.5 ? 1 : -1;
            if (mobilLaneChange(this, vehicles, road, dir)) {
                this.turnSignal = dir;
                this.laneChangeTimer = 3;
                this.wantOvertake = false;
            }
        }
        if (this.laneChangeTimer > 0) {
            this.laneChangeTimer -= dt;
            if (this.laneChangeTimer <= 0) this.turnSignal = 0;
        }

        const ttc = calcTTC(this, vAhead);
        if (isFinite(ttc)) {
            this.minTTC = Math.min(this.minTTC, ttc);
            this.collisionRisk = Math.max(0, 1 - ttc / 10);
        }
    }
}
Vehicle._nextId = 1;
