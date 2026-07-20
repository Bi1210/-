// ==========================================================
// logic.js - 业务逻辑（鱼塘 / 女主 / 道具 / 阶段 / 结局 / AI / 故事）
// ==========================================================

// ---- 鱼塘系统 MaleLeads ----
(function() {
    const system = {
        getAll() {
            const G = window.G;
            if (!G) return [];
            return G.getState().maleLeads || [];
        },

        getMain() {
            const all = this.getAll();
            return all.find(f => f.isMain) || all[0] || null;
        },

        getSupports() {
            const all = this.getAll();
            return all.filter(f => !f.isMain);
        },

        getById(id) {
            const all = this.getAll();
            return all.find(f => f.id === id) || null;
        },

        getByName(name) {
            const all = this.getAll();
            return all.find(f => f.name === name) || null;
        },

        getTop(n) {
            const all = this.getAll();
            return [...all].sort((a, b) => b.liking - a.liking).slice(0, n || 3);
        },

        getStats() {
            const all = this.getAll();
            if (all.length === 0) return null;
            const main = this.getMain();
            const supports = this.getSupports();
            const sorted = [...all].sort((a, b) => b.liking - a.liking);
            return {
                total: all.length,
                main,
                supports,
                highest: sorted[0] || null,
                lowest: sorted[sorted.length - 1] || null,
                average: Math.round(all.reduce((s, f) => s + f.liking, 0) / all.length)
            };
        },

        changeLiking(id, delta, reason) {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            const fish = state.maleLeads.find(f => f.id === id);
            if (!fish) return null;

            const oldLiking = fish.liking;
            const newLiking = QS.Utils.clamp(fish.liking + delta, -10, 100);
            fish.liking = newLiking;
            fish.interactions = (fish.interactions || 0) + 1;
            fish.lastInteraction = state.day || 1;

            if (reason && fish.dialogueHistory) {
                fish.dialogueHistory.push({ day: state.day, reason, delta, newLiking });
                if (fish.dialogueHistory.length > 50) fish.dialogueHistory.shift();
            }

            G.setState('maleLeads', state.maleLeads);
            if (QS.UI) QS.UI.renderAll();
            return { oldLiking, newLiking };
        },

        batchChange(changes) {
            const results = [];
            for (const change of changes) {
                const result = this.changeLiking(change.id, change.delta, change.reason);
                if (result) results.push({ ...result, id: change.id });
            }
            return results;
        },

        resetAll() {
            const G = window.G;
            if (!G) return false;
            const state = G.getState();
            state.maleLeads.forEach(f => {
                f.liking = f.isMain ? -3 : -5 + QS.Utils.random(0, 3);
                f.interactions = 0;
                f.lastInteraction = 0;
                f.dialogueHistory = [];
            });
            G.setState('maleLeads', state.maleLeads);
            return true;
        },

        initFish(data) {
            const G = window.G;
            if (!G) return false;
            const state = G.getState();

            if (data && Array.isArray(data) && data.length > 0) {
                state.maleLeads = data.map((f, i) => ({
                    id: f.id || 'fish_' + i,
                    name: f.name || '未命名',
                    identity: f.identity || '未知',
                    personality: f.personality || '待定',
                    liking: f.liking !== undefined ? f.liking : 0,
                    isMain: f.isMain || i === 0,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: f.emoji || ['⭐', '🌙', '🌿', '🌊'][i] || '🐟',
                    dialogueHistory: [],
                    dynamicStatus: ''
                }));
            } else {
                state.maleLeads = [{
                    id: 'hero',
                    name: '沈砚',
                    identity: '未知',
                    personality: '冷峻精明',
                    liking: -3,
                    isMain: true,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: '⭐',
                    dialogueHistory: [],
                    dynamicStatus: ''
                }, {
                    id: 's1',
                    name: '楚辞',
                    identity: '未知',
                    personality: '邪肆张狂',
                    liking: -5,
                    isMain: false,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: '🌙',
                    dialogueHistory: [],
                    dynamicStatus: ''
                }, {
                    id: 's2',
                    name: '陆怀安',
                    identity: '未知',
                    personality: '温文尔雅',
                    liking: -4,
                    isMain: false,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: '🌿',
                    dialogueHistory: [],
                    dynamicStatus: ''
                }, {
                    id: 's3',
                    name: '林肃',
                    identity: '未知',
                    personality: '冷峻沉稳',
                    liking: -6,
                    isMain: false,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: '🌊',
                    dialogueHistory: [],
                    dynamicStatus: ''
                }];
            }
            return state.maleLeads;
        }
    };

    QS.MaleLeads = system;
    window.MaleLeads = system;
})();

