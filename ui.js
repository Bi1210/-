// ==========================================================
// ui.js - UI渲染 / 主题 / 存档 / 交互 / 启动
// ==========================================================

// ---- UI 渲染引擎 ----
(function() {
    const system = {
        _rendering: false,

        renderAll() {
            if (this._rendering) return;
            this._rendering = true;
            try {
                this.renderHeader();
                this.renderFloatStats();
                this.renderFish();
                this.renderInventory();
                this.renderStatus();
                this.renderDots();
            } catch (e) { console.warn('UI 渲染错误:', e); }
            this._rendering = false;
        },

        renderHeader() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            const dayEl = document.getElementById('dayDisplay');
            if (dayEl) dayEl.textContent = state.day || 1;
            const scoreEl = document.getElementById('scoreDisplay');
            if (scoreEl) scoreEl.textContent = Math.round(state.player?.score || 200);
            const phaseNames = ['初入', '暗涌', '修罗', '收网', '终局'];
            const phaseEl = document.getElementById('phaseDisplay');
            if (phaseEl) {
                const p = Math.min(state.phase - 1, 4);
                const main = state.maleLeads.find(f => f.isMain);
                const target = main ? main.liking : 0;
                phaseEl.textContent = phaseNames[p] || '初入';
                // 显示目标进度
                phaseEl.textContent += ` (${target}% / 80%)`;
            }
        },

        renderFloatStats() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            const main = state.maleLeads.find(f => f.isMain);
            const mainEl = document.getElementById('mainLiking');
            if (mainEl) mainEl.textContent = main ? main.liking : '--';
            const rivalEl = document.getElementById('rivalAware');
            if (rivalEl) rivalEl.textContent = state.rival ? Math.round(state.rival.aware) : '--';
        },

        renderFish() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            const grid = document.getElementById('fishGrid');
            if (!grid) return;
            
            const expandedId = grid.dataset.expandedId || null;
            const sorted = [...state.maleLeads].sort((a, b) => b.liking - a.liking);
            
            if (sorted.length === 0) {
                grid.innerHTML = '<div style="color:var(--text-muted);text-align:center;padding:20px 0;opacity:0.2;">🐟 鱼塘空空</div>';
                document.getElementById('fishCount').textContent = '0 人';
                return;
            }
            
            let fullHtml = '';
            sorted.forEach((f) => {
                const isMain = f.isMain ? 'main' : '';
                const st = f.dynamicStatus || (f.liking < 0 ? '他在回避你' :
                    f.liking < 20 ? '他开始留意你' :
                    f.liking < 40 ? '他无法忽视你' :
                    f.liking < 60 ? '他靠近又退开' :
                    f.liking < 80 ? '他已经动摇了' :
                    '他骗不了自己了');
                const expanded = (expandedId === f.id);
                
                fullHtml += `<div class="fish-card ${expanded ? 'expanded' : ''}" data-id="${f.id}" data-expanded="${expanded ? 'true' : 'false'}">
                    <div class="avatar ${isMain}">${f.emoji || '🐟'}</div>
                    <div class="info">
                        <div class="name">${f.name}${f.isMain ? ' ⭐' : ''}<span class="tag">${f.identity || ''}</span></div>
                        <div class="identity">${f.personality || ''}</div>
                    </div>
                    <div class="stage-badge">${st}</div>
                    <div class="bar-wrap"><div class="bar" style="width:${Math.max(0, f.liking + 10) * 0.9}%"></div></div>
                    <span style="font-size:10px;color:var(--text-muted);opacity:0.15;margin-left:2px;">${expanded ? '▲' : '▼'}</span>
                </div>`;
                
                if (expanded) {
                    const likePercent = Math.max(0, Math.min(100, f.liking + 10));
                    const statusText = st;
                    const historyHtml = (f.dialogueHistory && f.dialogueHistory.length > 0) ?
                        f.dialogueHistory.slice(-5).reverse().map(h => {
                            const cls = h.delta > 0 ? 'up' : (h.delta < 0 ? 'down' : '');
                            return `<div class="h-item">第${h.day || '?'}天 · ${h.reason || '互动'} <span class="delta ${cls}">${h.delta > 0 ? '+' : ''}${h.delta}</span> → ${h.newLiking}%</div>`;
                        }).join('') :
                        '<div class="h-item" style="opacity:0.1;">暂无互动记录</div>';
                    
                    fullHtml += `<div class="fish-detail-panel" data-parent="${f.id}">
                        <div class="header">
                            <div class="avatar-lg ${f.isMain ? 'main' : ''}">${f.emoji || '🐟'}</div>
                            <div>
                                <div class="name-lg">${f.name}${f.isMain ? ' <span class="main-badge">⭐ 男主</span>' : ''}<span class="tag">${f.identity || ''}</span></div>
                                <div style="font-size:9px;font-family:var(--font-sans);color:var(--text-muted);opacity:0.3;">${f.personality || '性格待定'}</div>
                            </div>
                        </div>
                        <div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">💖 好感度</span>
                            <span class="value gold" style="color:var(--text-gold);font-weight:600;">${f.liking}%</span>
                        </div>
                        <div class="liking-bar" style="width:100%;height:4px;background:var(--glass);border-radius:10px;overflow:hidden;margin:4px 0;border:0.5px solid var(--glass-border);">
                            <div class="fill" style="height:100%;border-radius:10px;background:linear-gradient(90deg,var(--text-rose),var(--text-gold));width:${likePercent}%;transition:width 0.8s cubic-bezier(0.34,1.56,0.64,1);"></div>
                        </div>
                        <div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">📌 当前关系</span>
                            <span class="value" style="font-weight:450;">${statusText}</span>
                        </div>
                        <div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">🔄 互动次数</span>
                            <span class="value" style="font-weight:450;">${f.interactions || 0} 次</span>
                        </div>
                        ${f.isMain ? `<div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">⚡ 原女主破防</span>
                            <span class="value rose" style="color:var(--text-rose);font-weight:600;">${Math.round(state.rival?.aware || 0)}%</span>
                        </div>` : ''}
                        <div class="history" style="margin-top:6px;padding-top:6px;border-top:0.5px solid var(--glass-border);">
                            <div class="h-label" style="font-size:7.5px;font-family:var(--font-sans);color:var(--text-muted);opacity:0.1;letter-spacing:1px;text-transform:uppercase;margin-bottom:3px;">📋 最近互动</div>
                            ${historyHtml}
                        </div>
                        <button class="close-detail" data-close="${f.id}" style="margin-top:6px;padding:3px 0;width:100%;background:var(--glass);border:0.5px solid var(--glass-border);border-radius:var(--radius-sm);color:var(--text-muted);font-family:var(--font-sans);font-size:8.5px;cursor:pointer;transition:all 0.3s;opacity:0.15;">✕ 收起</button>
                    </div>`;
                }
            });
            
            grid.innerHTML = fullHtml;
            document.getElementById('fishCount').textContent = sorted.length + ' 人';
            
            // 卡片点击展开/收起
            grid.querySelectorAll('.fish-card').forEach(el => {
                el.addEventListener('click', function(e) {
                    if (e.target.closest('.close-detail')) return;
                    if (e.target.closest('.fish-detail-panel')) return;
                    
                    const id = this.dataset.id;
                    const currentExpanded = this.dataset.expanded === 'true';
                    
                    if (currentExpanded) {
                        this.dataset.expanded = 'false';
                        this.classList.remove('expanded');
                        const arrow = this.querySelector('span:last-child');
                        if (arrow) arrow.textContent = '▼';
                        const panel = grid.querySelector(`.fish-detail-panel[data-parent="${id}"]`);
                        if (panel) panel.remove();
                        grid.dataset.expandedId = null;
                        return;
                    }
                    
                    // 收起其他展开的
                    grid.querySelectorAll('.fish-card.expanded').forEach(c => {
                        c.classList.remove('expanded');
                        c.dataset.expanded = 'false';
                        const a = c.querySelector('span:last-child');
                        if (a) a.textContent = '▼';
                        const pid = c.dataset.id;
                        const p = grid.querySelector(`.fish-detail-panel[data-parent="${pid}"]`);
                        if (p) p.remove();
                    });
                    
                    this.classList.add('expanded');
                    this.dataset.expanded = 'true';
                    const arrow = this.querySelector('span:last-child');
                    if (arrow) arrow.textContent = '▲';
                    
                    const fish = state.maleLeads.find(f => f.id === id);
                    if (!fish) return;
                    
                    const statusText = fish.dynamicStatus || (fish.liking < 0 ? '他在回避你' :
                        fish.liking < 20 ? '他开始留意你' :
                        fish.liking < 40 ? '他无法忽视你' :
                        fish.liking < 60 ? '他靠近又退开' :
                        fish.liking < 80 ? '他已经动摇了' :
                        '他骗不了自己了');
                    
                    const historyHtml = (fish.dialogueHistory && fish.dialogueHistory.length > 0) ?
                        fish.dialogueHistory.slice(-5).reverse().map(h => {
                            const cls = h.delta > 0 ? 'up' : (h.delta < 0 ? 'down' : '');
                            return `<div class="h-item">第${h.day || '?'}天 · ${h.reason || '互动'} <span class="delta ${cls}">${h.delta > 0 ? '+' : ''}${h.delta}</span> → ${h.newLiking}%</div>`;
                        }).join('') :
                        '<div class="h-item" style="opacity:0.1;">暂无互动记录</div>';
                    
                    const likePercent = Math.max(0, Math.min(100, fish.liking + 10));
                    
                    const panelHtml = `<div class="fish-detail-panel" data-parent="${id}">
                        <div class="header">
                            <div class="avatar-lg ${fish.isMain ? 'main' : ''}">${fish.emoji || '🐟'}</div>
                            <div>
                                <div class="name-lg">${fish.name}${fish.isMain ? ' <span class="main-badge">⭐ 男主</span>' : ''}<span class="tag">${fish.identity || ''}</span></div>
                                <div style="font-size:9px;font-family:var(--font-sans);color:var(--text-muted);opacity:0.3;">${fish.personality || '性格待定'}</div>
                            </div>
                        </div>
                        <div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">💖 好感度</span>
                            <span class="value gold" style="color:var(--text-gold);font-weight:600;">${fish.liking}%</span>
                        </div>
                        <div class="liking-bar" style="width:100%;height:4px;background:var(--glass);border-radius:10px;overflow:hidden;margin:4px 0;border:0.5px solid var(--glass-border);">
                            <div class="fill" style="height:100%;border-radius:10px;background:linear-gradient(90deg,var(--text-rose),var(--text-gold));width:${likePercent}%;transition:width 0.8s cubic-bezier(0.34,1.56,0.64,1);"></div>
                        </div>
                        <div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">📌 当前关系</span>
                            <span class="value" style="font-weight:450;">${statusText}</span>
                        </div>
                        <div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">🔄 互动次数</span>
                            <span class="value" style="font-weight:450;">${fish.interactions || 0} 次</span>
                        </div>
                        ${fish.isMain ? `<div class="row" style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:0.5px solid var(--glass-border);">
                            <span class="label" style="color:var(--text-muted);opacity:0.25;font-size:9px;">⚡ 原女主破防</span>
                            <span class="value rose" style="color:var(--text-rose);font-weight:600;">${Math.round(state.rival?.aware || 0)}%</span>
                        </div>` : ''}
                        <div class="history" style="margin-top:6px;padding-top:6px;border-top:0.5px solid var(--glass-border);">
                            <div class="h-label" style="font-size:7.5px;font-family:var(--font-sans);color:var(--text-muted);opacity:0.1;letter-spacing:1px;text-transform:uppercase;margin-bottom:3px;">📋 最近互动</div>
                            ${historyHtml}
                        </div>
                        <button class="close-detail" data-close="${id}" style="margin-top:6px;padding:3px 0;width:100%;background:var(--glass);border:0.5px solid var(--glass-border);border-radius:var(--radius-sm);color:var(--text-muted);font-family:var(--font-sans);font-size:8.5px;cursor:pointer;transition:all 0.3s;opacity:0.15;">✕ 收起</button>
                    </div>`;
                    
                    this.insertAdjacentHTML('afterend', panelHtml);
                    
                    const closeBtn = grid.querySelector(`.close-detail[data-close="${id}"]`);
                    if (closeBtn) {
                        closeBtn.addEventListener('click', function(e) {
                            e.stopPropagation();
                            const parentId = this.dataset.close;
                            const card = grid.querySelector(`.fish-card[data-id="${parentId}"]`);
                            if (card) {
                                card.classList.remove('expanded');
                                card.dataset.expanded = 'false';
                                const a = card.querySelector('span:last-child');
                                if (a) a.textContent = '▼';
                            }
                            const p = grid.querySelector(`.fish-detail-panel[data-parent="${parentId}"]`);
                            if (p) p.remove();
                            grid.dataset.expandedId = null;
                        });
                    }
                    
                    grid.dataset.expandedId = id;
                });
            });
        },

        renderInventory() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            const grid = document.getElementById('invGrid');
            if (!grid) return;
            const inv = state.player?.inventory || {};
            const keys = Object.keys(inv).filter(k => inv[k] > 0);

            if (keys.length === 0) {
                grid.innerHTML = '<div class="inv-empty">🎒 空空如也</div>';
                document.getElementById('invCount').textContent = '0 件';
                return;
            }

            const items = QS.Items ? QS.Items.getAllItems() : [];
            grid.innerHTML = keys.map(id => {
                const meta = items.find(i => i.id === id) || { name: '📦 ' + id, desc: '未知道具' };
                return `<div class="inv-card" data-id="${id}">
                    <div class="icon">${meta.name.split(' ')[0] || '📦'}</div>
                    <div class="name">${meta.name}</div>
                    <div class="desc">${meta.desc}</div>
                    <div class="count">×${inv[id]}</div>
                </div>`;
            }).join('');

            document.getElementById('invCount').textContent = keys.length + ' 件';

            grid.querySelectorAll('.inv-card').forEach(el => {
                el.addEventListener('click', function() {
                    const id = this.dataset.id;
                    if (QS.Items) {
                        const result = QS.Items.useItem(id);
                        if (result && result.success) system.renderAll();
                    }
                });
            });
        },

        renderStatus() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            const grid = document.getElementById('statusGrid');
            if (!grid) return;

            const main = state.maleLeads.find(f => f.isMain);
            const total = state.maleLeads.reduce((s, f) => s + f.liking, 0);
            const avg = state.maleLeads.length > 0 ? Math.round(total / state.maleLeads.length) : 0;
            const top = [...state.maleLeads].sort((a, b) => b.liking - a.liking)[0];
            const phaseNames = ['初入', '暗涌', '修罗', '收网', '终局'];

            const rows = [
                { label: '📅 游戏天数', value: state.day + ' 天' },
                { label: '📖 阅读章节', value: (state.currentSegmentIndex || 0) + ' 章' },
                { label: '💎 积分', value: Math.round(state.player?.score || 200), gold: true },
                { label: '📊 声望', value: Math.round(state.player?.reputation || 50) + '%' },
                { label: `❤️ ${main ? main.name : '男主'}好感`, value: main ? main.liking + '%' : '无', gold: true },
                { label: `⚡ ${state.rival?.name || '原女主'}破防`, value: Math.round(state.rival?.aware || 0) + '%', rose: true },
                { label: '🐟 平均好感', value: avg + '%' },
                { label: '👑 最高好感', value: top ? top.name + ' (' + top.liking + '%)' : '无' },
                { label: '📌 当前阶段', value: phaseNames[Math.min(state.phase - 1, 4)] || '初入' },
                { label: '👤 原女主状态', value: state.rival?.status || '观察中' }
            ];

            grid.innerHTML = rows.map(r =>
                `<div class="status-row" style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;border-radius:var(--radius-sm);background:var(--glass);border:0.5px solid var(--glass-border);transition:all 0.3s;box-shadow:inset 0 1px 0 rgba(255,255,255,0.04),inset 0 -1px 0 rgba(0,0,0,0.08);">
                    <span class="label" style="font-size:var(--font-size-status);font-family:var(--font-sans);color:var(--text-muted);letter-spacing:0.3px;font-weight:400;display:flex;align-items:center;gap:4px;">${r.label}</span>
                    <span class="value ${r.gold ? 'gold' : ''} ${r.rose ? 'rose' : ''}" style="font-size:var(--font-size-status);font-weight:600;color:var(--text);font-family:var(--font-serif);letter-spacing:0.03em;">${r.value}</span>
                </div>`
            ).join('');
        },

        renderDots() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            const inv = state.player?.inventory || {};
            const hasInv = Object.keys(inv).some(k => inv[k] > 0);
            const fishDot = document.getElementById('fishDot');
            if (fishDot) fishDot.classList.toggle('show', state.maleLeads.some(f => f.liking >= 60));
            const invDot = document.getElementById('invDot');
            if (invDot) invDot.classList.toggle('show', hasInv);
        },

        appendStory(text, isSystem = false) {
            const container = document.getElementById('readingContent');
            if (!container) return;

            const div = document.createElement('p');
            div.className = 'para';
            div.textContent = text;

            if (isSystem) {
                div.style.opacity = '1';
                div.style.transform = 'none';
                div.style.textIndent = '0';
                div.style.color = 'var(--text-muted)';
                div.style.fontSize = '12px';
                div.style.animation = 'none';
            }

            container.appendChild(div);

            requestAnimationFrame(() => {
                container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
            });

            if (!isSystem && window.G) {
                const state = window.G.getState();
                if (state.storyLog) {
                    state.storyLog.push(text);
                    if (state.storyLog.length > CONFIG.MAX_STORY_LOG) state.storyLog.shift();
                }
            }

            const maxNodes = 60;
            const children = container.children;
            if (children.length > maxNodes) {
                for (let i = 0; i < children.length - maxNodes; i++) {
                    const child = children[i];
                    if (!child.classList.contains('system')) child.remove();
                }
            }
        },

        clearStory() {
            const container = document.getElementById('readingContent');
            if (container) container.innerHTML = '';
            const G = window.G;
            if (G) {
                const state = G.getState();
                state.pendingSegments = [];
                state.currentSegmentIndex = 0;
                state.segmentTotal = 0;
            }
        },

        showChoices(choices) {
            const grid = document.getElementById('choiceGrid');
            if (!grid) return;
            grid.innerHTML = '';
            if (!choices || choices.length === 0) return;

            const letters = ['A', 'B', 'C', 'D'];

            choices.forEach((choice, idx) => {
                if (choice.custom) {
                    const div = document.createElement('div');
                    div.className = 'choice-custom';
                    div.innerHTML = `<input type="text" id="customChoiceInput" placeholder="输入你的回应..." maxlength="50" /><button id="customChoiceSubmit">发送</button>`;
                    grid.appendChild(div);

                    const input = div.querySelector('#customChoiceInput');
                    const btn = div.querySelector('#customChoiceSubmit');
                    const submit = () => {
                        const val = input.value.trim();
                        if (!val) { if (QS.Toast) QS.Toast.show('✏️ 请输入你的回应'); return; }
                        QS.Events.emit('choice:custom', { text: val });
                    };
                    btn.addEventListener('click', submit);
                    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
                    setTimeout(() => input.focus(), 80);
                    return;
                }

                const card = document.createElement('div');
                card.className = 'choice-card';
                card.innerHTML = `<span class="letter">${letters[idx] || '•'}</span><span class="text">${choice.text}</span>${choice.hint ? `<span class="hint">${choice.hint}</span>` : ''}`;

                card.addEventListener('click', () => {
                    if (card.classList.contains('disabled')) return;
                    const flash = document.createElement('span');
                    flash.className = 'flash active';
                    card.appendChild(flash);
                    setTimeout(() => flash.remove(), 500);
                    if (navigator.vibrate) navigator.vibrate(6);
                    QS.Events.emit('choice:made', { idx, choice, card });
                });

                grid.appendChild(card);
            });

            // 跳过按钮
            const skipWrapper = document.createElement('div');
            skipWrapper.style.cssText = 'display:flex;justify-content:center;padding:4px 0 1px 0;margin-top:2px;border-top:0.5px solid var(--glass-border,rgba(255,255,255,0.04));';
            const skipBtn = document.createElement('button');
            skipBtn.textContent = '跳过选择 · 继续 →';
            skipBtn.style.cssText = 'background:transparent;border:none;color:var(--text-muted,#6a625c);font-family:var(--font-sans,Inter,sans-serif);font-size:10px;letter-spacing:0.5px;padding:4px 12px;cursor:pointer;transition:all 0.3s ease;opacity:0.2;touch-action:manipulation;border-radius:20px;';
            skipBtn.addEventListener('mouseenter', () => { skipBtn.style.opacity = '0.6'; skipBtn.style.color = 'var(--text-secondary,#c5bcb6)'; });
            skipBtn.addEventListener('mouseleave', () => { skipBtn.style.opacity = '0.2'; skipBtn.style.color = 'var(--text-muted,#6a625c)'; });
            skipBtn.addEventListener('click', () => { if (navigator.vibrate) navigator.vibrate(4); QS.Events.emit('choice:skip'); });
            skipWrapper.appendChild(skipBtn);
            grid.appendChild(skipWrapper);
        },

        lockChoices() {
            document.querySelectorAll('.choice-card').forEach(c => c.classList.add('disabled'));
            const custom = document.querySelector('.choice-custom');
            if (custom) custom.querySelectorAll('input, button').forEach(el => el.disabled = true);
            const skip = document.querySelector('.choice-area .grid > div:last-child button');
            if (skip) { skip.style.opacity = '0.05'; skip.style.pointerEvents = 'none'; }
        },

        unlockChoices() {
            document.querySelectorAll('.choice-card').forEach(c => c.classList.remove('disabled'));
            const custom = document.querySelector('.choice-custom');
            if (custom) custom.querySelectorAll('input, button').forEach(el => el.disabled = false);
            const skip = document.querySelector('.choice-area .grid > div:last-child button');
            if (skip) { skip.style.opacity = '0.2'; skip.style.pointerEvents = 'auto'; }
        },

        showFeedback(text) {
            const container = document.getElementById('readingContent');
            if (!container) return;

            const fb = document.createElement('p');
            fb.className = 'choice-feedback';
            fb.textContent = text;
            container.appendChild(fb);

            requestAnimationFrame(() => {
                fb.classList.add('show');
                container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
            });
        },

        clearChoices(callback) {
            const area = document.getElementById('choiceArea');
            if (!area) { if (callback) callback(); return; }

            area.style.transition = 'all 0.25s ease-out';
            area.style.opacity = '0';
            area.style.transform = 'translateY(10px)';

            setTimeout(() => {
                document.getElementById('choiceGrid').innerHTML = '';
                area.style.opacity = '1';
                area.style.transform = 'translateY(0)';
                if (callback) callback();
            }, 250);
        },

        updateChapter(title, mood, number) {
            const titleEl = document.getElementById('chapterTitle');
            if (titleEl) titleEl.textContent = title || '等待';
            const moodEl = document.getElementById('chapterMood');
            if (moodEl) moodEl.textContent = mood || '🌙 静默';
            const numEl = document.getElementById('chapterNum');
            if (numEl) numEl.textContent = number || '序章';
        },

        switchPage(pageId) {
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            const target = document.getElementById('page-' + pageId);
            if (target) target.classList.add('active');
            document.querySelectorAll('.nav-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.page === pageId);
            });
            const overlay = document.getElementById('topOverlay');
            if (overlay) overlay.classList.remove('open');

            if (pageId === 'fish') this.renderFish();
            if (pageId === 'inventory') this.renderInventory();
            if (pageId === 'status') this.renderStatus();

            QS.Events.emit('page:switch', { page: pageId });
        }
    };

    QS.UI = system;
    window.UI = system;
    window.renderUI = system.renderAll.bind(system);
    window.appendStory = system.appendStory.bind(system);
    window.clearStory = system.clearStory.bind(system);
    window.switchPage = system.switchPage.bind(system);
})();

