// idm.js — IDM跟车模型 + MOBIL换道逻辑
function idmAccel(v, v0, s, dv, p) {
    const sStar = p.minGap + Math.max(0, v * p.safeTimeGap + (v * dv) / (2 * Math.sqrt(p.maxAccel * p.comfortableDecel)));
    const aFree = 1 - Math.pow(v / Math.max(v0, 0.1), p.delta);
    const aInt = -Math.pow(sStar / Math.max(s, 0.1), 2);
    return p.maxAccel * (aFree + aInt);
}

function mobilLaneChange(veh, vehs, road, direction) {
    const currentLane = veh.lane;
    const targetLane = currentLane + direction;
    const seg = road.getSegmentAt(veh.worldX);
    if (!seg) return false;
    if (targetLane < 0 || targetLane >= seg.lanes) return false;

    const safeDist = 15, safeGap = 8;
    for (const v of vehs) {
        if (v === veh || v.lane !== targetLane) continue;
        const dx = v.worldX - veh.worldX;
        if (Math.abs(dx) < safeDist && Math.abs(veh.worldY - v.worldY) < safeGap) return false;
    }

    veh.lane = targetLane;
    return true;
}

function isBraking(a) {
    return a < CONFIG.HARD_BRAKE_THRESHOLD;
}