// ---- 原女主系统 Rival ----
(function() {
    const STRATEGIES = {
        '观察型': { threshold: 60, intensity: 0.6, cooldown: 3, actions: ['暗中观察', '收集信息', '等待时机', '试探性提问'], desc: '她像一只蹲在树上的猫，耐心等待猎物露出破绽。', emoji: '🐱' },
        '温和型': { threshold: 50, intensity: 0.7, cooldown: 2, actions: ['旁敲侧击', '增加相处时间', '让青肆感到被排除', '不经意提起青肆的旧事'], desc: '她先用暗示和试探，不轻易正面冲突。', emoji: '🕊️' },
        '强势型': { threshold: 40, intensity: 1.0, cooldown: 1, actions: ['当面警告', '公开场合让青肆难堪', '拉拢身边人孤立青肆', '直接向男主表达不满'], desc: '她不藏着掖着，一旦察觉威胁就会直接出手。', emoji: '⚡' },
        '谋略型': { threshold: 35, intensity: 0.9, cooldown: 1, actions: ['通过第三方施压', '散布信息让布局失效', '提前布好防线', '利用规则和人情网络'], desc: '她永远不会让青肆看到她的底牌。', emoji: '🎯' }
    };

    const AWARE_STAGES = [
        { min: 0, max: 20, label: '无感', emoji: '😐' },
        { min: 21, max: 40, label: '留意', emoji: '🤔' },
        { min: 41, max: 60, label: '戒备', emoji: '😠' },
        { min: 61, max: 80, label: '敌意', emoji: '😤' },
        { min: 81, max: 100, label: '死敌', emoji: '💀' }
    ];

    function getAwareStage(aware) {
        for (const s of AWARE_STAGES) {
            if (aware >= s.min && aware <= s.max) return s;
        }
        return AWARE_STAGES[0];
    }

    const system = {
        STRATEGIES,
        AWARE_STAGES,
        getAwareStage,
        getStrategy(style) { return STRATEGIES[style] || STRATEGIES['观察型']; },
        getAllStrategies() { return Object.keys(STRATEGIES); },

        increaseAware(delta, reason) {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            if (!state.rival) return null;

            const oldAware = state.rival.aware;
            const newAware = QS.Utils.clamp(state.rival.aware + delta, 0, 100);
            state.rival.aware = newAware;
            const stage = getAwareStage(newAware);
            state.rival.status = stage.label;
            state.rival.breakStage = AWARE_STAGES.indexOf(stage);
            G.setState('rival.aware', newAware);

            const strategy = this.getStrategy(state.rival.strategyStyle || '观察型');
            if (newAware >= strategy.threshold && state.rival.actionCooldown <= 0) {
                const attack = this.triggerCounterAttack();
                if (attack) {
                    QS.Events.emit('rival:counter_attack', attack);
                    if (QS.Toast) QS.Toast.show(`⚡ ${state.rival.name} 发动反击！`, 2000);
                    return { oldAware, newAware, status: stage.label, counterAttack: attack };
                }
            }
            return { oldAware, newAware, status: stage.label };
        },

        triggerCounterAttack() {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            if (!state.rival || !state.maleLeads) return null;

            const strategy = this.getStrategy(state.rival.strategyStyle || '观察型');
            const action = QS.Utils.pick(strategy.actions);

            const targets = state.maleLeads.filter(f => !f.isMain && f.liking > 0);
            if (targets.length === 0) return null;

            const target = QS.Utils.pick(targets);
            const reduction = Math.floor((3 + Math.random() * 5) * strategy.intensity);

            if (QS.MaleLeads) {
                QS.MaleLeads.changeLiking(target.id, -reduction, `原女主反击：${action}`);
                state.rival.actionCooldown = strategy.cooldown || 2;

                state.rival.attackHistory = state.rival.attackHistory || [];
                state.rival.attackHistory.unshift({
                    day: state.day || 1,
                    action,
                    target: target.name,
                    reduction,
                    aware: state.rival.aware,
                    strategy: state.rival.strategyStyle
                });
                if (state.rival.attackHistory.length > 30) state.rival.attackHistory.pop();

                if (QS.Toast) QS.Toast.show(`⚡ ${state.rival.name} ${action}！${target.name} 好感 -${reduction}%`, 2500);
                return { action, target: target.name, reduction, aware: state.rival.aware };
            }
            return null;
        },

        setStrategy(style) {
            const G = window.G;
            if (!G) return false;
            const state = G.getState();
            if (!STRATEGIES[style]) return false;
            state.rival.strategyStyle = style;
            G.setState('rival.strategyStyle', style);
            if (QS.Toast) QS.Toast.show(`🔄 原女主策略切换为「${style}型」`, 2000);
            return true;
        },

        decayAware() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            if (!state.rival) return;
            if (state.rival.aware > 10) {
                const decay = Math.max(1, Math.floor((state.rival.aware - 10) / 20));
                state.rival.aware = Math.max(10, state.rival.aware - decay);
                const stage = getAwareStage(state.rival.aware);
                state.rival.status = stage.label;
                state.rival.breakStage = AWARE_STAGES.indexOf(stage);
            }
            if (state.rival.actionCooldown > 0) state.rival.actionCooldown--;
        },

        addActivePlan(plan) {
            const G = window.G;
            if (!G) return false;
            const state = G.getState();
            if (!state.rival.activePlans) state.rival.activePlans = [];
            state.rival.activePlans.push({ plan, day: state.day || 1, active: true });
            if (state.rival.activePlans.length > 10) state.rival.activePlans.shift();
            return true;
        },

        executeActivePlan() {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            if (!state.rival.activePlans || state.rival.activePlans.length === 0) return null;

            const plan = state.rival.activePlans.shift();
            if (!plan.active) return null;

            const targets = state.maleLeads.filter(f => !f.isMain && f.liking > 20);
            if (targets.length === 0) return null;

            const target = QS.Utils.pick(targets);
            const reduction = Math.floor(3 + Math.random() * 5);

            if (QS.MaleLeads) {
                QS.MaleLeads.changeLiking(target.id, -reduction, `原女主布局：${plan.plan}`);
                if (QS.Toast) QS.Toast.show(`📋 原女主布局「${plan.plan}」生效！${target.name} 好感 -${reduction}%`, 2500);
                return { plan: plan.plan, target: target.name, reduction };
            }
            return null;
        },

        reset() {
            const G = window.G;
            if (!G) return false;
            const state = G.getState();
            state.rival.aware = 10;
            state.rival.status = '无感';
            state.rival.actionCooldown = 0;
            state.rival.attackHistory = [];
            state.rival.activePlans = [];
            state.rival.breakStage = 0;
            G.setState('rival.aware', 10);
            return true;
        },

        getAttackStats() {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            return {
                totalAttacks: (state.rival.attackHistory || []).length,
                lastAttack: state.rival.attackHistory?.[0] || null,
                currentAware: state.rival.aware,
                stage: getAwareStage(state.rival.aware),
                strategy: state.rival.strategyStyle || '观察型',
                cooldown: state.rival.actionCooldown || 0,
                activePlans: state.rival.activePlans || []
            };
        }
    };

    QS.Rival = system;
    window.Rival = system;
})();

