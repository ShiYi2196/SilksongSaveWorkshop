(function(window) {
    const game = window.GAMES.silksong;
    const catalog = window.SilksongItems;
    const quests = {
        "Courier Bay Access Pt2": "失落之海 · 后续", "Courier Bay Access": "失落之海", "Courier Delivery Bay": "纺络湾补给",
        "Bay Donation 1": "济困扶危", "Bay Donation 2": "重建海湾", "Bay Gull Eggs": "格罗尔蛋采集",
        "Retrieve Fishing Hooks": "取回斯奎布拟饵", "Obtain Lightning Shield": "漂流之虫", "Bay Linecaster": "捕捞者仪式",
        "Giant Gull Hunt": "贪食者阿伯沙姆", "Bay Crest": "大海的力量 I", "Bay Crest Pt2": "大海的力量 II",
        "Bay Crest Pt3": "大海的力量 III", "Bay Final Treasure": "悲恸之海 I", "Bay Final Treasure 2": "悲恸之海 II",
        "Bay Final Treasure Final": "悲恸之海 III"
    };

    const seaSections = [
        {
            category: "悲恸之海 · 工具与纹章", unit: 1,
            items: [
                ...Object.entries(catalog.seaTools).map(([toolId, name]) => ({ name, toolId })),
                { name: "远航者纹章", crestId: "Seafarer" },
                { name: "远航者纹章升级", key: "upgradedSeafarerCrest", inventoryKey: "ToolEquips/Seafarer_v2" }
            ]
        },
        {
            category: "悲恸之海 · 地图", unit: 0,
            items: Object.entries(catalog.seaMaps).map(([key, name]) => ({ key, name }))
        },
        {
            category: "悲恸之海 · 祈愿与任务阶段", unit: 0,
            items: Object.entries(quests).map(([id, name]) => ({
                name, customCheck: save => save.QuestCompletionData?.savedData?.some(entry =>
                    entry.Name === id && (entry.Data?.IsCompleted || entry.Data?.WasEverCompleted))
            }))
        },
        {
            category: "悲恸之海 · 遗物", unit: 0,
            items: Object.entries(catalog.seaRelics).map(([id, name]) => ({
                name, inventoryKey: `Relics/${id}`, customCheck: save => save.Relics?.savedData?.some(entry => entry.Name === id && entry.Data?.IsCollected)
            }))
        },
        {
            category: "悲恸之海 · 钓鱼与饵具", unit: 0,
            items: catalog.lureKeys.filter(Boolean).map(key => ({ key, name: catalog.seaResources[key] }))
        },
        {
            category: "悲恸之海 · 钓鱼 · 水生虫（持有或已陈列）", unit: 0, collapsed: true,
            items: Object.entries(catalog.reelbugs).map(([id, name]) => ({
                name, inventoryKey: `Collectables/${id}`, checkCollectables: (items, save) => items[id]?.Amount > 0 ||
                    save.ReelbugsDeposited?.savedData?.some(entry => entry.Name === id && entry.Data?.IsDeposited)
            }))
        }
    ];

    game.getCompletionMap = function(save) {
        let sections = this.completionMap;
        if (Number.isInteger(save.silkRegenMax)) {
            sections = sections.flatMap(section => section.category === "丝之心" ? [
                { category: "丝之心", key: "silkRegenMax", max: 3, unit: 1, items: ["+1", "+2", "+3"] },
                { ...section, category: "丝之心 · 拾取位置", unit: 0 }
            ] : section);
        }
        return catalog.hasSea(save) ? [...seaSections, ...sections] : sections;
    };

    game.getToolsMap = function(save) {
        const tools = window.CoreUtils.buildMap(save.Tools?.savedData);
        for (const [id, flag] of Object.entries(catalog.skills)) {
            if (save[flag]) tools[id] = { ...tools[id], IsUnlocked: true };
        }
        for (const [id, data] of Object.entries(tools)) {
            if (data?.IsHidden) delete tools[id];
        }
        return tools;
    };

    game.seaJournal = [
        ["Saltspore", "盐孢", 30], ["Gull Small", "格罗尔", 25], ["Gull Mid", "肥胖格罗尔", 10],
        ["Prawn", "斯奎布", 12], ["Prawn Kelp", "绿藻斯奎布", 10], ["Squid", "库特勒", 10],
        ["Squid Blueblood", "生质异化的库特勒", 8], ["Clam Air", "鼓风蚌", 8], ["Clam Goomba", "蚌兽", 8],
        ["Catcher", "钩隐士", 12], ["Catcher Long", "叉隐士", 10], ["Catcher Fly", "翼隐士", 8],
        ["Woodtock Small", "爬行啄虫", 8], ["Woodtock Large", "潜行啄虫", 6], ["Flying Reelbug", "跃水飞鳞", 40],
        ["Jelly Giant", "劳穆", 4], ["Jelly Tiny", "劳拉", 40], ["Pirate Hookshot", "钩索劫掠者", 32],
        ["Pirate Fly", "火炮劫掠者", 32], ["Pirate Hookfly", "桅蝇劫掠者", 15], ["Pirate Crab", "钳爪劫掠者", 12],
        ["Pirate Huge", "班头劫掠者", 2], ["Pirate Cannonball", "投掷劫掠者", 12], ["Gull Boss", "贪食者阿伯沙姆", 1],
        ["Pirate Boss Kelp", "恐怖之爪", 1], ["Pirate Boss", "蓝血船长", 1],
        ["Blueblood Whale", "生质拉克斯", 1], ["Blueblood Angel", "生质迪娅", 1]
    ].map(([key, name, killsRequired]) => ({ key, name, killsRequired, sea: true }));

    game.seaLockets = [
        { pos: "纺络湾 · 商店", key: "PurchasedBayMemoryLocket", type: "Shop" },
        { pos: "劫掠者堡垒", key: "Bay_Fort_Sub", pickupId: "BayFortMemoryLocket", type: "Pickup" },
        { pos: "捕捞者仪式", key: "Bay Linecaster", type: "Quest" }
    ];
})(window);
