// dashboard.js — 数据看板（ECharts图表、风险指数）
const Dashboard = {
    speedChart: null,
    ttcChart: null,
    riskChart: null,
    pressureChart: null,
    stats: { speeds: [], ttcs: [], risks: [], pressures: [] },
    maxPoints: 200,

    init() {
        if (typeof echarts === 'undefined') {
            console.warn('ECharts未加载，图表功能不可用');
            return;
        }
        this.speedChart = echarts.init(document.getElementById('speedChart'));
        this.ttcChart = echarts.init(document.getElementById('ttcChart'));
        this.riskChart = echarts.init(document.getElementById('riskChart'));
        this.pressureChart = echarts.init(document.getElementById('pressureChart'));

        const base = { backgroundColor: 'transparent', grid: { top: 25, right: 10, bottom: 20, left: 35 },
            textStyle: { fontSize: 10 }, animation: false };

        this.speedChart.setOption({ ...base,
            title: { text: '速度 (km/h)', textStyle: { color: '#aaa', fontSize: 11 }, left: 10, top: 2 },
            xAxis: { type: 'category', data: [], axisLabel: { color: '#888', fontSize: 9 }, axisLine: { lineStyle: { color: '#333' } } },
            yAxis: { type: 'value', splitLine: { lineStyle: { color: '#333' } }, axisLabel: { color: '#888', fontSize: 9 } },
            series: [{ type: 'line', data: [], smooth: true, symbol: 'none', lineStyle: { color: '#4fc3f7', width: 2 },
                areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(79,195,247,0.3)' }, { offset: 1, color: 'rgba(79,195,247,0)' }] } } }]
        });

        this.ttcChart.setOption({ ...base,
            title: { text: '碰撞时间 TTC (s)', textStyle: { color: '#aaa', fontSize: 11 }, left: 10, top: 2 },
            xAxis: { type: 'category', data: [], axisLabel: { color: '#888', fontSize: 9 }, axisLine: { lineStyle: { color: '#333' } } },
            yAxis: { type: 'value', splitLine: { lineStyle: { color: '#333' } }, axisLabel: { color: '#888', fontSize: 9 } },
            series: [{ type: 'line', data: [], smooth: true, symbol: 'none', lineStyle: { color: '#ff7043', width: 2 },
                areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(255,112,67,0.3)' }, { offset: 1, color: 'rgba(255,112,67,0)' }] } },
                markLine: { data: [{ yAxis: 3, label: { formatter: '危险', color: '#ff4444', fontSize: 9 }, lineStyle: { color: '#ff4444', type: 'dashed' } }] }
            }]
        });

        this.riskChart.setOption({ ...base,
            title: { text: '风险指数', textStyle: { color: '#aaa', fontSize: 11 }, left: 10, top: 2 },
            xAxis: { type: 'category', data: [], axisLabel: { color: '#888', fontSize: 9 }, axisLine: { lineStyle: { color: '#333' } } },
            yAxis: { type: 'value', max: 100, splitLine: { lineStyle: { color: '#333' } }, axisLabel: { color: '#888', fontSize: 9 } },
            series: [{ type: 'line', data: [], smooth: true, symbol: 'none', lineStyle: { color: '#ef5350', width: 2 },
                areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(239,83,80,0.4)' }, { offset: 1, color: 'rgba(239,83,80,0)' }] } } }]
        });

        this.pressureChart.setOption({ ...base,
            title: { text: '心理压力值', textStyle: { color: '#aaa', fontSize: 11 }, left: 10, top: 2 },
            xAxis: { type: 'category', data: [], axisLabel: { color: '#888', fontSize: 9 }, axisLine: { lineStyle: { color: '#333' } } },
            yAxis: { type: 'value', max: 100, splitLine: { lineStyle: { color: '#333' } }, axisLabel: { color: '#888', fontSize: 9 } },
            series: [{ type: 'line', data: [], smooth: true, symbol: 'none', lineStyle: { color: '#ab47bc', width: 2 },
                areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(171,71,188,0.4)' }, { offset: 1, color: 'rgba(171,71,188,0)' }] } } }]
        });

        window.addEventListener('resize', () => {
            this.speedChart.resize();
            this.ttcChart.resize();
            this.riskChart.resize();
            this.pressureChart.resize();
        });
    },

    update(vehicles, time) {
        if (!this.speedChart) return;
        const sv = vehicles.find(v => v.id === Renderer.camera.selectedId);
        if (!sv) return;

        const t = time.toFixed(1) + 's';
        const spd = (sv.speed * 3.6).toFixed(0);
        const ttc = sv.minTTC === Infinity ? 30 : Math.min(30, sv.minTTC);
        const risk = (sv.collisionRisk * 100).toFixed(0);
        const press = (calcPressure(sv, sim._findAhead(sv), sim.road) * 100).toFixed(0);

        this.stats.speeds.push(spd);
        this.stats.ttcs.push(ttc);
        this.stats.risks.push(risk);
        this.stats.pressures.push(press);
        if (this.stats.speeds.length > this.maxPoints) this.stats.speeds.shift();
        if (this.stats.ttcs.length > this.maxPoints) this.stats.ttcs.shift();
        if (this.stats.risks.length > this.maxPoints) this.stats.risks.shift();
        if (this.stats.pressures.length > this.maxPoints) this.stats.pressures.shift();

        const times = this.stats.speeds.map((_, i) => '');

        this.speedChart.setOption({ xAxis: { data: times }, series: [{ data: this.stats.speeds }] });
        this.ttcChart.setOption({ xAxis: { data: times }, series: [{ data: this.stats.ttcs }] });
        this.riskChart.setOption({ xAxis: { data: times }, series: [{ data: this.stats.risks }] });
        this.pressureChart.setOption({ xAxis: { data: times }, series: [{ data: this.stats.pressures }] });

        document.getElementById('totalVehicles').textContent = vehicles.length;
        document.getElementById('avgSpeed').textContent = spd + ' km/h';
        document.getElementById('riskIndex').textContent = risk + '%';
        document.getElementById('collisionCount').textContent = sim.collisions.length;

        const km = (sv.worldX / 1000).toFixed(2);
        document.getElementById('selectedInfo').innerHTML =
            `<b style="color:#4fc3f7">${sv.name}</b> (${sv.type})<br>` +
            `📍 ${km}km | 🚗 ${spd}km/h | TTC: ${ttc === 30 ? '∞' : ttc + 's'}<br>` +
            `⚠ 风险: ${risk}% | 压力: ${press}%`;
    },

    reset() {
        this.stats = { speeds: [], ttcs: [], risks: [], pressures: [] };
        [this.speedChart, this.ttcChart, this.riskChart, this.pressureChart].forEach(c => {
            if (c) c.setOption({ xAxis: { data: [] }, series: [{ data: [] }] });
        });
    }
};