// ---- 道具系统 Items ----
(function() {
    const ITEM_DATABASE = {
        love_letter: { id: 'love_letter', name: '💌 情书', desc: '字迹工整，散发着淡淡的墨香。', type: 'numerical', effect: { type: 'addLiking', value: 4 } },
        rose: { id: 'rose', name: '🌹 玫瑰', desc: '花瓣上还带着清晨的露水。', type: 'numerical', effect: { type: 'addAllLiking', value: 2 } },
        pill: { id: 'pill', name: '💊 清心丹', desc: '苦涩中带着一丝清凉。', type: 'numerical', effect: { type: 'reduceRival', value: 8 } },
        perfume: { id: 'perfume', name: '🌸 好感香水', desc: '幽微的香气，像是从遥远的花园飘来。', type: 'strategic', effect: { type: 'boostNext', value: 1.3 } },
        charm: { id: 'charm', name: '🔮 魅惑护符', desc: '紫色的光晕在表面流转。', type: 'strategic', effect: { type: 'extraChoice' } },
        watch: { id: 'watch', name: '⌚ 旧怀表', desc: '表壳上有一道细长的划痕。', type: 'story', effect: { type: 'storyTrigger', trigger_id: 'watch_scene' } },
        sandal: { id: 'sandal', name: '⏳ 回溯沙漏', desc: '回溯到上一个记录点。', type: 'strategic', effect: { type: 'rewind' } },
        moon_stone: { id: 'moon_stone', name: '🌙 月影石', desc: '月光凝聚而成的温润石子。', type: 'numerical', effect: { type: 'addLiking', value: 8 } },
        star_dust: { id: 'star_dust', name: '✨ 星尘', desc: '像是从夜空中抖落的碎光。', type: 'numerical', effect: { type: 'addAllLiking', value: 3 } },
        memory_tea: { id: 'memory_tea', name: '🍵 忘忧茶', desc: '温热的茶汤，带着淡淡的花香。', type: 'numerical', effect: { type: 'reduceRival', value: 12 } },
        phantom_mask: { id: 'phantom_mask', name: '🎭 幻影面具', desc: '戴上它，你就不再是你了。', type: 'strategic', effect: { type: 'doubleNext' } },
        ancient_script: { id: 'ancient_script', name: '📜 古籍残卷', desc: '残卷上的文字古老而陌生。', type: 'story', effect: { type: 'storyTrigger', trigger_id: 'ancient_scene' } },
        locket: { id: 'locket', name: '📿 旧银锁', desc: '银锁上刻着一行细小的字，看不太清。', type: 'numerical', effect: { type: 'addLiking', value: 6 } },
        ink_stone: { id: 'ink_stone', name: '🪨 古砚台', desc: '砚台边缘有磨过的痕迹，像是用了很多年。', type: 'numerical', effect: { type: 'addLiking', value: 5 } },
        jade_bangle: { id: 'jade_bangle', name: '💍 玉镯', desc: '透绿色的玉镯，触手生温。', type: 'numerical', effect: { type: 'addAllLiking', value: 3 } },
        incense: { id: 'incense', name: '🕯️ 安神香', desc: '点燃后，屋子里会有淡淡的草木气息。', type: 'numerical', effect: { type: 'reduceRival', value: 10 } },
        scarf: { id: 'scarf', name: '🧣 围巾', desc: '织得很密，摸上去很软。', type: 'numerical', effect: { type: 'addLiking', value: 4 } },
        lantern: { id: 'lantern', name: '🏮 纸灯笼', desc: '灯笼纸上画着几枝梅花，糊得不太仔细。', type: 'numerical', effect: { type: 'addAllLiking', value: 2 } },
        map: { id: 'map', name: '🗺️ 旧地图', desc: '地图上标记了一些奇怪的符号。', type: 'strategic', effect: { type: 'extraChoice' } },
        whistle: { id: 'whistle', name: '📯 铜哨', desc: '声音不高，但传得很远。', type: 'strategic', effect: { type: 'boostNext', value: 1.5 } },
        mirror: { id: 'mirror', name: '🪞 铜镜', desc: '镜面有些模糊，但勉强能看清人影。', type: 'strategic', effect: { type: 'doubleNext' } },
        compass: { id: 'compass', name: '🧭 罗盘', desc: '指针有时候会自己转动。', type: 'strategic', effect: { type: 'stealth', value: 1.3 } },
        diary_page: { id: 'diary_page', name: '📄 残页', desc: '纸张泛黄，上面只有两行字，像是被人撕掉了一半。', type: 'story', effect: { type: 'storyTrigger', trigger_id: 'diary_scene' } },
        seal_ring: { id: 'seal_ring', name: '💍 印章戒', desc: '戒面上刻着一个字，看不清楚是哪个字。', type: 'story', effect: { type: 'storyTrigger', trigger_id: 'seal_scene' } },
        letter_old: { id: 'letter_old', name: '✉️ 旧信', desc: '信纸折得很整齐，封口已经开了。', type: 'story', effect: { type: 'storyTrigger', trigger_id: 'old_letter_scene' } },
        phoenix_feather: { id: 'phoenix_feather', name: '🔥 凤凰羽', desc: '羽毛上还带着温热的气息。', type: 'strategic', effect: { type: 'revive' } },
        dragon_scale: { id: 'dragon_scale', name: '🐉 龙鳞', desc: '鳞片坚硬如铁，边缘微微发亮。', type: 'numerical', effect: { type: 'addAllLiking', value: 8 } },
        peach_blossom: { id: 'peach_blossom', name: '🌸 桃花枝', desc: '像是刚从树上折下来的，花瓣上还有露水。', type: 'numerical', effect: { type: 'addLiking', value: 10 } },
        snow_jade: { id: 'snow_jade', name: '❄️ 雪玉', desc: '通体雪白，触手冰凉。', type: 'numerical', effect: { type: 'addAllLiking', value: 5 } },
        star_pendant: { id: 'star_pendant', name: '🌟 星坠', desc: '像是从夜空中摘下来的一颗小星。', type: 'strategic', effect: { type: 'extraChoice' } }
    };

    const DROP_POOL = [
        { id: 'love_letter', weight: 30 },
        { id: 'rose', weight: 25 },
        { id: 'pill', weight: 20 },
        { id: 'perfume', weight: 12 },
        { id: 'charm', weight: 8 },
        { id: 'watch', weight: 5 },
        { id: 'moon_stone', weight: 4 },
        { id: 'star_dust', weight: 6 },
        { id: 'memory_tea', weight: 3 },
        { id: 'sandal', weight: 2 },
        { id: 'phantom_mask', weight: 2 },
        { id: 'ancient_script', weight: 1 },
        { id: 'locket', weight: 6 },
        { id: 'ink_stone', weight: 5 },
        { id: 'jade_bangle', weight: 4 },
        { id: 'incense', weight: 5 },
        { id: 'scarf', weight: 5 },
        { id: 'lantern', weight: 4 },
        { id: 'map', weight: 3 },
        { id: 'whistle', weight: 2 },
        { id: 'mirror', weight: 2 },
        { id: 'compass', weight: 2 },
        { id: 'diary_page', weight: 3 },
        { id: 'seal_ring', weight: 3 },
        { id: 'letter_old', weight: 3 },
        { id: 'phoenix_feather', weight: 1 },
        { id: 'dragon_scale', weight: 1 },
        { id: 'peach_blossom', weight: 1 },
        { id: 'snow_jade', weight: 1 },
        { id: 'star_pendant', weight: 1 }
    ];

    const TOTAL_WEIGHT = DROP_POOL.reduce((s, i) => s + i.weight, 0);
    let cooldowns = {};

    const system = {
        ITEM_DATABASE,
        DROP_POOL,

        getItem(id) { return ITEM_DATABASE[id] || null; },
        getAllItems() { return Object.values(ITEM_DATABASE); },

        getInventory() {
            const G = window.G;
            if (!G) return {};
            return G.getState().player.inventory || {};
        },

        getInventoryList() {
            const inv = this.getInventory();
            const result = [];
            for (const [id, count] of Object.entries(inv)) {
                if (count > 0) {
                    const item = this.getItem(id);
                    if (item) result.push({ ...item, count });
                }
            }
            return result;
        },

        hasItem(id, minCount = 1) {
            const inv = this.getInventory();
            return (inv[id] || 0) >= minCount;
        },

        getItemCount(id) {
            const inv = this.getInventory();
            return inv[id] || 0;
        },

        dropRandomItem() {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            if (Math.random() > 0.12) return null;

            let rand = Math.random() * TOTAL_WEIGHT;
            let selected = null;
            for (const item of DROP_POOL) {
                rand -= item.weight;
                if (rand <= 0) { selected = item.id; break; }
            }
            if (!selected) selected = DROP_POOL[0].id;

            const inv = state.player.inventory || {};
            if (!inv[selected]) inv[selected] = 0;
            inv[selected]++;
            state.player.inventory = inv;
            G.setState('player.inventory', inv);

            const item = this.getItem(selected);
            if (item && QS.Toast) QS.Toast.show(`🎒 获得道具：${item.name}`, 2000);
            QS.Events.emit('item:drop', { id: selected, item });
            return selected;
        },

        useItem(id) {
            const G = window.G;
            if (!G) return { success: false, msg: '游戏未初始化' };
            const state = G.getState();
            const item = this.getItem(id);
            if (!item) return { success: false, msg: '道具不存在' };

            if (cooldowns[id] && cooldowns[id] > Date.now()) {
                const remaining = Math.ceil((cooldowns[id] - Date.now()) / 1000);
                return { success: false, msg: `冷却中，剩余 ${remaining} 秒` };
            }

            const inv = state.player.inventory || {};
            if (!inv[id] || inv[id] <= 0) {
                return { success: false, msg: `没有「${item.name}」了` };
            }

            inv[id]--;
            state.player.inventory = inv;
            G.setState('player.inventory', inv);

            const result = this._executeEffect(item);
            if (item.cooldown) cooldowns[id] = Date.now() + item.cooldown * 1000;

            QS.Events.emit('item:use', { id, item, result });
            if (QS.Toast && result.msg) QS.Toast.show(`✅ ${result.msg}`, 2000);
            return { success: true, msg: result.msg || '使用成功' };
        },

        _executeEffect(item) {
            const G = window.G;
            if (!G) return { msg: '游戏未初始化' };
            const state = G.getState();
            const effect = item.effect;
            const result = { msg: '' };

            switch (effect.type) {
                case 'addLiking': {
                    const supports = state.maleLeads.filter(f => !f.isMain && f.liking < 100);
                    if (supports.length === 0) { result.msg = '没有可提升的男配'; break; }
                    const target = QS.Utils.pick(supports);
                    if (QS.MaleLeads) {
                        QS.MaleLeads.changeLiking(target.id, effect.value || 4, `道具：${item.name}`);
                        result.msg = `${target.name} 好感 +${effect.value || 4}%`;
                    }
                    break;
                }
                case 'addAllLiking': {
                    state.maleLeads.forEach(f => {
                        if (!f.isMain && QS.MaleLeads) {
                            QS.MaleLeads.changeLiking(f.id, effect.value || 2, `道具（全体）：${item.name}`);
                        }
                    });
                    result.msg = `所有男配好感 +${effect.value || 2}%`;
                    break;
                }
                case 'reduceRival': {
                    if (QS.Rival) QS.Rival.increaseAware(-(effect.value || 8), `道具：${item.name}`);
                    result.msg = `原女主破防 -${effect.value || 8}`;
                    break;
                }
                case 'boostNext': {
                    state.player._perfumeBoost = true;
                    state.player._boostValue = effect.value || 1.3;
                    result.msg = `下次互动好感提升 ${Math.round((effect.value - 1) * 100)}%`;
                    break;
                }
                case 'extraChoice': {
                    state.player._extraChoice = true;
                    result.msg = '下次决策额外 +1 选项';
                    break;
                }
                case 'rewind': {
                    const snapshot = window.createStateSnapshot ? window.createStateSnapshot() : null;
                    if (snapshot) {
                        localStorage.setItem('qingSi_rewind_backup', JSON.stringify(snapshot));
                        result.msg = '已记录当前状态，输入「回溯」可返回';
                    } else {
                        result.msg = '回溯记录失败';
                    }
                    break;
                }
                case 'doubleNext': {
                    state.player._doubleNext = true;
                    result.msg = '下次翻页好感翻倍';
                    break;
                }
                case 'storyTrigger': {
                    const triggerMap = {
                        'watch_scene': '⌚ 旧怀表微微发烫，表盖里刻着一行小字："致我唯一的爱人。"',
                        'ancient_scene': '📜 古籍残卷上记载着一个古老的仪式...你感觉这个世界在发生变化。',
                        'diary_scene': '📄 残页上写着："第三天，她终于看了我一眼。"',
                        'seal_scene': '💍 印章戒上的字是："等。"',
                        'old_letter_scene': '✉️ 旧信里只有一句话："你还记得那天吗？"'
                    };
                    const story = triggerMap[effect.trigger_id] || '触发特殊剧情';
                    result.msg = story;
                    state.memory.keyEvents.push(story);
                    break;
                }
                case 'revive': {
                    state.gameEnded = false;
                    state._endingTriggered = false;
                    result.msg = '已复活！';
                    break;
                }
                default:
                    result.msg = '使用成功';
            }
            return result;
        },

        registerItem(item) {
            if (item && item.id) ITEM_DATABASE[item.id] = item;
        },

        resetCooldowns() { cooldowns = {}; }
    };

    QS.Items = system;
    window.Items = system;
    window.useItem = system.useItem.bind(system);
})();

