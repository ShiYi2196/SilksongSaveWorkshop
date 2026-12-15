(function(window) {
    const get = id => document.getElementById(id);
    const local = location.hostname === "127.0.0.1" && new URLSearchParams(location.search).has("local");
    const slotFile = /^user([1-4])\.dat$/i;
    const subfolder = /^(Hollow Knight(?: Silksong)?|\d+)$/i;
    const dateFormat = new Intl.DateTimeFormat("zh-CN", {
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false
    });
    let directory;
    let request = 0;
    let slots = [];
    let selected;
    let onSelect;
    let writing = false;

    function identify(player) {
        if (["Tools", "Collectables", "ToolEquips", "EnemyJournalKillData", "ReelbugsDeposited", "silkMax", "ShellShards"]
            .some(key => Object.hasOwn(player, key))) return window.GAMES.silksong;
        if (["gotCharm_1", "charmSlots", "equippedCharms", "nailSmithUpgrades", "unlockedCompletionRate"]
            .some(key => Object.hasOwn(player, key))) return window.GAMES.hollow;
        throw new Error("无法识别游戏，请选择《空洞骑士》或《丝之歌》的玩家存档。");
    }

    function describe(source, json, meta) {
        const player = json.playerData || json;
        const game = identify(player);
        const silk = game.id === "silksong";
        const title = silk ? "丝之歌" : "空洞骑士";
        const sea = silk && window.SilksongItems.hasSea(player);
        const copyOf = source.copyOf;
        const number = slotFile.exec(source.name)?.[1] || String(copyOf || player.profileID || "");
        const minutes = Math.floor(Number(player.playTime) / 60);
        const duration = Number.isFinite(minutes) && minutes >= 0 ? `${Math.floor(minutes / 60)} 时 ${minutes % 60} 分` : "时长未知";
        const modified = dateFormat.format(source.modified ?? source.lastModified);
        const progress = window.SaveCalculator.calculateCompletion(player, game, json);
        const target = local && source.etag && source.game === game.id && (copyOf || slotFile.test(source.name)) ? source : null;
        return { json, meta, game, title, sea, number, copyOf, duration, modified, version: player.version || "未知版本",
            name: source.name, total: progress.total, manual: false, target };
    }

    async function parse(source) {
        let file = source;
        if (local && source.src) {
            const response = await fetch(source.src, { cache: "no-store" });
            if (!response.ok) throw new Error("文件已变更或无法读取，请刷新。");
            source.etag = response.headers.get("ETag");
            file = await response.blob();
        }
        if (file.size > 16 * 1024 * 1024) throw new Error("文件大于 16 MB，未读取。");
        const { json, meta } = await window.SaveParser.parseDatFile(file);
        return describe(source, json, meta);
    }

    async function store(slot, action, output, data, destination) {
        if (writing || !slot.target || selected !== slot) throw new Error("请从自动查找的存档中选择目标槽位。");
        const target = slot.target;
        const previous = slot.json.playerData || slot.json;
        const edited = output.playerData || output;
        const validSlot = action === "new" ? target.freeSlots?.includes(destination) && edited.profileID === destination :
            !slot.copyOf && previous.profileID === edited.profileID;
        if (!validSlot || identify(edited) !== slot.game) {
            throw new Error("游戏或槽位标识有变化，已取消写入。请还原槽位标识后再保存。");
        }
        const headers = { "Content-Type": "application/octet-stream", "X-Save-Action": action, "If-Match": target.etag };
        if (action === "new") headers["X-Save-Slot"] = String(destination);
        writing = true;
        request++;
        try {
            const response = await fetch(target.src, { method: "POST", body: data, cache: "no-store", headers });
            if (response.status === 409) throw new Error("来源存档已变更，未写入。请先导出副本，再刷新并核对游戏或云同步的进度。");
            if (response.status === 412) throw new Error(`槽位 ${destination} 已被占用，没有覆盖。请选择其他空位或刷新存档列表。`);
            if (response.status === 400 || response.status === 413) throw new Error("文件格式或大小异常，未写入。");
            if (!response.ok) throw new Error("保存失败，请检查文件占用、权限和磁盘空间，刷新后核对原档。");
            const result = await response.json();
            const saved = describe(result, output, slot.meta);
            for (const other of slots) {
                if (other.target?.folder === result.folder) other.target.freeSlots = result.freeSlots;
            }
            if (action === "copy") {
                slots = slots.filter(other => other.copyOf !== saved.copyOf || other.target?.folder !== result.folder);
                slots = [...slots.filter(other => !other.copyOf), saved, ...slots.filter(other => other.copyOf)];
                status("已另存编辑副本，选中副本可将它存入空槽位。");
            } else {
                selected = saved;
                slots = [saved, ...slots.filter(other => other.target?.src !== result.src)];
                status(action === "new" ? `已创建槽位 ${saved.number}，来源文件未改动。` : `已更新 ${saved.name}，原档已备份。`);
            }
            renderSlots();
            return { ...result, slot: saved };
        } catch (error) {
            if (error instanceof TypeError) throw new Error("本地服务连接中断。请核对存档目录，必要时导出副本后重新启动工坊。");
            throw error;
        } finally {
            writing = false;
        }
    }

    function renderSlots() {
        const list = get("slotList");
        list.replaceChildren();
        const latest = slots.find(slot => !slot.error && !slot.manual && !slot.copyOf);
        for (const slot of slots) {
            const button = document.createElement("button");
            button.className = "save-slot";
            button.classList.toggle("slot-copy", !!slot.copyOf);
            button.setAttribute("aria-pressed", String(selected === slot));
            button.disabled = !!slot.error;
            if (slot.error) {
                button.textContent = `${slot.name} · 读取失败`;
                button.title = slot.error;
            } else {
                button.innerHTML = '<span class="slot-head"><strong></strong><small></small></span><span class="slot-meta"></span><time></time>';
                const label = slot.copyOf ? "编辑副本" : slot.number ? `槽位 ${slot.number}` : slot.name;
                button.querySelector("strong").textContent = `${slot.title} · ${label}`;
                button.querySelector("small").textContent = slot.copyOf ? `来自槽位 ${slot.copyOf}` : slot.manual ? "手动" : latest === slot ? "最近" : "";
                button.querySelector(".slot-meta").textContent = `${slot.total}%　${slot.duration}　v${slot.version}`;
                button.querySelector("time").textContent = slot.modified;
                button.title = `${slot.name} · ${slot.modified} · 完成度 ${slot.total}%`;
                button.onclick = () => {
                    if (slot !== selected && onSelect(slot)) {
                        selected = slot;
                        renderSlots();
                    }
                };
            }
            list.append(button);
        }
    }

    function status(text, warning = false) {
        const node = get("scanStatus");
        node.textContent = text;
        node.classList.toggle("warning", warning);
    }

    async function scan(sources, manual = false) {
        if (writing) return;
        const token = ++request;
        status(manual ? "正在识别存档…" : "正在查找游戏存档…");
        try {
            const files = await sources();
            const results = [];
            for (const file of files) {
                if (token !== request) return;
                try {
                    results.push(await parse(file));
                } catch (error) {
                    results.push({ name: file.name, copyOf: file.copyOf, error: error.message });
                }
            }
            if (token !== request) return;
            const first = results.find(slot => !slot.error && !slot.copyOf) || results.find(slot => !slot.error);
            if (!first) {
                if (manual) return status(`未能读取 ${results[0]?.name || "文件"}，请选择有效的 .dat 存档。`, true);
                if (!selected) {
                    slots = results;
                    renderSlots();
                }
                return status(results.length ? "没有能解析的存档，请检查文件。" : "未找到 user1.dat 至 user4.dat，可手动选择文件或目录。", true);
            }
            if (!onSelect(first)) return status("已保留原来的编辑。");
            first.manual = manual;
            slots = manual ? [first, ...slots.filter(slot => !slot.manual)] : results;
            selected = first;
            renderSlots();
            const failed = results.filter(slot => slot.error).length;
            const copies = results.filter(slot => !slot.error && slot.copyOf).length;
            const found = `找到 ${results.length - failed - copies} 个存档${copies ? `、${copies} 个编辑副本` : ""}`;
            status(manual ? `已识别 ${first.name}` : `${found}${failed ? `，另有 ${failed} 个无法读取` : ""}。`, !!failed);
        } catch (error) {
            if (token === request) status("读取失败，请重新启动本地入口或手动选择文件。", true);
        }
    }

    async function readDirectory(folder, depth = 0) {
        const found = [];
        for await (const entry of folder.values()) {
            if (entry.kind === "file" && slotFile.test(entry.name)) found.push(await entry.getFile());
            if (entry.kind === "directory" && depth < 2 && subfolder.test(entry.name)) {
                found.push(...await readDirectory(entry, depth + 1));
            }
        }
        return found;
    }

    function scanFiles(files) {
        return scan(async () => (await files).filter(file => {
            if (!slotFile.test(file.name)) return false;
            const parents = (file.webkitRelativePath || "").split("/").slice(1, -1);
            return parents.length <= 2 && parents.every(name => subfolder.test(name));
        })
            .sort((left, right) => right.lastModified - left.lastModified));
    }

    async function chooseFolder() {
        if (!window.showDirectoryPicker) return get("folderInput").click();
        try {
            directory = await window.showDirectoryPicker({ mode: "read" });
            await scanFiles(readDirectory(directory));
        } catch (error) {
            if (error.name !== "AbortError") get("folderInput").click();
        }
    }

    function refresh() {
        if (local) return scan(async () => {
            const response = await fetch("slots.json", { cache: "no-store" });
            if (!response.ok) throw new Error("本地读取服务不可用");
            return response.json();
        });
        if (directory) return scanFiles(readDirectory(directory));
        return chooseFolder();
    }

    function openFile(file) {
        if (!file) return;
        if (!/\.dat$/i.test(file.name)) return status("请打开 .dat 格式的游戏存档。", true);
        return scan(() => [file], true);
    }

    function init(select) {
        onSelect = select;
        get("refreshBtn").onclick = refresh;
        get("fileInput").onchange = event => {
            openFile(event.target.files[0]);
            event.target.value = "";
        };
        get("folderInput").onchange = event => {
            directory = undefined;
            scanFiles(Array.from(event.target.files));
            event.target.value = "";
        };
        document.querySelectorAll("[data-open]").forEach(button => {
            button.onclick = button.dataset.open === "folder" ? chooseFolder : () => get("fileInput").click();
        });
        document.addEventListener("dragover", event => {
            event.preventDefault();
            document.body.classList.add("dragging");
        });
        document.addEventListener("dragleave", event => {
            if (!event.relatedTarget) document.body.classList.remove("dragging");
        });
        document.addEventListener("drop", event => {
            event.preventDefault();
            document.body.classList.remove("dragging");
            openFile(event.dataTransfer.files[0]);
        });
        if (local) {
            get("readMode").textContent = "本机自动查找";
            refresh();
            const heartbeat = setInterval(() => fetch("ping").catch(() => {
                clearInterval(heartbeat);
                status("本地读取服务已关闭。当前副本仍可导出。", true);
            }), 45000);
        }
    }

    window.SaveBrowser = { init, store };
})(window);