// ---- 主题系统 ----
(function() {
    let current = 'dark';
    try {
        const saved = localStorage.getItem('qingSi_theme');
        if (saved) current = saved;
    } catch (e) {}

    const system = {
        getCurrent() { return current; },
        setTheme(name) {
            const body = document.body;
            body.classList.remove('theme-light');
            if (name === 'light') body.classList.add('theme-light');
            current = name;
            try { localStorage.setItem('qingSi_theme', name); } catch (e) {}
            const icon = document.getElementById('themeIcon');
            if (icon) icon.textContent = name === 'dark' ? '🌙' : '☀️';
            QS.Events.emit('theme:change', { theme: name });
        },
        toggle() {
            const next = current === 'dark' ? 'light' : 'dark';
            this.setTheme(next);
            if (QS.Toast) QS.Toast.show(next === 'dark' ? '🌙 暗夜主题' : '☀️ 亮色主题', 1500);
        }
    };

    QS.Theme = system;
    window.Theme = system;
})();

// ---- 存档系统 ----
(function() {
    function migrateSaveData(oldData) {
        const newData = { ...oldData };
        if (newData.maleLeads) {
            newData.maleLeads = newData.maleLeads.map(f => ({
                ...f,
                dynamicStatus: f.dynamicStatus || '',
                dialogueHistory: f.dialogueHistory || []
            }));
        }
        if (newData.rival) {
            newData.rival.activePlans = newData.rival.activePlans || [];
            newData.rival.attackHistory = newData.rival.attackHistory || [];
            newData.rival.strategyStyle = newData.rival.strategyStyle || '观察型';
        }
        if (newData.player) {
            newData.player.inventory = newData.player.inventory || {};
            newData.player.attrs = newData.player.attrs || { 心计: 25, 话术: 25, 魅力: 20, 应变: 20, 体魄: 10 };
        }
        newData._migrated = true;
        newData._migratedFrom = oldData.saveVersion || '未知';
        newData.saveVersion = CONFIG.SAVE_VERSION;
        return newData;
    }

    const system = {
        saveGame() {
            const G = window.G;
            if (!G) { if (QS.Toast) QS.Toast.error('游戏未初始化'); return false; }
            const state = G.getState();
            const data = {
                version: '4.1',
                saveVersion: CONFIG.SAVE_VERSION,
                timestamp: Date.now(),
                day: state.day,
                phase: state.phase,
                turn: state.turn,
                world: state.world,
                player: state.player,
                maleLeads: state.maleLeads,
                rival: state.rival,
                memory: state.memory,
                storyLog: state.storyLog ? state.storyLog.slice(-100) : [],
                gameEnded: state.gameEnded,
                _theme: state._theme || 'dark'
            };
            try {
                localStorage.setItem('qingSi_save', JSON.stringify(data));
                if (QS.Toast) QS.Toast.success('💾 存档成功 · 第' + state.day + '天');
                return true;
            } catch (e) {
                if (QS.Toast) QS.Toast.error('存档失败: ' + e.message);
                return false;
            }
        },

        loadGame() {
            try {
                const raw = localStorage.getItem('qingSi_save');
                if (!raw) { if (QS.Toast) QS.Toast.show('📖 没有找到存档'); return false; }
                let data = JSON.parse(raw);
                // 迁移
                data = migrateSaveData(data);
                
                const G = window.G;
                if (!G) { if (QS.Toast) QS.Toast.error('游戏未初始化'); return false; }
                const state = G.getState();

                state.day = data.day || 1;
                state.phase = data.phase || 1;
                state.turn = data.turn || 0;
                state.world = data.world || { name: '无耻之徒' };
                state.player = data.player || state.player;
                state.maleLeads = data.maleLeads || [];
                state.rival = data.rival || state.rival;
                state.memory = data.memory || state.memory;
                state.storyLog = data.storyLog || [];
                state.gameEnded = data.gameEnded || false;

                state.maleLeads.forEach(f => {
                    if (!f.dialogueHistory) f.dialogueHistory = [];
                    if (!f.dynamicStatus) f.dynamicStatus = '';
                });

                state.pendingSegments = [];
                state.currentSegmentIndex = 0;
                state.segmentTotal = 0;

                if (data._theme && QS.Theme) QS.Theme.setTheme(data._theme);

                if (QS.UI) {
                    QS.UI.clearStory();
                    if (state.storyLog.length > 0) {
                        state.storyLog.forEach(log => QS.UI.appendStory(log, false));
                    }
                    QS.UI.renderAll();
                }

                const splash = document.getElementById('splash');
                const app = document.getElementById('app');
                if (splash) {
                    splash.classList.add('hide');
                    setTimeout(() => {
                        splash.style.display = 'none';
                        if (app) app.classList.add('open');
                        if (QS.Toast) QS.Toast.success('📖 读档成功 · 回到第' + state.day + '天');
                    }, 400);
                }

                return true;
            } catch (e) {
                if (QS.Toast) QS.Toast.error('读档失败: ' + e.message);
                return false;
            }
        },

        autoSave() {
            const G = window.G;
            if (!G) return false;
            const state = G.getState();
            if (state.day % 3 !== 0 || state.day <= 1) return false;
            try {
                const data = {
                    version: '4.1',
                    saveVersion: CONFIG.SAVE_VERSION,
                    timestamp: Date.now(),
                    day: state.day,
                    phase: state.phase,
                    turn: state.turn,
                    world: state.world,
                    player: state.player,
                    maleLeads: state.maleLeads,
                    rival: state.rival,
                    memory: state.memory,
                    storyLog: state.storyLog ? state.storyLog.slice(-100) : [],
                    gameEnded: state.gameEnded
                };
                localStorage.setItem('qingSi_autosave', JSON.stringify(data));
                return true;
            } catch (e) { return false; }
        },

        checkAutoSave() {
            try {
                const raw = localStorage.getItem('qingSi_autosave');
                if (!raw) return null;
                return JSON.parse(raw);
            } catch (e) { return null; }
        },

        deleteSave() {
            try {
                localStorage.removeItem('qingSi_save');
                localStorage.removeItem('qingSi_autosave');
                if (QS.Toast) QS.Toast.show('🗑️ 存档已清除');
                return true;
            } catch (e) { return false; }
        }
    };

    QS.SaveLoad = system;
    window.SaveLoad = system;
    window.saveGame = system.saveGame.bind(system);
    window.loadGame = system.loadGame.bind(system);
})();

