(function(window) {
    const catalog = window.SilksongItems;
    const deposit = { IsDeposited: false, HasSeenInRelicBoard: false };
    const defaults = {
        Tools: { IsUnlocked: false, IsHidden: false, HasBeenSeen: true, HasBeenSelected: false, AmountLeft: 0 },
        Collectables: { Amount: 0, IsSeenMask: 0, AmountWhileHidden: 0 },
        ToolLiquids: { RefillsLeft: 0, SeenEmptyState: false, UsedExtra: false },
        ToolEquips: { IsUnlocked: false, Slots: [], DisplayNewIndicator: false },
        ExtraToolEquips: { IsUnlocked: false, EquippedTool: "" },
        Relics: { IsCollected: false, ...deposit },
        MateriumCollected: { IsCollected: false, HasSeenInRelicBoard: false },
        MementosDeposited: deposit,
        ReelbugsDeposited: deposit
    };
    const categories = {
        Tools: "其他工具", Collectables: "任务与特殊道具", ToolLiquids: "工具补给", ToolEquips: "纹章与槽位",
        ExtraToolEquips: "纹章与槽位", Relics: "遗物", MateriumCollected: "物质库", MementosDeposited: "忆痕陈列",
        ReelbugsDeposited: "水生虫陈列"
    };
    const fieldLabels = {
        IsUnlocked: "解锁", Amount: "数量", AmountLeft: "余量", IsHidden: "隐藏", HasBeenSeen: "已查看",
        HasBeenSelected: "已选过", IsSeenMask: "查看标记", AmountWhileHidden: "隐藏数量", RefillsLeft: "补充次数",
        SeenEmptyState: "看过耗尽提示", UsedExtra: "用过额外补给", DisplayNewIndicator: "新获得标记",
        IsCollected: "已收集", IsDeposited: "已陈列", HasSeenInRelicBoard: "已在展板查看"
    };
    const primary = new Set(["IsUnlocked", "Amount", "AmountLeft", "RefillsLeft", "IsCollected", "IsDeposited"]);
    const limits = { ToolPouchUpgrades: 4, ToolKitUpgrades: 4, nailUpgrades: 4, QuillState: 3, silkRegenMax: 3, LinecasterToolState: 2 };
    const fishingDefaults = { hasLavaLure: false, HasLocketLure: false, DeskPlacedReelbugList: false, LinecasterToolState: 0 };
    const displays = new Set(["Quill", "Dresses", "Tool Pouch&Kit Inv", "Farsight", "Materium", "Linecaster Lures", "Dock Demo Key"]);
    const icons = new Map();
    const alternatives = new Map();
    const toolCategories = new Map([
        ["Treasure Tracker", "黄色工具"], ["Dustpilo", "红色工具"], ["Deep Pearl", "蓝色工具"],
        ["Salt Satchel", "蓝色工具"], ["Linecaster", "红色工具"], ["Extractor", "红色工具"], ["Silk Snare", "红色工具"]
    ]);
    for (const section of window.GAMES.silksong.completionMap) {
        for (const item of section.items) {
            const ids = (item.items || [item]).map(choice => choice.toolId).filter(Boolean);
            for (const id of ids) {
                toolCategories.set(id, section.category);
                if (ids.length > 1) alternatives.set(id, ids.filter(other => other !== id));
            }
        }
    }

    function recordCategory(group, id) {
        if (group === "Tools") return toolCategories.get(id) || categories.Tools;
        if (group !== "Collectables") return categories[group];
        if (id.includes("Memento") || id.startsWith("R ")) return "背包遗物与忆痕";
        if (id.startsWith("Reelbug ")) return "水生虫背包";
        if (id.endsWith("Key")) return "钥匙";
        if (displays.has(id)) return "背包展示记录";
        if (/^Rosary_Set_|^(Shard Pouch|Great Shard|Silk Grub|Crest Socket Unlocker|Pale_Oil|Tool Metal|Pristine Core)$/.test(id)) return "货币与升级材料";
        if (Object.hasOwn(catalog.materium, id) || Object.hasOwn(catalog.seaMaterium, id)) return "素材与交付物";
        return categories.Collectables;
    }

    function scalarCategory(id, value) {
        if (/^HasSlabKey/.test(id)) return "钥匙";
        if (/Upgrades$/.test(id) || ["silkRegenMax", "upgradedSeafarerCrest", "QuillState"].includes(id)) return "升级与强化";
        if (typeof value === "boolean") return "角色能力";
        return "资源与数值";
    }

    function image(folder, id) {
        const slug = id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        return `assets/icons/${folder}/${slug}.webp`;
    }

    function registerIcons(group, folder, labels) {
        for (const id of Object.keys(labels)) {
            if (id !== "Cloakless") icons.set(`${group}/${id}`, image(folder, id));
        }
    }
    registerIcons("Tools", "tools", { ...catalog.tools, ...catalog.seaTools });
    registerIcons("ToolLiquids", "tools", catalog.refills);
    registerIcons("ToolEquips", "crests", catalog.crests);
    registerIcons("MateriumCollected", "minerals", { ...catalog.materium, ...catalog.seaMaterium });
    registerIcons("Collectables", "bag", { ...catalog.collectables, ...catalog.seaCollectables, ...catalog.reelbugs });
    registerIcons("ReelbugsDeposited", "bag", catalog.reelbugs);
    registerIcons("MementosDeposited", "bag", { ...catalog.collectables, ...catalog.seaCollectables });
    for (const id of [...catalog.relics, ...Object.keys(catalog.seaRelics)]) {
        const name = Object.keys(catalog.collectables).find(key => key.startsWith("R ") && id.startsWith(key.slice(2)));
        if (name) icons.set(`Relics/${id}`, image("bag", name));
    }
    for (const [key, source] of Object.entries({
        geo: "MateriumCollected/Rosary Small", ShellShards: "MateriumCollected/Shell Shard", silk: "MateriumCollected/Silk",
        hasQuill: "Collectables/Quill", QuillState: "Collectables/Quill", upgradedSeafarerCrest: "ToolEquips/Seafarer_v2",
        ToolPouchUpgrades: "Collectables/Tool Pouch&Kit Inv", ToolKitUpgrades: "Collectables/Tool Pouch&Kit Inv",
        LinecasterToolState: "Tools/Linecaster", hasLavaLure: "Collectables/Linecaster Lures", HasLocketLure: "Collectables/Linecaster Lures"
    })) icons.set(key, icons.get(source));

    function itemKey(item) {
        if (item.toolId) return `Tools/${item.toolId}`;
        if (item.crestId) return `ToolEquips/${item.crestId}`;
        return item.inventoryKey || item.key;
    }

    function inventoryEntries(save, game) {
        const silk = game.id === "silksong";
        const sea = silk && catalog.hasSea(save);
        const rows = [];
        const names = new Map();
        for (const section of game.completionMap) {
            for (const item of section.items || []) {
                if (item.key && item.name) names.set(item.key, item.name);
            }
        }
        const resources = silk ? catalog.resources : {
            geo: "吉欧", ore: "苍白矿石", simpleKeys: "简单钥匙", rancidEggs: "腐臭蛋", charmSlots: "护符槽",
            maskShards: "面具碎片", vesselFragments: "容器碎片", trinket1: "漫游者日记", trinket2: "圣巢印章",
            trinket3: "国王雕像", trinket4: "神秘蛋"
        };
        const seaFields = silk ? { ...catalog.seaResources, ...catalog.seaMaps } : {};
        const flags = new Set(silk ? Object.values(catalog.skills) : []);
        function scalar(id, name, category, dlc = false, index = null, fallback) {
            const value = index === null ? save[id] ?? fallback : save[id][index];
            if (typeof value !== "number" && typeof value !== "boolean") return;
            rows.push({ id, name, category, dlc, index, fallback, key: index === null ? id : `${id}[${index}]` });
        }
        for (const [id, name] of Object.entries(resources)) scalar(id, name, scalarCategory(id, save[id]));
        for (const [id, name] of Object.entries(seaFields)) {
            const fallback = sea ? fishingDefaults[id] : undefined;
            scalar(id, name, Object.hasOwn(catalog.seaMaps, id) ? "地图与标记" : scalarCategory(id, save[id] ?? fallback), true, null, fallback);
        }
        if (sea) {
            for (const id of ["CrawbellCurrency", "CrawbellCurrencyCaps"]) {
                if (!Array.isArray(save[id])) continue;
                save[id].forEach((value, index) => scalar(id, `鸦虫钟巢${id.endsWith("Caps") ? "上限" : "储备"} ${index + 1}`, "资源与数值", true, index));
            }
        }
        for (const id of Object.keys(save)) {
            if (Object.hasOwn(resources, id) || Object.hasOwn(seaFields, id) || flags.has(id) || id === "completionPercentage") continue;
            let category = "其他字段（高级）";
            if (/^gotCharm_/.test(id)) category = "护符";
            else if (/^([Hh]as.*Map$|map[A-Z]|hasPin|hasMarker)/.test(id)) category = "地图与标记";
            else if (!silk && names.has(id) && /^has[A-Z]/.test(id)) category = "角色能力";
            else if (!silk && ["fireballLevel", "screamLevel", "quakeLevel", "nailSmithUpgrades", "maxHealthBase", "MPReserveMax"].includes(id)) category = "升级与强化";
            scalar(id, names.get(id) || id, category);
        }
        if (!silk) return rows;

        const saved = new Map();
        function record(group, id, name, dlc = false) {
            const key = `${group}/${id}`;
            const category = recordCategory(group, id);
            saved.set(key, { group, id, key, name, dlc, category });
        }
        function records(group, labels, dlc = false) {
            if (dlc && !sea) return;
            for (const [id, name] of Object.entries(labels)) record(group, id, name, dlc);
        }
        records("Collectables", catalog.collectables);
        records("Collectables", catalog.seaCollectables, true);
        records("Tools", catalog.tools);
        records("Tools", catalog.seaTools, true);
        for (const [id, [name]] of Object.entries(catalog.crests)) {
            const dlc = id.startsWith("Seafarer");
            if (!dlc || sea) record("ToolEquips", id, name, dlc);
        }
        for (const id of Object.keys(catalog.refills)) record("ToolLiquids", id, catalog.tools[id]);
        for (const id of catalog.relics) {
            const type = Object.keys(catalog.collectables).find(key => key.startsWith("R ") && id.startsWith(key.slice(2)));
            record("Relics", id, catalog.collectables[type] || id);
        }
        records("Relics", catalog.seaRelics, true);
        records("MateriumCollected", catalog.materium);
        records("MateriumCollected", catalog.seaMaterium, true);
        for (const [id, name] of Object.entries(catalog.collectables)) {
            if (id.includes("Memento")) record("MementosDeposited", id, name);
        }
        if (sea) record("MementosDeposited", "Reelbug Memento", catalog.seaCollectables["Reelbug Memento"], true);
        records("Collectables", catalog.reelbugs, true);
        records("ReelbugsDeposited", catalog.reelbugs, true);
        for (const group of Object.keys(defaults)) {
            const list = save[group]?.savedData;
            if (!Array.isArray(list)) continue;
            for (const entry of list) {
                const id = entry?.Name;
                if (typeof id === "string" && !saved.has(`${group}/${id}`)) record(group, id, id);
            }
        }
        return [...saved.values(), ...rows];
    }

    function read(save, row) {
        if (!row.group) return row.index === null ? save[row.id] ?? row.fallback : save[row.id]?.[row.index];
        const list = save[row.group]?.savedData;
        return Array.isArray(list) ? list.find(entry => entry?.Name === row.id)?.Data : undefined;
    }

    function state(save, row) {
        const data = read(save, row);
        if (row.group === "Tools") {
            if (data?.IsHidden) return "hidden";
            const skill = Object.hasOwn(catalog.skills, row.id) && save[catalog.skills[row.id]];
            return data?.IsUnlocked || skill ? "owned" : "missing";
        }
        if (row.group === "Collectables" && !displays.has(row.id)) {
            if (data?.Amount > 0) return "owned";
            if (data?.AmountWhileHidden > 0) return "stored";
            return data && (data.IsSeenMask || data.Amount === 0) ? "empty" : "missing";
        }
        if (row.group === "ToolEquips" && !["Cursed", "Cloakless"].includes(row.id)) {
            return data?.IsUnlocked ? "owned" : "missing";
        }
        if (row.group === "Relics" || row.group === "MateriumCollected") return data?.IsCollected ? "owned" : "missing";
        if (!row.group && typeof data === "boolean" && (row.category === "护符" || row.category === "地图与标记" ||
            (row.category === "角色能力" && /^[Hh]as[A-Z]/.test(row.id)) || Object.hasOwn(catalog.resources, row.id))) {
            return data ? "owned" : "missing";
        }
        return "field";
    }

    function conflicts(save, row) {
        if (row.group !== "Tools") return [];
        return (alternatives.get(row.id) || []).filter(id => state(save, { group: "Tools", id }) === "owned").map(id => catalog.tools[id]);
    }

    function newRecord(row) {
        const data = { ...defaults[row.group] };
        if (row.group === "ToolEquips") {
            const slots = Object.hasOwn(catalog.crests, row.id) ? catalog.crests[row.id][1] : "";
            data.Slots = Array.from(slots, state => ({ EquippedTool: "", IsUnlocked: state === "1" }));
        }
        return data;
    }

    function fishCount(save) {
        const items = save.Collectables?.savedData;
        if (!Array.isArray(items)) return 0;
        return items.reduce((total, item) => {
            const amount = item?.Data?.Amount;
            return Object.hasOwn(catalog.reelbugs, item?.Name) && Number.isInteger(amount) && amount > 0 ? total + amount : total;
        }, 0);
    }

    function fields(save, row) {
        const value = read(save, row);
        if (!row.group) {
            const advanced = row.category === "其他字段（高级）";
            return [{ key: row.id, label: typeof value === "boolean" ? "开启" : "数值", value,
                min: advanced || value < 0 ? -2147483648 : 0, max: Object.hasOwn(limits, row.id) ? limits[row.id] : undefined,
                decimal: !Number.isInteger(value) && typeof value === "number" }];
        }
        const data = { ...newRecord(row), ...value };
        if (row.group === "Tools" && Object.hasOwn(catalog.skills, row.id) && save[catalog.skills[row.id]]) data.IsUnlocked = true;
        const controls = [];
        for (const [key, current] of Object.entries(data)) {
            if (typeof current !== "boolean" && !Number.isInteger(current)) continue;
            const fish = row.group === "Collectables" && key === "Amount" && Object.hasOwn(catalog.reelbugs, row.id);
            controls.push({ key, label: Object.hasOwn(fieldLabels, key) ? fieldLabels[key] : key,
                value: current, extra: !primary.has(key), min: !fish && current < 0 ? -2147483648 : 0,
                max: fish ? Math.max(0, current) + Math.max(0, catalog.fishCapacity - fishCount(save)) : undefined });
        }
        if (Array.isArray(data.Slots)) {
            data.Slots.forEach((slot, index) => {
                if (typeof slot?.IsUnlocked !== "boolean") return;
                controls.push({ key: `Slots.${index}`, label: `槽 ${index + 1}`, value: slot.IsUnlocked, extra: true, slot: index });
            });
        }
        return controls;
    }

    function ensureData(save, row) {
        const collection = save[row.group];
        if (collection != null && (typeof collection !== "object" || Array.isArray(collection) ||
            (collection.savedData != null && !Array.isArray(collection.savedData)))) throw new Error(`${row.group} 结构异常，未写入。`);
        save[row.group] ??= {};
        const list = save[row.group].savedData ??= [];
        let entry = list.find(item => item?.Name === row.id);
        if (!entry) {
            entry = { Name: row.id, Data: newRecord(row) };
            list.push(entry);
        }
        if (entry.Data == null) entry.Data = newRecord(row);
        if (typeof entry.Data !== "object" || Array.isArray(entry.Data)) throw new Error("道具记录结构异常，未写入。");
        return entry.Data;
    }

    function change(save, row, fieldKey, next) {
        const field = fields(save, row).find(control => control.key === fieldKey);
        if (!field || typeof next !== typeof field.value) throw new Error("字段类型不匹配。");
        if (typeof next === "number" && (!Number.isFinite(next) || (!field.decimal && !Number.isInteger(next)) ||
            next < field.min || next > (field.max ?? 2147483647))) throw new Error("数值超出范围或不是整数。");
        if (next === field.value) return;
        if (!row.group && row.id === "upgradedSeafarerCrest") {
            change(save, { group: "ToolEquips", id: "Seafarer_v2" }, "IsUnlocked", next);
            save.upgradedSeafarerCrest = next;
            return;
        }
        if (!row.group) {
            if (row.id === "LinecasterToolState" && next !== 0) {
                const lure = catalog.lureKeys[next];
                if (!save[lure]) throw new Error(`请先解锁${catalog.seaResources[lure]}。`);
                if (state(save, { group: "Tools", id: "Linecaster" }) !== "owned") throw new Error("请先获取投线器。");
            }
            if (next === false && catalog.lureKeys[save.LinecasterToolState] === row.id) save.LinecasterToolState = 0;
            if (row.index === null) save[row.id] = next;
            else save[row.id][row.index] = next;
            return;
        }
        if (row.group === "ToolEquips" && fieldKey === "IsUnlocked" && !next &&
            (save.CurrentCrestID === row.id || (row.id === "Seafarer" && save.upgradedSeafarerCrest))) {
            throw new Error("请先在游戏中换下当前纹章，或先取消远航者升级。");
        }
        const existing = read(save, row);
        const data = ensureData(save, row);
        if (field.slot !== undefined) {
            data.Slots ??= newRecord(row).Slots;
            data.Slots[field.slot].IsUnlocked = next;
            return;
        }
        data[fieldKey] = next;
        if (row.group === "Tools" && fieldKey === "IsUnlocked") {
            if (next && data.IsHidden) data.IsHidden = false;
            if (Object.hasOwn(catalog.skills, row.id)) save[catalog.skills[row.id]] = next;
            if (next) {
                data.AmountLeft = Math.max(data.AmountLeft ?? 0, catalog.startingAmount(save, row.id));
                if (Object.hasOwn(catalog.refills, row.id)) {
                    const liquid = { group: "ToolLiquids", id: row.id };
                    if (!read(save, liquid)) ensureData(save, liquid).RefillsLeft = catalog.refills[row.id];
                }
            }
        }
        if (row.group === "ToolEquips" && row.id === "Seafarer_v2" && fieldKey === "IsUnlocked") {
            if (next) {
                const base = ensureData(save, { group: "ToolEquips", id: "Seafarer" });
                base.IsUnlocked = true;
                if (!existing && Array.isArray(base.Slots)) data.Slots = structuredClone(base.Slots);
            }
            save.upgradedSeafarerCrest = next;
        }
    }

    function grant(save, row) {
        const status = state(save, row);
        if (status === "field" || status === "stored") throw new Error("此项需要在详情中手动修改。");
        if (status === "owned") return;
        if (row.dlc && !catalog.hasSea(save)) throw new Error("旧版存档不能添加 DLC 道具。");
        if (row.group === "Collectables" && Object.hasOwn(catalog.reelbugs, row.id) && fishCount(save) >= catalog.fishCapacity) {
            throw new Error("水生虫背包已满，请先腾出空间。");
        }
        if (!row.group) return change(save, row, row.id, true);
        if (row.group === "Collectables") return change(save, row, "Amount", 1);
        if (row.group === "Relics" || row.group === "MateriumCollected") return change(save, row, "IsCollected", true);
        if (status === "hidden") change(save, row, "IsHidden", false);
        change(save, row, "IsUnlocked", true);
    }

    function add(save, game, group, text) {
        const id = text.trim();
        if (game.id !== "silksong" || !["Collectables", "Tools"].includes(group)) throw new Error("请选择道具类型。");
        if (!id || id.length > 128 || /[\u0000-\u001f\u007f]/.test(id) || Object.hasOwn(Object.prototype, id)) {
            throw new Error("请输入有效的英文内部 ID，最多 128 个字符。");
        }
        const match = inventoryEntries(save, game).find(row => row.group === group && row.id.toLowerCase() === id.toLowerCase());
        const row = match || { group, id, key: `${group}/${id}` };
        const seaOnly = group === "Tools" ? catalog.seaTools : { ...catalog.seaCollectables, ...catalog.reelbugs };
        if (!catalog.hasSea(save) && Object.keys(seaOnly).some(key => key.toLowerCase() === id.toLowerCase())) {
            throw new Error("请先在新版游戏中读档并保存，再添加 DLC 道具。");
        }
        if (!read(save, row)) {
            grant(save, row);
        }
        return row.key;
    }

    window.Inventory = { entries: inventoryEntries, fields, read, change, grant, state, conflicts, add, fishCount,
        itemKey, icon: key => icons.get(key), journalIcon: id => image("journal", id) };
})(window);
