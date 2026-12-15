(function(window) {
    function showIcon(url) {
        return url && (!/^https?:/i.test(url) || document.getElementById("wikiIcons").checked);
    }

    function progressCard(item, key, row, action, group, silk) {
        const card = document.createElement("article");
        card.className = `item progress-card ${item.done ? "done" : "missing"}`;
        if (key) card.dataset.key = key;
        if (row?.changed) card.classList.add("changed");
        const name = item.toolId && row ? row.name : item.name;
        const content = document.createElement(item.locationImage ? "button" : item.wiki ? "a" : "div");
        content.className = "progress-content";
        if (item.locationImage) {
            content.title = "查看地图位置";
            content.onclick = () => window.SaveRenderer.openLightbox(item.locationImage, name);
        } else if (item.wiki) {
            content.href = item.wiki;
            content.target = "_blank";
            content.rel = "noopener noreferrer";
            content.title = "点击查看 Wiki";
        }
        if (item.desc) {
            const tooltip = document.createElement("div");
            tooltip.className = "tooltip-text";
            tooltip.innerHTML = item.desc;
            content.append(tooltip);
        }
        const url = silk && window.Inventory.icon(key) || item.icon;
        if (showIcon(url)) {
            const img = document.createElement("img");
            img.alt = "";
            img.src = url;
            img.className = "item-icon";
            img.referrerPolicy = "no-referrer";
            img.onerror = () => img.remove();
            content.append(img);
        }
        const label = document.createElement("span");
        label.textContent = name;
        content.append(label);
        card.append(content);
        if (group) {
            const note = document.createElement("small");
            note.textContent = group.anyDone ? "同组已计入" : "同组任选一件";
            note.title = group.items.map(choice => window.InventoryEditor.lookup(window.Inventory.itemKey(choice))?.name || choice.name).join(" / ");
            card.append(note);
        }
        if (action) card.append(action);
        else {
            const status = document.createElement("small");
            status.className = "progress-state";
            status.textContent = item.done ? (row?.status === "owned" ? "✓ 已获得" : "✓ 已完成") : "未完成";
            card.append(status);
        }
        return card;
    }

    const SaveRenderer = {
        renderResult: function(save, gameConfig, fullJson, progress) {
            const root = document.getElementById("result");
            const category = document.getElementById("progressCategory");
            const seaOnly = document.getElementById("progressSea").checked;
            const scope = document.querySelector('#progressScope [aria-pressed="true"]').dataset.scope;
            const terms = document.getElementById("progressSearch").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
            const { missing, detailedSections } = progress || window.SaveCalculator.calculateCompletion(save, gameConfig, fullJson);
            const silk = gameConfig.id === "silksong";
            const sections = new Map();
            for (const section of detailedSections) {
                const existing = sections.get(section.category);
                if (existing) existing.items.push(...section.items);
                else sections.set(section.category, { ...section, items: [...section.items] });
            }
            const ordered = [...sections.values()].sort((left, right) => Number(!!right.unit) - Number(!!left.unit));
            const selected = category.value;
            category.replaceChildren(new Option("全部分类", ""));
            for (const section of ordered) {
                if (!seaOnly || section.category.startsWith("悲恸之海")) category.add(new Option(section.category, section.category));
            }
            category.value = selected;
            if (category.selectedIndex < 0) category.selectedIndex = 0;
            const filter = JSON.stringify([category.value, scope, seaOnly, terms]);
            const expanded = new Map([...root.children].map(block => [block.dataset.category, block.open]));
            const sameFilter = root.dataset.filter === filter;
            root.dataset.filter = filter;
            const output = document.createDocumentFragment();
            let shown = 0;
            let available = 0;
            for (const section of ordered) {
                const title = section.category;
                const sea = title.startsWith("悲恸之海");
                if ((seaOnly && !sea) || (category.value && category.value !== title)) continue;
                const grid = document.createElement("div");
                grid.className = "section-items";
                let completed = 0;
                for (const entry of section.items) {
                    const group = entry.type === "group" ? entry : null;
                    const counted = entry.unit ?? section.unit;
                    const done = group ? group.anyDone : entry.done;
                    if (done) completed++;
                    if (scope === "missing" && (done || !counted)) continue;
                    for (const item of group?.items || [entry]) {
                        const key = item.upgrade?.key || window.Inventory.itemKey(item);
                        const row = window.InventoryEditor.lookup(key);
                        const keywords = item.toolId === "Linecaster" ? "钓鱼 鱼竿" : "";
                        const haystack = `${title} ${item.name} ${key || ""} ${row?.name || ""} ${row?.category || ""} ${sea ? "dlc" : ""} ${keywords}`.toLowerCase();
                        if (!terms.every(term => haystack.includes(term))) continue;
                        const action = window.InventoryEditor.progressButton(item, title);
                        if (action) available++;
                        if (scope === "available" && !action) continue;
                        grid.append(progressCard(item, key, row, action, group, silk));
                        shown++;
                    }
                }
                if (!grid.childElementCount) continue;
                const block = document.createElement("details");
                block.dataset.category = title;
                block.open = sameFilter && expanded.has(title) ? expanded.get(title) :
                    !!(terms.length || category.value || scope !== "all" || !section.collapsed);
                const summary = document.createElement("summary");
                const total = document.createElement("span");
                total.textContent = `${completed} / ${section.items.length}`;
                if (completed === section.items.length) total.className = "complete";
                const subtitle = document.createElement("small");
                subtitle.textContent = section.unit ? `每项 ${section.unit}%` : "不计百分比";
                summary.append(title, total, subtitle);
                block.append(summary, grid);
                output.append(block);
            }
            document.querySelector('#progressScope [data-scope="missing"]').textContent = `计分缺失 ${missing.length}`;
            document.getElementById("progressCount").textContent = `显示 ${shown} 件 · 可操作 ${available} 件`;
            if (!shown) {
                const empty = document.createElement("div");
                empty.className = "inventory-empty";
                empty.textContent = scope === "missing" && !missing.length ? "全部计分项已完成。" : "没有匹配的项目。请调整分类或筛选条件。";
                output.append(empty);
            }
            root.replaceChildren(output);
        },
        renderJournal: function(save, gameConfig) {
            const content = document.getElementById("journalContent");
            content.innerHTML = "";
            const gameId = gameConfig.id === 'silksong' ? 'silksong' : 'hollow';
            const baseMap = window.JOURNAL_MAPS?.[gameId]?.entries || [];
            const sea = gameId === "silksong" && window.SilksongItems.hasSea(save);
            const map = sea ? [...gameConfig.seaJournal, ...baseMap] : baseMap;
            let total = 0;
            let unlocked = 0;
            let seaUnlocked = 0;
            
            // Use map entries
            if (map.length > 0) {
                total = map.length;
                const list = document.createElement("div");
                list.className = "section-items";
                
                // Pre-fetch Silksong journal list if needed
                let ssJournalList = [];
                if (gameId === 'silksong') {
                    // Support both locations (root or nested in playerData)
                    ssJournalList = save?.playerData?.EnemyJournalKillData?.list || save?.EnemyJournalKillData?.list || [];
                }

                map.forEach(entry => {
                    let status = "missing";
                    let badgeText = "";
                    let entryName = entry.name;

                    if (gameId === 'silksong') {
                        // === Silksong Logic ===
                        const key = entry.key;
                        const matchedItem = ssJournalList.find(item => item.Name === key);
                        
                        const currentKills = matchedItem?.Record?.Kills || 0;
                        const recorded = currentKills > 0 || key === "MossBone Crawler";
                        const required = sea && key === "Lace" ? 2 : entry.killsRequired;

                        if (entry.sea) {
                            entryName = `${entry.name} · DLC`;
                            if (recorded) seaUnlocked++;
                        }
                        if (recorded) {
                            if (currentKills >= required) {
                                status = "done";
                                badgeText = "已完成";
                            } else {
                                status = "partial";
                                badgeText = `${currentKills}/${required}`;
                            }
                        } else {
                            status = "missing";
                            // badgeText = "未遇见";
                        }
                    } else {
                        // === Hollow Knight Logic ===
                        const killedKey = entry.killedKey;
                        const killsKey = entry.killsKey;
                        
                        entryName = entry.name || (killsKey || killedKey || "Unknown");
                        
                        const isUnlocked = killedKey ? !!save[killedKey] : false;
                        const currentKills = killsKey ? parseInt(save[killsKey] || 0) : 0;
    
                        if (isUnlocked) {
                            if (killsKey) {
                                if (currentKills <= 0) {
                                    status = "done";
                                    badgeText = "已完成";
                                } else {
                                    status = "partial";
                                    badgeText = "未完成";
                                }
                            } else {
                                status = "done";
                                badgeText = "已完成";
                            }
                        } else {
                            // Locked state
                            status = "missing";
                            // badgeText = "未解锁"; // Optional: Uncomment to show badge on locked items
                        }
                    }
                    
                    if (status !== "missing") unlocked++;
                    
                    const el = document.createElement(entry.wiki ? "a" : "div");
                    el.className = `item ${status}`;
                    
                    // Add Status Badge
                    if (badgeText) {
                        const badge = document.createElement("div");
                        badge.className = "status-badge";
                        badge.textContent = badgeText;
                        el.appendChild(badge);
                    }
                    
                    if (entry.wiki) {
                        el.href = entry.wiki;
                        el.target = "_blank";
                        el.rel = "noopener noreferrer";
                        el.title = "点击查看 Wiki";
                    }

                    const icon = gameId === "silksong" ? window.Inventory.journalIcon(entry.key) : entry.icon;
                    if (showIcon(icon)) {
                        const iconWrapper = document.createElement("div");
                        iconWrapper.className = "icon-wrapper";
                        const img = document.createElement("img");
                        img.loading = "lazy";
                        img.src = icon;
                        img.className = "item-icon";
                        img.referrerPolicy = "no-referrer";
                        img.onerror = () => { iconWrapper.style.display = 'none'; };
                        iconWrapper.appendChild(img);
                        el.appendChild(iconWrapper);
                    }

                    const span = document.createElement("span");
                    span.textContent = entryName;
                    el.appendChild(span);
                    list.appendChild(el);
                });
                const stat = document.createElement("h2");
                stat.className = "completion-stat";
                stat.textContent = `猎人日志 ${unlocked}/${total}`;
                if (sea) stat.textContent += ` · 悲恸之海 ${seaUnlocked}/${gameConfig.seaJournal.length}`;
                content.appendChild(stat);
                content.appendChild(list);
            } else {
                // If map is empty, show message
                const stat = document.createElement("h2");
                stat.className = "completion-stat";
                stat.textContent = `猎人日志`;
                const summary = document.createElement("div");
                summary.className = "missing-content";
                summary.textContent = "暂无猎人日志映射数据，请在 js/journal/hollowJournalMap.js 或 silksongJournalMap.js 中添加条目。";
                content.appendChild(stat);
                content.appendChild(summary);
            }
        },
        renderRescue: function(save, gameConfig, fullJson) {
            const content = document.getElementById("rescueContent");
            content.innerHTML = "";
            const gameId = gameConfig.id === "silksong" ? "silksong" : "hollow";
            const map = (window.RESCUE_MAPS && window.RESCUE_MAPS[gameId] && Array.isArray(window.RESCUE_MAPS[gameId].entries)) ? window.RESCUE_MAPS[gameId].entries : [];
            if (map.length === 0) {
                const stat = document.createElement("h2");
                stat.className = "completion-stat";
                stat.textContent = gameId === "hollow" ? "幼虫收集" : "跳蚤收集";
                const summary = document.createElement("div");
                summary.className = "missing-content";
                summary.textContent = gameId === "hollow"
                    ? "暂无幼虫映射数据，请在 js/rescue/hollowRescueMap.js 中添加条目。"
                    : "暂无跳蚤映射数据，请在 js/rescue/silksongRescueMap.js 中添加条目。";
                content.appendChild(stat);
                content.appendChild(summary);
                return;
            }
            const list = document.createElement("div");
            list.className = "section-items";
            let total = map.length;
            let rescued = 0;
            if (gameId === "hollow") {
                const rescuedScenes = Array.isArray(save.scenesGrubRescued) ? save.scenesGrubRescued : [];
                map.forEach(entry => {
                    const scene = entry.scene;
                    const isRescued = scene ? rescuedScenes.indexOf(scene) >= 0 : false;
                    if (isRescued) {
                        rescued++;
                    }
                    const el = document.createElement("div");
                    el.className = "item " + (isRescued ? "done" : "missing");

                    if (entry.desc) {
                        const tooltip = document.createElement("div");
                        tooltip.className = "tooltip-text";
                        tooltip.innerHTML = entry.desc;
                        el.appendChild(tooltip);
                    }

                    if (entry.locationImage) {
                        el.style.cursor = "pointer";
                        const currentTitle = el.title || "";
                        el.title = currentTitle ? currentTitle + " (点击打开地图位置图片)" : "点击打开地图位置图片";
                        el.addEventListener("click", function(e) {
                            e.preventDefault();
                            e.stopPropagation();
                            window.SaveRenderer.openLightbox(entry.locationImage, entry.name || scene || "");
                        });
                    }

                    if (showIcon(entry.icon)) {
                        const iconWrapper = document.createElement("div");
                        iconWrapper.className = "icon-wrapper";
                        const img = document.createElement("img");
                        img.src = entry.icon;
                        img.className = "item-icon";
                        img.referrerPolicy = "no-referrer";
                        img.onerror = function() {
                            iconWrapper.style.display = "none";
                        };
                        iconWrapper.appendChild(img);
                        el.appendChild(iconWrapper);
                    }

                    const span = document.createElement("span");
                    span.textContent = entry.name || scene || "";
                    el.appendChild(span);
                    list.appendChild(el);
                });
            } else {
                const seenKeys = {};
                map.forEach(entry => {
                    const key = entry.key;
                    if (key) {
                        seenKeys[key] = true;
                    }
                    let isRescued = false;
                    if (key) {
                        if ((key === "tamedGiantFlea" || key === "CaravanLechSaved" || key === "MetTroupeHunterWild") && fullJson && fullJson.playerData) {
                            isRescued = !!fullJson.playerData[key];
                        } else {
                            isRescued = !!save[key];
                        }
                    }
                    if (isRescued) {
                        rescued++;
                    }
                    const el = document.createElement("div");
                    el.className = "item " + (isRescued ? "done" : "missing");

                    if (entry.desc) {
                        const tooltip = document.createElement("div");
                        tooltip.className = "tooltip-text";
                        tooltip.innerHTML = entry.desc;
                        el.appendChild(tooltip);
                    }

                    if (entry.locationImage) {
                        el.style.cursor = "pointer";
                        const currentTitle = el.title || "";
                        el.title = currentTitle ? currentTitle + " (点击打开地图位置图片)" : "点击打开地图位置图片";
                        el.addEventListener("click", function(e) {
                            e.preventDefault();
                            e.stopPropagation();
                            window.SaveRenderer.openLightbox(entry.locationImage, entry.name || key || "");
                        });
                    }

                    if (showIcon(entry.icon)) {
                        const iconWrapper = document.createElement("div");
                        iconWrapper.className = "icon-wrapper";
                        const img = document.createElement("img");
                        img.src = entry.icon;
                        img.className = "item-icon";
                        img.referrerPolicy = "no-referrer";
                        img.onerror = function() {
                            iconWrapper.style.display = "none";
                        };
                        iconWrapper.appendChild(img);
                        el.appendChild(iconWrapper);
                    }

                    const span = document.createElement("span");
                    span.textContent = entry.name || key || "";
                    el.appendChild(span);
                    list.appendChild(el);
                });
                Object.keys(save || {}).forEach(function(k) {
                    if (k.indexOf("SavedFlea_") === 0 && save[k] && !seenKeys[k]) {
                        seenKeys[k] = true;
                        rescued++;
                        total++;
                        const el = document.createElement("div");
                        el.className = "item done";
                        const span = document.createElement("span");
                        span.textContent = k;
                        el.appendChild(span);
                        list.appendChild(el);
                    }
                });
            }
            const stat = document.createElement("h2");
            stat.className = "completion-stat";
            stat.textContent = (gameId === "hollow" ? "幼虫收集 " : "跳蚤收集 ") + rescued + "/" + total;
            content.appendChild(stat);
            content.appendChild(list);
        },

        renderMemoryLockets: function(save, gameConfig, fullJson) {
            const content = document.getElementById("memoryLocketContent");
            content.innerHTML = "";
            const baseMap = window.MEMORY_LOCKET_MAPS?.silksong?.entries || [];
            const map = window.SilksongItems.hasSea(save) ? [...gameConfig.seaLockets, ...baseMap] : baseMap;
            
            if (map.length === 0) {
                const stat = document.createElement("h2");
                stat.className = "completion-stat";
                stat.textContent = "忆境纪念盒";
                const summary = document.createElement("div");
                summary.className = "missing-content";
                summary.textContent = "暂无忆境纪念盒映射数据。";
                content.appendChild(stat);
                content.appendChild(summary);
                return;
            }

            const list = document.createElement("div");
            list.className = "section-items";
            let total = map.length;
            let collected = 0;

            const checkSceneData = (checkConfig) => {
                if (!fullJson || !fullJson.sceneData || !checkConfig) return false;
                const persistentBools = fullJson.sceneData.persistentBools || fullJson.sceneData.persistentBoolItems;
                const boolList = (persistentBools && persistentBools.serializedList) ? persistentBools.serializedList : persistentBools;
                if (!Array.isArray(boolList)) return false;
                
                const item = boolList.find(i => (i.sceneName || i.SceneName) === checkConfig.scene && (i.id || i.ID) === checkConfig.id);
                if (!item) return false;
                return item.activated !== undefined ? item.activated : (item.value !== undefined ? item.value : item.Value);
            };

            map.forEach(entry => {
                let isCollected = false;
                if (entry.type === 'Pickup') {
                    isCollected = !!checkSceneData({ scene: entry.key, id: (entry.pickupId || "Collectable Item Pickup") });
                } else if (entry.type === 'Shop') {
                    const keys = entry.key.split('/');
                    isCollected = keys.some(k => !!save[k]);
                } else if (entry.type === 'Quest') {
                    if (save.QuestCompletionData && save.QuestCompletionData.savedData) {
                        const quest = save.QuestCompletionData.savedData.find(q => q.Name === entry.key);
                        isCollected = quest && quest.Data && quest.Data.IsCompleted;
                    }
                }

                if (isCollected) collected++;

                const el = document.createElement("div");
                el.className = "item " + (isCollected ? "done" : "missing");

                const desc = entry.desc || (entry.type === 'Pickup' ? `在地图 ${entry.key} 捡到` : (entry.type === 'Shop' ? '从商店购买' : '完成任务获得'));
                const tooltip = document.createElement("div");
                tooltip.className = "tooltip-text";
                tooltip.innerHTML = desc;
                el.appendChild(tooltip);

                if (entry.locationImage) {
                    el.style.cursor = "pointer";
                    el.title = "点击打开地图位置图片";
                    el.addEventListener("click", function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        window.SaveRenderer.openLightbox(entry.locationImage, entry.pos || "");
                    });
                }

                const locket = window.Inventory.icon("Collectables/Crest Socket Unlocker");
                if (showIcon(locket)) {
                    const iconWrapper = document.createElement("div");
                    iconWrapper.className = "icon-wrapper";
                    const img = document.createElement("img");
                    img.src = locket;
                    img.className = "item-icon";
                    img.referrerPolicy = "no-referrer";
                    img.onerror = function() { iconWrapper.style.display = "none"; };
                    iconWrapper.appendChild(img);
                    el.appendChild(iconWrapper);
                }

                const span = document.createElement("span");
                span.textContent = entry.pos || "";
                el.appendChild(span);
                list.appendChild(el);
            });

            const stat = document.createElement("h2");
            stat.className = "completion-stat";
            stat.textContent = `忆境纪念盒 ${collected}/${total}`;
            content.appendChild(stat);
            content.appendChild(list);
        },

        // === Lightbox Functionality ===
        _lightboxState: {
            isDragging: false,
            scale: 1,
            panning: false,
            pointX: 0,
            pointY: 0,
            startX: 0,
            startY: 0
        },

        openLightbox: function(url, title) {
            let overlay = document.getElementById('global-lightbox');
            if (!overlay) {
                // Create Lightbox
                overlay = document.createElement('div');
                overlay.id = 'global-lightbox';
                overlay.className = 'lightbox-overlay';
                
                const wrapper = document.createElement('div');
                wrapper.className = 'lightbox-content-wrapper';
                
                const closeBtn = document.createElement('div');
                closeBtn.className = 'lightbox-close';
                closeBtn.innerHTML = '×';
                closeBtn.title = '关闭 (Close)';
                closeBtn.onclick = () => {
                    overlay.classList.remove('active');
                    setTimeout(() => overlay.style.display = 'none', 300);
                };
                
                const img = document.createElement('img');
                img.className = 'lightbox-content';
                img.id = 'lightbox-img';
                img.referrerPolicy = "no-referrer"; // Avoid hotlink protection
                img.onerror = () => {
                    console.error('Lightbox image failed to load');
                    // Optional: show placeholder or error message
                };
                
                const titleEl = document.createElement('div');
                titleEl.className = 'lightbox-title';
                
                wrapper.appendChild(img);
                // Move close button inside wrapper but absolute positioned relative to it?
                // Or better, keep it outside or ensure z-index is high.
                // Let's keep it in wrapper for transform consistency or move out?
                // If we move it out, it stays fixed while image zooms. This is usually better.
                // Let's append to overlay instead of wrapper for the close button to be static relative to screen.
                overlay.appendChild(closeBtn);
                
                wrapper.appendChild(titleEl);
                overlay.appendChild(wrapper);
                document.body.appendChild(overlay);
                
                // --- Zoom & Pan Logic ---
                const state = this._lightboxState;

                const setTransform = () => {
                    wrapper.style.transform = `translate(${state.pointX}px, ${state.pointY}px) scale(${state.scale})`;
                };

                // Zoom (Wheel)
                overlay.addEventListener('wheel', (e) => {
                    e.preventDefault();
                    const xs = (e.clientX - state.pointX) / state.scale;
                    const ys = (e.clientY - state.pointY) / state.scale;
                    
                    const delta = -Math.sign(e.deltaY);
                    const step = 0.1;
                    
                    let newScale = state.scale + (delta * step);
                    if (newScale < 0.5) newScale = 0.5; // Min zoom
                    if (newScale > 5) newScale = 5;     // Max zoom

                    state.pointX = e.clientX - xs * newScale;
                    state.pointY = e.clientY - ys * newScale;
                    state.scale = newScale;

                    setTransform();
                });

                // Pan (Drag)
                const onMouseDown = (e) => {
                    // Only drag if target is image or wrapper
                    if (e.target !== img && e.target !== wrapper && e.target !== overlay) return;
                    
                    e.preventDefault();
                    state.startX = e.clientX - state.pointX;
                    state.startY = e.clientY - state.pointY;
                    state.panning = true;
                    state.hasMoved = false; // Reset drag flag
                    wrapper.style.cursor = 'grabbing';
                    img.style.cursor = 'grabbing';
                };

                const onMouseMove = (e) => {
                    if (!state.panning) return;
                    e.preventDefault();
                    
                    // Only mark as moved if there's actual movement distance > threshold
                    // But here we update continuously, so just checking movement is enough.
                    state.hasMoved = true;
                    
                    state.pointX = e.clientX - state.startX;
                    state.pointY = e.clientY - state.startY;
                    setTransform();
                };

                const onMouseUp = () => {
                    state.panning = false;
                    wrapper.style.cursor = 'grab';
                    img.style.cursor = 'grab';
                };

                overlay.addEventListener('mousedown', onMouseDown);
                overlay.addEventListener('mousemove', onMouseMove);
                overlay.addEventListener('mouseup', onMouseUp);
                overlay.addEventListener('mouseleave', onMouseUp);

                // Close on background click (if not dragging)
                overlay.addEventListener('click', (e) => {
                    // Prevent closing if we just dragged
                    if (state.hasMoved) return;

                    if (e.target === overlay) {
                        closeBtn.click();
                    }
                });
            }
            
            // Reset State
            const state = this._lightboxState;
            state.scale = 1;
            state.pointX = 0;
            state.pointY = 0;
            state.panning = false;
            state.hasMoved = false;
            
            const wrapper = overlay.querySelector('.lightbox-content-wrapper');
            wrapper.style.transform = `translate(0px, 0px) scale(1)`;
            wrapper.style.cursor = 'grab';

            const img = overlay.querySelector('#lightbox-img');
            img.src = url;
            
            const titleEl = overlay.querySelector('.lightbox-title');
            titleEl.textContent = title || '';
            
            const closeBtn = overlay.querySelector('.lightbox-close');
            
            // Re-bind ESC and Close logic for every open session
            const escHandler = (e) => {
                if (e.key === "Escape") {
                    closeBtn.click();
                }
            };
            document.addEventListener('keydown', escHandler);

            closeBtn.onclick = () => {
                document.removeEventListener('keydown', escHandler);
                overlay.classList.remove('active');
                setTimeout(() => overlay.style.display = 'none', 300);
            };

            overlay.style.display = 'flex';
            // Trigger reflow
            overlay.offsetHeight; 
            overlay.classList.add('active');
        },

        renderModifier: function(save, gameConfig, edit) {
            const modifierList = document.getElementById("modifierList");
            
            // Clear list
            modifierList.innerHTML = "";

            // Check if modifiable items exist
            if (!gameConfig.modifiableItems || gameConfig.modifiableItems.length === 0) {
                return;
            }

            gameConfig.modifiableItems.forEach(item => {
                const container = document.createElement("div");
                container.className = "modifier-item";

                // Tooltip
                if (item.desc) {
                    const tooltip = document.createElement("div");
                    tooltip.className = "tooltip-text";
                    tooltip.innerHTML = item.desc; // Allow HTML in description
                    container.appendChild(tooltip);
                }

                const label = document.createElement("label");
                label.textContent = item.name;
                container.appendChild(label);

                let input;
                const currentValue = item.getValue(save);

                if (item.type === 'boolean') {
                    input = document.createElement("select");

                    // If preventManualTrue is set and current value is false, disable input or restrict options
                    if (item.preventManualTrue && !currentValue) {
                        input.disabled = true;
                        input.title = "此项不可手动标记为完成，仅支持从完成状态回退";
                    }
                    
                    const optTrue = document.createElement("option");
                    optTrue.value = "true";
                    optTrue.textContent = item.trueText || "已获得 / 是";
                    optTrue.selected = !!currentValue;

                    const optFalse = document.createElement("option");
                    optFalse.value = "false";
                    optFalse.textContent = item.falseText || "未获得 / 否";
                    optFalse.selected = !currentValue;

                    input.appendChild(optTrue);
                    input.appendChild(optFalse);

                    input.onchange = () => edit(copy => item.setValue(copy, input.value === "true"));

                } else if (item.type === 'number') {
                    input = document.createElement("input");
                    input.type = "number";
                    input.min = "0";
                    input.max = "2147483647";
                    input.required = true;
                    input.value = currentValue;
                    
                    input.onchange = () => {
                        if (!input.reportValidity()) return;
                        edit(copy => item.setValue(copy, input.valueAsNumber));
                    };
                } else if (item.type === 'select') {
                    input = document.createElement("select");

                    (item.options || []).forEach(option => {
                        const opt = document.createElement("option");
                        opt.value = String(option.value);
                        opt.textContent = option.label;
                        opt.selected = String(currentValue) === String(option.value);
                        input.appendChild(opt);
                    });

                    input.onchange = () => edit(copy => item.setValue(copy, input.value));
                }

                if (input) {
                    container.appendChild(input);
                    modifierList.appendChild(container);
                }
            });
        },

        renderSceneData: function(sceneData) {
            const container = document.getElementById("sceneDataList");
            container.innerHTML = ""; // Clear

            if (!sceneData) return;

            // Create a main Details element
            const mainDetails = document.createElement("details");
            // mainDetails.open = false; // Closed by default
            
            const summary = document.createElement("summary");
            summary.textContent = "场景数据 (Scene Data)";
            mainDetails.appendChild(summary);

            const content = document.createElement("div");
            content.style.padding = "20px";
            content.style.color = "var(--text-main)";

            // Helper to render a list of items grouped by SceneName
            const renderGroupedItems = (title, items, valueKey, sceneKey, idKey) => {
                if (!items || items.length === 0) return;

                const sectionDetails = document.createElement("details");
                sectionDetails.style.marginBottom = "10px";
                const secSummary = document.createElement("summary");
                secSummary.textContent = `${title} (${items.length})`;
                secSummary.style.fontSize = "1.1rem";
                secSummary.style.color = "var(--text-muted)";
                sectionDetails.appendChild(secSummary);

                const table = document.createElement("table");
                table.style.width = "100%";
                table.style.borderCollapse = "collapse";
                table.style.marginTop = "10px";
                table.style.fontSize = "0.9rem";

                // Group by sceneName
                const grouped = {};
                items.forEach(item => {
                    // Try to resolve scene name from configured key, fallback to common keys
                    const scene = item[sceneKey] || item.SceneName || item.sceneName || "Global";
                    if (!grouped[scene]) grouped[scene] = [];
                    grouped[scene].push(item);
                });

                // Sort scenes alphabetically
                Object.keys(grouped).sort().forEach(scene => {
                    // Scene Header Row
                    const sceneRow = document.createElement("tr");
                    sceneRow.style.background = "rgba(255,255,255,0.1)";
                    const sceneCell = document.createElement("td");
                    sceneCell.colSpan = 2;
                    sceneCell.textContent = scene;
                    sceneCell.style.padding = "8px";
                    sceneCell.style.fontWeight = "bold";
                    sceneRow.appendChild(sceneCell);
                    table.appendChild(sceneRow);

                    // Items
                    grouped[scene].forEach(item => {
                        const tr = document.createElement("tr");
                        tr.style.borderBottom = "1px solid rgba(255,255,255,0.05)";
                        
                        const tdName = document.createElement("td");
                        // Resolve ID/Name
                        tdName.textContent = item[idKey] || item.id || item.ID || item.name || item.Name || "Unknown";
                        tdName.style.padding = "6px 8px 6px 20px"; // Indent

                        const tdValue = document.createElement("td");
                        // Try to find the value based on typical keys if valueKey is not found
                        let val = item[valueKey];
                        if (val === undefined && valueKey === "value") val = item.value; // Explicit check
                        if (val === undefined) {
                            // Fallback for unknown structure
                             val = JSON.stringify(item);
                        }
                        
                        tdValue.textContent = val;
                        tdValue.style.padding = "6px";
                        tdValue.style.textAlign = "right";
                        tdValue.style.fontFamily = "monospace";

                        tr.appendChild(tdName);
                        tr.appendChild(tdValue);
                        table.appendChild(tr);
                    });
                });

                sectionDetails.appendChild(table);
                content.appendChild(sectionDetails);
            };

            // 使用 SCENE_DATA_MAP 进行驱动解析
            const map = window.SCENE_DATA_MAP || {};
            const knownKeys = new Set(Object.keys(map));

            // Iterate through defined map keys
            Object.keys(map).forEach(key => {
                const config = map[key];
                let data = sceneData[key];

                if (!data) return;

                // Handle Unity serialization wrapper
                if (!Array.isArray(data) && data.serializedList) {
                    data = data.serializedList;
                }

                if (Array.isArray(data)) {
                    renderGroupedItems(config.label, data, config.valueKey, config.sceneKey, config.idKey);
                }
            });

            // Fallback: If no known lists, just dump keys
            const otherKeys = Object.keys(sceneData).filter(k => !knownKeys.has(k));

            if (otherKeys.length > 0) {
                 const otherDetails = document.createElement("details");
                 const otherSummary = document.createElement("summary");
                 otherSummary.textContent = "Other Data";
                 otherDetails.appendChild(otherSummary);
                 
                 const pre = document.createElement("pre");
                 pre.style.background = "rgba(0,0,0,0.3)";
                 pre.style.padding = "10px";
                 pre.style.overflowX = "auto";
                 
                 // Construct a clean object with just other keys
                 const otherObj = {};
                 otherKeys.forEach(k => otherObj[k] = sceneData[k]);
                 pre.textContent = JSON.stringify(otherObj, null, 2);
                 
                 otherDetails.appendChild(pre);
                 content.appendChild(otherDetails);
            }

            mainDetails.appendChild(content);
            container.appendChild(mainDetails);
        }
    };

    window.SaveRenderer = SaveRenderer;
})(window);
