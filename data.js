// data.js
const PEST_DB = [
    { id: 1, name: "秋行軍蟲", genus: "Spodoptera", species: "frugiperda", hint: "2019入侵 / 寄主廣(玉米)", type: "fly", speed: 1.0 },
    { id: 2, name: "荔枝椿象", genus: "Tessaratoma", species: "papillosa", hint: "危害龍眼 / 卵期寄生蜂防治", type: "tank", speed: 0.5 },
    { id: 3, name: "入侵紅火蟻", genus: "Solenopsis", species: "invicta", hint: "攻擊強 / 多蟻后 / 國家級防治", type: "ground", speed: 0.8 },
    { id: 4, name: "西方花薊馬", genus: "Frankliniella", species: "occidentalis", hint: "傳播病毒(TSWV) / 高抗藥性", type: "small", speed: 1.2 },
    { id: 5, name: "東方果實蠅", genus: "Bactrocera", species: "dorsalis", hint: "果樹大敵 / 甲基丁香油", type: "fly", speed: 1.5 },
    { id: 6, name: "瓜實蠅", genus: "Bactrocera", species: "cucurbitae", hint: "危害瓜類 / 克蠅香", type: "fly", speed: 1.5 },
    { id: 7, name: "斜紋夜蛾", genus: "Spodoptera", species: "litura", hint: "性費洛蒙 / 雜食夜行", type: "fly", speed: 1.0 },
    { id: 8, name: "甜菜夜蛾", genus: "Spodoptera", species: "exigua", hint: "蔥仔管蟲 / 抗藥性極強", type: "fly", speed: 1.1 },
    { id: 9, name: "小菜蛾", genus: "Plutella", species: "xylostella", hint: "十字花科 / 抗藥性之王", type: "small", speed: 0.9 },
    { id: 10, name: "銀葉粉蝨", genus: "Bemisia", species: "argentifolii", hint: "傳播雙生病毒 / 煤煙病", type: "small", speed: 0.7 },
    { id: 11, name: "非洲菊斑潛蠅", genus: "Liriomyza", species: "trifolii", hint: "繪圖蟲 / 黃色黏板", type: "fly", speed: 1.3 },
    { id: 12, name: "褐飛蝨", genus: "Nilaparvata", species: "lugens", hint: "水稻害蟲 / 傳播矮化病", type: "small", speed: 1.0 },
    { id: 13, name: "甘藷蟻象", genus: "Cylas", species: "formicarius", hint: "甘藷發苦 / 性費洛蒙", type: "ground", speed: 0.8 },
    { id: 14, name: "柑橘木蝨", genus: "Diaphorina", species: "citri", hint: "傳播黃龍病(HLB)唯媒介", type: "small", speed: 1.0 },
    { id: 15, name: "埃及斑蚊", genus: "Aedes", species: "aegypti", hint: "登革熱 / 嘉義以南 / 室內", type: "fly", speed: 1.4 },
    { id: 16, name: "白線斑蚊", genus: "Aedes", species: "albopictus", hint: "登革熱 / 全台分佈 / 室外", type: "fly", speed: 1.4 },
    { id: 17, name: "三斑家蚊", genus: "Culex", species: "tritaeniorhynchus", hint: "日本腦炎 / 豬為增幅宿主", type: "fly", speed: 1.2 },
    { id: 18, name: "熱帶家蚊", genus: "Culex", species: "quinquefasciatus", hint: "居家常見 / 斑氏絲蟲病", type: "fly", speed: 1.2 },
    { id: 19, name: "玉米象", genus: "Sitophilus", species: "zeamais", hint: "常見米蟲 / 象鼻狀口器", type: "ground", speed: 0.6 },
    { id: 20, name: "平腹小蜂", genus: "Anastatus", species: "japonicus", hint: "荔枝椿象天敵 / 卵寄生蜂", type: "friendly", speed: 2.0 }
];