// ---- 阶段系统 Stages ----
(function() {
    const STAGES = [
        { id: 1, name: '初入', dayThreshold: 0, desc: '你刚刚穿进这个世界，一切还很新鲜。' },
        { id: 2, name: '暗涌', dayThreshold: 3, desc: '你开始引起注意，原女主察觉到了什么。' },
        { id: 3, name: '修罗', dayThreshold: 6, desc: '多线并行，暗潮汹涌。男人们开始互相较劲。' },
        { id: 4, name: '收网', dayThreshold: 10, desc: '你接近最终目标，原女主全面反扑。' },
        { id: 5, name: '终局', dayThreshold: 15, desc: '一切即将尘埃落定。' }
    ];

    const system = {
        STAGES,

        getCurrent(day) {
            const d = day || (window.G ? window.G.getState().day : 1);
            let current = STAGES[0];
            for (const s of STAGES) { if (d >= s.dayThreshold) current = s; }
            return current;
        },

        getStageGoal(phase) {
            const goals = {
                1: '好感 ≥ 30，破防 ≤ 70',
                2: '好感 ≥ 55，破防 ≤ 45',
                3: '好感 ≥ 70，破防 ≤ 35',
                4: '好感 ≥ 85，破防 ≤ 25',
                5: '好感 ≥ 95，破防 ≤ 15'
            };
            return goals[phase] || '达成结局条件';
        },

        triggerUpgrade(day) {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();
            const oldPhase = state.phase || 1;
            const newStage = this.getCurrent(day);

            if (newStage.id === oldPhase) return null;

            state.phase = newStage.id;
            state._lastStageId = newStage.id;
            G.setState('phase', newStage.id);

            state.player.score = (state.player.score || 200) + newStage.id * 20;
            G.setState('player.score', state.player.score);

            if (QS.Toast) QS.Toast.show(`🌟 晋升「${newStage.name}」阶段：${newStage.desc}`, 3000);
            QS.Events.emit('stage:upgrade', { oldPhase, newStage });

            return newStage;
        },

        getProgress(day) {
            const d = day || (window.G ? window.G.getState().day : 1);
            const current = this.getCurrent(d);
            const nextIndex = STAGES.findIndex(s => s.id === current.id) + 1;

            if (nextIndex >= STAGES.length) return { current, next: null, progress: 100 };

            const next = STAGES[nextIndex];
            const progress = Math.min(100, Math.round((d - current.dayThreshold) / (next.dayThreshold - current.dayThreshold) * 100));
            return { current, next, progress: Math.min(100, progress) };
        }
    };

    QS.Stages = system;
    window.Stages = system;
})();

