// ==========================================================
// core.js - 工具、事件、Toast、核心状态 G
// ==========================================================
const QS = {};

// ---- Utils ----
QS.Utils = {
    debounce(fn, delay) {
        let timer;
        return function(...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    },
    throttle(fn, delay) {
        let last = 0;
        return function(...args) {
            const now = Date.now();
            if (now - last >= delay) {
                last = now;
                fn.apply(this, args);
            }
        };
    },
    clamp(val, min, max) { return Math.max(min, Math.min(max, val)); },
    random(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    },
    deepClone(obj) {
        try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return { ...obj }; }
    },
    deepMerge(target, source) {
        const result = { ...target };
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = this.deepMerge(target[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
        return result;
    },
    safeGet(obj, path, fallback) {
        const parts = path.split('.');
        let current = obj;
        for (const part of parts) {
            if (current === undefined || current === null) return fallback;
            current = current[part];
        }
        return current !== undefined ? current : fallback;
    },
    formatTime(ms) {
        const s = Math.floor(ms / 1000);
        const m = Math.floor(s / 60);
        const h = Math.floor(m / 60);
        if (h > 0) return h + 'h ' + (m % 60) + 'm';
        if (m > 0) return m + 'm ' + (s % 60) + 's';
        return s + 's';
    },
    addClass(el, cls) { el.classList.add(cls); },
    removeClass(el, cls) { el.classList.remove(cls); },
    toggleClass(el, cls) { el.classList.toggle(cls); },
    hasClass(el, cls) { return el.classList.contains(cls); }
};

// ---- Events ----
QS.Events = {
    _handlers: {},
    on(event, handler) {
        if (!this._handlers[event]) this._handlers[event] = [];
        this._handlers[event].push(handler);
        return () => this.off(event, handler);
    },
    off(event, handler) {
        if (!this._handlers[event]) return;
        this._handlers[event] = this._handlers[event].filter(h => h !== handler);
    },
    emit(event, data) {
        if (!this._handlers[event]) return;
        for (const handler of this._handlers[event]) {
            try { handler(data); } catch (e) { console.warn('事件处理器错误:', e); }
        }
    },
    once(event, handler) {
        const wrapped = (data) => {
            this.off(event, wrapped);
            handler(data);
        };
        this.on(event, wrapped);
    },
    clear(event) {
        if (event) delete this._handlers[event];
        else this._handlers = {};
    }
};

// ---- Toast ----
QS.Toast = {
    _timer: null,
    show(msg, duration = 2500) {
        const existing = document.querySelector('.toast');
        if (existing) {
            existing.classList.add('hide');
            setTimeout(() => existing.remove(), 400);
        }
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = msg;
        document.body.appendChild(el);
        if (this._timer) clearTimeout(this._timer);
        this._timer = setTimeout(() => {
            el.classList.add('hide');
            setTimeout(() => el.remove(), 400);
        }, duration);
    },
    success(msg, duration) { this.show('✅ ' + msg, duration || 2500); },
    error(msg, duration) { this.show('❌ ' + msg, duration || 3000); },
    warning(msg, duration) { this.show('⚠️ ' + msg, duration || 2500); },
    info(msg, duration) { this.show('💡 ' + msg, duration || 2000); }
};
window.showToast = QS.Toast.show.bind(QS.Toast);

// ---- 核心状态 G ----
(function() {
    const state = {
        day: 1,
        phase: 1,
        turn: 0,
        world: { name: '无耻之徒', type: '自定义', background: '' },
        player: {
            name: '青肆',
            tag: '穿书破坏者',
            score: 200,
            reputation: 50,
            fit: 60,
            inventory: {},
            attrs: { 心计: 25, 话术: 25, 魅力: 20, 应变: 20, 体魄: 10 },
            host: {
                identity: '穿书者',
                personality: '表面无害，内在精准',
                stance: '观察者',
                memory: '全知',
                goal: '拆散原著CP',
                rivalView: '无感',
                bottomLine: '不暴露真实意图'
            }
        },
        maleLeads: [],
        rival: {
            name: '原女主',
            identity: '未知',
            personality: '待定',
            aware: 10,
            status: '无感',
            strategyStyle: '观察型',
            activePlans: [],
            actionCooldown: 0,
            attackHistory: [],
            breakStage: 0
        },
        memory: {
            recentScenes: [],
            keyEvents: [],
            recentDecisions: [],
            alteredScenes: [],
            sceneRewardHistory: []
        },
        storyLog: [],
        decisionLog: [],
        pendingSegments: [],
        currentSegmentIndex: 0,
        segmentTotal: 0,
        gameEnded: false,
        isPaused: false,
        _sceneCount: 0,
        _endingTriggered: false,
        _survivedExpose: false,
        _lastStageId: 1,
        _stageRewardsTriggered: [],
        _bondPenaltiesTriggered: [],
        _stageIndex: 0,
        _taskList: [],
        _completedTasks: [],
        _unlockedWallpapers: [],
        _theme: 'dark',
        _completedWorlds: []
    };
    const listeners = {};
    const history = [];
    const MAX_HISTORY = 500;

    function notify(path, oldVal, newVal) {
        if (listeners[path]) {
            for (const cb of listeners[path]) { try { cb(oldVal, newVal, path); } catch (e) { console.warn('监听器错误:', e); } }
        }
        if (listeners['*']) {
            for (const cb of listeners['*']) { try { cb(path, oldVal, newVal); } catch (e) { console.warn('通配符监听器错误:', e); } }
        }
        QS.Events.emit('state:change', { path, oldVal, newVal });
    }

    function recordHistory(path, oldVal, newVal) {
        history.push({ path, oldVal, newVal, timestamp: Date.now(), day: state.day, turn: state.turn });
        if (history.length > MAX_HISTORY) history.shift();
    }

    function setState(path, value) {
        const parts = path.split('.');
        let current = state;
        const lastKey = parts.pop();
        for (const key of parts) {
            if (current[key] === undefined || current[key] === null) current[key] = {};
            current = current[key];
        }
        const oldVal = current[lastKey];
        if (oldVal === value) return value;
        current[lastKey] = value;
        notify(path, oldVal, value);
        recordHistory(path, oldVal, value);
        return value;
    }

    function getStateValue(path) {
        const parts = path.split('.');
        let current = state;
        for (const key of parts) {
            if (current === undefined || current === null) return undefined;
            current = current[key];
        }
        return current;
    }

    function onStateChange(path, callback) {
        if (!listeners[path]) listeners[path] = [];
        listeners[path].push(callback);
        return () => { listeners[path] = listeners[path].filter(cb => cb !== callback); };
    }

    function createSnapshot() {
        try {
            const filtered = {};
            for (const key of Object.keys(state)) {
                if (key.startsWith('_')) continue;
                if (key === 'player') {
                    filtered.player = {
                        ...state.player,
                        inventory: { ...state.player.inventory },
                        attrs: { ...state.player.attrs },
                        host: { ...state.player.host }
                    };
                } else if (key === 'rival') {
                    filtered.rival = {
                        ...state.rival,
                        activePlans: [...state.rival.activePlans],
                        attackHistory: [...state.rival.attackHistory]
                    };
                } else if (key === 'maleLeads') {
                    filtered.maleLeads = state.maleLeads.map(f => ({ ...f }));
                } else if (key === 'world') {
                    filtered.world = { ...state.world };
                } else if (key === 'memory') {
                    filtered.memory = {
                        recentScenes: [...state.memory.recentScenes],
                        keyEvents: [...state.memory.keyEvents],
                        recentDecisions: [...state.memory.recentDecisions],
                        alteredScenes: [...state.memory.alteredScenes],
                        sceneRewardHistory: [...state.memory.sceneRewardHistory]
                    };
                } else {
                    filtered[key] = state[key];
                }
            }
            return filtered;
        } catch (e) {
            console.warn('快照创建失败:', e);
            return null;
        }
    }

    function restoreSnapshot(snapshot) {
        if (!snapshot) return false;
        try {
            for (const key of Object.keys(snapshot)) {
                if (key.startsWith('_')) continue;
                state[key] = JSON.parse(JSON.stringify(snapshot[key]));
            }
            return true;
        } catch (e) {
            console.error('恢复快照失败:', e);
            return false;
        }
    }

    function reset() {
        const worldBackup = { ...state.world };
        const nameBackup = state.player.name;
        const tagBackup = state.player.tag;
        Object.keys(state).forEach(key => {
            if (key.startsWith('_')) return;
            if (key === 'world') {
                state.world = { name: '无耻之徒', type: '自定义', background: '' };
                return;
            }
            if (key === 'player') {
                state.player = {
                    name: nameBackup || '青肆',
                    tag: tagBackup || '穿书破坏者',
                    score: 200,
                    reputation: 50,
                    fit: 60,
                    inventory: {},
                    attrs: { 心计: 25, 话术: 25, 魅力: 20, 应变: 20, 体魄: 10 },
                    host: {
                        identity: '穿书者',
                        personality: '表面无害，内在精准',
                        stance: '观察者',
                        memory: '全知',
                        goal: '拆散原著CP',
                        rivalView: '无感',
                        bottomLine: '不暴露真实意图'
                    }
                };
                return;
            }
            if (key === 'maleLeads') { state.maleLeads = []; return; }
            if (key === 'rival') {
                state.rival = {
                    name: '原女主',
                    identity: '未知',
                    personality: '待定',
                    aware: 10,
                    status: '无感',
                    strategyStyle: '观察型',
                    activePlans: [],
                    actionCooldown: 0,
                    attackHistory: [],
                    breakStage: 0
                };
                return;
            }
            if (key === 'memory') {
                state.memory = {
                    recentScenes: [],
                    keyEvents: [],
                    recentDecisions: [],
                    alteredScenes: [],
                    sceneRewardHistory: []
                };
                return;
            }
            const defaults = {
                day: 1,
                phase: 1,
                turn: 0,
                storyLog: [],
                decisionLog: [],
                pendingSegments: [],
                currentSegmentIndex: 0,
                segmentTotal: 0,
                gameEnded: false,
                isPaused: false,
                _sceneCount: 0,
                _endingTriggered: false,
                _survivedExpose: false,
                _lastStageId: 1,
                _stageRewardsTriggered: [],
                _bondPenaltiesTriggered: [],
                _stageIndex: 0,
                _taskList: [],
                _completedTasks: [],
                _unlockedWallpapers: [],
                _theme: 'dark',
                _completedWorlds: []
            };
            if (defaults[key] !== undefined) state[key] = JSON.parse(JSON.stringify(defaults[key]));
        });
        state.world = worldBackup;
        history.length = 0;
        return true;
    }

    const G = {
        getState: () => state,
        setState,
        getStateValue,
        onStateChange,
        createSnapshot,
        restoreSnapshot,
        reset,
        state
    };
    window.G = G;
    window.setState = setState;
    window.getStateValue = getStateValue;
    window.createStateSnapshot = createSnapshot;
    window.restoreStateSnapshot = restoreSnapshot;
    window.resetGameState = reset;
    QS.G = G;
})();

console.log('✅ core.js 已加载');