// driver.js — 驾驶性格矩阵（进攻/防御/普通）
const DRIVER_PROFILES = {
    aggressive: {
        speedFactor: 1.3,
        minGapFactor: 0.6,
        timeGapFactor: 0.7,
        decelFactor: 1.3,
        overtakeThreshold: 0.4,
        overtakeProb: 0.08,
        label: '进攻型'
    },
    normal: {
        speedFactor: 1.0,
        minGapFactor: 1.0,
        timeGapFactor: 1.0,
        decelFactor: 1.0,
        overtakeThreshold: 0.7,
        overtakeProb: 0.02,
        label: '普通型'
    },
    defensive: {
        speedFactor: 0.85,
        minGapFactor: 1.3,
        timeGapFactor: 1.4,
        decelFactor: 0.8,
        overtakeThreshold: 1.0,
        overtakeProb: 0.005,
        label: '防御型'
    }
};

function getDriverParams(type) {
    return DRIVER_PROFILES[type] || DRIVER_PROFILES.normal;
}

function driverDecision(veh, vAhead, road, pressure) {
    const prof = getDriverParams(veh.driverType);
    if (!vAhead) return;

    const dist = vAhead.worldX - veh.worldX;
    const viewDist = calcViewDistance(veh, sim.vehicles, road);
    const canSee = dist < viewDist;
    const seg = road.getSegmentAt(veh.worldX);
    const onCurve = seg && Math.abs(seg.curve) > 20;

    if (!canSee || onCurve) {
        veh.wantOvertake = false;
        return;
    }

    if (pressure > prof.overtakeThreshold) {
        veh.wantOvertake = Math.random() < prof.overtakeProb * (pressure + 0.5);
    }

    if (vAhead.speed < veh.desiredSpeed * 0.6 && dist < 60) {
        veh.wantOvertake = Math.random() < prof.overtakeProb * 2;
    }
}
