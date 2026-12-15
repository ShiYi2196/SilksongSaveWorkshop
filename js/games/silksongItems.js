(function(window) {
    const skills = {
        "Silk Spear": "hasNeedleThrow", "Thread Sphere": "hasThreadSphere", Parry: "hasParry",
        "Silk Charge": "hasSilkCharge", "Silk Bomb": "hasSilkBomb", "Silk Boss Needle": "hasSilkBossNeedle"
    };

    const tools = {
        Compass: "罗盘", "Bone Necklace": "碎壳挂坠", "Rosary Magnet": "磁石胸针", "Weighted Anklet": "负重环带",
        "Barbed Wire": "棘刺手环", "Dead Mans Purse": "亡虫囊", "Shell Satchel": "壳囊", "Magnetite Dice": "磁石骰",
        Scuttlebrace: "迅捷脊锁", Wallcling: "登极握爪", "Musician Charm": "蛛丝弦", Sprintmaster: "丝速脚环",
        "Thief Charm": "窃贼印记", "Straight Pin": "直针", "Tri Pin": "三重镖", "Sting Shard": "蜇刺碎片",
        Tack: "钉刺", Harpoon: "长针", "Curve Claws": "弧爪", "Curve Claws Upgraded": "曲镰", "Shakra Ring": "投掷环",
        Pimpilo: "爆燃囊", "Conch Drill": "螺切刃", "WebShot Weaver": "丝弹 · 雪山", "WebShot Architect": "丝弹 · 建筑师",
        "WebShot Forge": "丝弹 · 熔炉之女", "Screw Attack": "掘洞钻", "Cogwork Saw": "机轮刃", "Cogwork Flier": "齿轮蜂",
        "Rosary Cannon": "念珠炮", "Lightning Rod": "电枢球", Flintstone: "燧石板", "Flea Brew": "跳蚤秘酿",
        "Lifeblood Syringe": "生质液瓶", Extractor: "储液针管", "Silk Snare": "陷阱设置器",
        "Mosscreep Tool 1": "德鲁伊之眼", "Mosscreep Tool 2": "德鲁伊双瞳", "Lava Charm": "熔岩钟",
        "Bell Bind": "护佑钟", "Poison Pouch": "花芯囊", "Fractured Mask": "裂痕面具", Multibind: "多重缚丝器",
        "White Ring": "织光仪", "Brolly Spike": "锯齿环", Quickbind: "注丝套针", "Spool Extender": "丝轴延展器",
        "Reserve Bind": "储备缚丝", "Dazzle Bind": "爪镜", "Dazzle Bind Upgraded": "双生爪镜", "Revenge Crystal": "记忆晶石",
        "Thief Claw": "撬赃钩", "Zap Imbuement": "伏特丝", "Quick Sling": "速射索", "Maggot Charm": "纯净花环",
        Longneedle: "长爪", "Wisp Lantern": "灵火提灯", "Flea Charm": "蚤母卵", "Pinstress Tool": "针徽",
        "Silk Spear": "丝之矛", "Thread Sphere": "灵丝风暴", Parry: "十字绣", "Silk Charge": "丝刃冲刺",
        "Silk Bomb": "符文之怒", "Silk Boss Needle": "苍白之爪"
    };

    const seaTools = {
        "Treasure Tracker": "寻宝仪", Dustpilo: "盐爆弹", "Deep Pearl": "深海珍珠", "Salt Satchel": "盐袋", Linecaster: "投线器"
    };

    const storage = {
        "Cogwork Flier": 4, "Cogwork Saw": 5, "Conch Drill": 8, "Curve Claws": 8, "Curve Claws Upgraded": 8,
        Dustpilo: 5, "Flea Brew": 3, "Lifeblood Syringe": 3, Flintstone: 3, Harpoon: 10, "Lightning Rod": 5,
        Pimpilo: 4, "Screw Attack": 9, "Shakra Ring": 10, "Silk Snare": 5, "Sting Shard": 6, "Straight Pin": 12,
        Tack: 5, "Tri Pin": 10, "WebShot Architect": 12, "WebShot Forge": 15, "WebShot Weaver": 8
    };
    const refills = { "Flea Brew": 30, "Lifeblood Syringe": 20 };

    function startingAmount(save, id) {
        if (id === "Fractured Mask" || id === "Reserve Bind") return 1;
        if (!Object.hasOwn(storage, id)) return 0;
        const level = Number.isInteger(save.ToolPouchUpgrades) ? Math.max(0, Math.min(4, save.ToolPouchUpgrades)) : 0;
        return Math.floor(storage[id] * (1 + level / 4));
    }

    const crests = {
        Hunter: ["猎手纹章", "1111000"], Hunter_v2: ["猎手纹章 II", "1111000"], Hunter_v3: ["猎手纹章 III", "1111000"],
        Reaper: ["收割者纹章", "1100101"], Wanderer: ["漫游者纹章", "1100011"], Warrior: ["野兽纹章", "11100"],
        Toolmaster: ["建筑师纹章", "1110000"], Witch: ["女巫纹章（巫妪）", "110001"], Spell: ["萨满纹章", "11100"],
        Cursed: ["诅咒状态", ""], Cloakless: ["无披风状态", ""],
        Seafarer: ["远航者纹章", "1100011"], Seafarer_v2: ["远航者纹章 II", "1100011"]
    };

    const collectables = {
        "Simple Key": "简易钥匙（简单钥匙）", "Crest Socket Unlocker": "忆境纪念盒", "Tool Metal": "制造金属", Pale_Oil: "苍白油",
        Mossberry: "苔莓", "Great Shard": "兽甲碎片", "Shard Pouch": "碎片包", "Silk Grub": "噬丝虫",
        Rosary_Set_Frayed: "朽损念珠串", Rosary_Set_Small: "念珠串", Rosary_Set_Medium: "念珠项链",
        Rosary_Set_Large: "沉甸甸的念珠项链", Rosary_Set_Huge_White: "苍白念珠项链", "Pristine Core": "纯净核心",
        "Architect Key": "建筑师钥匙", "Belltown House Key": "钟居钥匙", "Dock Key": "潜钟钥匙", "Slab Key": "罪石钥匙",
        "Ward Key": "白愈钥匙", "Ward Boss Key": "医师钥匙", "Dock Demo Key": "门钥匙（演示版）",
        "Broken SilkShot": "损坏的工具", "Cog Heart Pieces": "机心部件", "Shining Cog": "闪亮齿轮", "Fine Pin": "精制刺针",
        "Silver Bellclapper": "银光铃铛", "Rock Roller Item": "燧晶", "Common Spine": "棘刺芯", "Shell Flower": "花芯",
        "Pilgrim Rag": "朝圣者披肩", "Song Pilgrim Cloak": "圣咏披风", "Crow Feather": "破毛皮", "Skull King Fragment": "王冠碎片",
        "Ant Trapper Item": "草娃娃", "Beastfly Remains": "兽角碎片", "Broodmother Remains": "育母之眼", "Conchfly Remains": "螺蝇角",
        "Coral Chunk": "珊瑚碎片", "Coral Ingredient": "硬壳果", "Mossberry Stew": "苔莓浓汤", "Vintage Nectar": "陈年蜜露",
        "Pickled Roach Egg": "腌淤秽蛆", "Roach Corpse Item": "淤秽蟑螂内脏", "Enemy Morsel Seared": "烤焦的内脏",
        "Enemy Morsel Shredded": "切碎的内脏", "Enemy Morsel Speared": "穿透的内脏", "Extractor Machine Pins": "钢棘",
        "Courier Supplies": "送货员行囊", "Courier Supplies Gourmand": "送货员的熏肉", "Courier Supplies Mask Maker": "液状漆",
        "Courier Supplies Slave": "女王之卵", "Craw Summons": "鸦虫传唤令", Crawbell: "鸦虫钟巢", "Fixer Idol": "大黄蜂雕像",
        "Clover Heart": "双生之心", "Coral Heart": "硬壳之心", "Flower Heart": "花粉之心", "Hunter Heart": "猎手之心",
        "White Flower": "永绽花", "Wood Witch Item": "畸芽", "Snare Soul Bell Hermit": "隐者之魂",
        "Snare Soul Churchkeeper": "侍女之魂", "Snare Soul Swamp Bug": "追寻者之魂", "Blue Goop Jar": "生质液罐",
        Plasmium: "生质液", "Plasmium Blood": "生质血", "Plasmium Gland": "生质液腺", Growstone: "生衍石",
        "Grey Memento": "灰色忆痕", "Hunter Memento": "猎人忆痕", "Crowman Memento": "鸦虫忆痕", "Memento Garmond": "英雄忆痕",
        "Memento Seth": "守卫者忆痕", "Memento Surface": "地表忆痕", "Sprintmaster Memento": "飞毛腿忆痕",
        "R Ancient Egg": "神秘蛋", "R Bone Record": "骨卷轴", "R Librarian Melody Cylinder": "圣歌音筒",
        "R Psalm Cylinder": "圣咏音筒", "R Seal Chit": "圣咏诫律", "R Weaver Record": "符文竖琴", "R Weaver Totem": "编织者雕像",
        Quill: "羽毛笔", Dresses: "披风", "Tool Pouch&Kit Inv": "工具袋与制作匣", Farsight: "遥观仪", Materium: "物质库"
    };

    const seaCollectables = {
        "Bay Gull Egg": "格罗尔蛋", "Bay Island Lab Key": "研究者钥匙", "Bay Lightning Shield": "避雷球",
        "Bay Tavern Lookout Keepsake": "酒馆瞭望者的纪念物", "Bay Wayfinder Stone": "磁石", "Fishing Hook": "斯奎布拟饵（鱼钩）",
        "Fort Cell Key": "牢房钥匙", "Giant Gull Remains": "格罗尔翎羽", "Hornet House Flag": "劫掠者旗帜",
        "Linecaster Lures": "投线器饵具与网具", "Mansion Bedroom Key": "卧房钥匙", "Reelbug Memento": "捕捞者忆痕",
        Rosary_Set_Huge_Pearl: "珍珠簇", "Sub Hanging Shells": "彩贝挂饰"
    };

    const fishingRegions = {
        地下海: [
            ["Flit", "飞鳞", 2], ["Cucumber", "丘贡", 0], ["Hermit Basic", "壳隐士", 0], ["Hermit Pod", "荚隐士", 1],
            ["Hermit Point", "锥隐士", 1], ["Prawn Baby", "斯奎布幼虫", 0], ["Red Crab", "绯红格伦迪斯", 1],
            ["Sea Crab", "海洋克里格", 0], ["Sea Slug", "黏液虫", 0], ["Spindle", "纺鳍", 0], ["Urchin", "盐海胆", 0]
        ],
        溺亡海渊: [["Seahorse", "索莎", 0], ["Worm", "莉德拉", 1], ["Kelp Jelly", "劳玛", 1], ["Jelly", "海凝胶", 1]],
        "溺亡海渊 · 生质水域": [["Blue Jelly", "生质异化的凝胶", 2, 2], ["Deep Worm", "生质虫", 1, 2]],
        加莫加: [["Blue Prawn", "生质异化的斯奎布幼虫", 1, 2], ["Blue Tock", "水啄虫", 2, 2], ["Deep Jelly", "生质埃拉", 2, 2]],
        深水洞穴: [["Deep Fly", "贵妇纱虫", 2], ["Grand Jelly", "巨型海凝胶", 2]],
        苔藓石窟: [["Dragonfly", "潘德拉幼虫", 0], ["Moss", "苔蒲虫", 0]],
        髓骨洞窟: [["Bone Basic", "髓丘虫", 0], ["Bone Worm", "博恩", 1], ["Bone Worm Tiny", "恰斯克", 0], ["Rock", "熔甲虫", 1]],
        深坞: [["Rock Glow", "宝甲虫", 2], ["Tar Slug", "熔岩蛞蝓幼虫", 0]],
        远野: [["Bone Urchin", "斯库克林", 0]],
        灰沼: [["Chunky", "斯奎霸", 1], ["Greyrag", "破布虫", 0], ["Redleaf", "灰叶虫", 0]],
        甲木林: [["Kite", "曼达拉", 1], ["Pondskater", "滑水者幼虫", 0], ["Stick Insect", "水生碎裂者", 0]],
        罪途: [["Mucklip", "泥唇虫", 1], ["Scuttler", "疾走虫", 0]],
        腐汁泽: [["Goldsack", "金囊虫", 2], ["Mosquito Larva", "沼栖飞蚋幼虫", 0], ["Muckbaby", "沼蛆幼虫", 1], ["Swamp Worm", "莫格", 0]],
        腐臭水渠: [["Gourd", "戈拉格", 1], ["Mosquito Spit Larva", "酸涎飞蚋幼虫", 0]],
        罪石牢狱: [["Coralnut", "硬壳海胆", 0]],
        费伊山: [["Grand Iceflake", "巨型涅米奈特", 2], ["Iceflake", "涅米奈特", 1], ["Iceshard", "奥卡拉卡拉", 0]],
        圣堡工厂: [["Cauldron Bug", "斯梅格", 0], ["Shardswimmer", "碎甲鳍", 1]],
        圣堡: [["Angel", "天使鳍", 2], ["Gold Spindle", "镀金纺鳍", 1]],
        白湖: [["Long Kite", "芙露虫", 2], ["Redwing", "白翼虫", 0], ["White Flit", "芙蕾", 1]],
        火灵竹林: [["Wispcroak", "乌格利", 2]],
        织巢: [["Servitor", "仆从利斯", 2]],
        翠绿地: [["Cloverleaf", "绿叶虫", 1]],
        疾跑大师洞穴: [["Sail", "萨罗尼亚", 2]]
    };
    const fishing = Object.entries(fishingRegions).flatMap(([region, entries]) =>
        entries.map(([id, name, tier, lure]) => ({ id: `Reelbug ${id}`, name, region, tier, lure })));
    const lureKeys = [null, "hasLavaLure", "HasLocketLure"];

    const relics = [
        "Ancient Egg Abyss Middle", "Bone Record Bone_East_14", "Bone Record Greymoor_flooded_corridor",
        "Bone Record Understore_Map_Room", "Bone Record Wisp Top", "Librarian Melody Cylinder", "Psalm Cylinder Grindle",
        "Psalm Cylinder Hang", "Psalm Cylinder Librarian", "Psalm Cylinder Library Roof", "Psalm Cylinder Ward",
        "Seal Chit Aspid_01", "Seal Chit City Merchant", "Seal Chit Silk Siphon", "Seal Chit Ward Corpse",
        "Weaver Record Conductor", "Weaver Record Sprint_Challenge", "Weaver Record Weave_08", "Weaver Totem Bonetown_upper_room",
        "Weaver Totem Slab_Bottom", "Weaver Totem Witch"
    ];
    const seaRelics = {
        "Bone Record Bay Fort": "骨卷轴 · 劫掠者堡垒", "Psalm Cylinder Bay Kelp Caves": "圣咏音筒 · 溺亡海渊",
        "Seal Chit Bay Mansion Basement": "圣咏诫律 · 宅邸地下室"
    };
    const materium = {
        "Courier Supplies Generic": "送货员行囊", "Crow Feathers": "破毛皮", Crustnut: "硬壳果", Lifeblood: "生质液",
        Magnetite: "磁悬岩", "Pale Oil": "苍白油", "Rosary Big": "珍珠念珠", "Rosary Mid": "甲壳念珠", "Rosary Small": "念珠",
        "Shell Shard": "甲壳碎片", Silk: "灵丝", Smeltstone: "燧石", Voltstone: "电核石"
    };
    for (const key of ["Beastfly Remains", "Broodmother Remains", "Clover Heart", "Common Spine", "Coral Heart",
        "Courier Supplies Gourmand", "Courier Supplies Mask Maker", "Courier Supplies Slave", "Enemy Morsel Seared",
        "Enemy Morsel Shredded", "Enemy Morsel Speared", "Extractor Machine Pins", "Flower Heart", "Hunter Heart",
        "Mossberry", "Mossberry Stew", "Pickled Roach Egg", "Pilgrim Rag", "Plasmium Blood", "Roach Corpse Item",
        "Rock Roller Item", "Shell Flower", "Silver Bellclapper", "Skull King Fragment", "Snare Soul Bell Hermit",
        "Snare Soul Churchkeeper", "Snare Soul Swamp Bug", "Song Pilgrim Cloak", "Tool Metal", "Vintage Nectar"]) {
        materium[key] = collectables[key];
    }
    const seaMaterium = { "Bay Gull Egg": "格罗尔蛋", "Groll Plume": "格罗尔翎羽", "Rosary Pearl": "珍珠", Salt: "盐" };

    const resources = {
        geo: "念珠", ShellShards: "甲壳碎片", heartPieces: "面具碎片", silkSpoolParts: "灵丝轴碎片", maxHealthBase: "基础面具上限",
        maxHealth: "当前面具上限", health: "当前生命", healthBlue: "蓝血", silk: "灵丝", silkMax: "灵丝上限", silkRegenMax: "丝之心",
        ToolPouchUpgrades: "工具袋升级", ToolKitUpgrades: "制作匣升级", nailUpgrades: "织针磨砺", QuillState: "羽毛笔颜色",
        hasQuill: "羽毛笔", hasJournal: "猎人日志", hasDash: "疾风步", hasWalljump: "蛛攀术", hasHarpoonDash: "飞针冲刺",
        hasSuperJump: "灵丝升腾", hasBrolly: "飘泊者披风", hasDoubleJump: "幻羽披风", hasChargeSlash: "蓄力斩",
        hasNeedolin: "织忆弦针", HasBoundCrestUpgrader: "风灵谣", HasSlabKeyA: "怠惰之钥", HasSlabKeyB: "异端之钥", HasSlabKeyC: "叛教之钥"
    };
    const seaResources = {
        hasLavaLure: "熔岩饵", HasLocketLure: "蓝血饵", LinecasterToolState: "投线器当前鱼饵", upgradedSeafarerCrest: "远航者纹章升级",
        DeskPlacedReelbugList: "书桌水生虫清单",
        UnlockedBaySubmersible: "潜水器", SubmersibleInstalledShells: "已安装彩贝挂饰", BelltownHouseFlagInstalled: "已悬挂劫掠者旗帜",
        hugeGullPlumeState: "格罗尔翎羽状态", TavernDiceGameBank: "酒馆骰局资金"
    };
    const seaMaps = {
        HasBayTownMap: "纺络湾地图", HasBaySeaMap: "地下海地图", HasBayFortMap: "劫掠者堡垒地图",
        HasBlueIslandMap: "加莫加地图", HasBayGalleonMap: "无畏号地图", HasBayKelpForestMap: "溺亡海渊地图"
    };

    function hasSea(save) {
        const version = /^(\d+)\.(\d+)/.exec(save.version);
        if (version) return Number(version[1]) > 1 || (version[1] === "1" && Number(version[2]) >= 1);
        return Object.hasOwn(save, "upgradedSeafarerCrest") || !!save.ReelbugsDeposited || Object.hasOwn(save, "HasBaySeaMap");
    }

    window.SilksongItems = {
        skills, tools, seaTools, crests, collectables, seaCollectables, relics, seaRelics, materium, seaMaterium,
        resources, seaResources, seaMaps, hasSea, startingAmount, refills,
        fishing, lureKeys, fishCapacity: 99,
        reelbugs: Object.fromEntries(fishing.map(fish => [fish.id, fish.name]))
    };
})(window);
