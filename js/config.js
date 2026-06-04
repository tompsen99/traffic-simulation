// config.js — 全局配置常量
const CONFIG = {
    // 渲染
    PIXELS_PER_METER: 5,       // 降低以获得更宽视野
    VIEWPORT_WIDTH: 900,
    VIEWPORT_HEIGHT: 700,
    VISIBLE_RANGE: 800,        // 增大可见范围
    FAR_RANGE: 3000,

    // 仿真
    FPS: 60,
    DT: 1 / 60,
    TIME_SCALE: 1.0,
    MAX_VEHICLES: 300,

    // 车型（尺寸单位：米）
    VEHICLE_TYPES: {
        car:     { length: 4.5, width: 1.8, height: 1.5, maxSpeed: 50, color: '#4a90d9' },
        truck:   { length: 12,  width: 2.5, height: 4.0, maxSpeed: 30, color: '#c8a030' },
        suv:     { length: 5.0, width: 2.0, height: 2.0, maxSpeed: 45, color: '#2d8a4e' },
        sports:  { length: 4.2, width: 1.9, height: 1.2, maxSpeed: 60, color: '#d94040' }
    },

    // IDM默认参数
    IDM: {
        desiredSpeed: 35,
        safeTimeGap: 1.5,
        maxAccel: 2.0,
        comfortableDecel: 3.0,
        delta: 4,
        minGap: 2.0
    },

    // 物理
    GRAVITY: 9.81,
    FRICTION_DRY: 0.8,
    FRICTION_WET: 0.5,
    FRICTION_SNOW: 0.3,

    // 天气
    WEATHER_TYPES: ['clear', 'rain', 'fog', 'snow'],

    // 安全阈值
    TTC_DANGER: 3.0,
    TTC_WARNING: 5.0,
    HARD_BRAKE_THRESHOLD: -0.5
};
