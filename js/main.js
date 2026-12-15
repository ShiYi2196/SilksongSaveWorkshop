(function() {
    const get = id => document.getElementById(id);
    const renderer = window.SaveRenderer;
    const editor = window.InventoryEditor;
    const tabs = [...document.querySelectorAll("#tabs button")];
    let current;
    let panel = "progressPanel";
    let toastTimer;
    let saving = false;
    const dialog = get("saveDialog");
    const saveForm = get("saveForm");
    const saveAction = saveForm.elements.namedItem("action");
    const newSlot = get("newSlot");

    function notify(text, warning = false) {
        clearTimeout(toastTimer);
        const toast = get("toast");
        toast.textContent = text;
        toast.classList.toggle("warning", warning);
        toast.hidden = false;
        toastTimer = setTimeout(() => toast.hidden = true, warning ? 4500 : 2500);
    }

    function invalidNumber() {
        return document.querySelector('#modifierUI input[type="number"]:invalid, #fishingPanel input[type="number"]:invalid');
    }

    function validate() {
        const input = invalidNumber();
        if (!input) return true;
        const parent = input.closest("details");
        if (parent) parent.open = true;
        input.reportValidity();
        notify("请先修正未填写或超出范围的数字。", true);
        return false;
    }

    function renderPanel() {
        if (!current) return;
        const { save, game, full, progress } = current;
        if (panel === "progressPanel") renderer.renderResult(save, game, full, progress);
        if (panel === "fishingPanel") window.Fishing.render(save);
        if (panel === "journalPanel") renderer.renderJournal(save, game);
        if (panel === "rescuePanel") renderer.renderRescue(save, game, full);
        if (panel === "memoryLocketPanel") renderer.renderMemoryLockets(save, game, full);
    }

    function showPanel(id, initial = false) {
        if (!initial && id !== panel && !validate()) return;
        panel = id;
        for (const tab of tabs) {
            const active = tab.dataset.panel === id;
            tab.setAttribute("aria-pressed", String(active));
            get(tab.dataset.panel).hidden = !active;
        }
        if (!initial) renderPanel();
    }

    function refresh(save, initial = false) {
        const { slot, game, original, history } = current;
        current.save = save;
        current.full = slot.json.playerData ? { ...slot.json, playerData: save } : save;
        current.progress = window.SaveCalculator.calculateCompletion(save, game, current.full);
        const { total, maxPercent, missing } = current.progress;
        get("completionValue").textContent = `${total}%`;
        get("completionMax").textContent = `${maxPercent}%`;
        get("completionBar").max = maxPercent;
        get("completionBar").value = total;
        get("missingLink").textContent = missing.length ? `还差 ${missing.length} 项　查看缺失 ›` : "已达成全部计分项　查看详情 ›";
        current.serialized = JSON.stringify(save);
        current.modified = current.serialized !== current.baseline;
        get("undoBtn").disabled = !history.length;
        get("revertBtn").disabled = !current.modified;
        const count = initial ? editor.open(save, game, original, edit, validate) : editor.refresh(save, original);
        const next = slot.target?.freeSlots?.[0];
        get("saveBtn").disabled = !next && (!current.modified || !!slot.copyOf);
        get("saveBtnLabel").textContent = next && (slot.copyOf || !current.modified) ? `另存为槽位 ${next}` :
            slot.copyOf ? "槽位已满" : "保存到原目录";
        const state = current.exported === current.serialized ? "已另存" : "待保存";
        get("editSummary").textContent = current.modified ? `${count ? `已改 ${count} 项` : "已修改"} · ${state}` :
            current.saved || (slot.copyOf ? "编辑副本 · 不占用槽位" : "未修改");
        get("editSummary").classList.toggle("edited", current.modified);
        renderer.renderModifier(save, game, edit);
        renderPanel();
    }

    function edit(mutate, message) {
        if (!validate()) return false;
        const { save, history } = current;
        const next = structuredClone(save);
        try {
            mutate(next);
        } catch (error) {
            refresh(save);
            notify(error.message, true);
            return false;
        }
        if (current.serialized === JSON.stringify(next)) return true;
        history.push(save);
        if (history.length > 20) history.shift();
        refresh(next);
        if (message) notify(message);
        return true;
    }

    function unsaved() {
        return current && ((current.modified && current.serialized !== current.exported) || !!invalidNumber());
    }

    function open(slot) {
        if (dialog.open || saving) return false;
        if (unsaved() && !confirm("仍有未保存的更改。放弃更改并打开另一个存档？")) return false;
        const original = slot.json.playerData || slot.json;
        current = { slot, game: slot.game, original, history: [], baseline: JSON.stringify(original) };
        get("toast").hidden = true;
        get("welcome").hidden = true;
        get("workspace").hidden = false;
        displaySlot(slot);
        const silk = slot.game.id === "silksong";
        get("fishingBtn").hidden = !slot.sea;
        window.Fishing.reset(edit, validate);
        get("memoryLocketBtn").hidden = !silk;
        get("rescueBtn").querySelector("span").textContent = silk ? "跳蚤救助" : "幼虫救助";
        get("progressSearch").value = "";
        get("progressCategory").replaceChildren();
        get("progressSea").checked = false;
        get("progressSeaScope").hidden = !slot.sea;
        get("result").replaceChildren();
        progressScope("all");
        showPanel("progressPanel", true);
        refresh(original, true);
        return true;
    }

    function displaySlot(slot) {
        const label = slot.copyOf ? `槽位 ${slot.copyOf} 的编辑副本` : `槽位 ${slot.number}`;
        get("saveSlot").textContent = `${slot.number ? `${label}   /   ` : ""}${slot.name}`;
        get("saveInfo").textContent = slot.title + (slot.sea ? " · 悲恸之海" : "");
        get("saveMeta").textContent = `v${slot.version}　·　${slot.duration}　·　${slot.modified}`;
        get("saveBtn").hidden = !slot.target;
        get("exportBtn").classList.toggle("primary", !slot.target);
        const next = slot.target?.freeSlots?.[0];
        if (!slot.target) {
            get("saveHint").textContent = "此文件只能下载副本。请双击「启动存档工坊.cmd」并选择自动查找到的槽位，才能直接保存。";
        } else if (slot.copyOf) {
            get("saveHint").textContent = next ? `游戏不会加载编辑副本。可直接另存为槽位 ${next}，无需重新修改。` :
                "此目录的 4 个槽位已满。编辑副本不能替换原档，仍可下载。";
        } else {
            get("saveHint").textContent = next ? `保存时默认新建槽位 ${next}，不动原档。修改后也可选择备份并替换原档。` :
                "此目录的 4 个槽位已满。修改后可另存副本，或备份并替换原档。";
        }
    }

    function encode(destination) {
        const { slot, full, progress, game } = current;
        const output = structuredClone(full);
        const player = output.playerData || output;
        if (destination !== undefined) player.profileID = destination;
        if (game.id === "silksong" && typeof player.completionPercentage === "number" && progress.total !== slot.total) {
            player.completionPercentage = progress.total;
        }
        return { output, data: window.SaveParser.exportDatFile(output, slot.meta) };
    }

    function markCopy() {
        current.exported = current.serialized;
        if (current.modified) get("editSummary").textContent = "已另存副本 · 原档未改动";
    }

    get("exportBtn").onclick = () => {
        if (!current || !validate()) return;
        const { slot } = current;
        try {
            const { data } = encode();
            const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
            const link = document.createElement("a");
            link.href = url;
            link.download = slot.name.replace(/(?:\.edited(?:-\d{8}-\d{6}-[a-f0-9]{6})?)?\.dat$/i, "") + ".edited.dat";
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 30000);
            markCopy();
            notify(`已校验并请求下载 ${link.download}，原档未改动。`);
        } catch (error) {
            notify(`导出失败：${error.message}`, true);
        }
    };

    function updateConfirm() {
        const action = saveAction.value;
        const creating = action === "new";
        const { slot } = current;
        const filename = creating ? `user${newSlot.value}.dat` : action === "replace" ? slot.name : "";
        get("saveLocation").textContent = `${slot.target.folder}\\${filename}`;
        newSlot.hidden = !creating;
        newSlot.disabled = saving || !creating;
        get("exitCheck").hidden = action === "copy";
        get("confirmSave").disabled = saving || (creating && !newSlot.value) || (action !== "copy" && !get("gameClosed").checked);
        get("confirmSave").textContent = saving ? "正在保存…" : creating ? `创建槽位 ${newSlot.value}` :
            action === "replace" ? "备份并替换" : "另存到原目录";
        get("cancelSave").disabled = saving;
        for (const input of saveForm.querySelectorAll("input")) input.disabled = saving || !!input.closest("[hidden]");
    }

    get("saveBtn").onclick = () => {
        if (!current?.slot.target || saving || get("saveBtn").disabled || !validate()) return;
        const { slot, progress } = current;
        const free = slot.target.freeSlots || [];
        const source = `槽位 ${slot.number}${slot.copyOf ? " 的编辑副本" : ""}`;
        const percent = slot.total === progress.total ? `${slot.total}%` : `${slot.total}% → ${progress.total}%`;
        get("saveTitle").textContent = "保存到原目录";
        get("saveTarget").textContent = `来源：${slot.title} · ${source}　${percent}`;
        get("saveLocation").hidden = false;
        get("saveReceipt").hidden = true;
        get("saveError").textContent = "";
        saveForm.hidden = false;
        saveForm.reset();
        get("newOption").hidden = !free.length;
        get("slotsFull").hidden = !!free.length;
        get("replaceOption").hidden = get("copyOption").hidden = !!slot.copyOf || !current.modified;
        newSlot.replaceChildren(...free.map(number => new Option(`槽位 ${number}　·　user${number}.dat`, number)));
        saveAction.value = free.length ? "new" : "copy";
        updateConfirm();
        dialog.showModal();
    };
    dialog.oncancel = event => { if (saving) event.preventDefault(); };
    get("cancelSave").onclick = get("closeReceipt").onclick = () => dialog.close();
    saveForm.onchange = event => {
        if (event.target !== get("gameClosed")) {
            get("gameClosed").checked = false;
            get("saveError").textContent = "";
        }
        updateConfirm();
    };
    saveForm.onsubmit = async event => {
        event.preventDefault();
        if (saving || !dialog.open || saveForm.hidden || get("confirmSave").disabled) return;
        const action = saveAction.value;
        if (action !== "copy" && !get("gameClosed").checked) return;
        const destination = action === "new" ? Number(newSlot.value) : undefined;
        const slot = current.slot;
        saving = true;
        updateConfirm();
        get("saveError").textContent = "";
        try {
            const { output, data } = encode(destination);
            const result = await window.SaveBrowser.store(slot, action, output, data, destination);
            if (action !== "copy") {
                current.slot = result.slot;
                current.original = output.playerData || output;
                current.baseline = JSON.stringify(current.original);
                current.history = [];
                current.saved = `已保存至槽位 ${result.slot.number}`;
                current.exported = null;
                displaySlot(result.slot);
                refresh(current.original);
            } else markCopy();
            get("saveLocation").hidden = action !== "replace";
            get("saveTitle").textContent = action === "new" ? `已创建槽位 ${destination}` : action === "replace" ? "已保存到原槽位" : "已另存到原目录";
            get("saveOutcome").textContent = action === "new" ? `已切换到新槽位，来源文件未改动。下次进入游戏时请选择槽位 ${destination}。` :
                result.backup ? "已校验新存档。如需恢复，请将以下备份复制回原位置，并改回原文件名。" : "原档未修改。副本不占用游戏槽位，位置：";
            get("savedPath").textContent = `${slot.target.folder}\\${result.backup || result.filename}`;
            get("copySavedPath").textContent = "复制路径";
            saveForm.hidden = true;
            get("saveReceipt").hidden = false;
            get("closeReceipt").focus();
        } catch (error) {
            get("saveError").textContent = error.message;
            get("gameClosed").checked = false;
        } finally {
            saving = false;
            if (!saveForm.hidden) updateConfirm();
        }
    };
    get("copySavedPath").onclick = async () => {
        try {
            await navigator.clipboard.writeText(get("savedPath").textContent);
            get("copySavedPath").textContent = "已复制";
        } catch {
            get("copySavedPath").textContent = "请手动复制";
        }
    };

    get("undoBtn").onclick = () => {
        if (current.history.length) {
            refresh(current.history.pop());
            notify("已撤销上一步。");
        }
    };
    get("revertBtn").onclick = () => {
        if (!confirm("撤销所有尚未写回的改动，恢复到最近读取或保存的状态？")) return;
        current.history = [];
        refresh(current.original);
        notify("已还原到原档状态。");
    };
    get("wikiIcons").onchange = renderPanel;
    get("copyPathBtn").onclick = async () => {
        try {
            await navigator.clipboard.writeText(get("savePathDisplay").textContent);
            notify("路径已复制。");
        } catch {
            notify("浏览器未允许复制，请手动选中路径。", true);
        }
    };
    for (const tab of tabs) tab.onclick = () => showPanel(tab.dataset.panel);
    function progressScope(scope) {
        for (const button of get("progressScope").children) button.setAttribute("aria-pressed", String(button.dataset.scope === scope));
    }
    for (const button of get("progressScope").children) button.onclick = () => {
        progressScope(button.dataset.scope);
        renderPanel();
    };
    get("progressSearch").oninput = renderPanel;
    get("progressCategory").onchange = get("progressSea").onchange = renderPanel;
    get("missingLink").onclick = () => {
        get("progressSearch").value = "";
        get("progressCategory").value = "";
        get("progressSea").checked = false;
        progressScope(current.progress.missing.length ? "missing" : "all");
        showPanel("progressPanel");
    };
    window.addEventListener("beforeunload", event => {
        if (!saving && !unsaved()) return;
        event.preventDefault();
        event.returnValue = true;
    });
    window.SaveBrowser.init(open);
})();
