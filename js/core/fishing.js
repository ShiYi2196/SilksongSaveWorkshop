(function(window) {
    const get = id => document.getElementById(id);
    const inventory = window.Inventory;
    const lookup = window.InventoryEditor.lookup;
    const catalog = window.SilksongItems;
    const tiers = ["普通", "少见", "稀有"];
    const lures = catalog.lureKeys.map(key => key ? catalog.seaResources[key] : "普通饵");
    const region = get("fishRegion");
    const tier = get("fishTier");
    const search = get("fishSearch");
    const cards = get("fishCards");
    const filters = [...get("fishScope").children];
    let edit;
    let validate;
    let fish;
    let space;
    let scope;

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function reset(changeSave, checkInputs) {
        edit = changeSave;
        validate = checkInputs;
        cards.replaceChildren();
        search.value = region.value = tier.value = "";
        scope = "all";
    }

    function grantButton(id, row, deposited = false) {
        const button = get(id);
        const owned = deposited || row.status === "owned" || row.status === "stored";
        const action = row.status === "hidden" ? "恢复显示" : "获取";
        button.textContent = owned ? "已获得" : action;
        if (deposited) button.textContent = "已陈列";
        button.disabled = owned;
        button.onclick = () => {
            if (row.status === "hidden" && !confirm(`恢复显示「${row.name}」？`)) return;
            edit(save => inventory.grant(save, row), `已${action}「${row.name}」`);
        };
    }

    function toggle(input, save, key) {
        const row = lookup(key);
        input.checked = !!inventory.read(save, row);
        input.onchange = () => {
            if (!edit(copy => inventory.change(copy, row, key, input.checked))) input.checked = !input.checked;
        };
    }

    function renderGear(save, collected) {
        const rod = lookup("Tools/Linecaster");
        grantButton("getRod", rod);
        const active = get("activeLure");
        const unlocks = get("lureUnlocks");
        const current = save.LinecasterToolState ?? 0;
        unlocks.replaceChildren();
        active.replaceChildren(new Option(lures[0], 0));
        for (const [index, key] of catalog.lureKeys.entries()) {
            if (!key) continue;
            const input = element("input");
            input.type = "checkbox";
            input.id = key;
            toggle(input, save, key);
            const label = element("label", lures[index]);
            label.append(input);
            unlocks.append(label);
            const option = new Option(lures[index] + (input.checked ? "" : "（未解锁）"), index);
            option.disabled = !input.checked;
            active.add(option);
        }
        if (!lures[current]) active.add(new Option(`未知状态 ${current}`, current));
        active.value = current;
        active.disabled = rod.status !== "owned";
        active.onchange = () => {
            const row = lookup("LinecasterToolState");
            if (!edit(copy => inventory.change(copy, row, row.id, Number(active.value)))) active.value = current;
        };

        const quests = window.CoreUtils.buildMap(save.QuestCompletionData?.savedData);
        const completed = id => quests[id]?.IsCompleted || quests[id]?.WasEverCompleted;
        const hooks = lookup("Collectables/Fishing Hook");
        const amount = inventory.read(save, hooks)?.Amount ?? 0;
        const done = completed("Retrieve Fishing Hooks");
        get("hookProgress").textContent = done ? "已完成" : `${amount} / 4 个`;
        get("getHooks").hidden = done || amount >= 4 || hooks.status === "stored";
        get("getHooks").onclick = () => edit(copy => inventory.change(copy, hooks, "Amount", 4), "已补至 4 个拟饵");
        get("ritualProgress").textContent = completed("Bay Linecaster") ? "已完成" : `${Math.min(collected, 12)} / 12 种`;
        const memento = lookup("Collectables/Reelbug Memento");
        const deposited = inventory.read(save, lookup("MementosDeposited/Reelbug Memento"))?.IsDeposited;
        grantButton("getMemento", memento, deposited);
        toggle(get("fishList"), save, "DeskPlacedReelbugList");
        get("boardStatus").textContent = save.BayMansionAttendantPutUpBoards ? "已开放" : "待开放";
    }

    function readFish(save, item) {
        const bag = lookup(`Collectables/${item.id}`);
        const board = lookup(`ReelbugsDeposited/${item.id}`);
        const amount = inventory.read(save, bag)?.Amount ?? 0;
        const displayed = !!inventory.read(save, board)?.IsDeposited;
        return { ...item, bag, board, amount, displayed, missing: !displayed && amount <= 0, changed: bag.changed || board.changed };
    }

    function fishCard(item) {
        const card = element("article", "", "inventory-row fish-card");
        card.dataset.key = item.bag.key;
        card.dataset.status = item.missing ? "missing" : "owned";
        card.classList.toggle("changed", item.changed);
        const head = element("div", "", "card-head");
        const portrait = element("div", "", "portrait");
        const icon = element("img");
        icon.src = inventory.icon(item.bag.key);
        icon.alt = "";
        portrait.append(icon);
        const title = element("div", "", "item-title");
        title.title = item.id;
        const meta = element("div", item.region, "item-meta");
        const rank = element("small", tiers[item.tier]);
        rank.dataset.tier = item.tier;
        meta.append(rank);
        const status = element("div", item.missing ? "缺少" : item.displayed ? "已陈列" : "背包中", "state");
        if (item.lure) status.append(element("span", `需${lures[item.lure]}`));
        title.append(meta, element("h3", item.name), status);
        head.append(portrait, title);

        const fields = element("div", "", "item-fields");
        const label = element("label", "背包");
        const quantity = element("input");
        quantity.type = "number";
        quantity.min = 0;
        quantity.max = Math.max(0, item.amount) + space;
        quantity.required = true;
        quantity.value = item.amount;
        quantity.setAttribute("aria-label", `${item.name}背包数量`);
        quantity.onchange = () => {
            if (!quantity.reportValidity()) return;
            if (!edit(copy => inventory.change(copy, item.bag, "Amount", quantity.valueAsNumber))) quantity.value = item.amount;
        };
        quantity.onkeydown = event => {
            if (event.key === "Enter") quantity.blur();
            if (event.key === "Escape") quantity.value = item.amount;
        };
        label.append(quantity);
        fields.append(label);
        if (!item.amount && item.bag.status !== "stored") {
            const grant = element("button", "获取", "grant");
            grant.setAttribute("aria-label", `获取${item.name}`);
            grant.disabled = space === 0;
            grant.onclick = () => edit(copy => inventory.grant(copy, item.bag), `已获取「${item.name}」`);
            fields.append(grant);
        }
        const display = element("label", "陈列");
        const checkbox = element("input");
        checkbox.type = "checkbox";
        checkbox.checked = item.displayed;
        checkbox.setAttribute("aria-label", `陈列${item.name}`);
        checkbox.onchange = () => {
            if (!edit(copy => inventory.change(copy, item.board, "IsDeposited", checkbox.checked))) checkbox.checked = item.displayed;
        };
        display.append(checkbox);
        fields.append(display);
        card.append(head, fields);
        return card;
    }

    function batch(button, items, display) {
        const action = display ? "标记陈列" : "补齐缺种";
        const shortage = display ? 0 : Math.max(0, items.length - space);
        button.textContent = shortage ? `补齐还差 ${shortage} 格` : `${action} · ${items.length}`;
        button.disabled = !items.length || shortage > 0;
        button.onclick = () => {
            if (!validate()) return;
            const message = display ? `将筛选结果中未陈列的 ${items.length} 种标记为已陈列？背包数量保留。` :
                `给筛选结果中缺少的 ${items.length} 种水生虫各加 1 只？`;
            if (!confirm(message)) return;
            edit(copy => {
                for (const item of items) {
                    if (display) inventory.change(copy, item.board, "IsDeposited", true);
                    else inventory.grant(copy, item.bag);
                }
            }, `${action} · ${items.length} 种，可一步撤销`);
        };
    }

    function filter() {
        const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const matches = fish.filter(item => {
            if (region.value && item.region !== region.value) return false;
            if (tier.value && item.tier !== Number(tier.value)) return false;
            const text = `${item.name} ${item.id} ${item.region} ${tiers[item.tier]} ${lures[item.lure] || ""}`.toLowerCase();
            return terms.every(term => text.includes(term));
        });
        const views = {
            all: matches, missing: matches.filter(item => item.missing), bag: matches.filter(item => item.amount > 0),
            pending: matches.filter(item => !item.displayed), displayed: matches.filter(item => item.displayed),
            changed: matches.filter(item => item.changed)
        };
        for (const button of filters) {
            button.setAttribute("aria-pressed", String(button.dataset.scope === scope));
            button.querySelector("small").textContent = views[button.dataset.scope].length;
        }
        const shown = views[scope];
        batch(get("fillFish"), shown.filter(item => item.missing && item.bag.status !== "stored"), false);
        batch(get("displayFish"), shown.filter(item => !item.displayed), true);
        get("fishCount").textContent = `显示 ${shown.length} 种`;
        cards.replaceChildren(...shown.map(fishCard));
        if (!shown.length) cards.append(element("div", "当前筛选下没有水生虫。", "inventory-empty"));
    }

    function render(save) {
        fish = catalog.fishing.map(item => readFish(save, item));
        const count = inventory.fishCount(save);
        space = Math.max(0, catalog.fishCapacity - count);
        const collected = fish.filter(item => !item.missing).length;
        get("fishCollected").textContent = `${collected} / ${fish.length} 种`;
        get("fishDisplayed").textContent = `${fish.filter(item => item.displayed).length} 种`;
        get("fishCapacity").textContent = `${count} / ${catalog.fishCapacity} 只`;
        get("fishSpace").textContent = space ? `还可放 ${space} 只` : "背包已满";
        renderGear(save, collected);
        filter();
    }

    region.add(new Option("全部区域", ""));
    for (const name of new Set(catalog.fishing.map(item => item.region))) region.add(new Option(name, name));
    for (const button of filters) {
        button.append(element("small"));
        button.onclick = () => {
            if (!validate()) return;
            scope = button.dataset.scope;
            filter();
        };
    }
    search.oninput = region.onchange = tier.onchange = () => { if (validate()) filter(); };
    window.Fishing = { reset, render };
})(window);
