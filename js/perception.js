// perception.js — 动态视野锥、盲区、TTC计算、压力值
function calcViewDistance(veh, vehs, road) {
    let viewDist = 300;
    const seg = road.getSegmentAt(veh.worldX);
    if (seg) {
        const curveFactor = Math.max(0.3, 1 - Math.abs(seg.curve) / 90);
        viewDist *= curveFactor;
        if (seg.type === 'tunnel') viewDist *= 0.6;
    }
    for (const v of vehs) {
        if (v === veh) continue;
        const dx = v.worldX - veh.worldX;
        if (dx > 0 && dx < viewDist && Math.abs(v.worldY - veh.worldY) < 4) {
            if (v.height > veh.height + 1) viewDist = Math.min(viewDist, dx + 30);
        }
    }
    if (veh.weather === 'fog') viewDist *= 0.4;
    if (veh.weather === 'rain') viewDist *= 0.7;
    if (veh.weather === 'snow') viewDist *= 0.5;
    return Math.max(20, viewDist);
}

function calcTTC(veh, vAhead) {
    if (!vAhead) return Infinity;
    const dist = vAhead.worldX - veh.worldX - vAhead.length / 2 - veh.length / 2;
    const relV = veh.speed - vAhead.speed;
    if (relV <= 0 || dist <= 0) return Infinity;
    return dist / relV;
}

function calcPressure(veh, vAhead, road) {
    let pressure = 0;
    if (vAhead) {
        const dist = vAhead.worldX - veh.worldX;
        if (dist < 80 && vAhead.height > veh.height + 1) pressure += 0.3;
        if (dist < 40) pressure += 0.4;
    }
    const seg = road.getSegmentAt(veh.worldX);
    if (seg && Math.abs(seg.curve) > 25) pressure += 0.2;
    if (veh.weather !== 'clear') pressure += 0.1;
    return Math.min(1, pressure);
}

function isBlindSpot(ego, other) {
    const dx = other.worldX - ego.worldX;
    const dy = Math.abs(other.worldY - ego.worldY);
    return dx > -10 && dx < 5 && dy > 1.5 && dy < 4;
}