// ---- 交互系统 ----
(function() {
    const system = {
        _choiceLocked: false,
        _isProcessing: false,
        _throttleLock: false,
        _parsedData: null,

        init() {
            console.log('🔧 交互系统初始化...');
            this.bindUIEvents();
            this.bindKeyboard();
            this.updateAPIBadge();
            this.setDefaultTheme();
            this.checkAutoSaveOnStart();
            this.initOpsPanel();
        },

        setDefaultTheme() {
            if (QS.Theme) {
                const saved = localStorage.getItem('qingSi_theme');
                if (saved) QS.Theme.setTheme(saved);
            }
        },

        checkAutoSaveOnStart() {
            if (QS.SaveLoad) {
                const auto = QS.SaveLoad.checkAutoSave();
                if (auto && auto.day && auto.day > 1) {
                    setTimeout(() => {
                        if (QS.Toast) QS.Toast.show('📖 发现自动存档（第' + auto.day + '天）\n点击「读档」继续', 4000);
                    }, 1500);
                }
            }
        },

        initOpsPanel() {
            const ops = document.getElementById('opsPanel');
            if (ops) {
                ops.addEventListener('dblclick', function() {
                    const action = confirm(
                        '🛠️ 运维菜单\n\n确定 → 清除所有存档（重置游戏）\n取消 → 导出当前存档到剪贴板'
                    );
                    if (action) {
                        localStorage.clear();
                        alert('✅ 已清除所有数据，刷新页面即重置');
                        location.reload();
                    } else {
                        const allData = JSON.stringify(localStorage, null, 2);
                        navigator.clipboard.writeText(allData).then(() => {
                            alert('✅ 存档已复制到剪贴板');
                        }).catch(() => {
                            prompt('复制以下内容保存：', allData);
                        });
                    }
                });
            }
        },

        bindUIEvents() {
            // 穿书按钮
            const startBtn = document.getElementById('startBtn');
            if (startBtn) startBtn.addEventListener('click', () => this.startGame());

            // 启动界面的读档按钮
            const splashLoad = document.getElementById('splashLoadBtn');
            if (splashLoad) splashLoad.addEventListener('click', () => { if (QS.SaveLoad) QS.SaveLoad.loadGame(); });

            // 世界名输入框
            const worldInput = document.getElementById('worldNameInput');
            if (worldInput) {
                worldInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') this.startGame();
                });
                worldInput.value = '无耻之徒';
            }

            // 原著导入
            const importBtn = document.getElementById('importBtn');
            if (importBtn) importBtn.addEventListener('click', () => this.openModal('import'));

            // 自定义
            const customBtn = document.getElementById('customBtn');
            if (customBtn) customBtn.addEventListener('click', () => this.openModal('custom'));

            // 启动界面 API 配置链接
            const splashApi = document.getElementById('splashApiLink');
            if (splashApi) splashApi.addEventListener('click', () => this.openAPIPanel());

            // 模态框
            const modalClose = document.getElementById('modalCloseBtn');
            if (modalClose) modalClose.addEventListener('click', () => this.closeModal());
            const modalCancel = document.getElementById('modalCancelBtn');
            if (modalCancel) modalCancel.addEventListener('click', () => this.closeModal());
            const modalOverlay = document.getElementById('splashModal');
            if (modalOverlay) modalOverlay.addEventListener('click', (e) => {
                if (e.target === e.currentTarget) this.closeModal();
            });

            const modalAction = document.getElementById('modalActionBtn');
            if (modalAction) modalAction.addEventListener('click', () => this.handleModalAction());

            const modalText = document.getElementById('modalTextarea');
            if (modalText) {
                modalText.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        this.handleModalAction();
                    }
                });
            }

            // 菜单切换
            const menuToggle = document.getElementById('menuToggle');
            if (menuToggle) {
                menuToggle.addEventListener('click', (e) => {
                    e.stopPropagation();
                    document.getElementById('topOverlay').classList.toggle('open');
                });
            }
            document.addEventListener('click', (e) => {
                const ov = document.getElementById('topOverlay');
                const tg = document.getElementById('menuToggle');
                if (ov && tg && !ov.contains(e.target) && !tg.contains(e.target)) {
                    ov.classList.remove('open');
                }
            });

            // 顶栏菜单项
            document.querySelectorAll('.top-overlay .item').forEach(item => {
                item.addEventListener('click', () => {
                    const action = item.dataset.action;
                    document.getElementById('topOverlay').classList.remove('open');
                    switch (action) {
                        case 'api': this.openAPIPanel(); break;
                        case 'save': if (QS.SaveLoad) QS.SaveLoad.saveGame(); break;
                        case 'load': if (QS.SaveLoad) QS.SaveLoad.loadGame(); break;
                        case 'settings': if (window.FontSystem) window.FontSystem.open(); break;
                        case 'restart':
                            if (confirm('🔄 确定要重新开始吗？')) {
                                if (window.G) window.G.reset();
                                location.reload();
                            }
                            break;
                    }
                });
            });

            // API 面板
            const apiClose = document.getElementById('apiClose');
            if (apiClose) apiClose.addEventListener('click', () => this.closeAPIPanel());
            const apiPanel = document.getElementById('apiPanel');
            if (apiPanel) apiPanel.addEventListener('click', (e) => {
                if (e.target === e.currentTarget) this.closeAPIPanel();
            });
            const apiSave = document.getElementById('apiSaveBtn');
            if (apiSave) apiSave.addEventListener('click', () => this.saveAPIConfig());
            const apiTest = document.getElementById('apiTestBtn');
            if (apiTest) apiTest.addEventListener('click', () => this.testAPI());

            // 阅读区点击翻页
            const readingPage = document.getElementById('page-reading');
            if (readingPage) {
                readingPage.addEventListener('click', (e) => {
                    if (e.target.closest('.choice-card') || e.target.closest('.choice-custom') ||
                        e.target.closest('.choice-feedback')) return;
                    if (!this._choiceLocked && !this._isProcessing && !this._throttleLock) {
                        const hasChoices = document.querySelector('.choice-card:not(.disabled)');
                        if (!hasChoices) this.advanceStory();
                    }
                });
            }

            // 自定义选项提交
            QS.Events.on('choice:custom', (data) => { this.handleCustomChoice(data.text); });
            QS.Events.on('choice:made', (data) => { this.handleChoice(data.idx, data.choice, data.card); });
            QS.Events.on('choice:skip', () => {
                if (this._choiceLocked) return;
                if (QS.UI) {
                    const area = document.getElementById('choiceArea');
                    if (area) {
                        area.style.transition = 'all 0.25s ease-out';
                        area.style.opacity = '0';
                        area.style.transform = 'translateY(8px)';
                        setTimeout(() => {
                            document.getElementById('choiceGrid').innerHTML = '';
                            area.style.opacity = '1';
                            area.style.transform = 'translateY(0)';
                            this._choiceLocked = false;
                            if (!window.G.getState().gameEnded) {
                                setTimeout(() => this.advanceStory(), 200);
                            }
                        }, 250);
                    }
                }
            });

            // 底部导航 - 主题切换
            const themeBtn = document.getElementById('themeToggleBtn');
            if (themeBtn) themeBtn.addEventListener('click', () => {
                if (QS.Theme) QS.Theme.toggle();
            });

            // 底部导航页面切换
            document.querySelectorAll('.nav-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const page = btn.dataset.page;
                    if (page === 'theme') return;
                    if (QS.UI) QS.UI.switchPage(page);
                });
            });

            // 字体面板
            if (window.FontSystem) {
                document.addEventListener('click', function(e) {
                    const target = e.target.closest('[data-action="settings"]');
                    if (target) {
                        e.preventDefault();
                        window.FontSystem.open();
                    }
                });
            }

            console.log('✅ UI 事件绑定完成');
        },

        bindKeyboard() {
            document.addEventListener('keydown', (e) => {
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
                switch (e.key) {
                    case ' ':
                    case 'ArrowDown':
                    case 'ArrowRight':
                        e.preventDefault();
                        if (!this._choiceLocked && !this._isProcessing && !this._throttleLock) {
                            const hasChoices = document.querySelector('.choice-card:not(.disabled)');
                            if (!hasChoices) this.advanceStory();
                        }
                        break;
                    case 'Escape':
                        this.closeAPIPanel();
                        this.closeModal();
                        document.getElementById('topOverlay').classList.remove('open');
                        if (window.FontSystem) window.FontSystem.close();
                        break;
                    case 's':
                    case 'S':
                        if (QS.SaveLoad) QS.SaveLoad.saveGame();
                        break;
                    case 'l':
                    case 'L':
                        if (QS.SaveLoad) QS.SaveLoad.loadGame();
                        break;
                    case 't':
                    case 'T':
                        if (QS.Theme) QS.Theme.toggle();
                        break;
                }
            });
        },

        startGame() {
            if (this._isProcessing) return;
            const input = document.getElementById('worldNameInput');
            const worldName = (input ? input.value.trim() : '无耻之徒') || '无耻之徒';

            this._isProcessing = true;

            if (this._parsedData) {
                this.initGameWithData(this._parsedData, worldName);
                this._parsedData = null;
                this._isProcessing = false;
                return;
            }

            const useAI = QS.AI && QS.AI.isEnabled();

            if (useAI) {
                if (QS.Toast) QS.Toast.info('🌍 AI 正在生成世界...', 2000);
                QS.AI.generateWorld(worldName).then(data => {
                    this.initGameWithData(data, worldName);
                    this._isProcessing = false;
                }).catch(err => {
                    console.warn('AI 生成失败，使用默认:', err);
                    if (QS.Toast) QS.Toast.warning('AI 生成失败，使用默认设定', 2000);
                    this.initGameWithDefault(worldName);
                    this._isProcessing = false;
                });
            } else {
                this.initGameWithDefault(worldName);
                this._isProcessing = false;
            }
        },

        initGameWithData(data, worldName) {
            const G = window.G;
            if (!G) return;
            const state = G.getState();

            state.world = {
                name: data.world?.name || worldName,
                type: data.world?.type || '自定义',
                background: data.world?.background || ''
            };

            const male = data.male;
            const female = data.female;
            const supports = data.supports || [];

            state.maleLeads = [];
            if (male) {
                state.maleLeads.push({
                    id: 'hero',
                    name: male.name || '沈砚',
                    identity: male.identity || '未知',
                    personality: male.personality || '冷峻精明',
                    liking: male.initialLiking !== undefined ? male.initialLiking : -3,
                    isMain: true,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: '⭐',
                    dialogueHistory: [],
                    dynamicStatus: ''
                });
            }

            supports.forEach((s, i) => {
                const emojis = ['🌙', '🌿', '🌊'];
                state.maleLeads.push({
                    id: 's' + (i + 1),
                    name: s.name || '男配' + (i + 1),
                    identity: s.identity || '未知',
                    personality: s.personality || '待定',
                    liking: s.initialLiking !== undefined ? s.initialLiking : -5 + i,
                    isMain: false,
                    interactions: 0,
                    lastInteraction: 0,
                    emoji: emojis[i] || '🐟',
                    dialogueHistory: [],
                    dynamicStatus: ''
                });
            });

            if (female) {
                state.rival.name = female.name || '原女主';
                state.rival.identity = female.identity || '未知';
                state.rival.personality = female.personality || '待定';
                state.rival.aware = female.initialAware || 10;
                state.rival.status = '无感';
            }

            state.day = 1;
            state.phase = 1;
            state.turn = 0;
            state.gameEnded = false;
            state.pendingSegments = [];
            state.storyLog = [];

            if (window._resetContext) {
                const worldData = {
                    background: state.world.background || '',
                    male: state.maleLeads.find(f => f.isMain),
                    female: state.rival,
                    supports: state.maleLeads.filter(f => !f.isMain)
                };
                window._resetContext(state.world.name, worldData);
            }

            this.enterGame();
        },

        initGameWithDefault(worldName) {
            const G = window.G;
            if (!G) return;
            const state = G.getState();

            state.world = { name: worldName || '无耻之徒', type: '自定义', background: '' };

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

            state.rival = {
                name: '林晚',
                identity: '未知',
                personality: '聪慧坚韧',
                aware: 10,
                status: '无感',
                strategyStyle: '观察型',
                activePlans: [],
                actionCooldown: 0,
                attackHistory: [],
                breakStage: 0
            };

            state.day = 1;
            state.phase = 1;
            state.turn = 0;
            state.gameEnded = false;
            state.pendingSegments = [];
            state.storyLog = [];

            if (window._resetContext) {
                const worldData = {
                    background: state.world.background || '',
                    male: state.maleLeads.find(f => f.isMain),
                    female: state.rival,
                    supports: state.maleLeads.filter(f => !f.isMain)
                };
                window._resetContext(state.world.name, worldData);
            }

            if (QS.Toast) QS.Toast.info('🌍 世界「' + worldName + '」已创建', 1500);
            this.enterGame();
        },

        enterGame() {
            const splash = document.getElementById('splash');
            if (splash) {
                splash.classList.add('hide');
                setTimeout(() => {
                    splash.style.display = 'none';
                    const app = document.getElementById('app');
                    if (app) app.classList.add('open');
                    if (QS.UI) {
                        QS.UI.renderAll();
                        QS.UI.clearStory();
                        QS.UI.appendStory('✦ 你穿进了一个陌生的世界。', true);
                        // 新手引导
                        const G = window.G;
                        const state = G ? G.getState() : null;
                        const main = state ? state.maleLeads.find(f => f.isMain) : null;
                        const rival = state ? state.rival : null;
                        QS.UI.appendStory(`📌 【主线任务】拆散 ${main ? main.name : '男主'} & ${rival ? rival.name : '原女主'}，让 ${main ? main.name : '男主'} 好感 ≥ 80%。`, true);
                        QS.UI.appendStory('⚡ 【警告】原女主破防值一旦超过 100%，你会被世界驱逐。', true);
                        QS.UI.appendStory('💡 提示：翻页推进剧情，选择会影响好感与破防。', true);
                        setTimeout(() => this.advanceStory(), 600);
                    }
                    QS.Events.emit('game:started');
                }, 500);
            }
            this._isProcessing = false;
        },

        async advanceStory() {
            if (this._isProcessing || this._choiceLocked || this._throttleLock) return;
            this._throttleLock = true;
            setTimeout(() => { this._throttleLock = false; }, 2000);

            const G = window.G;
            if (!G) { this._throttleLock = false; return; }
            const state = G.getState();
            if (state.gameEnded) { this._throttleLock = false; return; }

            this._isProcessing = true;

            try {
                const result = await QS.Story.getNextSegment();
                if (!result || !result.text) { this._isProcessing = false; this._throttleLock = false; return; }

                if (QS.UI) {
                    QS.UI.appendStory(result.text);
                    if (result.mood) {
                        const title = QS.Story.getTitle(result.type) || '等待';
                        QS.UI.updateChapter(title, result.mood, (state.currentSegmentIndex || 0) + 1);
                    }
                }

                state.turn = (state.turn || 0) + 1;
                state.day = Math.floor(state.turn / 3) + 1;

                if (state.turn > 0 && state.turn % 5 === 0 && state.phase < 5) {
                    if (QS.Stages) QS.Stages.triggerUpgrade(state.day);
                }

                if (Math.random() < 0.12 && state.turn > 1) {
                    if (QS.Items) QS.Items.dropRandomItem();
                }

                if (state.rival && state.rival.aware < 100) {
                    state.rival.aware = Math.min(100, state.rival.aware + 0.5);
                    if (state.rival.aware > 30 && state.rival.aware < 35) state.rival.status = '留意';
                    else if (state.rival.aware > 50 && state.rival.aware < 55) state.rival.status = '戒备';
                    else if (state.rival.aware > 70 && state.rival.aware < 75) state.rival.status = '敌意';
                    else if (state.rival.aware > 90) state.rival.status = '死敌';
                }

                if (state.turn % 2 === 0 && QS.Rival) QS.Rival.decayAware();

                if (result.choices && result.choices.length > 0) {
                    if (QS.UI) QS.UI.showChoices(result.choices);
                    this._choiceLocked = false;
                } else {
                    setTimeout(() => {
                        if (!this._choiceLocked) this.advanceStory();
                    }, 600);
                }

                if (QS.UI) QS.UI.renderAll();

                if (state.turn % 6 === 0 && QS.SaveLoad) QS.SaveLoad.autoSave();

                this.checkEndings();

            } catch (e) {
                console.warn('剧情推进错误:', e);
            }

            this._isProcessing = false;
        },

        handleChoice(idx, choice, card) {
            if (this._choiceLocked) return;
            this._choiceLocked = true;

            if (QS.UI) QS.UI.lockChoices();
            if (card) card.classList.add('selected');

            const effects = [
                { liking: 3, aware: 1, rep: 1 },
                { liking: -1, aware: 3, rep: -1 },
                { liking: 4, aware: -1, rep: 2 }
            ];
            const eff = effects[idx % effects.length];

            this.applyEffects(eff, `选择了「${choice.text}」`);

            const G = window.G;
            if (G) {
                const state = G.getState();
                if (state.decisionLog) {
                    state.decisionLog.push({ day: state.day, choice: choice.text, effects: eff });
                    if (state.decisionLog.length > 50) state.decisionLog.shift();
                }
            }
        },

        handleCustomChoice(text) {
            if (this._choiceLocked) return;
            this._choiceLocked = true;

            if (QS.UI) QS.UI.lockChoices();
            const eff = { liking: 2, aware: 2, rep: 1 };
            this.applyEffects(eff, `自定义：「${text}」`);

            const G = window.G;
            if (G) {
                const state = G.getState();
                if (state.decisionLog) {
                    state.decisionLog.push({ day: state.day, choice: text, effects: eff });
                    if (state.decisionLog.length > 50) state.decisionLog.shift();
                }
            }
        },

        applyEffects(eff, log) {
            const G = window.G;
            if (!G) return;
            const state = G.getState();

            const main = state.maleLeads.find(f => f.isMain);
            if (main && QS.MaleLeads) {
                QS.MaleLeads.changeLiking(main.id, eff.liking || 0, log);
            }

            if (state.rival && QS.Rival && eff.aware) {
                QS.Rival.increaseAware(eff.aware, log);
            }

            if (eff.rep) {
                state.player.reputation = Math.min(100, Math.max(0, (state.player.reputation || 50) + eff.rep));
            }

            // 增强反馈
            const mainName = main ? main.name : '男主';
            const rivalName = state.rival?.name || '原女主';
            let detail = '';
            if (eff.liking > 0) detail += `❤️ ${mainName} 好感 +${eff.liking}% `;
            else if (eff.liking < 0) detail += `💔 ${mainName} 好感 ${eff.liking}% `;
            if (eff.aware > 0) detail += `⚡ ${rivalName} 破防 +${eff.aware}% `;
            else if (eff.aware < 0) detail += `🛡️ ${rivalName} 破防 ${eff.aware}% `;
            if (eff.rep > 0) detail += `📈 声望 +${eff.rep} `;
            else if (eff.rep < 0) detail += `📉 声望 ${eff.rep} `;
            if (QS.UI) QS.UI.showFeedback(`【结果】${detail || '无变化'} | ${log}`);

            if (QS.UI) QS.UI.renderAll();

            setTimeout(() => {
                if (QS.UI) {
                    const area = document.getElementById('choiceArea');
                    if (area) {
                        area.style.transition = 'all 0.25s ease-out';
                        area.style.opacity = '0';
                        area.style.transform = 'translateY(10px)';
                        setTimeout(() => {
                            document.getElementById('choiceGrid').innerHTML = '';
                            area.style.opacity = '1';
                            area.style.transform = 'translateY(0)';
                            this._choiceLocked = false;
                            if (!state.gameEnded) {
                                setTimeout(() => this.advanceStory(), 300);
                            }
                        }, 250);
                    } else {
                        this._choiceLocked = false;
                        if (!state.gameEnded) {
                            setTimeout(() => this.advanceStory(), 300);
                        }
                    }
                } else {
                    this._choiceLocked = false;
                    if (!state.gameEnded) {
                        setTimeout(() => this.advanceStory(), 300);
                    }
                }
            }, 600);
        },

        checkEndings() {
            const G = window.G;
            if (!G) return;
            const state = G.getState();
            if (state.gameEnded || state._endingTriggered) return;

            if (QS.Endings) {
                const ending = QS.Endings.checkAllEndings();
                if (ending) {
                    QS.Endings.triggerEnding(ending.id);
                    if (QS.Toast) QS.Toast.show(`${ending.icon} ${ending.title}`, 4000);
                    QS.Events.emit('ending:trigger', { ending });
                }
            }
        },

        openModal(type) {
            const modal = document.getElementById('splashModal');
            const title = document.getElementById('modalTitle');
            const sub = document.getElementById('modalSub');
            const textarea = document.getElementById('modalTextarea');
            const btn = document.getElementById('modalActionBtn');

            if (type === 'import') {
                title.textContent = '📝 原著导入';
                sub.textContent = '粘贴原著内容，AI 将自动提取角色';
                btn.textContent = '🔍 AI 解析';
                textarea.placeholder = '粘贴你的原著内容...';
            } else {
                title.textContent = '✏️ 自定义世界';
                sub.textContent = '输入世界描述，AI 将生成完整设定';
                btn.textContent = '✨ AI 生成';
                textarea.placeholder = '如：赛博朋克 + 古风宫廷...';
            }

            textarea.value = '';
            const status = document.getElementById('modalStatus');
            if (status) { status.textContent = '💡 等待输入...'; status.className = 'modal-status'; }
            modal.dataset.type = type;
            modal.classList.add('open');
            setTimeout(() => textarea.focus(), 100);
        },

        closeModal() {
            document.getElementById('splashModal').classList.remove('open');
        },

        async handleModalAction() {
            const modal = document.getElementById('splashModal');
            const type = modal.dataset.type || 'import';
            const textarea = document.getElementById('modalTextarea');
            const text = textarea.value.trim();
            const status = document.getElementById('modalStatus');

            if (!text) {
                if (status) { status.textContent = '⚠️ 请输入内容'; status.className = 'modal-status error'; }
                return;
            }

            if (!QS.AI || !QS.AI.isEnabled()) {
                if (status) { status.textContent = '⚠️ 请先配置 API 密钥'; status.className = 'modal-status error'; }
                return;
            }

            if (status) { status.textContent = '⏳ AI 处理中...'; status.className = 'modal-status info'; }

            try {
                const result = await QS.AI.generateWorld(text);
                const worldInput = document.getElementById('worldNameInput');
                if (result.world && worldInput) worldInput.value = result.world.name || text;
                const preview = document.getElementById('rolePreview');
                if (preview && result.male) {
                    preview.innerHTML = `🌍 已生成：男主「<span class="hl">${result.male.name}</span>」· 原女主「<span class="hl">${result.female?.name || '未知'}</span>」· ${result.supports?.length || 0}位男配`;
                    preview.className = 'role-preview pop';
                }
                this._parsedData = result;
                if (status) { status.textContent = '✅ 生成完成！已填充到启动界面'; status.className = 'modal-status success'; }

                setTimeout(() => {
                    this.closeModal();
                    if (QS.Toast) QS.Toast.success('✅ 已就绪，点击「穿书」开始');
                }, 1200);

            } catch (err) {
                if (status) { status.textContent = '❌ 处理失败：' + err.message; status.className = 'modal-status error'; }
            }
        },

        openAPIPanel() {
            const panel = document.getElementById('apiPanel');
            const config = QS.AI ? QS.AI.getConfig() : { key: '', endpoint: '', model: '' };
            const keyInput = document.getElementById('apiKeyInput');
            const endpointInput = document.getElementById('apiEndpointInput');
            const modelInput = document.getElementById('apiModelInput');
            if (keyInput) keyInput.value = config.key || '';
            if (endpointInput) endpointInput.value = config.endpoint || '';
            if (modelInput) modelInput.value = config.model || '';
            if (panel) panel.classList.add('open');
            this.updateAPIBadge();
        },

        closeAPIPanel() {
            document.getElementById('apiPanel').classList.remove('open');
        },

        saveAPIConfig() {
            const key = document.getElementById('apiKeyInput')?.value?.trim() || '';
            const endpoint = document.getElementById('apiEndpointInput')?.value?.trim() || '';
            const model = document.getElementById('apiModelInput')?.value?.trim() || '';

            if (QS.AI) {
                QS.AI.setConfig({ key, endpoint, model });
                const status = document.getElementById('apiStatus');
                if (status) {
                    if (key) {
                        status.textContent = '✅ 配置已保存，AI 已启用';
                        status.className = 'api-status success';
                    } else {
                        status.textContent = '⚠️ 未填写密钥，AI 功能不可用';
                        status.className = 'api-status info';
                    }
                }
                this.updateAPIBadge();
                if (QS.Toast) QS.Toast.success('💾 API 配置已保存');
            }
        },

        async testAPI() {
            const key = document.getElementById('apiKeyInput')?.value?.trim() || '';
            const endpoint = document.getElementById('apiEndpointInput')?.value?.trim() || '';
            const model = document.getElementById('apiModelInput')?.value?.trim() || '';
            const prompt = document.getElementById('apiTestPrompt')?.value?.trim() || '写一句关于雨夜的句子。';
            const status = document.getElementById('apiStatus');

            if (!key) {
                if (status) { status.textContent = '❌ 请填写 API 密钥'; status.className = 'api-status error'; }
                return;
            }

            if (QS.AI) {
                try {
                    QS.AI.setConfig({ key, endpoint, model });
                    const result = await QS.AI.testConnection(prompt);
                    if (status) {
                        status.textContent = '✅ 测试成功！' + result.substring(0, 80) + (result.length > 80 ? '...' : '');
                        status.className = 'api-status success';
                    }
                    if (QS.Toast) QS.Toast.success('✅ API 测试成功');
                } catch (err) {
                    if (status) {
                        status.textContent = '❌ 测试失败：' + err.message;
                        status.className = 'api-status error';
                    }
                    if (QS.Toast) QS.Toast.error('❌ API 测试失败');
                }
            }
        },

        updateAPIBadge() {
            const badge = document.getElementById('apiBadge');
            const config = QS.AI ? QS.AI.getConfig() : { enabled: false };
            if (badge) {
                if (config.enabled) {
                    badge.textContent = '✅ 已启用';
                    badge.style.color = '#88cc99';
                } else {
                    badge.textContent = '⚠️ 未配置';
                    badge.style.color = '#cc7777';
                }
            }
        }
    };

    QS.Interactions = system;
    window.Interactions = system;
})();

