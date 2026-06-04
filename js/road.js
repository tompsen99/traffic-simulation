// road.js — 道路生成器（过程化生成盘山公路与高速公路）
class Road {
    constructor() {
        this.segments = [];
        this.totalLength = 0;
    }

    generateFromConfig(cfg) {
        this.segments = [];
        let offset = 0;
        for (const seg of cfg.segments) {
            const count = Math.ceil(seg.length / 20);
            const step = seg.length / count;
            for (let i = 0; i < count; i++) {
                this.segments.push({
                    start: offset + i * step,
                    end: offset + (i + 1) * step,
                    curve: seg.curve || 0,
                    slope: seg.slope || 0,
                    lanes: seg.lanes || 2,
                    speedLimit: seg.speedLimit || 40,
                    type: seg.type || 'normal'
                });
            }
            offset += seg.length;
        }
        this.totalLength = offset;
    }

    getPointAt(dist) {
        dist = Math.max(0, Math.min(dist, this.totalLength));
        const seg = this.getSegmentAt(dist);
        if (!seg) return { x: dist, y: 0, angle: 0, curve: 0, slope: 0, lanes: 2 };

        const t = (dist - seg.start) / (seg.end - seg.start);
        const localAngle = seg.curve * t * Math.PI / 180;
        const avgAngle = seg.curve * 0.5 * Math.PI / 180;
        const dx = (seg.end - seg.start) * Math.cos(avgAngle);
        const dy = (seg.end - seg.start) * Math.sin(avgAngle);

        return {
            x: seg.start + dx * t,
            y: dy * t + Math.sin(localAngle) * 2,
            angle: avgAngle,
            curve: seg.curve,
            slope: seg.slope,
            lanes: seg.lanes,
            speedLimit: seg.speedLimit,
            type: seg.type
        };
    }

    getSegmentAt(dist) {
        for (const seg of this.segments) {
            if (dist >= seg.start && dist < seg.end) return seg;
        }
        return this.segments[this.segments.length - 1] || null;
    }

    getLaneOffset(laneIndex, lanes) {
        const w = 3.5;
        return (laneIndex - (lanes - 1) / 2) * w;
    }

    generatePoints(start, end, step = 5) {
        const pts = [];
        for (let d = start; d < end; d += step) {
            const p = this.getPointAt(d);
            const cx = d * CONFIG.PIXELS_PER_METER;
            const cy = p.y * CONFIG.PIXELS_PER_METER * 3;
            pts.push({ x: cx, y: cy, dist: d, ...p });
        }
        const pEnd = this.getPointAt(end);
        pts.push({
            x: end * CONFIG.PIXELS_PER_METER,
            y: pEnd.y * CONFIG.PIXELS_PER_METER * 3,
            dist: end, ...pEnd
        });
        return pts;
    }
}

// 预设路线生成器
function createDefaultMountainRoad() {
    const road = new Road();
    const S = [];
    const N = 20, L = 750;
    for (let i = 0; i < N; i++) {
        S.push({
            length: L,
            curve: Math.sin(i * 0.5) * 45 + (Math.random() - 0.5) * 15,
            slope: Math.sin(i * 0.3) * 6 + (Math.random() - 0.5) * 2,
            lanes: i < 3 ? 2 : (i < 10 ? (i < 6 ? 1 : 2) : (i < 16 ? 1 : 2)),
            speedLimit: 25 + Math.floor(Math.random() * 20),
            type: i < 3 ? 'entry' : (i >= N - 2 ? 'exit' : 'normal')
        });
    }
    // 施工区
    S[12] = { ...S[12], type: 'construction', lanes: 1, speedLimit: 15 };
    // 隧道
    S[17] = { ...S[17], type: 'tunnel' };
    road.generateFromConfig({ segments: S });
    return road;
}

function createDefaultHighway() {
    const road = new Road();
    road.generateFromConfig({
        segments: [
            { length: 3000, curve: 0, slope: 0, lanes: 3, speedLimit: 60, type: 'entry' },
            { length: 2000, curve: 5, slope: 1, lanes: 3, speedLimit: 60, type: 'normal' },
            { length: 1000, curve: 0, slope: 0, lanes: 2, speedLimit: 50, type: 'normal' },
            { length: 2000, curve: -3, slope: -1, lanes: 3, speedLimit: 60, type: 'normal' },
            { length: 1500, curve: 8, slope: 2, lanes: 2, speedLimit: 50, type: 'normal' },
            { length: 2500, curve: 0, slope: 0, lanes: 3, speedLimit: 60, type: 'normal' },
            { length: 2000, curve: -5, slope: 0, lanes: 3, speedLimit: 60, type: 'normal' },
            { length: 1000, curve: 0, slope: 0, lanes: 2, speedLimit: 50, type: 'exit' }
        ]
    });
    return road;
}