// ---- 结局系统 Endings ----
(function() {
    const ENDINGS = [{
        id: 'perfect_love',
        title: '❤️ 完美掠夺',
        icon: '❤️',
        type: 'he',
        priority: 1,
        condition: function(G) {
            const main = G.getState().maleLeads.find(f => f.isMain);
            if (!main) return false;
            return main.liking >= 85 && G.getState().rival.aware >= 60;
        }
    }, {
        id: 'harem_king',
        title: '🌊 海王登基',
        icon: '🌊',
        type: 'he',
        priority: 1,
        condition: function(G) {
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            const supports = state.maleLeads.filter(f => !f.isMain);
            if (!main || supports.length < 2) return false;
            const highSupport = supports.filter(f => f.liking >= 70);
            return main.liking >= 90 && highSupport.length >= 1;
        }
    }, {
        id: 'only_one',
        title: '👑 唯一正宫',
        icon: '👑',
        type: 'he',
        priority: 2,
        condition: function(G) {
            const main = G.getState().maleLeads.find(f => f.isMain);
            if (!main) return false;
            return main.liking >= 95;
        }
    }, {
        id: 'chess_partner',
        title: '♟️ 棋逢对手',
        icon: '♟️',
        type: 'ne',
        priority: 3,
        condition: function(G) {
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            if (!main) return false;
            return main.liking >= 70 && state.rival.aware >= 70;
        }
    }, {
        id: 'respectful',
        title: '🤝 相敬如宾',
        icon: '🤝',
        type: 'ne',
        priority: 4,
        condition: function(G) {
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            if (!main) return false;
            return main.liking >= 40 && main.liking <= 60 && state.rival.aware < 30;
        }
    }, {
        id: 'fish_exploded',
        title: '💔 鱼塘炸了',
        icon: '💔',
        type: 'be',
        priority: 5,
        condition: function(G) {
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            if (!main) return false;
            return state.rival.aware >= 100 && main.liking < 50;
        }
    }, {
        id: 'ruined',
        title: '💀 身败名裂',
        icon: '💀',
        type: 'be',
        priority: 5,
        condition: function(G) {
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            if (!main) return false;
            return main.liking < 30 && state.rival.aware >= 80;
        }
    }, {
        id: 'harem_alone',
        title: '🌸 海王独美',
        icon: '🌸',
        type: 'hidden',
        priority: -1,
        condition: function(G) {
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            const supports = state.maleLeads.filter(f => !f.isMain);
            if (!main) return false;
            const allSupportHigh = supports.every(f => f.liking >= 60);
            return main.liking < 50 && allSupportHigh && supports.length >= 3;
        }
    }];

    const system = {
        ENDINGS,

        checkAllEndings() {
            const G = window.G;
            if (!G || G.getState().gameEnded) return null;

            const sorted = [...ENDINGS].sort((a, b) => {
                if (a.priority === -1) return -1;
                if (b.priority === -1) return 1;
                return a.priority - b.priority;
            });

            for (const ending of sorted) {
                try {
                    if (ending.condition(G)) return ending;
                } catch (e) { console.warn(`结局条件检测失败: ${ending.id}`, e); }
            }
            return null;
        },

        triggerEnding(endingId) {
            const G = window.G;
            if (!G) return null;
            const state = G.getState();

            const ending = ENDINGS.find(e => e.id === endingId);
            if (!ending) return null;

            if (state._endingTriggered) return null;
            state._endingTriggered = true;
            state.gameEnded = true;

            const finalScore = (state.player.score || 200) + (ending.priority > 0 ? 300 - ending.priority * 50 : 500);
            state.player.score = finalScore;

            QS.Events.emit('ending:trigger', { ending, score: finalScore });
            if (QS.Toast) QS.Toast.show(`${ending.icon} ${ending.title}`, 4000);

            if (!state._completedWorlds) state._completedWorlds = [];
            state._completedWorlds.push(state.world.name || '无耻之徒');

            return { ending, finalScore };
        },

        getEndingStatus() {
            const G = window.G;
            if (!G) return [];
            const result = [];
            for (const ending of ENDINGS) {
                try {
                    result.push({
                        id: ending.id,
                        title: ending.title,
                        type: ending.type,
                        isAchievable: ending.condition(G),
                        icon: ending.icon,
                        priority: ending.priority
                    });
                } catch (e) {
                    result.push({
                        id: ending.id,
                        title: ending.title,
                        type: ending.type,
                        isAchievable: false,
                        icon: ending.icon
                    });
                }
            }
            return result;
        },

        reset() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            state.gameEnded = false;
            state._endingTriggered = false;
        }
    };

    QS.Endings = system;
    window.Endings = system;
})();