// ---- 启动初始化 ----
(function() {
    function initApp() {
        console.log('🌸 掠夺系统 启动中...');

        const G = window.G;
        if (G) {
            const state = G.getState();
            if (!state.player.inventory) state.player.inventory = {};
            if (!state.player.attrs) state.player.attrs = { 心计: 25, 话术: 25, 魅力: 20, 应变: 20, 体魄: 10 };
            if (!state.player.host) state.player.host = {
                identity: '穿书者',
                personality: '表面无害，内在精准',
                stance: '观察者',
                memory: '全知',
                goal: '拆散原著CP',
                rivalView: '无感',
                bottomLine: '不暴露真实意图'
            };
            if (!state.maleLeads) state.maleLeads = [];
            if (!state.rival) state.rival = {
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
            if (!state.storyLog) state.storyLog = [];
            if (!state.decisionLog) state.decisionLog = [];
            if (!state.pendingSegments) state.pendingSegments = [];
            if (!state.memory) state.memory = {
                recentScenes: [],
                keyEvents: [],
                recentDecisions: [],
                alteredScenes: [],
                sceneRewardHistory: []
            };
            if (!state._completedWorlds) state._completedWorlds = [];
        }

        if (QS.Interactions) QS.Interactions.init();

        QS._initialized = true;
        console.log('✅ 掠夺系统 启动完成！');
        console.log('📌 输入世界名，点击「穿书」开始你的掠夺之旅');
        console.log('📌 按 空格 翻页 | T 切换主题 | S 存档 | L 读档');
    }
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(initApp, 200);
    } else {
        document.addEventListener('DOMContentLoaded', initApp);
    }
})();

console.log('✅ ui.js 已加载');