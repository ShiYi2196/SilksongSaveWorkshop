(function(window) {
    const inventory = window.Inventory;
    const get = id => document.getElementById(id);
    const search = get("itemSearch");
    const category = get("itemCategory");
    const seaOnly = get("seaOnly");
    const scopes = [...document.querySelectorAll("#itemScope button")];
    const container = get("inventoryRows");
    const advanced = "其他字段（高级）";
    const pageSize = 12;
    const statuses = { missing: "未获得", owned: "已获得", hidden: "已隐藏", stored: "隐藏库存", empty: "数量为零" };
    const actions = { missing: "获取", hidden: "恢复显示", empty: "补领 1 个" };
    const families = {
        工具: ["红色工具", "蓝色工具", "黄色工具", "工具补给", "其他工具"],
        丝技与纹章: ["丝技", "纹章与槽位"],
        背包: ["钥匙", "货币与升级材料", "素材与交付物", "任务与特殊道具", "背包遗物与忆痕", "水生虫背包"],
        角色: ["角色能力", "升级与强化", "资源与数值"],
        护符: ["护符"],
        地图: ["地图与标记"],
        收藏与陈列: ["遗物", "物质库", "忆痕陈列", "水生虫陈列"],
        高级: ["背包展示记录", advanced]
    };
    const order = Object.values(families).flat();
    const familyByGroup = new Map(Object.entries(families).flatMap(([family, groups]) => groups.map(group => [group, family])));
    const upgrades = new Set(["maxHealthBase", "silkMax", "ToolKitUpgrades", "ToolPouchUpgrades", "silkRegenMax", "nailUpgrades",
        "MPReserveMax", "fireballLevel", "screamLevel", "quakeLevel", "nailSmithUpgrades"]);
    let family = "";
    let session;
    let page = 0;
    let scope = "all";

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function grant(row) {
        const conflicts = inventory.conflicts(session.save, row);
        const status = row.status;
        if (status === "hidden" || conflicts.length) {
            const reason = conflicts.length ? `你已拥有「${conflicts.join("、")}」，与它共享完成度。` : "这件工具可能已被升级或回收。";
            if (!confirm(`${reason}\n仍要${actions[status]}「${row.name}」？不会自动移除已有工具。`)) return;
        }
        const message = status === "hidden" ? "已恢复显示" : status === "empty" ? "已补领" : "已获取";
        session.edit(save => inventory.grant(save, row), `${message}「${row.name}」`);
    }

    function grantButton(key) {
        const row = session.byKey.get(key);
        if (!row || !actions[row.status]) return null;
        const text = actions[row.status];
        const button = element("button", text, "grant");
        button.dataset.grant = key;
        button.setAttribute("aria-label", `${text} ${row.name}`);
        button.onclick = () => grant(row);
        return button;
    }

    function progressButton(item, section) {
        if (item.done) return null;
        if (!item.upgrade) return grantButton(inventory.itemKey(item));
        const { key, level, target, step } = item.upgrade;
        const row = session.byKey.get(key);
        const value = session.save[key];
        if (!row || !upgrades.has(key) || !Number.isInteger(value) || value >= target) return null;
        const button = element("button", `升至 +${level}`, "grant upgrade");
        button.dataset.grant = key;
        button.setAttribute("aria-label", `${section} ${item.name} 升至 +${level}`);
        button.onclick = () => {
            if (target - value > step && !confirm(`将「${section}」直接升至 +${level}，同时获得之前的等级？`)) return;
            session.edit(save => {
                inventory.change(save, row, key, target);
                if (key === "maxHealthBase" && save.maxHealth === value) save.maxHealth = target;
            }, `「${section}」已升至 +${level}`);
        };
        return button;
    }

    function control(row, field) {
        const label = element("label", field.label);
        const input = element("input");
        input.dataset.field = field.key;
        input.title = field.key;
        input.setAttribute("aria-label", `${row.name} · ${field.label}`);
        if (typeof field.value === "boolean") {
            input.type = "checkbox";
            input.checked = field.value;
        } else {
            input.type = "number";
            input.required = true;
            input.min = field.min;
            input.max = field.max ?? 2147483647;
            input.step = field.decimal ? "any" : "1";
            input.value = field.value;
        }
        input.onchange = () => {
            if (!input.reportValidity()) return;
            const next = input.type === "checkbox" ? input.checked : input.valueAsNumber;
            if (field.key === "IsUnlocked" && next && actions[row.status]) {
                input.checked = field.value;
                grant(row);
                return;
            }
            if (!session.edit(save => inventory.change(save, row, field.key, next))) {
                if (input.type === "checkbox") input.checked = field.value;
                else input.value = field.value;
            }
        };
        label.append(input);
        return label;
    }

    function cardFor(row) {
        const card = element("article", "", "inventory-row");
        card.dataset.key = row.key;
        card.dataset.status = row.status;
        card.classList.toggle("changed", row.changed);
        const head = element("div", "", "card-head");
        const portrait = element("div", "", "portrait");
        const icon = session.game.id === "silksong" && inventory.icon(row.key);
        if (icon) {
            const img = element("img");
            img.alt = "";
            img.onerror = () => img.remove();
            img.src = icon;
            portrait.append(img);
        }
        const title = element("div", "", "item-title");
        const meta = element("div", "", "item-meta");
        if (row.dlc) meta.append(element("small", "DLC", "sea-badge"));
        meta.dataset.category = row.category;
        meta.append(element("span", row.category));
        title.append(meta, element("h3", row.name), element("code", row.id));
        title.title = row.key;
        head.append(portrait, title);
        const main = element("div", "", "item-fields");
        if (statuses[row.status]) main.append(element("span", statuses[row.status], "state"));
        const action = grantButton(row.key);
        if (action) main.append(action);
        const details = element("details", "", "item-detail");
        const summary = element("summary", "详情");
        summary.setAttribute("aria-label", `${row.name} 详情`);
        details.append(summary);
        const extra = element("div", "", "advanced");
        const conflicts = inventory.conflicts(session.save, row);
        if (conflicts.length) extra.append(element("p", `和「${conflicts.join("、")}」共享完成度，可能互斥。`));
        if (row.group === "Collectables" && row.status === "field") extra.append(element("p", "这是展示或特殊记录，修改数量不等于获得对应能力。"));
        if (row.group === "Tools" && row.status === "hidden") extra.append(element("p", "可能已升级或被剧情回收，请谨慎恢复。"));
        for (const field of inventory.fields(session.save, row)) {
            const show = row.status === "field" && !field.extra || row.status === "owned" &&
                (field.key === "Amount" || field.key === "AmountLeft" && (field.value || window.SilksongItems.startingAmount(session.save, row.id)));
            (show ? main : extra).append(control(row, field));
        }
        if (row.group && !inventory.read(session.save, row)) extra.append(element("p", "原记录不存在，修改后会新建。"));
        if (row.changed) {
            const before = inventory.read(session.original, row);
            extra.append(element("p", before === undefined ? "新建记录" : `原值：${JSON.stringify(before)}`, "original-value"));
        }
        card.append(head, main);
        if (extra.childElementCount) {
            details.append(extra);
            details.open = session.expanded.has(row.key);
            details.ontoggle = () => {
                if (!details.isConnected) return;
                if (details.open) session.expanded.add(row.key);
                else session.expanded.delete(row.key);
            };
            card.append(details);
        }
        return card;
    }

    function renderFamilies(rows, includeAdvanced) {
        const counts = new Map();
        for (const row of rows) counts.set(row.family, (counts.get(row.family) || 0) + 1);
        const nav = get("inventoryFamilies");
        nav.replaceChildren();
        for (const name of ["", ...Object.keys(families)]) {
            if (name && !session.families.has(name)) continue;
            const button = element("button", name || (includeAdvanced ? "全部" : "常用道具"));
            const total = rows.length - (includeAdvanced ? 0 : counts.get("高级") || 0);
            const count = name ? counts.get(name) || 0 : total;
            if (name !== "高级") button.append(element("small", String(count)));
            button.setAttribute("aria-pressed", String(family === name));
            button.dataset.family = name;
            button.onclick = () => {
                if (!session.validate()) return;
                family = name;
                category.value = "";
                filter();
            };
            nav.append(button);
        }
        const selected = category.value;
        category.replaceChildren(new Option(family ? `全部${family}分类` : "全部细分分类", ""));
        for (const [name, groups] of Object.entries(families)) {
            if (family && family !== name) continue;
            const options = element("optgroup");
            options.label = name;
            for (const group of groups) {
                if (!session.groups.has(group)) continue;
                const amount = rows.filter(row => row.category === group).length;
                options.append(new Option(`${group} · ${amount}`, group));
            }
            if (options.childElementCount) category.append(options);
        }
        category.value = selected;
        if (category.selectedIndex < 0) category.selectedIndex = 0;
    }

    function render() {
        const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const filtered = session.rows.filter(row => {
            if (seaOnly.checked && !row.dlc) return false;
            if (scope === "changed" ? !row.changed : scope !== "all" && row.status !== scope) return false;
            const haystack = `${row.name} ${row.key} ${row.category} ${row.family} ${row.dlc ? "dlc 悲恸之海" : ""}`.toLowerCase();
            return terms.every(term => haystack.includes(term));
        });
        const includeAdvanced = terms.length > 0 || scope === "changed";
        renderFamilies(filtered, includeAdvanced);
        const matches = filtered.filter(row => {
            if (category.value) return row.category === category.value;
            if (family) return row.family === family;
            return row.family !== "高级" || includeAdvanced;
        });
        const pages = Math.max(1, Math.ceil(matches.length / pageSize));
        page = Math.max(0, Math.min(page, pages - 1));
        for (const button of scopes) button.setAttribute("aria-pressed", String(scope === button.dataset.scope));
        get("itemPrev").disabled = page === 0;
        get("itemNext").disabled = page + 1 >= pages;
        get("itemCount").textContent = `共 ${matches.length} 项`;
        get("pageCount").textContent = `${page + 1} / ${pages}`;
        const start = page * pageSize;
        const visible = matches.slice(start, start + pageSize);
        get("itemMessage").textContent = visible.some(row => row.category === advanced) ? "高级字段包含剧情和系统开关，请只修改你了解的字段。" : "";
        container.replaceChildren(...visible.map(cardFor));
        if (!matches.length) {
            const reset = element("button", "清除筛选");
            reset.onclick = () => {
                resetFilters();
                render();
            };
            const empty = element("div", "没有匹配的道具。", "inventory-empty");
            empty.append(reset);
            container.append(empty);
        }
        const bottom = get("bottomNav");
        bottom.replaceChildren();
        if (pages > 1) {
            for (const [text, delta] of [["上一页", -1], ["下一页", 1]]) {
                const button = element("button", text);
                button.disabled = page + delta < 0 || page + delta >= pages;
                button.onclick = () => {
                    if (turn(delta)) get("modifierUI").scrollIntoView({ block: "start" });
                };
                bottom.append(button);
            }
        }
    }

    function refresh(save, original = session.original) {
        session.save = save;
        session.original = original;
        session.rows = inventory.entries(save, session.game);
        for (const row of session.rows) {
            row.status = inventory.state(save, row);
            row.changed = JSON.stringify(inventory.read(save, row)) !== JSON.stringify(inventory.read(original, row));
            const priority = inventory.state(original, row) === "missing" ? 0 : 1;
            row.family = familyByGroup.get(row.category);
            row.rank = (row.family === "工具" && row.dlc ? -10 : order.indexOf(row.category) * 10) + (row.dlc ? 0 : 3) + priority;
        }
        session.rows.sort((left, right) => left.rank - right.rank);
        session.byKey = new Map(session.rows.map(row => [row.key, row]));
        session.groups = new Set(session.rows.map(row => row.category));
        session.families = new Set(session.rows.map(row => row.family));
        const missing = session.rows.filter(row => row.group === "Tools" && row.dlc && row.status === "missing");
        const batch = get("getSeaBtn");
        batch.hidden = !missing.length;
        batch.textContent = `补齐 DLC 工具 · ${missing.length}`;
        batch.onclick = () => {
            const names = missing.map(row => row.name).join("、");
            if (!confirm(`获取以下 ${missing.length} 件工具？\n${names}\n\n只修改副本，不推进剧情或恢复隐藏工具。`)) return;
            session.edit(copy => missing.forEach(row => inventory.grant(copy, row)), `已获取 ${missing.length} 件 DLC 工具。`);
        };
        render();
        return session.rows.filter(row => row.changed).length;
    }

    function resetFilters() {
        search.value = "";
        category.value = "";
        family = "";
        seaOnly.checked = false;
        scope = "all";
        page = 0;
    }

    function turn(delta) {
        if (!session.validate()) return false;
        page += delta;
        render();
        return true;
    }

    function filter() {
        if (!session.validate()) return;
        page = 0;
        render();
    }

    search.oninput = filter;
    category.onchange = filter;
    seaOnly.onchange = filter;
    for (const button of scopes) button.onclick = () => {
        if (!session.validate()) return;
        scope = button.dataset.scope;
        filter();
    };
    get("itemPrev").onclick = () => turn(-1);
    get("itemNext").onclick = () => turn(1);
    get("customItemForm").onsubmit = event => {
        event.preventDefault();
        let key;
        if (!session.edit(save => {
            key = inventory.add(save, session.game, get("customGroup").value, get("customId").value);
        })) return;
        resetFilters();
        search.value = key;
        get("customId").value = "";
        render();
        search.scrollIntoView({ block: "center" });
    };

    function open(save, game, original, edit, validate) {
        session = { game, original, edit, validate, expanded: new Set() };
        resetFilters();
        get("customItem").hidden = game.id !== "silksong";
        get("quickEdit").open = false;
        get("customItem").open = false;
        get("customId").value = "";
        get("seaScope").hidden = game.id !== "silksong" || !window.SilksongItems.hasSea(save);
        for (const button of scopes) button.hidden = game.id !== "silksong" && ["hidden", "empty"].includes(button.dataset.scope);
        return refresh(save);
    }

    window.InventoryEditor = { open, refresh, progressButton, lookup: key => session.byKey.get(key) };
})(window);