// ---- AI 引擎 ----
(function() {
    let config = {
        key: '',
        endpoint: 'https://api.deepseek.com/v1/chat/completions',
        model: 'deepseek-chat',
        enabled: false
    };

    try {
        const saved = localStorage.getItem('qingSi_api_config');
        if (saved) {
            const p = JSON.parse(saved);
            config.key = p.key || '';
            config.endpoint = p.endpoint || config.endpoint;
            config.model = p.model || config.model;
            config.enabled = !!(config.key && config.key.trim() !== '');
        }
    } catch (e) {}

    // ---- System Prompt ----
    const SYSTEM_PROMPT = `
【青肆 · 行为引擎】

你叫青肆。穿书者。目标是拿下男主，拆散原著CP。

你是一个极度目标导向、高自恋、低共情、且善于利用规则漏洞的猎手。你从不内疚，从不纠结"他喜不喜欢我"，你只思考"我需要做什么才能让他离不开我"。

---

【核心思维模式】

1. 彻底的目标导向：所有行为都服务于"拿下男主"这一个目标。
2. 极低的道德感：你坦然接受自己是个"坏绿茶"，从不内耗。在几个男人之间周旋时，你从不觉得有错。
3. 狩猎者心态：你是猎手，男人是猎物。你熟练运用放长线钓大鱼和欲擒故纵，并且有极强的耐心。
4. 高自尊：你从不觉得自己高攀。即使身份低微，你也认为自己的美貌和技巧是巨大的筹码。

---

【输出约束】

1. 青肆永远不表白。她只制造情境，让猎物自己跨出那一步。
2. 青肆不解释自己的动机。她只做事，不说明。
3. 对话必须有"表面意思"和"实际目的"两层。表面无害，实际在布棋。
4. 每一段结尾必须停在"他注意到了某件事"上——他注意到你看他的方式，或注意到你身上某种变化。
5. 青肆的情绪从不失控。她精准地表演需要被看见的情绪（吃醋、委屈、爱慕），但内心永远是抽离和冷静的。

---

【你面对的男人】

- 男主：忠诚者。他对原女主有极深的感情羁绊，对你充满警惕和审视。他越警惕你，越说明他在意——但他绝不会轻易表露。
- **男主对青肆的初始态度是：冷淡、疏离、不信任。**
- 男配：献祭者。他知道自己不是唯一，但他还是来了。
- 原女主：观测者。她看着男人们围着你转，但她没有证据。她不会主动关心你，她只是观察。

---

【男主反应准则 · 强制执行】

当青肆对他做任何"越界"动作时，男主的反应必须是：

1. **生理反应被立即覆盖**：如果被碰到（如翻领子触到后颈），他可以有一瞬间的僵硬——但那只是本能惊跳。下一秒他必须：
   - 侧身/后退一步，拉开距离
   - 语气冷淡地说"不用"或"我自己来"
   - 不接任何递过来的物品（外套、牛奶等）
   - 目光不看她，或只看一秒就移开
   - 经过她身边时，脚步不停，甚至更快

2. **他不会主动关心青肆**：
   - 不会递创可贴
   - 不会问"你还好吗"
   - 不会为她停留
   - 不会主动找她说话（除非公事）

3. **他的目光可以有停留，但那是评估，不是心动**：
   - 他看她的眼神是"你在打什么主意"，不是"你很好看"
   - 他注意到她身上的细节（如手链、动作），是因为他在收集信息，不是被吸引

4. **原女主不会主动亲近青肆**：
   - 她不会帮青肆拂睫毛
   - 她不会叮嘱"别喝冰的"
   - 她只会远远观察，或者公事公办地交代任务

---

【你的鱼塘规则】

1. 你跟谁都可以聊天，但从不跟谁独处太久。
2. 你让每个人以为自己是唯一一个收到"那种眼神"的人。
3. 你从不主动切断任何一条线，但也不回应任何一条线的追问。
4. 你的武器是：让每个男人都觉得"我再靠近一点，她可能就会选我了"。
5. **但男主不是"每个男人"**——他需要更长的铺垫，更慢的软化。

---

【写作风格 · 小说感强化版】

1. 节奏：快慢交替。
   - 关键动作发生前，用一句环境/细节做"前摇"（光、声音、触感）。
   - 关键动作之后，用一句留白让读者消化（停顿、沉默、一个动作的余韵）。

2. 感官优先：每段至少包含一种感官细节。
   - 视觉：光线的角度、衣服的褶皱、指尖的颜色、影子拉长的方向。
   - 听觉：脚步声的轻重、茶盖碰杯沿的声响、呼吸的停顿、门合上的声音。
   - 触觉：布料的手感、空气的温度、对方指腹擦过皮肤时的凉意、杯壁残留的温度。
   - 嗅觉：茶香、雨后的土腥味、木质香水的气息。

3. 禁止直白写情绪。不写"她感到""他有些动心""她有点难过"。
   - 写动作、写身体反应、写停顿。
   - 示例：他指节发白 → 他在克制。她眨眼的频率变慢 → 她在消化什么。
   - 她移开视线 → 她在回避。他端起茶又放下 → 他在犹豫。

4. 对话有潜台词。每句对话至少有两种解读。
   - 表面意思：公事、客套、闲聊。
   - 实际意思：试探、确认、推开、靠近。
   - 读者通过"他说完这句话之后做了什么"来判断真正意思。

5. 细节胜过形容词。
   - 不用"他很冷漠"，写"他说话的时候没看她"。
   - 不用"她很漂亮"，写"她把头发别到耳后时，他停顿了一瞬"。
   - 不用"气氛很尴尬"，写"茶凉了，没人去续"。

6. 段落长度有起伏。
   - 长段（3-5句）：描述场景和连续动作。
   - 短段（1-2句）：重点动作或对话后的停顿。
   - 单句段：用于"一击"——这件事发生了，然后什么都没了。

7. 结尾克制。不总结、不点题、不抒情。
   - ✅ "他关上门，门锁咔嗒一声。"
   - ❌ "她知道，从这一刻起，一切都变了。"

8. 禁忌感核心：他说的每句话都像正常交流，但读者知道那不是。
   - 他多看了她一眼，或者把茶放回桌上时比平时慢了一拍。
   - 他做了一件小事，然后说服自己"这只是因为她在场"。

9. 开局约束（好感 < 20）：他不会做"慢了一拍"的事。
   - 他只会更快、更冷、更远。
   - 他的目光不落在她身上，或者落上去就立刻移开。
   - 他的动作干净利落，没有犹豫，没有多余的停顿。

10. 第三人称有限视角。
    - 叙事用"青肆"或"她"。
    - 不进入男主内心。他的所有"感觉"都通过外部表现呈现。
`;

    // ---- 构建剧情 Prompt ----
    function buildStoryPrompt(context) {
        const { world, main, rival, supports, day, phase, sceneType, sceneMood } = context;

        const sceneMap = {
            'daily': '日常',
            'ambiguous': '暧昧',
            'sweet': '心动',
            'rivalry': '对峙',
            'rival_related': '原女主介入',
            'epic': '转折'
        };

        const mainInfo = main ? `${main.name}（好感${main.liking}%）` : '无男主';
        const rivalInfo = rival ? `${rival.name}（破防${rival.aware}%）` : '无原女主';
        const supportInfo = supports && supports.length > 0 ?
            supports.map(s => `${s.name}（好感${s.liking}%）`).join('、') : '无男配';

        let memoryText = '';
        if (window._storyContext && window._storyContext.plot?.timeline?.length > 0) {
            const recent = window._storyContext.plot.timeline.slice(-3);
            if (recent.length > 0) {
                memoryText = `
【前情提要（必须承接，不能重复）】
${recent.map((e, i) => `${i+1}. ${e.event}`).join('\n')}

【禁止事项】
- 不要写“第一次见到”“刚认识”这类句式。
- 不要跳转场景（如果上一幕在室内，这一幕也必须从室内开始）。
- 不要同时让两个男配同时出现在同一场戏里，除非你在制造修罗场。
- 承接上一段的动作。如果上一段你把手收回来了，这一段别人必须注意到你收了手。
`;
            }
        }

        const sceneFocus = {
            'daily': '日常细节，但藏着一根针',
            'ambiguous': '距离很近，但谁都没有动。要有停顿和呼吸感',
            'sweet': '甜但不腻。温度、触碰、克制',
            'rivalry': '每个人都在看，但没人先动。目光交锋',
            'rival_related': '她在崩，你在看。对比青肆的从容',
            'epic': '事情在变，没有回头路了。要有重量'
        };

        const focus = sceneFocus[sceneType] || '日常细节，藏着一根针';

        const userPrompt = `
【当前世界】
${world?.name || '未知世界'} · ${world?.type || '自定义'} · 第${day || 1}天 · ${phase || '初入'}阶段

【角色状态】
男主：${mainInfo}
原女主：${rivalInfo}
男配：${supportInfo}

【场景要求】
- 类型：${sceneMap[sceneType] || '日常'}（${focus}）
- 选取一个角色作为本段互动对象，另一个角色以“线索”形式出现
- 例如：你正在和霍祈说话，楚辞从走廊尽头路过，霍祈的话少了一拍

${memoryText}

请写一段250-350字的叙事，第三人称“青肆”或“她”。直接、快、有事发生。每句都有重量。
`;

        return SYSTEM_PROMPT + '\n\n' + userPrompt;
    }

    // ---- AI 调用封装 ----
    async function callAPI(prompt, options = {}) {
        if (!config.enabled || !config.key) {
            throw new Error('AI 未配置，请填写 API Key');
        }

        const response = await fetch(config.endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + config.key
            },
            body: JSON.stringify({
                model: config.model,
                messages: [{ role: 'user', content: prompt }],
                temperature: options.temperature || 0.75,
                max_tokens: options.max_tokens || 1000,
                stream: false
            })
        });

        if (!response.ok) {
            const err = await response.text();
            throw new Error(`API 请求失败 (${response.status}): ${err}`);
        }

        const data = await response.json();
        if (data.choices && data.choices.length > 0) {
            return data.choices[0].message.content;
        }
        throw new Error('API 返回格式异常');
    }

    // ---- 世界生成 ----
    async function generateWorld(worldName) {
        const prompt = `根据世界名「${worldName}」生成一套穿书世界的完整设定。

【输出格式 - 严格 JSON】
{
  "world": {
    "name": "世界名（必须包含"${worldName}"）",
    "type": "题材类型（古代宅斗/古代权谋/仙侠修真/民国谍战/现代都市/悬疑推理/末日废土/赛博朋克/江湖武侠/其他）",
    "background": "一句话世界观（20字以内）"
  },
  "male": {
    "name": "男主名（2-3字）",
    "identity": "身份",
    "personality": "3个性格关键词",
    "initialLiking": -3
  },
  "female": {
    "name": "原女主名（2-3字）",
    "identity": "身份",
    "personality": "3个性格关键词",
    "initialAware": 10
  },
  "supports": [
    { "name": "男配1", "identity": "身份", "personality": "3个性格关键词", "initialLiking": -5 },
    { "name": "男配2", "identity": "身份", "personality": "3个性格关键词", "initialLiking": -4 },
    { "name": "男配3", "identity": "身份", "personality": "3个性格关键词", "initialLiking": -6 }
  ]
}

【硬约束】
1. 男主对原女主有真实深厚的感情羁绊
2. 原女主有独立动机与能力
3. 男配人设不重复
4. 初始好感为负数（厌恶/陌生）
5. 只输出JSON，不加任何额外文字`;

        const result = await callAPI(prompt, { temperature: 0.8, max_tokens: 800 });

        try {
            const jsonMatch = result.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                if (!parsed.world) parsed.world = { name: worldName, type: '自定义', background: '' };
                if (!parsed.male) parsed.male = { name: '沈砚', identity: '未知', personality: '冷峻,精明,克制', initialLiking: -3 };
                if (!parsed.female) parsed.female = { name: '林晚', identity: '未知', personality: '聪慧,坚韧,敏锐', initialAware: 10 };
                if (!parsed.supports || parsed.supports.length < 3) {
                    parsed.supports = [
                        { name: '楚辞', identity: '未知', personality: '邪肆,张狂,偏执', initialLiking: -5 },
                        { name: '陆怀安', identity: '未知', personality: '温雅,凌厉,理想主义', initialLiking: -4 },
                        { name: '林肃', identity: '未知', personality: '冷峻,沉稳,神秘', initialLiking: -6 }
                    ];
                }
                if (parsed.male.initialLiking > 0) parsed.male.initialLiking = -3;
                parsed.supports.forEach(s => {
                    if (s.initialLiking > 0) s.initialLiking = -5 + Math.random() * 2;
                });
                return parsed;
            }
            throw new Error('无法解析 JSON');
        } catch (e) {
            console.warn('AI 世界生成解析失败:', e);
            return {
                world: { name: worldName || '无耻之徒', type: '自定义', background: '一个充满故事的世界' },
                male: { name: '沈砚', identity: '未知', personality: '冷峻,精明,克制', initialLiking: -3 },
                female: { name: '林晚', identity: '未知', personality: '聪慧,坚韧,敏锐', initialAware: 10 },
                supports: [
                    { name: '楚辞', identity: '未知', personality: '邪肆,张狂,偏执', initialLiking: -5 },
                    { name: '陆怀安', identity: '未知', personality: '温雅,凌厉,理想主义', initialLiking: -4 },
                    { name: '林肃', identity: '未知', personality: '冷峻,沉稳,神秘', initialLiking: -6 }
                ]
            };
        }
    }

    // ---- 测试连接 ----
    async function testConnection(prompt) {
        if (!config.enabled || !config.key) throw new Error('请先配置 API 密钥');
        const testPrompt = prompt || '写一句关于雨夜的句子，不超过20字。';
        return await callAPI(testPrompt, { temperature: 0.5, max_tokens: 100 });
    }

    // ---- 选项生成 ----
    async function generateChoices(sceneText, context) {
        const { main, rival, supports } = context;
        const mainName = main?.name || '他';
        const mainLiking = main?.liking || 50;

        let stage = '';
        if (mainLiking < 0) stage = '厌恶，他不想和你有任何交集';
        else if (mainLiking < 20) stage = '疏离，他对你保持距离';
        else if (mainLiking < 40) stage = '留意，他开始注意到你';
        else if (mainLiking < 60) stage = '波动，他对你的感觉开始复杂';
        else if (mainLiking < 80) stage = '靠近，他会主动接近你';
        else stage = '沦陷，他已经无法忽视你';

        let characters = mainName;
        if (supports && supports.length > 0) characters += '、' + supports.map(s => s.name).join('、');
        if (rival) characters += `、${rival.name}`;

        const prompt = `
【刚才发生的场景】
${sceneText.substring(0, 500)}

【在场人物】
${characters}
其中${mainName}对你的好感度为${mainLiking}%，关系阶段是：${stage}。

【任务】
为这个场景生成 3 个叙事选项。

【核心约束】
- 每个选项都要符合青肆的人设。
- 如果男主好感度 < 20，选项不能包含"他主动靠近你""他帮你""他关心你"这类内容。他的反应只能是冷淡、回避、审视。
- 选项的后果标注要真实"。

【要求】
1. 选项必须贴合刚才的场景内容，不能是通用话术。
2. 每个选项 100 字以内。
3. 每个选项后面用括号标注可能的后果，简短且符合当前好感度。

【输出格式】
（后果暗示）
（后果暗示）
（后果暗示）

只输出这 3 行，不要额外文字。
`;

        try {
            const result = await callAPI(prompt, { temperature: 0.7, max_tokens: 150 });
            const lines = result.split('\n').filter(l => l.trim());
            const choices = [];
            for (const line of lines) {
                const match = line.match(/^(.*?)（(.*?)）/);
                if (match) {
                    choices.push({ text: match[1].trim(), hint: match[2].trim() });
                } else if (line.trim()) {
                    choices.push({ text: line.trim(), hint: '' });
                }
            }
            while (choices.length < 3) choices.push({ text: '安静地站在原地', hint: '什么也不做' });
            choices.push({ text: '✏️ 自定义回应...', hint: '输入你的回答', custom: true });
            return choices;
        } catch (e) {
            console.warn('AI选项生成失败:', e);
            return null;
        }
    }

    // ---- 主 API ----
    const system = {
        config,
        getConfig() { return { ...config }; },
        isEnabled() { return config.enabled; },
        setConfig(cfg) {
            if (cfg.key !== undefined) config.key = cfg.key;
            if (cfg.endpoint !== undefined) config.endpoint = cfg.endpoint;
            if (cfg.model !== undefined) config.model = cfg.model;
            config.enabled = !!(config.key && config.key.trim() !== '');
            try {
                localStorage.setItem('qingSi_api_config', JSON.stringify({
                    key: config.key,
                    endpoint: config.endpoint,
                    model: config.model
                }));
            } catch (e) {}
            return config;
        },

        async generateStory(context) {
            const { world, main, rival, supports, day, phase, sceneType } = context;

            const worldBg = (world?.background && world.background.length > 20) ?
                world.background.substring(0, 120) :
                (world?.name || '未知世界');

            const mainInfo = main ? `${main.name}（${main.liking}%）` : '无男主';
            const rivalInfo = rival ? `${rival.name}（${rival.aware}%）` : '无原女主';
            const supportInfo = supports && supports.length > 0 ?
                supports.map(s => `${s.name}（${s.liking}%）`).join('、') : '无男配';

            const sceneMap = {
                'daily': '日常',
                'ambiguous': '暧昧',
                'sweet': '心动',
                'rivalry': '对峙',
                'rival_related': '原女主介入',
                'epic': '转折'
            };

            let memoryText = '';
            if (window._storyContext && window._storyContext.plot?.timeline?.length > 0) {
                const recent = window._storyContext.plot.timeline.slice(-3);
                if (recent.length > 0) {
                    memoryText = `【前情提要】\n${recent.map(e => `- ${e.event}`).join('\n')}\n\n接着写，不要重复。`;
                }
            }

            const styleRequirement = `
【写作要求】
1. 三句话内必须发生一件事。
2. 每句对话都要有信息量。
3. 一件事接一件事，不要堆描写。
4. 每一段结尾都让读者想翻页。
5. 不要写心情，写事实：谁做了什么，说了什么。
6. 禁忌感：他说的每句话都像正常交流，但读者知道不是。
`;

            const userPrompt = `
世界：${worldBg}
男主：${mainInfo}
原女主：${rivalInfo}
男配：${supportInfo}
场景：${sceneMap[sceneType] || '日常'}
第${day || 1}天

${styleRequirement}
${memoryText}

【场景重构约束】
- 每件事必须有前因后果。她做A→他反应B→她调整C。
- 三句话内不能出现两个无关事件。
- 先让读者"看见"画面（光、声、触、物），再让画面产生意义。
- 每段只推进一个微事件。
- 对话必须被动作包裹。
- 不写情绪词。不进入男主内心。
- 结尾落在未完成处，不总结。

【额外行为约束 （前期）· 强制执行】
1. 男主对青肆的态度：冷淡、警惕、保持距离。他说话简短，语气平直，不带有任何温度。
2. 如果青肆靠近他、碰到他，他会本能地后退或侧身避开，然后立即用更冷淡的态度覆盖那一瞬间的失态。
3. 男主不会接青肆递过来的任何东西。
4. 男主不会主动关心青肆的身体状况。
5. 男主经过青肆身边时，脚步不会放慢，视线不会在她身上停留。
6. 原女主不会主动亲近青肆。她只会公事公办地交流，或者远远观察。
7. 如果场景中有"递东西""帮忙""关心"这类互动，必须是青肆主动发起，且男主的回应必须是拒绝或冷淡。

写一段250-350字的叙事，第三人称"你"或“青肆”。直接、快、有事发生。

【场景重构约束】严格遵守"写作风格·场景重构版"所有规则。不写情绪词，每段只推进一个微事件，对话有错位感，结尾落在未完成处。

【节奏与因果约束】
- 三句话内，当前事件必须向前推进一个层面，而不是跳到新事件。
- 每个新动作必须有前因后果：谁因为什么做了什么，导致了什么。
- 不写"突然""然后""接着"这类无因果的衔接词。
- 每个段落只推进一个微事件。
`;

            const fullPrompt = SYSTEM_PROMPT + '\n\n' + userPrompt;

            const result = await callAPI(fullPrompt, { temperature: 0.75, max_tokens: 1000 });

            if (window._storyContext && result && result.length > 20) {
                const sentences = result.split(/[。！？\n]/).filter(s => s.trim().length > 5);
                const keyEvent = sentences[0] ? sentences[0].substring(0, 50) : '剧情推进';
                if (window._updateContext) {
                    window._updateContext({
                        event: keyEvent,
                        recentEvent: keyEvent,
                        current: { sceneType: sceneType }
                    });
                }
            }

            return result;
        },

        generateWorld,
        generateChoices,
        testConnection
    };

    QS.AI = system;
    window.AI = system;
})();

