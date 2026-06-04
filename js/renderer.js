// renderer.js — Canvas渲染器（视口裁剪、刹车灯、天气效果、手绘模式）
const Renderer = {
    canvas: null,
    ctx: null,
    camera: { x: 0, y: 0, zoom: 0.7, selectedId: null },  // 默认缩放0.7
    mouse: { x: 0, y: 0 },
    width: 900,
    height: 700,
    lastPoints: [],
    drawingMode: false,
    drawPoints: [],
    drawPreview: null,

    init(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.resize();
    },

    resize() {
        const r = this.canvas.parentElement.getBoundingClientRect();
        this.width = Math.floor(r.width);
        this.height = Math.floor(r.height);
        this.canvas.width = this.width;
        this.canvas.height = this.height;
    },

    worldToScreen(wx, wy) {
        const P = CONFIG.PIXELS_PER_METER * this.camera.zoom;
        return {
            x: (wx - this.camera.x) * P + this.width / 2,
            y: (wy - this.camera.y) * P + this.height / 2
        };
    },

    screenToWorld(sx, sy) {
        const P = CONFIG.PIXELS_PER_METER * this.camera.zoom;
        return {
            x: (sx - this.width / 2) / P + this.camera.x,
            y: (sy - this.height / 2) / P + this.camera.y
        };
    },

    render(road, vehicles) {
        const ctx = this.ctx;
        const cam = this.camera;

        if (cam.selectedId && !this.drawingMode) {
            const sv = vehicles.find(v => v.id === cam.selectedId);
            if (sv) { cam.x = sv.worldX; cam.y = sv.worldY; }
        }

        ctx.fillStyle = '#0d1117';
        ctx.fillRect(0, 0, this.width, this.height);

        this._drawGrid(ctx);
        if (this.drawingMode) {
            this._drawDrawingMode(ctx);
        } else {
            this._drawRoad(ctx, road);
            this._drawVehicles(ctx, vehicles, road);
        }
        this._drawWeather(ctx);
        this._drawHUD(ctx, vehicles);
        this._drawZoomIndicator(ctx);
    },

    _drawGrid(ctx) {
        const P = CONFIG.PIXELS_PER_METER * this.camera.zoom;
        const gs = 100 * P;
        if (gs < 5) return;
        const ox = (this.width / 2 - this.camera.x * P) % gs;
        const oy = (this.height / 2 - this.camera.y * P) % gs;
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = ox; x < this.width; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, this.height); }
        for (let y = oy; y < this.height; y += gs) { ctx.moveTo(0, y); ctx.lineTo(this.width, y); }
        ctx.stroke();

        // 刻度标注
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.font = '10px sans-serif';
        const startD = Math.floor((this.camera.x - this.width / 2 / P) / 100) * 100;
        const endD = Math.ceil((this.camera.x + this.width / 2 / P) / 100) * 100;
        for (let d = startD; d <= endD; d += 100) {
            const sp = this.worldToScreen(d, 0);
            if (sp.x > 20 && sp.x < this.width - 20) {
                ctx.fillText((d / 1000).toFixed(1) + 'km', sp.x, this.height - 5);
            }
        }
    },

    _drawRoad(ctx, road) {
        if (!road || road.segments.length === 0) return;
        const P = CONFIG.PIXELS_PER_METER * this.camera.zoom;
        const hw = this.width / 2 / P + 100;
        const st = Math.max(0, this.camera.x - hw);
        const en = Math.min(road.totalLength, this.camera.x + hw);
        if (en <= st) return;

        const step = Math.max(3, 8 / this.camera.zoom);
        const pts = road.generatePoints(st, en, step);
        this.lastPoints = pts;
        if (pts.length < 2) return;

        // 获取可见范围内的最大车道数
        let maxLanes = 2;
        for (const seg of road.segments) {
            if (seg.end > st && seg.start < en) maxLanes = Math.max(maxLanes, seg.lanes);
        }
        const roadHalfW = maxLanes * 3.5 / 2;

        // 路基（灰色底边）
        ctx.strokeStyle = '#2a2a3a';
        ctx.lineWidth = roadHalfW * 2 * P + 12;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
            const p = this.worldToScreen(pts[i].x / CONFIG.PIXELS_PER_METER, pts[i].y / CONFIG.PIXELS_PER_METER);
            i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // 路面主体
        ctx.strokeStyle = '#3a3a4a';
        ctx.lineWidth = roadHalfW * 2 * P + 4;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
            const p = this.worldToScreen(pts[i].x / CONFIG.PIXELS_PER_METER, pts[i].y / CONFIG.PIXELS_PER_METER);
            i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // 路面中心线（更亮）
        ctx.strokeStyle = '#454555';
        ctx.lineWidth = roadHalfW * 2 * P - 2;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
            const p = this.worldToScreen(pts[i].x / CONFIG.PIXELS_PER_METER, pts[i].y / CONFIG.PIXELS_PER_METER);
            i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // 车道分隔线
        for (let li = 0; li < maxLanes; li++) {
            const offset = (li - (maxLanes - 1) / 2) * 3.5;
            if (li === 0) continue; // 跳过中心线

            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 1;
            ctx.setLineDash([10, 15]);
            ctx.beginPath();
            for (let i = 0; i < pts.length; i++) {
                const a = pts[i].angle || 0;
                const wx = (pts[i].x + Math.sin(a) * offset * CONFIG.PIXELS_PER_METER) / CONFIG.PIXELS_PER_METER;
                const wy = (pts[i].y - Math.cos(a) * offset * CONFIG.PIXELS_PER_METER) / CONFIG.PIXELS_PER_METER;
                const p = this.worldToScreen(wx, wy);
                i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // 中心黄线
        ctx.strokeStyle = 'rgba(255,200,0,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
            const p = this.worldToScreen(pts[i].x / CONFIG.PIXELS_PER_METER, pts[i].y / CONFIG.PIXELS_PER_METER);
            i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();

        // 边线（白色实线）
        for (const side of [-1, 1]) {
            const offset = side * roadHalfW;
            ctx.strokeStyle = 'rgba(255,255,255,0.25)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < pts.length; i++) {
                const a = pts[i].angle || 0;
                const wx = (pts[i].x + Math.sin(a) * offset * CONFIG.PIXELS_PER_METER) / CONFIG.PIXELS_PER_METER;
                const wy = (pts[i].y - Math.cos(a) * offset * CONFIG.PIXELS_PER_METER) / CONFIG.PIXELS_PER_METER;
                const p = this.worldToScreen(wx, wy);
                i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
        }

        // 特殊区域
        this._drawSpecialZones(ctx, road, st, en, P);

        // 里程标注
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.font = '10px sans-serif';
        const markInterval = this.camera.zoom < 0.3 ? 2000 : (this.camera.zoom < 0.8 ? 1000 : 500);
        const startMark = Math.floor(st / markInterval) * markInterval;
        for (let d = startMark; d <= en; d += markInterval) {
            const p = this.worldToScreen(d, 0);
            if (p.x > 30 && p.x < this.width - 30) {
                ctx.fillText((d / 1000).toFixed(1) + 'km', p.x - 15, 20);
                ctx.beginPath();
                ctx.strokeStyle = 'rgba(255,255,255,0.1)';
                ctx.moveTo(p.x, 25);
                ctx.lineTo(p.x, 35);
                ctx.stroke();
            }
        }
    },

    _drawSpecialZones(ctx, road, st, en, P) {
        for (const seg of road.segments) {
            if (seg.start >= en || seg.end <= st) continue;
            let color = null, label = '';
            if (seg.type === 'construction') { color = 'rgba(255,165,0,0.15)'; label = '🚧 施工区'; }
            if (seg.type === 'tunnel') { color = 'rgba(100,100,150,0.15)'; label = '🚇 隧道'; }
            if (seg.type === 'entry') { color = 'rgba(0,200,100,0.08)'; label = '➡ 入口'; }
            if (seg.type === 'exit') { color = 'rgba(200,100,0,0.08)'; label = '⬅ 出口'; }
            if (!color) continue;

            const p1 = this.worldToScreen(seg.start, 0);
            const p2 = this.worldToScreen(seg.end, 0);
            ctx.fillStyle = color;
            ctx.fillRect(p1.x, 0, p2.x - p1.x, this.height);
            if (label && this.camera.zoom > 0.3) {
                ctx.fillStyle = 'rgba(255,255,255,0.4)';
                ctx.font = '11px sans-serif';
                ctx.fillText(label, (p1.x + p2.x) / 2 - 25, 45);
            }
        }
    },

    _drawVehicles(ctx, vehicles, road) {
        const P = CONFIG.PIXELS_PER_METER * this.camera.zoom;
        const cam = this.camera;
        const viewW = this.width / 2 / P;

        const vList = vehicles.filter(v => {
            const dx = Math.abs(v.worldX - cam.x);
            return dx < viewW + 200;
        }).sort((a, b) => a.worldX - b.worldX);

        for (const v of vList) {
            const sp = this.worldToScreen(v.worldX, v.worldY);
            const dx = Math.abs(v.worldX - cam.x);
            const alpha = dx > viewW * 0.8 ? Math.max(0.3, 1 - (dx - viewW * 0.8) / viewW * 0.5) : 1;

            const vl = v.length * P;
            const vw = v.width * P;
            // 确保车辆最小可见尺寸
            const minL = Math.max(8, 16 * P);
            const minW = Math.max(5, 10 * P);
            const drawL = Math.max(vl, minL);
            const drawW = Math.max(vw, minW);

            const seg = road.getSegmentAt(v.worldX);
            const angle = seg ? seg.curve * 0.5 * Math.PI / 180 : 0;

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(sp.x, sp.y);
            ctx.rotate(angle);

            // 阴影
            ctx.shadowColor = 'rgba(0,0,0,0.4)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 2;

            // 车身
            ctx.fillStyle = v.color;
            const r = Math.min(drawW, drawL) * 0.15;
            this._roundRect(ctx, -drawL / 2, -drawW / 2, drawL, drawW, r);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;

            // 车顶（深色）
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            this._roundRect(ctx, -drawL * 0.2, -drawW * 0.35, drawL * 0.45, drawW * 0.7, r * 0.5);
            ctx.fill();

            // 车窗
            ctx.fillStyle = 'rgba(120,200,255,0.35)';
            ctx.fillRect(drawL * 0.12, -drawW * 0.3, drawL * 0.2, drawW * 0.6);

            // 车轮
            ctx.fillStyle = '#1a1a1a';
            const wheelL = drawL * 0.18, wheelW = drawW * 0.12;
            ctx.fillRect(-drawL * 0.38, -drawW * 0.56, wheelL, wheelW);
            ctx.fillRect(-drawL * 0.38, drawW * 0.44, wheelL, wheelW);
            ctx.fillRect(drawL * 0.22, -drawW * 0.56, wheelL, wheelW);
            ctx.fillRect(drawL * 0.22, drawW * 0.44, wheelL, wheelW);

            // 前灯
            ctx.fillStyle = 'rgba(255,255,200,0.6)';
            ctx.fillRect(drawL / 2 - 3, -drawW * 0.35, 3, drawW * 0.2);
            ctx.fillRect(drawL / 2 - 3, drawW * 0.15, 3, drawW * 0.2);

            // 刹车灯
            if (v.brakeLight) {
                ctx.fillStyle = '#ff1111';
                ctx.shadowColor = '#ff0000';
                ctx.shadowBlur = 15;
                ctx.fillRect(-drawL / 2 - 3, -drawW * 0.35, 5, drawW * 0.22);
                ctx.fillRect(-drawL / 2 - 3, drawW * 0.13, 5, drawW * 0.22);
                ctx.shadowBlur = 0;
            }

            // 转向灯
            if (v.turnSignal !== 0 && Math.sin(Date.now() / 120) > 0) {
                ctx.fillStyle = '#ffaa00';
                const sy = v.turnSignal > 0 ? -drawW / 2 - 3 : drawW / 2 - 2;
                ctx.fillRect(drawL / 2 - 5, sy, 6, 4);
                ctx.fillRect(-drawL / 2 - 1, sy, 6, 4);
            }

            ctx.restore();

            // 车牌和标签
            const isSelected = v.id === cam.selectedId;
            if (isSelected || alpha > 0.6) {
                ctx.font = isSelected ? 'bold 12px sans-serif' : '10px sans-serif';
                ctx.textAlign = 'center';
                const labelY = sp.y - drawW / 2 - 10;

                if (isSelected) {
                    // 选中标记框
                    ctx.strokeStyle = '#ffcc00';
                    ctx.lineWidth = 2;
                    ctx.setLineDash([4, 3]);
                    ctx.strokeRect(sp.x - drawL / 2 - 4, sp.y - drawW / 2 - 4, drawL + 8, drawW + 8);
                    ctx.setLineDash([]);

                    // 标签背景
                    const tw = ctx.measureText(v.name).width + 12;
                    ctx.fillStyle = 'rgba(0,0,0,0.75)';
                    this._roundRect(ctx, sp.x - tw / 2, labelY - 12, tw, 16, 4);
                    ctx.fill();
                    ctx.fillStyle = '#ffcc00';
                    ctx.fillText(v.name, sp.x, labelY);
                } else {
                    ctx.fillStyle = 'rgba(255,255,255,0.5)';
                    ctx.fillText(v.name, sp.x, labelY);
                }
            }
        }
    },

    _roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    },

    _drawDrawingMode(ctx) {
        // 网格提示
        ctx.fillStyle = 'rgba(79,195,247,0.1)';
        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🖊 手绘模式 — 点击放置道路节点，双击完成', this.width / 2, 40);
        ctx.font = '12px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillText('左键点击: 添加节点 | 右键拖动: 平移 | 滚轮: 缩放 | 双击: 完成绘制', this.width / 2, 62);

        // 已绘制的点和连线
        if (this.drawPoints.length > 0) {
            // 连线
            ctx.strokeStyle = '#4fc3f7';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 4]);
            ctx.beginPath();
            for (let i = 0; i < this.drawPoints.length; i++) {
                const p = this.worldToScreen(this.drawPoints[i].x, this.drawPoints[i].y);
                i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            // 节点
            for (let i = 0; i < this.drawPoints.length; i++) {
                const p = this.worldToScreen(this.drawPoints[i].x, this.drawPoints[i].y);
                ctx.beginPath();
                ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
                ctx.fillStyle = i === 0 ? '#4caf50' : '#4fc3f7';
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();

                // 节点编号
                ctx.fillStyle = '#fff';
                ctx.font = '10px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(i + 1, p.x, p.y - 12);
            }

            // 预览线（到鼠标位置）
            if (this.drawPreview) {
                const last = this.drawPoints[this.drawPoints.length - 1];
                const lp = this.worldToScreen(last.x, last.y);
                const mp = this.worldToScreen(this.drawPreview.x, this.drawPreview.y);
                ctx.strokeStyle = 'rgba(79,195,247,0.5)';
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(lp.x, lp.y);
                ctx.lineTo(mp.x, mp.y);
                ctx.stroke();
                ctx.setLineDash([]);

                // 距离提示
                const dist = Math.sqrt(Math.pow(this.drawPreview.x - last.x, 2) + Math.pow(this.drawPreview.y - last.y, 2));
                const distM = dist / CONFIG.PIXELS_PER_METER;
                ctx.fillStyle = 'rgba(79,195,247,0.8)';
                ctx.font = '11px sans-serif';
                ctx.fillText(distM.toFixed(0) + 'm', (lp.x + mp.x) / 2, (lp.y + mp.y) / 2 - 8);
            }

            // 总长度
            let total = 0;
            for (let i = 1; i < this.drawPoints.length; i++) {
                total += Math.sqrt(
                    Math.pow(this.drawPoints[i].x - this.drawPoints[i-1].x, 2) +
                    Math.pow(this.drawPoints[i].y - this.drawPoints[i-1].y, 2)
                );
            }
            ctx.fillStyle = 'rgba(255,200,0,0.7)';
            ctx.font = '13px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(`总长: ${(total / CONFIG.PIXELS_PER_METER).toFixed(0)}m | 节点: ${this.drawPoints.length}`, 20, this.height - 20);
        }

        // 鼠标十字准星
        if (this.drawPreview) {
            const mp = this.worldToScreen(this.drawPreview.x, this.drawPreview.y);
            ctx.strokeStyle = 'rgba(255,255,255,0.3)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(mp.x - 15, mp.y); ctx.lineTo(mp.x + 15, mp.y);
            ctx.moveTo(mp.x, mp.y - 15); ctx.lineTo(mp.x, mp.y + 15);
            ctx.stroke();
        }
    },

    _drawWeather(ctx) {
        if (!window.sim) return;
        const w = sim.weather;
        if (w === 'rain') {
            ctx.strokeStyle = 'rgba(100,150,255,0.2)';
            ctx.lineWidth = 1;
            for (let i = 0; i < 80; i++) {
                const x = (Date.now() / 3 + i * 47) % this.width;
                const y = (Date.now() / 2 + i * 31) % this.height;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x - 2, y + 10);
                ctx.stroke();
            }
        } else if (w === 'fog') {
            ctx.fillStyle = 'rgba(180,180,200,0.18)';
            ctx.fillRect(0, 0, this.width, this.height);
        } else if (w === 'snow') {
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            for (let i = 0; i < 50; i++) {
                const x = (Date.now() / 5 + i * 73) % this.width;
                const y = (Date.now() / 4 + i * 47) % this.height;
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    },

    _drawHUD(ctx, vehicles) {
        const sv = vehicles.find(v => v.id === this.camera.selectedId);
        if (!sv) return;

        const km = (sv.worldX / 1000).toFixed(2);
        const kmh = (sv.speed * 3.6).toFixed(0);
        const ttc = sv.minTTC === Infinity ? '∞' : sv.minTTC.toFixed(1);
        const prof = getDriverParams(sv.driverType);

        // HUD背景
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        this._roundRect(ctx, 10, this.height - 100, 260, 90, 8);
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`📍 ${km} km    🚗 ${kmh} km/h`, 20, this.height - 75);
        ctx.font = '13px sans-serif';
        ctx.fillText(`⏱ TTC: ${ttc}s    ⚠ 风险: ${(sv.collisionRisk * 100).toFixed(0)}%`, 20, this.height - 52);
        ctx.fillText(`🧠 ${prof.label}    🛑 急刹: ${sv.hardBrakeCount}次`, 20, this.height - 30);

        // 速度条
        const barW = 240, barH = 6;
        const barX = 20, barY = this.height - 15;
        const ratio = sv.speed / sv.maxSpeed;
        ctx.fillStyle = '#333';
        this._roundRect(ctx, barX, barY, barW, barH, 3);
        ctx.fill();
        ctx.fillStyle = ratio > 0.8 ? '#ef5350' : (ratio > 0.5 ? '#ffa726' : '#66bb6a');
        this._roundRect(ctx, barX, barY, barW * Math.min(1, ratio), barH, 3);
        ctx.fill();
    },

    _drawZoomIndicator(ctx) {
        const zoom = this.camera.zoom;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        this._roundRect(ctx, this.width - 90, 10, 80, 24, 4);
        ctx.fill();
        ctx.fillStyle = '#aaa';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🔍 ${zoom.toFixed(1)}x`, this.width - 50, 27);
    }
};
