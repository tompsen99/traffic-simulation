// main.js — 入口：初始化、游戏循环、事件绑定
const PPM = CONFIG.PIXELS_PER_METER;

window.addEventListener('DOMContentLoaded', () => {
    Renderer.init('simCanvas');
    Dashboard.init();
    Editor.init();

    window.sim = sim;

    // 加载默认盘山公路
    sim.road = createDefaultMountainRoad();
    sim.spawnVehicles(100, ['car', 'car', 'car', 'truck', 'suv']);

    // 相机跟随第一辆车
    if (sim.vehicles.length > 0) {
        Renderer.camera.selectedId = sim.vehicles[0].id;
        Renderer.camera.x = sim.vehicles[0].worldX;
        Renderer.camera.y = sim.vehicles[0].worldY;
    }
    Renderer.camera.zoom = 0.7;

    setupInput();
    Editor._log('🏔 已加载默认盘山公路 (15km, 100辆车)');
    Editor._log('💡 滚轮缩放 | 右键拖动平移 | 左键选车');

    // 确保画布尺寸正确
    setTimeout(() => Renderer.resize(), 50);
    window.addEventListener('resize', () => Renderer.resize());

    // 游戏主循环
    let lastT = 0;
    function loop(ts) {
        const dt = Math.min(0.05, (ts - lastT) / 1000);
        lastT = ts;
        sim.step(CONFIG.DT);
        Renderer.render(sim.road, sim.vehicles);
        Editor.updateVehicleList();
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
});

function setupInput() {
    const cv = Renderer.canvas;

    // 鼠标移动（用于手绘预览）
    cv.addEventListener('mousemove', e => {
        const rect = cv.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        Renderer.mouse.x = mx;
        Renderer.mouse.y = my;

        if (Renderer.drawingMode) {
            Renderer.drawPreview = Renderer.screenToWorld(mx, my);
        }
    });

    // 左键点击
    cv.addEventListener('click', e => {
        const rect = cv.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        if (Renderer.drawingMode) {
            // 手绘模式：添加节点
            const wp = Renderer.screenToWorld(mx, my);
            Renderer.drawPoints.push(wp);
            Editor._log(`📍 添加节点 #${Renderer.drawPoints.length} (${(wp.x / CONFIG.PIXELS_PER_METER).toFixed(0)}m)`);
            return;
        }

        // 普通模式：选择车辆
        const P = CONFIG.PIXELS_PER_METER * Renderer.camera.zoom;
        for (const v of sim.vehicles) {
            const sp = Renderer.worldToScreen(v.worldX, v.worldY);
            const vl = Math.max(v.length * P, 16);
            const vw = Math.max(v.width * P, 10);
            if (Math.abs(mx - sp.x) < vl / 2 + 8 && Math.abs(my - sp.y) < vw / 2 + 8) {
                Renderer.camera.selectedId = v.id;
                Editor._log(`🎯 选中 ${v.name}`);
                return;
            }
        }
    });

    // 双击完成手绘
    cv.addEventListener('dblclick', e => {
        if (Renderer.drawingMode && Renderer.drawPoints.length >= 2) {
            e.preventDefault();
            Editor._finishDrawing();
        }
    });

    // 滚轮缩放
    cv.addEventListener('wheel', e => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.85 : 1.18;
        const newZoom = Math.max(0.12, Math.min(6, Renderer.camera.zoom * factor));
        Renderer.camera.zoom = newZoom;
    });

    // 右键/中键拖动平移
    let dragging = false, lastMX = 0, lastMY = 0;
    cv.addEventListener('mousedown', e => {
        if (e.button === 2 || e.button === 1) {
            dragging = true;
            lastMX = e.clientX;
            lastMY = e.clientY;
            if (!Renderer.drawingMode) Renderer.camera.selectedId = null;
        }
    });
    window.addEventListener('mousemove', e => {
        if (dragging) {
            const P = CONFIG.PIXELS_PER_METER * Renderer.camera.zoom;
            Renderer.camera.x -= (e.clientX - lastMX) / P;
            Renderer.camera.y -= (e.clientY - lastMY) / P;
            lastMX = e.clientX;
            lastMY = e.clientY;
        }
    });
    window.addEventListener('mouseup', () => { dragging = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());

    // 键盘快捷键
    window.addEventListener('keydown', e => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

        if (e.key === ' ') {
            e.preventDefault();
            sim.running = !sim.running;
            document.getElementById('btnPause').textContent = sim.running ? '⏸ 暂停' : '▶ 继续';
        }
        if (e.key === 'r' || e.key === 'R') {
            sim.reset();
            Dashboard.reset();
            document.getElementById('btnPause').textContent = '⏸ 暂停';
        }
        if (e.key === 'Escape' && Renderer.drawingMode) {
            Editor._exitDrawingMode();
        }
        if (e.key === '+' || e.key === '=') {
            Renderer.camera.zoom = Math.min(6, Renderer.camera.zoom * 1.2);
        }
        if (e.key === '-' || e.key === '_') {
            Renderer.camera.zoom = Math.max(0.12, Renderer.camera.zoom / 1.2);
        }
    });

    // 触摸支持
    let lastTouchDist = 0;
    cv.addEventListener('touchstart', e => {
        if (e.touches.length === 1) {
            dragging = true;
            lastMX = e.touches[0].clientX;
            lastMY = e.touches[0].clientY;
        }
        if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            lastTouchDist = Math.sqrt(dx * dx + dy * dy);
        }
    }, { passive: true });
    cv.addEventListener('touchmove', e => {
        if (e.touches.length === 1 && dragging) {
            const P = CONFIG.PIXELS_PER_METER * Renderer.camera.zoom;
            Renderer.camera.x -= (e.touches[0].clientX - lastMX) / P;
            Renderer.camera.y -= (e.touches[0].clientY - lastMY) / P;
            lastMX = e.touches[0].clientX;
            lastMY = e.touches[0].clientY;
        }
        if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (lastTouchDist > 0) {
                Renderer.camera.zoom = Math.max(0.12, Math.min(6, Renderer.camera.zoom * (dist / lastTouchDist)));
            }
            lastTouchDist = dist;
        }
    }, { passive: true });
    cv.addEventListener('touchend', () => { dragging = false; lastTouchDist = 0; });
}