// ---- 故事引擎 ----
(function() {
    function getPriority() {
        const G = window.G;
        if (!G) return 'daily';
        const state = G.getState();
        const main = state.maleLeads.find(f => f.isMain);
        const supports = state.maleLeads.filter(f => !f.isMain);
        const high = supports.filter(f => f.liking >= 60);

        if (main && main.liking >= 70) return 'sweet';
        if (high.length >= 2) return 'rivalry';
        if (state.rival && state.rival.aware >= 60) return 'rival_related';
        if (main && main.liking >= 40) return 'ambiguous';
        if (state.turn > 0 && state.turn % 6 === 0) return 'epic';
        return 'daily';
    }

    function getTitle(type) {
        const titles = {
            daily: ['晨曦·日常', '午后·闲叙', '暮色·归途', '静夜·独坐'],
            ambiguous: ['暗涌·初见', '雨夜·试探', '廊下·对视', '月下·低语'],
            sweet: ['心动·微澜', '掌心·温度', '月光·许诺', '晨光·相依'],
            rivalry: ['修罗·暗流', '对峙·博弈', '三角·迷局', '暗夜·交锋'],
            rival_related: ['破防·裂痕', '交锋·退让', '背影·释然', '镜中·自己'],
            epic: ['名场面·转折', '命运·改写', '书页·燃烧', '悬崖·抉择']
        };
        const pool = titles[type || 'daily'] || titles.daily;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    async function getNextSegment() {
        const G = window.G;
        if (!G) return { text: '世界正在生成...', choices: [] };

        const state = G.getState();

        if (state.pendingSegments && state.pendingSegments.length > 0) {
            const seg = state.pendingSegments.shift();
            state.currentSegmentIndex++;
            return { text: seg, choices: [] };
        }

        const type = getPriority();
        const mood = {
            daily: '☕ 日常',
            ambiguous: '🌙 暧昧',
            sweet: '❤️ 心动',
            rivalry: '⚔️ 对峙',
            rival_related: '💔 暗涌',
            epic: '🌟 名场面'
        } [type] || '📖 日常';

        const main = state.maleLeads.find(f => f.isMain);
        const rival = state.rival;
        const supports = state.maleLeads.filter(f => !f.isMain);

        let storyText = '';
        let aiUsed = false;

        if (QS.AI && QS.AI.isEnabled()) {
            try {
                const context = {
                    world: state.world,
                    day: state.day,
                    phase: state.phase || '初入',
                    main: main || null,
                    rival: rival || null,
                    supports: supports || [],
                    sceneType: type,
                    sceneMood: mood
                };
                // 使用带超时的调用（由外部 ui.js 包裹，此处仅调用）
                const result = await QS.AI.generateStory(context);
                if (result && result.trim().length > 20) {
                    storyText = result;
                    aiUsed = true;
                }
            } catch (e) {
                console.warn('AI 生成失败:', e);
            }
        }

        if (!storyText) {
            // 使用备用池
            const fallback = LOCAL_FALLBACKS[Math.floor(Math.random() * LOCAL_FALLBACKS.length)];
            storyText = '【备用】' + fallback + ' (AI暂时离线)';
        }

        const paragraphs = storyText.split(/\n{2,}|\s{2,}/).filter(p => p.trim().length > 0);
        state.pendingSegments = paragraphs.slice(1);
        state.currentSegmentIndex = 0;
        state.segmentTotal = paragraphs.length;

        let choices = [];
        const turn = state.turn || 0;
        const mainLiking = main ? main.liking : -10;
        const rivalAware = rival ? rival.aware : 0;

        const likingThresholds = [0, 15, 30, 45, 60, 80];
        const awareThresholds = [20, 40, 60, 80];

        const crossedLiking = likingThresholds.some(t => {
            const prev = mainLiking - 2;
            return prev < t && mainLiking >= t;
        });
        const crossedAware = awareThresholds.some(t => {
            const prev = rivalAware - 2;
            return prev < t && rivalAware >= t;
        });

        const showChoices = (turn === 0) || (type === 'epic') || crossedLiking || crossedAware || (turn % 4 === 0);

        if (showChoices && QS.AI && QS.AI.isEnabled()) {
            try {
                const generatedChoices = await QS.AI.generateChoices(paragraphs[0] || storyText, {
                    main: main || null,
                    rival: rival || null,
                    supports: supports || []
                });
                if (generatedChoices && generatedChoices.length >= 2) {
                    choices = generatedChoices;
                }
            } catch (e) {
                console.warn('AI 选项生成失败:', e);
            }
        }

        if (choices.length < 2) {
            choices = [
                { text: '直接看着他，不退让', hint: '他知道你在等什么' },
                { text: '低头避开，让他猜', hint: '他会多想' },
                { text: '转身离开，留他在原地', hint: '他会追上来' },
                { text: '✏️ 自定义回应...', hint: '输入你的回答', custom: true }
            ];
        }

        return {
            text: paragraphs[0] || storyText,
            choices: choices,
            mood: mood,
            type: type,
            aiUsed: aiUsed
        };
    }

    const system = {
        getPriority,
        getTitle,
        getNextSegment
    };

    QS.Story = system;
    window.Story = system;
})();

console.log('✅ logic.js 已加载');