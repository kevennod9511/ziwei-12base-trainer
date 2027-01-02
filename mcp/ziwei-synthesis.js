/**
 * ziwei-synthesis.js — 任意真盘「果菜汁合成拆解 · 立太极12宫换算 · 五层盘级事件量级推演」同构引擎
 *
 * 特性：
 * - 零外部依赖，兼容浏览器 <script> (window.ZiweiSynthesis) 与 Node.js CommonJS
 * - 严格遵守三合紫微底层算理红线：
 *   1. 严分本命态度 vs 运限现象（本命绝不直断具体日期事件）
 *   2. 空宫逢四煞（羊陀火铃）或文昌文曲（含运限羊陀踩入）当场阻断借星
 *   3. 运限动态筹码仅取三组（四化 / 运限禄羊陀 / 流年鸾喜），小限按虚岁平行独立绝不与流年混叠禄存
 *   4. 四化「起于忌，终于禄」，禄随忌走只补化忌本宫，绝不补被忌冲对宫
 *   5. 疾厄宫逢化禄/禄存一律按身体代谢与健康提醒解，严禁写发财串味
 *   6. 员工宫位严分：老板自掏腰包直管员工看子女宫，平级同事与职场下属看仆役宫叠官禄宫
 * - 全部表层白话输出保证零括号、零黑话缩写、零破折号鸡汤，底层盘面依据收进结构化推导数组
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./ziwei-core.js"),
      require("./star-dictionary.js")
    );
  } else {
    root.ZiweiSynthesis = factory(root.ZiweiPureCore, root.ZiweiStarDict);
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function (Core, Dict) {
  "use strict";

  if (!Core || !Dict) {
    return {};
  }

  // =========================================================================
  // 1. 表层白话洁净清洗器与通用辅助
  // =========================================================================
  function cleanSurfaceProse(raw) {
    return String(raw == null ? "" : raw)
      .replace(/[（(][^）)]*[）)]/g, "")
      .replace(/[【\[][^】\]]*[】\]]/g, "")
      .replace(/[()（）【】\[\]]/g, "")
      .replace(/——/g, "，")
      .replace(/←/g, "、")
      .replace(/\s+/g, " ")
      .replace(/，+/g, "，")
      .replace(/。+/g, "。")
      .replace(/，。/g, "。")
      .replace(/^，|，$/g, "")
      .trim();
  }

  function joinZh(arr, sep) {
    const list = (arr || []).filter(Boolean);
    if (!list.length) return "";
    if (list.length === 1) return list[0];
    if (sep) return list.join(sep);
    if (list.length === 2) return `${list[0]}和${list[1]}`;
    return `${list.slice(0, -1).join("、")}和${list[list.length - 1]}`;
  }

  function stripGong(name) {
    return String(name || "").trim().replace(/宫$/, "");
  }

  function fullGong(name) {
    const s = stripGong(name);
    if (!s) return "";
    return s === "命" ? "命宫" : `${s}宫`;
  }

  function normKey(name) {
    const s = stripGong(name).replace(/^交友$/, "仆役");
    return s === "命" ? "命宫" : s;
  }

  // =========================================================================
  // 2. 十二基本盘定位、14主星精简果菜汁画像与双星化学反应表
  // =========================================================================
  const ZIWEI_BASIC_CHART_MAP = {
    "子": "紫微在子基本盘，紫微独坐于子面对对宫贪狼，整盘主星分布偏清爽分明，做事讲究格调与体面，外在机会多半靠人际往来和拓展打开",
    "午": "紫微在午基本盘，紫微在午宫庙旺独坐面对贪狼，先天带着较强的掌控欲与舞台感，往往需要靠自身主见撑起局面并借团队放大成果",
    "丑": "紫微在丑基本盘，紫微与破军同宫，先天自带一边想稳住大局、一边又忍不住推翻重来的开拓气质，人生节奏多半在破旧立新中拉开差距",
    "未": "紫微在未基本盘，紫微与破军在未宫相逢，骨子里兼具统筹视野与打破常规的冲劲，既看重体面秩序，又愿意在关键节点果断换赛道",
    "寅": "紫微在寅基本盘，紫微与天府双帝星同宫，底子偏厚重稳健，做事既要高度也要安全垫，适合长期积累搭建自己的稳定盘子",
    "申": "紫微在申基本盘，紫微与天府同宫在申，兼顾大局统筹与务实守成，抗波动能力较强，越往后越吃经验沉淀与资源整合",
    "卯": "紫微在卯基本盘，紫微与贪狼同宫，既有向上攀登的格局心，又有极强的人情洞察与审美欲望，很适合把个人魅力转化为现实资源",
    "酉": "紫微在酉基本盘，紫微与贪狼在酉宫相遇，天生对品质、人脉与机会非常敏锐，只要守住节奏与边界，很容易凭资源撬动局面",
    "辰": "紫微在辰基本盘，紫微与天相落在罗网之地，行事既讲体面又顾及制度协调，前期常有束手束脚之感，冲破框框后更能展现组织力",
    "戌": "紫微在戌基本盘，紫微与天相同宫在戌，骨子里讲原则、重体面也爱帮人协调，需要主动挑大梁打破条条框框，才能把格局彻底放开",
    "巳": "紫微在巳基本盘，紫微与七杀同宫，化煞为权的决断力突出，执行干脆不拖泥带水，遇事敢拍板扛责，适合在硬仗里拿结果",
    "亥": "紫微在亥基本盘，紫微与七杀在亥宫相会，外表沉稳有章法，骨子里果断刚强，碰到难啃的硬骨头反而能激发出统筹与攻坚的狠劲"
  };

  const SINGLE_STAR_TRAIT = {
    "紫微": { core: "自带统筹全局与爱惜羽毛的统领气场，喜欢自己掌握方向感，也极度看重身边团队和贵人的配合", weak: "容易端着架子或耳根偏软，单打独斗时反而显得孤立费劲" },
    "天机": { core: "脑筋转得极快、擅长拆解逻辑和规划应变，总能第一时间看到多套备选方案", weak: "心思停不下来，容易想得多做得散，在关键路口反复摇摆消耗心力" },
    "太阳": { core: "性格坦荡直爽、乐于照亮和照顾身边人，喜欢在台面上凭本事赢口碑", weak: "落陷时付出多回报慢，容易替人操心扛事到精力透支" },
    "武曲": { core: "务实讲效率、认死理也认结果，执行力硬核，看问题习惯直接落到真实回报和账目上", weak: "脾气偏硬不懂委婉，情绪压力大时容易自己闷头硬扛" },
    "天同": { core: "温和重感受、懂得体谅人也看重生活舒适度，擅长用柔劲化解僵局", weak: "顺境时容易安于现状拖延起步，往往要逼到关口才真正发力" },
    "廉贞": { core: "既有社交手腕与审美情调，又对规矩底线极度敏感，属于刚柔并济、自律感很强的类型", weak: "心里规矩太严时容易跟自己或环境较劲，遇煞更需严防文书合规纠纷" },
    "天府": { core: "沉稳大气、注重安全感与长线留存，天生具备守成、兜底和管家理账的厚重底气", weak: "有时偏保守求稳，宁可慢慢攒也不爱冒无把握的险" },
    "太阴": { core: "细腻敏感、善于观察细节与长线蓄力，看重居家安稳与暗中沉淀实力", weak: "落陷时容易心里藏事、敏感内耗，凡事要等稳妥落地才肯放心" },
    "贪狼": { core: "好奇心旺、擅社交、有野心也懂人情世故，能把兴趣、人脉和审美玩成筹码", weak: "胃口大、想同时抓的事太多，若不够专注容易分散火力" },
    "巨门": { core: "观察力犀利、追根究底，擅长靠专业口才、深挖漏洞和研究门槛安身立命", weak: "容易先从防备和挑错看问题，沟通语气偏直时易招误会口舌" },
    "天相": { core: "注重体面形象、擅长居中协调与按章办事，天生具备靠谱幕僚和桥梁气质", weak: "过于在乎周围环境风向和他人评价，遇事容易犹豫难拍板" },
    "天梁": { core: "自带老成持重与照顾庇荫人的原则感，遇到难题反而沉得住气，擅长逢凶化吉", weak: "有时爱讲道理、操心过度，先经历波折再显出底气" },
    "七杀": { core: "干脆利落、敢冲敢扛，面对高压和陌生局面从不怯场，拿结果的速度极快", weak: "性子急、不爱拖泥带水，缺少缓冲时容易与人硬碰硬" },
    "破军": { core: "充满破旧立新的变革劲头，不甘于平淡重复，敢把旧摊子推翻重做新局", weak: "先破后立的过程起伏偏大，容易在铺开太大时出现阶段性消耗" }
  };

  // 双星同宫化学反应（严格以前星为主、后星为辅）
  const DOUBLE_STAR_TRAIT = {
    "紫微+天府": "紫微为主、天府为辅，大局统筹与务实守成并重，做事既讲高度又留安全垫，属于底盘很厚重的稳健配置",
    "紫微+贪狼": "紫微为主、贪狼为辅，把尊贵格局与社交欲望拧成一股绳，既要体面地位又懂人情活络，极擅把人脉转化为现实筹码",
    "紫微+天相": "紫微为主、天相为辅，把掌舵威严与制度协调融在一起，做事既讲体面也懂照顾大局平衡，需要跳出条框才能完全放开手脚",
    "紫微+七杀": "紫微为主、七杀为辅，帝星驾驭战将，化冲劲为决断权柄，做事雷厉风行敢拍板，遇到硬仗反而最能出成绩",
    "紫微+破军": "紫微为主、破军为辅，一边追求掌控秩序、一边又带着强力革新的冲动，适合在既有格局上做大刀阔斧的迭代升级",
    "天机+太阴": "天机为主、太阴为辅，灵活盘算配上细腻耐力，做事讲究步步为营、藏锋蓄力，擅长在细节里找出稳妥出路",
    "天机+巨门": "天机为主、巨门为辅，思维敏捷加上追根究底的分析力，看问题一针见血，极擅靠策划、研究和专业表达突围",
    "天机+天梁": "天机为主、天梁为辅，聪明善算又守着厚道原则，属于典型的军师谋士型组合，擅长替复杂局面找既合规又稳妥的解法",
    "太阳+太阴": "太阳为主、太阴为辅，台面热忱与私下细腻并存，看问题能兼顾宏大视野与落地细节，但也容易在急与慢、动与静之间反复拉扯",
    "太阳+巨门": "太阳为主、巨门为辅，坦荡表达配上深度钻研，讲话有穿透力也讲逻辑，适合靠专业宣讲、对外谈判或跨界传播打开声势",
    "太阳+天梁": "太阳为主、天梁为辅，公心原则与热忱担当合二为一，自带专业权威和照顾人的口碑，适合做顾问、技术带头或公共背书",
    "武曲+天府": "武曲为主、天府为辅，执行赚钱与稳妥守库双双在线，既能实打实把效益干出来，又懂得把成果稳稳攒成家底",
    "武曲+贪狼": "武曲为主、贪狼为辅，硬核执行配上扩张野心，目标感明确且不甘小富，属于越往中后期沉淀越值钱的厚积薄发型配置",
    "武曲+天相": "武曲为主、天相为辅，把刚硬实干装进体面协调的壳子里，既有拿结果的狠劲，又能按规矩把合作关系维护妥当",
    "武曲+七杀": "武曲为主、七杀为辅，两股刚硬实干的劲头叠加，执行极快、抗压极强，但遇事容易太直太硬，需要刻意给自己留出转圜缓冲",
    "武曲+破军": "武曲为主、破军为辅，实干效率配上大开大合的革新冲劲，花钱和投入都敢下重手，成败关键在于提前算清底线与回款周期",
    "天同+太阴": "天同为主、太阴为辅，温和舒展配上细腻审美，待人柔和懂得照顾情绪，过日子和做事都偏爱从容体面、润物细无声的节奏",
    "天同+巨门": "天同为主、巨门为辅，外表随和亲切，心里其实敏感爱琢磨、容易憋着话反复想，把心里顾虑摊开沟通反而更能顺畅推进",
    "天同+天梁": "天同为主、天梁为辅，温和福气遇上原则庇荫，自带逢凶化吉与厚道人缘，处事不急不躁，越到关键时刻越显定力",
    "廉贞+天府": "廉贞为主、天府为辅，把精明手腕、原则自律装进天府的厚重安全垫里，能进能守，既有对外博弈的本事又有守住底线的城府",
    "廉贞+贪狼": "廉贞为主、贪狼为辅，双重交际与魅力能量交汇，人缘活络、审美敏锐、敢想敢闯，只要收住情绪与边界就很能聚人气",
    "廉贞+天相": "廉贞为主、天相为辅，原则边界遇上体面协调，在人情和规矩之间拿捏得很细致，守住合约合规底线便能左右逢源",
    "廉贞+七杀": "廉贞为主、七杀为辅，自律刚毅配上果断冲锋，敢在高压环境里挑大梁拼出一条血路，越是关键硬仗越能稳住阵脚",
    "廉贞+破军": "廉贞为主、破军为辅，一方面爱按自己规矩来、一方面又忍不住推倒重做，打破沉闷的能力极强，平时更要注意控制情绪和节奏"
  };

  // 宫位与星曜结合时的防串味提示
  function isHealthPalace(palaceKey) {
    return normKey(palaceKey) === "疾厄";
  }

  const HEALTH_STAR_TRAIT = {
    "紫微": "先天体质底子偏厚重，重点留心脾胃消化与作息透支带来的倦怠",
    "天机": "神经系统偏敏感、思虑易过劳，压力大时最先反映在睡眠、肝胆和四肢紧绷上",
    "太阳": "精力燃烧快，过劳时容易上火、偏头痛、眼目酸胀或血压心脑负荷偏重",
    "武曲": "肺部呼吸、筋骨关节与嗓音偏敏感，遇身体不适习惯自己闷头硬扛",
    "天同": "体质偏温和，重点防范代谢偏慢、水湿积聚、久坐发胖或泌尿调理问题",
    "廉贞": "情绪绷紧与熬夜最容易触发内火、皮肤过敏、血液循环或免疫波动",
    "天府": "先天抗压兜底能力较好，主要注意饮食过量、脾胃湿热与中后期代谢负担",
    "太阴": "体质偏细腻偏寒湿，情绪郁结时容易影响睡眠、内分泌和肠胃吸收",
    "贪狼": "精力消耗于应酬与夜生活时，最需留意肝胆代谢、肾气透支与作息失衡",
    "巨门": "口腔咽喉、肠胃消化与焦虑引起的躯体紧绷较为敏感，忌边生气边吃饭",
    "天相": "皮肤、泌尿与水液代谢相对敏感，平时多喝温水、少熬夜更能稳住状态",
    "天梁": "天生恢复力与调理底气较强，即便遇小毛病也多半能借规范养护慢慢稳住",
    "七杀": "呼吸系统、外伤磕碰与急性劳损需多留意，运动和出行切忌图快冒失",
    "破军": "耗神消耗较快、作息容易大起大落，最怕长期透支后突然集中爆发疲惫"
  };

  function getMajorPairDesc(majorStars, isHealth) {
    if (!majorStars || !majorStars.length) return "";
    if (isHealth) {
      const names = majorStars.map((s) => s.name);
      const primary = HEALTH_STAR_TRAIT[names[0]] || `${names[0]}主导体质底色，注意规律作息与常规体检`;
      const secondary = names[1] && HEALTH_STAR_TRAIT[names[1]] ? `；同宫${names[1]}也提示${HEALTH_STAR_TRAIT[names[1]]}` : "";
      return `${joinZh(names)}落疾厄位，${primary}${secondary}`;
    }
    if (majorStars.length >= 2) {
      const n1 = majorStars[0].name;
      const n2 = majorStars[1].name;
      const key = `${n1}+${n2}`;
      const revKey = `${n2}+${n1}`;
      const base = DOUBLE_STAR_TRAIT[key] || DOUBLE_STAR_TRAIT[revKey] || `${n1}为主、${n2}为辅相互配合`;
      const weakNames = majorStars.filter((s) => ["平", "不", "陷"].includes(s.brightness)).map((s) => s.name);
      const brightNote = weakNames.length
        ? `，不过${joinZh(weakNames)}当前亮度偏弱，发挥起来会多一层费力磨合`
        : "，星曜亮度得力，原本的优势更容易顺畅摊开";
      return `${base}${brightNote}`;
    }
    const s = majorStars[0];
    const prof = SINGLE_STAR_TRAIT[s.name] || { core: `${s.name}独坐主导`, weak: "需要借三方四正配合" };
    const isStrong = ["庙", "旺"].includes(s.brightness);
    const isWeak = ["平", "不", "陷"].includes(s.brightness);
    if (isHealth && s.name === "武曲") {
      return "武曲在此不当财星看，主要体现为体质偏硬朗紧绷、肺部呼吸或筋骨关节容易劳损，遇压力习惯自己硬扛";
    }
    if (isStrong) {
      return `${s.name}庙旺独坐，${prof.core}`;
    }
    if (isWeak) {
      return `${s.name}亮度偏弱独坐，${prof.core}，同时要注意${prof.weak}`;
    }
    return `${s.name}独坐，${prof.core}`;
  }

  // 针对特定宫位修正同宫辅煞与四化语境（铁律：疾厄宫见禄存/化禄严禁写发财）
  function describeAuxAndMutagens(palace, focusPalaceKey, overlayData, activeLayer) {
    const health = isHealthPalace(focusPalaceKey);
    const parts = [];

    const jiNames = (palace.jiStars || []).map((s) => s.name);
    const luMaNames = (palace.luMaStars || []).map((s) => s.name);
    const luanNames = (palace.luanXiStars || []).map((s) => s.name);
    const shaNames = (palace.shaStars || []).map((s) => s.name);

    const hasLuCun = luMaNames.includes("禄存");
    const hasTianMa = luMaNames.includes("天马");
    const fourSha = shaNames.filter((n) => ["擎羊", "陀罗", "火星", "铃星"].includes(n));
    const kongJie = shaNames.filter((n) => ["地空", "地劫"].includes(n));

    if (jiNames.length) {
      const hasZuoYou = jiNames.some((n) => n === "左辅" || n === "右弼");
      const hasKuiYue = jiNames.some((n) => n === "天魁" || n === "天钺");
      const hasChangQu = jiNames.some((n) => n === "文昌" || n === "文曲");
      const jiBits = [];
      if (hasZuoYou) jiBits.push(health ? "左辅右弼同宫容易让小毛病反复牵连或需要反复调理" : "得左辅右弼帮衬，做事多一分团队助力与缓冲余地");
      if (hasKuiYue) jiBits.push(health ? "有天魁天钺照拂，身体不适时更容易遇到靠谱医生与合适调理门路" : "有天魁天钺贵人提点，关键时候常能遇到现成机会或长辈搭手");
      if (hasChangQu) jiBits.push(health ? "带文昌文曲主神经思虑偏细，压力一大容易睡不好或情绪紧绷" : "带文昌文曲加持，表达条理、文书功底与审美细致度更占优势");
      if (jiBits.length) parts.push(jiBits.join("；"));
    }

    if (hasLuCun) {
      if (health) {
        parts.push("本宫坐禄存，在疾厄位切忌当成旺运加分看，反而提示身体容易代谢偏慢、湿热积聚或因压力憋出慢性负担，平时要管住饮食作息并按时体检");
      } else {
        parts.push("同宫坐着禄存，像自带一座稳妥的资源垫底，不过前后羊陀相夹也会让你在这件事上天生偏谨慎、爱把资源攥在自己手里");
      }
    }
    if (hasTianMa) {
      parts.push(health ? "带天马主作息奔波消耗，劳累过头更容易诱发不适" : "同宫见天马，带着明显的走动、奔波与向外开拓信号，动起来反而更能打开局面");
    }
    if (luanNames.length) {
      parts.push(health ? `带有${joinZh(luanNames)}，在健康层面要留意见血、外伤或微创小处理，平时操作留神安全` : `带有${joinZh(luanNames)}，能明显柔和宫位气氛，增添人缘喜气与对外曝光度`);
    }

    if (fourSha.length) {
      const shaDesc = [];
      if (fourSha.includes("擎羊")) shaDesc.push(health ? "擎羊提示外伤割碰或急性发炎风险" : "擎羊带来直冲破局的干劲，但也容易因为嘴快或太急引发正面摩擦");
      if (fourSha.includes("陀罗")) shaDesc.push(health ? "陀罗提示慢性劳损、旧疾拖延或恢复偏慢" : "陀罗带来反复纠结、拖泥带水和慢磨拉扯，最怕越想越卡壳");
      if (fourSha.includes("火星")) shaDesc.push(health ? "火星提示上火发炎或突发急症信号" : "火星带来爆发力与急躁情绪，顺风时起势很快，逆风时容易上头冲动");
      if (fourSha.includes("铃星")) shaDesc.push(health ? "铃星提示闷在体内的隐性劳损或需要微创调理" : "铃星属于心里暗暗憋着较劲，遇事不轻易发作但心里记得很深");
      parts.push(shaDesc.join("，"));
    }

    if (kongJie.length) {
      if (health) {
        parts.push(`同宫见${joinZh(kongJie)}，在疾厄宫反而属于减负信号，不少虚惊一场的身体隐患容易半路消散减轻`);
      } else {
        parts.push(`同宫带${joinZh(kongJie)}，创意和跳脱思路很强，但在现实兑现上容易在阶段尾声出现落空或利润回吐，讲究见好就收、提前落袋`);
      }
    }

    // 收集本宫激活的四化（生年 + 运限动态）
    const mutTexts = [];
    const allNatalStars = [...(palace.majorStars || []), ...(palace.jiStars || [])];
    for (const s of allNatalStars) {
      if (s.mutagen) {
        mutTexts.push(formatMutagenPlain("生年", s.name, s.mutagen, health, activeLayer));
      }
    }
    if (overlayData && overlayData.dynSihuaByStar) {
      for (const [starName, list] of Object.entries(overlayData.dynSihuaByStar)) {
        for (const item of list) {
          mutTexts.push(formatMutagenPlain(item.layer, starName, item.mutagen, health, activeLayer));
        }
      }
    }
    if (overlayData && overlayData.dynChips && overlayData.dynChips.length) {
      const dynLu = overlayData.dynChips.filter((c) => c.kindType === "lu").map((c) => c.fullTitle || c.text);
      const dynSha = overlayData.dynChips.filter((c) => c.kindType === "sha").map((c) => c.fullTitle || c.text);
      const dynLuan = overlayData.dynChips.filter((c) => c.kindType === "luan").map((c) => c.fullTitle || c.text);
      if (dynLu.length) {
        mutTexts.push(health
          ? `${joinZh(dynLu)}踩入疾厄，切忌当成旺运加分看，而是提醒这阶段身体代谢负担加重、切忌放纵饮食熬夜`
          : `${joinZh(dynLu)}落入本宫，给这一阶段额外补进一笔顺手资源与回旋余地`);
      }
      if (dynSha.length) {
        mutTexts.push(health
          ? `${joinZh(dynSha)}踩入本宫，务必留心外伤磕碰、炎症或旧疾反复`
          : `${joinZh(dynSha)}踩入本宫，会把原本潜伏的压力直接推到眼前，节奏容易变急或反复折腾`);
      }
      if (dynLuan.length) {
        mutTexts.push(health
          ? `${joinZh(dynLuan)}落入疾厄，配合煞星时要防见血小伤或体检微创处理`
          : `${joinZh(dynLuan)}落入本宫，显著抬升这一年的喜庆曝光与人缘流动`);
      }
    }

    if (mutTexts.length) {
      parts.push(mutTexts.join("；"));
    }

    return parts.join("；");
  }

  function formatMutagenPlain(layerLabel, starName, mutagen, isHealth, activeLayer) {
    if (isHealth) {
      if (mutagen === "禄") return `${layerLabel}${starName}化禄落入疾厄，切忌当成旺运加分看，而是提醒身体湿热积聚、代谢发胖或隐性病灶容易扩散，务必早做检查调理`;
      if (mutagen === "权") return `${layerLabel}${starName}化权落入疾厄，代表症状容易加重或因硬扛透支触发身体报警，千万别仗着底子硬拖着不看`;
      if (mutagen === "科") return `${layerLabel}${starName}化科落入疾厄，主体检把隐性问题查出来，也利于遇到对症的医生和调理方案`;
      return `${layerLabel}${starName}化忌落入疾厄，属于明确的身体卡点信号，劳累或情绪积压容易诱发不适，宜尽早体检减压`;
    }
    const isNatal = layerLabel === "生年" && activeLayer === "natal";
    if (mutagen === "禄") {
      return isNatal
        ? `生年${starName}化禄坐宫，自带顺遂好感与愿意投入精力的天赋出口`
        : `${layerLabel}${starName}化禄照进本宫，带来机会增量、人缘红利与更顺畅的资源流转`;
    }
    if (mutagen === "权") {
      return isNatal
        ? `生年${starName}化权坐宫，天生在这块事务上主见很强、不甘受制、渴望自己拍板掌权`
        : `${layerLabel}${starName}化权引动，推进魄力增强，也常出现两手并进或主动争取主导权的局面`;
    }
    if (mutagen === "科") {
      return isNatal
        ? `生年${starName}化科坐宫，重体面、讲专业口碑，遇到风波时多一层缓冲体面的护持`
        : `${layerLabel}${starName}化科引动，主口碑曝光、成绩被看见或原本藏着的事浮出水面`;
    }
    return isNatal
      ? `生年${starName}化忌坐宫，是心里总觉得不够圆满、容易反复放不下的执着空缺`
      : `${layerLabel}${starName}化忌落入本宫，容易在这件事上感到心里发紧、卡壳耗神，同时也会猛烈冲动对宫`;
  }

  // =========================================================================
  // 3. 模块 ①-A：单宫点选「果菜汁合成拆解」（全盘层动态跟随）
  // =========================================================================
  function buildPalaceJuiceSynthesis(chart, palaceIdx, options = {}) {
    if (!chart || !chart.palacesByBranchIndex || !chart.palacesByBranchIndex[palaceIdx]) {
      return null;
    }
    const byIdx = chart.palacesByBranchIndex;
    const p = byIdx[palaceIdx];
    const opp = byIdx[p.oppositeIndex];
    const tri1 = byIdx[p.triadIndices[0]];
    const tri2 = byIdx[p.triadIndices[1]];
    const anhe = byIdx[p.anheIndex];

    const activeLayer = options.activeLayer || "natal";
    const focusPalaceName = fullGong(options.focusPalaceName || p.name);
    const focusKey = normKey(focusPalaceName);
    const displayTitle = options.displayTitle || focusPalaceName;
    const overlayData = options.overlayData || { tags: {}, dynSihuaByStar: {}, dynChips: [], dynBlockers: [], allBlockers: p.borrowBlockedBy || [], isBlocked: p.borrowBlocked };
    const statusSignals = options.statusSignals || [];
    const layerGuide = options.layerGuide || null;
    const isHealth = isHealthPalace(focusKey);

    // 1. 主星或空宫借星/阻断核心判断
    let mainSegment = "";
    let headlineTag = "";
    if (!p.isEmptyPalace) {
      const mNames = p.majorStars.map((s) => s.name).join("与");
      const firstBright = p.majorStars[0] && p.majorStars[0].brightness ? p.majorStars[0].brightness : "";
      headlineTag = p.majorStars.length >= 2
        ? `${mNames}同宫坐守`
        : `${mNames}${firstBright ? `${firstBright}位` : ""}独坐主导`;
      mainSegment = getMajorPairDesc(p.majorStars, isHealth);
    } else if (overlayData.isBlocked) {
      const blockers = overlayData.allBlockers && overlayData.allBlockers.length ? overlayData.allBlockers : p.borrowBlockedBy;
      const dynOnly = p.borrowBlockedBy.length === 0 && overlayData.dynBlockers && overlayData.dynBlockers.length > 0;
      const oppNames = opp.majorStars.map((s) => s.name).join("与") || "对宫主星";
      headlineTag = dynOnly ? "空宫遇运限阻断借星" : "空宫坐星阻断借星";
      if (dynOnly) {
        mainSegment = `本宫原本没有主星、平时可以借对宫${opp.name}的${oppNames}来撑底气，但当下被${joinZh(overlayData.dynBlockers)}踩进来当场阻断借星，借不到对宫现成助力，遇事容易觉得主心骨松动，只能靠自己临场硬扛并紧扣三方四正来应变`;
      } else {
        mainSegment = `本宫没有主星坐守，又坐着${joinZh(blockers)}当场挡住了借星通道，借不到对宫${opp.name}的${oppNames}，处理这块事务靠不了现成外援，直接按宫里${joinZh(blockers)}的脾气结合三方四正来主导`;
      }
    } else {
      const borList = (p.borrowedStars && p.borrowedStars.length) ? p.borrowedStars : (opp.majorStars || []);
      const borNames = borList.map((s) => s.name).join("与") || "主星";
      headlineTag = `空宫可借${borNames}`;
      mainSegment = `本宫没有主星，但宫里没有四煞和昌曲阻挡，可以顺畅借来对宫${opp.name}的${borNames}作为底气来用，${getMajorPairDesc(borList, isHealth)}，同时遇事很容易受对宫环境风向牵动`;
    }

    // 2. 同宫辅煞与四化调味
    const seasonSegment = describeAuxAndMutagens(p, focusKey, overlayData, activeLayer);

    // 3. 对宫、三合与暗合简炼融合
    const oppStarsTxt = opp.majorStars.length ? opp.majorStars.map((s) => s.name).join("与") : "空宫";
    const triStars = [tri1, tri2]
      .map((tp) => `${tp.name}${tp.majorStars.length ? tp.majorStars.map((s) => s.name).join("") : "空宫"}`)
      .join("、");
    const oppHasJi = [...opp.majorStars, ...opp.jiStars].some((s) => s.mutagen === "忌");
    const oppDynJi = checkPalaceHasDynMutagen(chart, opp.index, "忌", activeLayer, options);
    const relationBits = [];
    if (oppHasJi || oppDynJi) {
      relationBits.push(`对宫${opp.name}带着化忌直冲本宫，外界牵扯和突发波动会明显放大，处理本宫事务最怕一时心急被对宫情绪带偏`);
    } else {
      relationBits.push(`对宫${opp.name}坐着${oppStarsTxt}遥相照应，一里一外互相牵动`);
    }
    relationBits.push(`三合两翼由${triStars}共同配合，底盘稳不稳要合起来看`);
    if (anhe) {
      const ahStars = anhe.majorStars.length ? anhe.majorStars.map((s) => s.name).join("与") : "空宫";
      relationBits.push(`暗合${anhe.name}藏着${ahStars}的台面下暗线牵连`);
    }

    // 4. 盘层语境与叠宫交集
    let layerLead = "";
    if (activeLayer === "natal") {
      if (options.isTaiji && chart.taiji) {
        layerLead = `从${chart.taiji.anchorPalace}立太极切入，这格化作${displayTitle}，用来专门观察原盘${p.name}在这条视角下的结构底色。`;
      } else {
        layerLead = `本命${p.name}只看天生性格、态度与底层惯性，不直接用来断具体流年事件。`;
      }
    } else {
      const stackHint = layerGuide && layerGuide.stackReading ? layerGuide.stackReading : `这一阶段走到${displayTitle}，底层叠着本命${p.name}。`;
      layerLead = `${stackHint}`;
    }

    // 5. 针对宫位给出 1 句落地行动建议（严守疾厄与员工宫位铁律）
    const actionAdvice = buildPalaceActionAdvice(focusKey, activeLayer, p, overlayData, oppHasJi || oppDynJi);

    const headline = cleanSurfaceProse(`${displayTitle}：${headlineTag}${oppHasJi || oppDynJi ? "，防对宫化忌直冲" : ""}`);
    const summaryText = cleanSurfaceProse(
      `${layerLead}${mainSegment}。${seasonSegment ? `${seasonSegment}。` : ""}${relationBits.join("；")}。`
    );

    // 6. 树状二级推导依据
    const derivations = [
      {
        label: "本宫星曜基底",
        detail: `${p.ganZhi} · 原盘${p.name}${p.isBodyPalace ? "兼身宫" : ""}；主星：${p.isEmptyPalace ? (overlayData.isBlocked ? `空宫，被${joinZh(overlayData.allBlockers)}阻断不可借星` : `空宫，可借对宫${opp.name}的${p.borrowedStars.map((s) => s.name).join("、")}`) : p.majorStars.map((s) => `${s.name}${s.brightness ? `·${s.brightness}` : ""}${s.mutagen ? `生年化${s.mutagen}` : ""}`).join("、")}；辅煞：${[...p.jiStars, ...p.luMaStars, ...p.luanXiStars, ...p.shaStars].map((s) => `${s.name}${s.brightness ? `·${s.brightness}` : ""}${s.mutagen ? `生年化${s.mutagen}` : ""}`).join("、") || "无"}。`
      },
      {
        label: "对宫照冲与借星",
        detail: `对宫落${opp.ganZhi} · ${opp.name}，主星${oppStarsTxt}${oppHasJi ? "，带生年化忌直冲本宫" : ""}${oppDynJi ? "，带当前运限化忌直冲本宫" : ""}；空宫判断严格核验原局与当前运限羊陀踩入状态。`
      },
      {
        label: "三合两翼配合",
        detail: `三合两翼分别为${tri1.ganZhi} · ${tri1.name}与${tri2.ganZhi} · ${tri2.name}，合参主星强弱与六吉六煞护持度。`
      },
      {
        label: "暗合与叠限筹码",
        detail: `六合暗合宫为${anhe.ganZhi} · ${anhe.name}${overlayData.dynChips && overlayData.dynChips.length ? `；当前动态筹码：${overlayData.dynChips.map((c) => c.fullTitle || c.text).join("、")}` : ""}${statusSignals.length ? `；触发机关：${statusSignals.map((s) => s.title).join("、")}` : ""}。`
      }
    ];

    return {
      headline,
      summaryText,
      actionAdvice: cleanSurfaceProse(actionAdvice),
      derivations
    };
  }

  function checkPalaceHasDynMutagen(chart, palaceIdx, mutagenChar, activeLayer, options = {}) {
    if (!chart || !chart.horoscope || activeLayer === "natal") return false;
    const h = chart.horoscope;
    if (h.decadal && !h.decadal.isChildLimit) {
      if ((h.decadal.mutagens || []).some((m) => m.palaceIndex === palaceIdx && m.mutagen === mutagenChar)) return true;
    }
    if (activeLayer === "smallLimit" && h.smallLimit) {
      if ((h.smallLimit.mutagens || []).some((m) => m.palaceIndex === palaceIdx && m.mutagen === mutagenChar)) return true;
      return false;
    }
    if ((activeLayer === "yearly" || activeLayer === "monthly") && h.yearly) {
      if ((h.yearly.mutagens || []).some((m) => m.palaceIndex === palaceIdx && m.mutagen === mutagenChar)) return true;
    }
    if (activeLayer === "monthly" && h.monthlyTimeline && options.activeMonth) {
      const mEntry = (h.monthlyTimeline.lunarMonths || []).find(
        (m) => m.lunarMonth === options.activeMonth && Boolean(m.isLeapMonth) === Boolean(options.activeMonthIsLeap)
      );
      const seg = mEntry && mEntry.segments[Math.min(options.activeJieqiSegIdx || 0, mEntry.segments.length - 1)];
      if (seg && (seg.mutagens || []).some((m) => m.palaceIndex === palaceIdx && m.mutagen === mutagenChar)) return true;
    }
    return false;
  }

  function buildPalaceActionAdvice(focusKey, activeLayer, p, ov, oppHasJi) {
    const hasHeavySha = (p.shaStars || []).some((s) => ["擎羊", "陀罗", "火星", "铃星"].includes(s.name)) ||
      (ov.dynChips || []).some((c) => c.kindType === "sha") || oppHasJi;
    if (focusKey === "疾厄") {
      return "落地建议：身体信号宁早勿晚，若叠入四化或煞星，不要仗着年轻硬扛，优先调整作息并安排常规体检。";
    }
    if (focusKey === "子女") {
      return hasHeavySha
        ? "落地建议：自己出钱直管的员工和一家人式深度合伙最怕权责模糊，这一宫带煞或冲动时务必把分工、分成与退出条款写清。"
        : "落地建议：这一宫兼看孩子晚辈、老板自掏腰包直接管带的员工与对外拓展，顺势时适合培养核心班底和打磨产品创意。";
    }
    if (focusKey === "仆役") {
      return hasHeavySha
        ? "落地建议：平级同事、职场打工带的下属及外部合作圈看仆役宫，遇煞忌时少做口头担保，重要交付一律留痕。"
        : "落地建议：平级同事、职场下属与客户人脉看仆役宫叠官禄，顺势时多维护长期靠谱的协作圈子借力放大。";
    }
    if (focusKey === "财帛") {
      return hasHeavySha
        ? "落地建议：赚钱节奏易有计划外波动或情绪消费，先保住核心主业进水口，再核对田宅和兄弟宫守住现金留存。"
        : "落地建议：顺着主星擅长的价值交换方式稳定扩大进水口，赚到钱后顺手做好预算分配并转入稳健财库。";
    }
    if (focusKey === "田宅") {
      return hasHeavySha
        ? "落地建议：买房背贷、装修或大额资产变动要多留现金缓冲，不要在风险最高时加满杠杆。"
        : "落地建议：田宅是家里的大蓄水池，把居家环境保持干净明亮，同时把利润逐步沉淀到稳健资产里最能稳住底盘。";
    }
    if (focusKey === "官禄") {
      return hasHeavySha
        ? "落地建议：职场推进遇到阻力时先抓核心交付，别因一时情绪冲动草率辞职或跟上级硬碰硬。"
        : "落地建议：按自己真正擅长的工作动作深耕主线，避免被死板行业标签束缚，兼顾下一大限赛道提前布局。";
    }
    if (focusKey === "夫妻") {
      return activeLayer === "natal"
        ? "落地建议：先看清自己在亲密关系里的相处习惯与边界需求，别拿本命感情态度直接给现实伴侣贴标签。"
        : "落地建议：关系升温或拉扯时多把心里话摊开沟通，同步对照对宫官禄看伴侣这一阶段的真实压力与状态。";
    }
    if (focusKey === "福德") {
      return hasHeavySha
        ? "落地建议：内耗偏重时先停下无休止的盘算，少在焦虑上头时做重大投资决策，优先通过规律作息与运动把精神底气养回来。"
        : "落地建议：福德是开车的人，保持清明的判断力与稳定的情绪供给，遇事就能比别人多一分从容定力。";
    }
    if (focusKey === "父母") {
      return "落地建议：涉及大老板态度、资质审批、银行借贷或正式合同时，按规章把细节条款逐条核实最能避开文书坑。";
    }
    if (focusKey === "兄弟") {
      return "落地建议：把流动现金池和长期投资账分开管理，手头常留足够应付半年开销的活钱，遇事才不会慌。";
    }
    if (focusKey === "迁移") {
      return "落地建议：出门在外和对外展示时扬长避短，把命宫的内在底气化成别人看得懂的专业口碑与稳定形象。";
    }
    return "落地建议：用好主星最擅长的发力方式，遇到阻力时把重心放回可控动作上，一步步把优势攒成长期护城河。";
  }

  // =========================================================================
  // 4. 模块 ①-B：全盘四维痛点评分、表演宫位改运与总定调 + 01~03 树状全盘拆解
  // =========================================================================
  function scoreAllPalaceVulnerabilities(chart) {
    const byIdx = chart.palacesByBranchIndex;
    const FOUR_SHA = new Set(["擎羊", "陀罗", "火星", "铃星"]);
    const KONG_JIE = new Set(["地空", "地劫"]);
    const STRONG_RESIST = new Set(["天府", "天梁", "紫微"]);

    const rows = byIdx.map((p) => {
      const opp = byIdx[p.oppositeIndex];
      const tri1 = byIdx[p.triadIndices[0]];
      const tri2 = byIdx[p.triadIndices[1]];
      const sanfang = [p, opp, tri1, tri2];

      let score = 0;
      const reasons = [];

      // (1) 本宫主星抗煞底气
      if (p.isEmptyPalace) {
        if (p.borrowBlocked) {
          score += 24;
          reasons.push(`空宫坐${joinZh(p.borrowBlockedBy)}阻断借星`);
        } else {
          score += 8;
          reasons.push("空宫需借对宫主星撑场");
        }
      } else {
        const hasStrongResist = p.majorStars.some((s) => STRONG_RESIST.has(s.name) && ["庙", "旺", "得"].includes(s.brightness));
        const weakMajors = p.majorStars.filter((s) => ["陷", "不"].includes(s.brightness));
        if (hasStrongResist) {
          score -= 10;
        }
        if (weakMajors.length) {
          score += 14 * weakMajors.length;
          reasons.push(`${joinZh(weakMajors.map((s) => s.name))}落陷失辉抗压偏弱`);
        }
      }

      // (2) 生年化忌本宫 vs 对宫直冲（命宫坐忌自补减凶，对宫忌冲破坏力更大）
      const selfJi = [...p.majorStars, ...p.jiStars].find((s) => s.mutagen === "忌");
      const oppJi = [...opp.majorStars, ...opp.jiStars].find((s) => s.mutagen === "忌");
      if (selfJi) {
        if (p.name === "命宫") {
          score += 6;
          reasons.push(`命宫自坐${selfJi.name}化忌可十二宫自补减凶`);
        } else {
          score += 18;
          reasons.push(`本宫坐生年${selfJi.name}化忌`);
        }
      }
      if (oppJi) {
        score += 34;
        reasons.push(`对宫${opp.name}生年${oppJi.name}化忌直冲`);
      }

      // (3) 本宫与对宫直坐煞空
      const selfFourSha = (p.shaStars || []).filter((s) => FOUR_SHA.has(s.name));
      const selfKong = (p.shaStars || []).filter((s) => KONG_JIE.has(s.name));
      const oppFourSha = (opp.shaStars || []).filter((s) => FOUR_SHA.has(s.name));
      score += selfFourSha.length * 14 + selfKong.length * (p.name === "疾厄宫" ? -4 : 9) + oppFourSha.length * 10;
      if (selfFourSha.length) reasons.push(`本宫坐${joinZh(selfFourSha.map((s) => s.name))}`);
      if (oppFourSha.length) reasons.push(`对宫带${joinZh(oppFourSha.map((s) => s.name))}直冲`);

      // (4) 三方四正煞忌总额 vs 吉禄三奇护持度
      let sfShaCount = 0;
      let sfJiCount = 0;
      let sfAuspCount = 0;
      for (const sp of sanfang) {
        sfShaCount += (sp.shaStars || []).filter((s) => FOUR_SHA.has(s.name)).length;
        if (sp.name !== "疾厄宫") {
          sfShaCount += (sp.shaStars || []).filter((s) => KONG_JIE.has(s.name)).length * 0.6;
        }
        if ([...sp.majorStars, ...sp.jiStars].some((s) => s.mutagen === "忌")) sfJiCount += 1;
        sfAuspCount += (sp.jiStars || []).length;
        if ((sp.luMaStars || []).some((s) => s.name === "禄存") && sp.name !== "疾厄宫") sfAuspCount += 1.5;
        for (const s of [...sp.majorStars, ...sp.jiStars]) {
          if (["禄", "权", "科"].includes(s.mutagen) && sp.name !== "疾厄宫") sfAuspCount += 1.5;
        }
      }
      score += sfShaCount * 6 + sfJiCount * 8 - sfAuspCount * 6;
      if (sfAuspCount === 0 && (sfShaCount >= 2 || oppJi || selfJi)) {
        score += 22;
        reasons.push("三方四正零吉星零禄存护持");
      }

      return {
        palaceIndex: p.index,
        palaceName: p.name,
        ganZhi: p.ganZhi,
        score: Math.round(score),
        sfShaCount: Math.round(sfShaCount * 10) / 10,
        sfAuspCount: Math.round(sfAuspCount * 10) / 10,
        hasOppJi: Boolean(oppJi),
        hasSelfJi: Boolean(selfJi),
        reasons
      };
    });

    rows.sort((a, b) => b.score - a.score);
    return rows;
  }

  function pickPerformancePalace(chart, targetPalaceIdx) {
    const byIdx = chart.palacesByBranchIndex;
    const targetP = byIdx[targetPalaceIdx];
    const candidates = [targetP.oppositeIndex, targetP.triadIndices[0], targetP.triadIndices[1]];
    const FOUR_SHA = new Set(["擎羊", "陀罗", "火星", "铃星"]);

    const scored = candidates.map((cIdx) => {
      const p = byIdx[cIdx];
      let val = 0;
      if (!p.isEmptyPalace) {
        val += 10;
        if (p.majorStars.some((s) => ["庙", "旺"].includes(s.brightness))) val += 8;
      } else if (!p.borrowBlocked) {
        val += 4;
      } else {
        val -= 14;
      }
      val += (p.jiStars || []).length * 7;
      if ((p.luMaStars || []).some((s) => s.name === "禄存") && p.name !== "疾厄宫") val += 8;
      for (const s of [...p.majorStars, ...p.jiStars]) {
        if (["禄", "权", "科"].includes(s.mutagen)) val += 8;
        if (s.mutagen === "忌") val -= 18;
      }
      val -= (p.shaStars || []).filter((s) => FOUR_SHA.has(s.name)).length * 12;
      return { palaceIndex: cIdx, palace: p, score: val };
    });

    scored.sort((a, b) => b.score - a.score);
    const best = scored[0];
    const bp = best.palace;
    const effStars = !bp.isEmptyPalace
      ? bp.majorStars.map((s) => s.name)
      : (!bp.borrowBlocked ? bp.borrowedStars.map((s) => s.name) : bp.borrowBlockedBy);
    const starActions = buildPerformanceActions(bp.name, effStars, bp.jiStars.map((s) => s.name));
    const isTargetHealth = targetP.name === "疾厄宫";

    return {
      targetPalaceIndex: targetP.index,
      targetPalaceName: targetP.name,
      performPalaceIndex: bp.index,
      performPalaceName: bp.name,
      performGanZhi: bp.ganZhi,
      performStarsText: effStars.length ? effStars.join("与") : "本宫星曜",
      reason: cleanSurfaceProse(
        `在${targetP.name}的三方四正里，${bp.name}相对最稳妥干净，可以作为你的表演宫位来借力调频。日常主动去演好${bp.name}对应的角色动作，就能顺着三方四正的联动去托住${targetP.name}的短板。`
      ),
      actions: starActions.map(cleanSurfaceProse),
      boundaryNote: cleanSurfaceProse(
        isTargetHealth
          ? "记住一次只专注演好这一个宫位；同时疾厄宫的先天或运限器质性问题演不掉，改运只负责把作息与工作节奏拉稳，身体不适仍须遵医嘱。"
          : "改运铁律是一次只专注演好这一个宫位，每天挑一两个低门槛动作坚持做，比同时抓一堆空口号管用得多。"
      )
    };
  }

  function buildPerformanceActions(palaceName, starNames, jiNames) {
    const STAR_ACTION_MAP = {
      "紫微": "遇事主动站出来做全局统筹与定框架，保持仪态体面，同时多听靠谱专业人士的补位意见",
      "天机": "把脑子里的想法写成清晰的步骤清单和流程图，先跑小步验证再迭代，避免空转内耗",
      "太阳": "把专业观点和成果大方公开讲出来，多做利他分享和主动帮人解围，用口碑换长期信任",
      "武曲": "把模糊目标拆成可量化的数字指标与截止节点，按标准直接拿结果、不拖泥带水",
      "天同": "在紧绷局面里主动当缓和气氛的角色，给自己保留固定的放松和恢复时段，以柔克刚",
      "廉贞": "把合作边界、合规流程和底线清单提前摆上台面，靠自律与审美细节赢得尊重",
      "天府": "做每件事前先搭好备用方案和现金安全垫，把已有资源整理归档、稳扎稳打",
      "太阴": "沉下心打磨细节和幕后基本功，用稳定安静的长期蓄力取代情绪化冒进",
      "贪狼": "主动走出舒适圈拓展优质社交圈，把个人兴趣审美打磨成能吸引人脉的辨识度",
      "巨门": "把精力放在深挖专业门槛和查漏补缺上，沟通时先给结论与方案、少带指责语气",
      "天相": "主动充当团队或合作方的沟通桥梁，把礼数、形象和协作文档做到让人省心放心",
      "天梁": "站在过来人和顾问的视角帮别人稳住局面，坚持按原则办长期正确的事",
      "七杀": "挑出当下最难啃的一块硬骨头集中火力快速斩断拖延，用果断执行打开突破口",
      "破军": "主动淘汰掉消耗精力的旧习惯或低效流程，给生活和业务做一次干脆的断舍离升级"
    };
    const PALACE_ACTION_HINT = {
      "命宫": "把注意力拉回自身习惯打磨与对外精气神管理",
      "兄弟宫": "把活钱预算拆清并主动维护一两位信得过的平辈盟友",
      "夫妻宫": "在亲密关系或一对一合作中主动做到有话直说、双向商量",
      "子女宫": "用心带教直管下属或陪孩子，同时把创意想法做成实体小作品",
      "财帛宫": "把精力投回实打实的现金流业务与核心技能变现上",
      "疾厄宫": "每天固定做好睡眠、饮食与体能锻炼，先把身体底盘养稳",
      "迁移宫": "多出门走动、换环境见世面，主动经营外界对你的第一印象",
      "仆役宫": "多参与高质量同行交流与客户维护，用合作共赢打开路子",
      "官禄宫": "把情绪放回具体工作项目与交付标准上，用专业实绩说话",
      "田宅宫": "先从收拾整理居住环境、保持采光整洁和陪伴家人做起",
      "福德宫": "每天留出放空复盘与精神充电时间，靠稳定心态做决策",
      "父母宫": "主动向资深前辈请教、考取硬核资质并严守合约规范"
    };
    const list = [];
    if (PALACE_ACTION_HINT[palaceName]) list.push(PALACE_ACTION_HINT[palaceName]);
    for (const st of starNames.slice(0, 2)) {
      if (STAR_ACTION_MAP[st]) list.push(STAR_ACTION_MAP[st]);
    }
    if (jiNames.includes("文昌") || jiNames.includes("文曲")) {
      list.push("善用书面记录、合约模板和清晰表达把优势留存下来");
    } else if (jiNames.includes("左辅") || jiNames.includes("右弼")) {
      list.push("别一个人硬扛，主动分工协作借团队之力补齐短板");
    }
    return list.slice(0, 3);
  }

  function buildFullChartSynthesis(chart) {
    if (!chart || !chart.palacesByBranchIndex) return null;
    const byIdx = chart.palacesByBranchIndex;
    const b = chart.basicInfo;
    const mingP = byIdx[b.mingIndex];
    const qianP = byIdx[mingP.oppositeIndex];
    const caiP = byIdx.find((p) => p.name === "财帛宫");
    const guanP = byIdx.find((p) => p.name === "官禄宫");
    const fuP = byIdx.find((p) => p.name === "夫妻宫");
    const fudeP = byIdx.find((p) => p.name === "福德宫");
    const shenP = byIdx[b.shenIndex];
    const mingAnhe = byIdx[mingP.anheIndex];

    const tuoP = byIdx.find((p) => (p.shaStars || []).some((s) => s.name === "陀罗"));
    const luCunP = byIdx.find((p) => (p.luMaStars || []).some((s) => s.name === "禄存"));
    const huoP = byIdx.find((p) => (p.shaStars || []).some((s) => s.name === "火星"));
    const lingP = byIdx.find((p) => (p.shaStars || []).some((s) => s.name === "铃星"));
    const yangP = byIdx.find((p) => (p.shaStars || []).some((s) => s.name === "擎羊"));

    const mLu = b.birthMutagens["禄"];
    const mQuan = b.birthMutagens["权"];
    const mKe = b.birthMutagens["科"];
    const mJi = b.birthMutagens["忌"];

    const getEffMajorLabel = (p) => {
      if (!p.isEmptyPalace) return p.majorStars.map((s) => s.name).join("与");
      if (p.borrowBlocked) return `空宫且被${joinZh(p.borrowBlockedBy)}阻断借星`;
      return `空宫借对宫${p.borrowedStars.map((s) => s.name).join("与")}`;
    };

    // 四维痛点评分与表演宫位
    const vulnRank = scoreAllPalaceVulnerabilities(chart);
    const top1 = vulnRank[0];
    const top2 = vulnRank[1];
    const perfPlan = pickPerformancePalace(chart, top1.palaceIndex);

    // ---- 总定调卡（按紫微实际落入本命十二宫精准定「紫微定位」，绝不把非命宫紫微星系当成命主性格） ----
    const ziweiP = byIdx.find((p) => (p.majorStars || []).some((s) => s.name === "紫微")) || byIdx[b.mingIndex];
    const ziweiCompanion = (ziweiP.majorStars || []).find((s) => s.name !== "紫微");
    const ziweiCompName = ziweiCompanion ? ziweiCompanion.name : "独坐";

    const ZIWEI_COMPANION_STYLE = {
      "独坐": { withText: "紫微独坐守位", actionTail: "、习惯自己拿主意并看重格调与体面" },
      "破军": { withText: "与破军同度", actionTail: "、敢于打破旧套路推翻重来" },
      "天府": { withText: "与天府双帝同度", actionTail: "、既要大局高度又要稳妥安全垫" },
      "贪狼": { withText: "与贪狼同度", actionTail: "、善于借人脉审美与活络手腕打开局面" },
      "天相": { withText: "与天相同度", actionTail: "、既讲体面秩序又注重统筹协调" },
      "七杀": { withText: "与七杀同度", actionTail: "、遇难事敢果断拍板扛责" }
    };
    const ZIWEI_PALACE_ROLE_MAP = {
      "命宫": "自身人生主轴与整体格局",
      "兄弟宫": "流动现金调配、平辈盟友往来与母亲照护",
      "夫妻宫": "亲密关系经营与核心一对一合作",
      "子女宫": "管带直管员工团队、孵化新项目与晚辈培养",
      "财帛宫": "赚钱进水渠道、财务掌舵与价值交换",
      "疾厄宫": "身心状态管控与个人生活秩序",
      "迁移宫": "外部舞台开拓、出门发展与公开口碑经营",
      "仆役宫": "人脉圈层筛选、大客户往来与职场团队协作",
      "官禄宫": "事业主赛道规划、专业话语权与工作主导",
      "田宅宫": "房产置业安家、居家品质与家庭大财库管理",
      "福德宫": "精神生活品质、审美格局与长期投资理念",
      "父母宫": "大平台借势、长辈规则互动与合规体系搭建"
    };
    const compStyle = ZIWEI_COMPANION_STYLE[ziweiCompName] || ZIWEI_COMPANION_STYLE["独坐"];
    const zwDomain = ZIWEI_PALACE_ROLE_MAP[ziweiP.name] || `${stripGong(ziweiP.name)}相关事务`;
    const mingLeadStar = !mingP.isEmptyPalace
      ? mingP.majorStars[0].name
      : (!mingP.borrowBlocked && mingP.borrowedStars[0] ? mingP.borrowedStars[0].name : "");
    const mingBriefTrait = mingLeadStar && SINGLE_STAR_TRAIT[mingLeadStar]
      ? SINGLE_STAR_TRAIT[mingLeadStar].core
      : (mingP.borrowBlocked ? `宫内由${joinZh(mingP.borrowBlockedBy)}直接定调，行事直白靠临场扛事` : "底色随三方四正环境灵活起伏");

    let ziweiAndMingOpening = "";
    if (ziweiP.name === "命宫") {
      ziweiAndMingOpening = `紫微定盘在${b.ziweiBranch}宫正落命宫，${compStyle.withText}，先天自带居中掌舵、定高标准与爱惜羽毛的统领气质${compStyle.actionTail}。配对宫迁移${getEffMajorLabel(qianP)}、财帛${getEffMajorLabel(caiP)}与官禄${getEffMajorLabel(guanP)}共同构成你的性格底色与做事底牌`;
    } else {
      ziweiAndMingOpening = `紫微定盘在${b.ziweiBranch}宫落入你的${ziweiP.name}，${compStyle.withText}，代表你在${zwDomain}上最想亲自掌舵拍板、要求高标准${compStyle.actionTail}。而你自身的先天性格主轴由命宫${getEffMajorLabel(mingP)}主导，${mingBriefTrait}；再配对宫迁移${getEffMajorLabel(qianP)}、财帛${getEffMajorLabel(caiP)}与官禄${getEffMajorLabel(guanP)}共同构成你的做事底牌`;
    }

    const SHEN_VALUE_MAP = {
      "命宫": "身命同宫，这辈子最看重自我实现、自主决定权与按自己意愿活出底气，不太容易被外界轻易改掉初衷",
      "夫妻宫": "身入夫妻宫，越到三十岁以后越把亲密关系、家庭温度或核心一对一搭档放在心尖上，感情顺不顺直接牵动整个人状态",
      "财帛宫": "身入财帛宫，三十岁以后最在乎实打实的经济独立、赚钱效率与手里握得住的财务安全感",
      "迁移宫": "身入迁移宫，骨子里向往更大的外部舞台、出门闯荡与外界认可，换环境走动往往比困在原地更有活力",
      "官禄宫": "身入官禄宫，这辈子最放不下的是事业成就、专业话语权与工作带来的价值感，很容易把大量心力投进做事里",
      "福德宫": "身入福德宫，越往后越看重精神松弛、生活品味、内心踏实感与不委屈自己的生活质量"
    };
    const shenLine = SHEN_VALUE_MAP[shenP.name] || `身宫落在${shenP.name}，构成三十岁后最核心的价值追求方向`;

    const mingShort = getEffMajorLabel(mingP);
    const overviewHeadline = cleanSurfaceProse(
      ziweiP.name === "命宫"
        ? `紫微落命在${b.ziweiBranch} · ${mingShort}，后天最重${shenP.name}价值`
        : `命宫${mingShort} · 紫微定盘落${ziweiP.name}，后天最重${shenP.name}价值`
    );
    const overviewPlain = cleanSurfaceProse(
      `${ziweiAndMingOpening}。${shenLine}。本命盘专门用来看天生态度、能力抓手与心理空缺，具体哪一年发生什么现实事件，要结合下方大限、流年与流月一层层往下核对。`
    );

    const overviewCard = {
      kicker: `紫微在${b.ziweiBranch}入${stripGong(ziweiP.name)} · ${b.fiveElementsClass} · 身宫${shenP.name}`,
      headline: overviewHeadline,
      plainText: overviewPlain,
      anchors: [
        { key: "ming", label: "命宫底色", value: `${mingP.ganZhi} · ${mingP.isEmptyPalace ? (mingP.borrowBlocked ? "空宫阻断" : "空宫借星") : mingP.majorStars.map((s) => s.name).join("")}`, palaceIndex: mingP.index },
        { key: "shen", label: "身宫价值", value: `${shenP.name} · ${shenP.ganZhi}`, palaceIndex: shenP.index },
        { key: "ji", label: "生年化忌", value: `${mJi.star}忌 · ${mJi.palace}`, palaceIndex: mJi.palaceIndex },
        { key: "pain", label: "最需避坑", value: `${top1.palaceName} · ${top1.ganZhi}`, palaceIndex: top1.palaceIndex }
      ],
      derivation: [
        `紫微定位：${chart.meta.gender}命，${b.fiveElementsClass}，大限${chart.meta.decadalDirection}，紫微落${b.ziweiBranch}入本命${ziweiP.name}${ziweiCompanion ? `与${ziweiCompanion.name}同宫` : "独坐"}；命宫落${mingP.ganZhi}，身宫落${shenP.name}${shenP.ganZhi}。`,
        `命财官迁三方四正：命宫${mingShort} ｜ 迁移${getEffMajorLabel(qianP)} ｜ 财帛${getEffMajorLabel(caiP)} ｜ 官禄${getEffMajorLabel(guanP)}。`,
        `生年${b.fourPillars.yearly[0]}干四化：${mLu.star}化禄入${mLu.palace} ｜ ${mQuan.star}化权入${mQuan.palace} ｜ ${mKe.star}化科入${mKe.palace} ｜ ${mJi.star}化忌入${mJi.palace}。`
      ]
    };

    // ---- 01 命局底色与三方格局 ----
    const mingSeason = describeAuxAndMutagens(mingP, "命宫", { dynSihuaByStar: {}, dynChips: [] }, "natal");
    const mingQianText = cleanSurfaceProse(
      `命宫与迁移宫是一体两面。你的命宫为${mingShort}，${mingP.isEmptyPalace ? (mingP.borrowBlocked ? `宫里坐着${joinZh(mingP.borrowBlockedBy)}挡住借星，做决定全靠自己当下反应和三方格局撑着` : `可借对宫${qianP.name}主星来用，外在环境好坏很直接影响你的状态`) : getMajorPairDesc(mingP.majorStars, false)}。对宫迁移落着${getEffMajorLabel(qianP)}，决定你出门在外的第一印象与抗压展现；${mingSeason ? `${mingSeason}。` : ""}同时命宫暗合${mingAnhe.name}，让你在台面下潜藏着对${stripGong(mingAnhe.name)}领域事务的持续牵挂。`
    );

    const caiSeason = describeAuxAndMutagens(caiP, "财帛", { dynSihuaByStar: {}, dynChips: [] }, "natal");
    const guanSeason = describeAuxAndMutagens(guanP, "官禄", { dynSihuaByStar: {}, dynChips: [] }, "natal");
    // 检视单星杀破狼格与财官成色
    const splSet = new Set(["七杀", "破军", "贪狼"]);
    const isTrueSpl =
      mingP.majorStars.length === 1 && splSet.has(mingP.majorStars[0].name) &&
      caiP.majorStars.length === 1 && splSet.has(caiP.majorStars[0].name) &&
      guanP.majorStars.length === 1 && splSet.has(guanP.majorStars[0].name);
    const hasDoubleSpl = !isTrueSpl && [mingP, caiP, guanP].some((x) => x.majorStars.some((s) => splSet.has(s.name)));
    let patternNote = "";
    if (isTrueSpl) {
      patternNote = "你的命财官三方是单星成局的杀破狼结构，变动幅度与开创劲头明显大于常人，人生大跃升往往来自关键节点敢换赛道、敢自己挑大梁。";
    } else if (hasDoubleSpl) {
      patternNote = "三方虽见杀破狼星曜，但因双星同宫互相牵制，不属于纯粹的剧烈变动型杀破狼格，做事兼具冲劲与收束，反而更容易在稳中求变。";
    } else {
      patternNote = "命财官三方属于偏向制度、专业沉淀或资源整合的稳健组合，与其赌一时暴冲，不如顺着擅长动作把护城河一年年做厚。";
    }

    const caiGuanText = cleanSurfaceProse(
      `财帛宫落${getEffMajorLabel(caiP)}，决定你天生习惯怎么赚钱和怎么花钱${caiSeason ? `，${caiSeason}` : ""}。官禄宫落${getEffMajorLabel(guanP)}，对应你真正擅长的做事动作与职场角色${guanSeason ? `，${guanSeason}` : ""}。${patternNote}`
    );

    const sec01 = {
      id: "zw-sec-01",
      code: "01",
      title: "命局底色与三方格局",
      brief: `${mingP.isEmptyPalace ? (mingP.borrowBlocked ? "命宫阻断" : "命宫借星") : mingP.majorStars.map((s) => s.name).join("")} · ${isTrueSpl ? "单星杀破狼" : "财官稳健配合"}`,
      mingQianText,
      caiGuanText,
      derivation: [
        `命迁线：命宫${mingP.ganZhi} ${mingShort}，对宫迁移${qianP.ganZhi} ${getEffMajorLabel(qianP)}，命宫暗合${mingAnhe.ganZhi} ${mingAnhe.name}。`,
        `财官线：财帛${caiP.ganZhi} ${getEffMajorLabel(caiP)}，官禄${guanP.ganZhi} ${getEffMajorLabel(guanP)}，对宫夫妻${fuP.ganZhi} ${getEffMajorLabel(fuP)}。`,
        `格局核验：双星同宫以前星为主、后星为辅，仅命财官皆为单星七杀破军贪狼才论正格杀破狼。`
      ]
    };

    // ---- 02 先天功课与空缺弥补（陀罗 · 起于忌终于禄） ----
    const tuoAnhe = tuoP ? byIdx[tuoP.anheIndex] : null;
    const tuoMajors = tuoP ? getEffMajorLabel(tuoP) : "";
    const tuoLuoText = cleanSurfaceProse(
      tuoP
        ? `本命陀罗落在${tuoP.name}，这就是你这辈子最容易无缘无故反复纠结、慢磨拉扯的一生功课。宫里同坐着${tuoMajors}，并且暗合${tuoAnhe ? tuoAnhe.name : ""}，很多表面卡壳其实绕不开对这两块事务的放不下。本命的${yangP ? `擎羊在${yangP.name}` : ""}${huoP ? `、火星在${huoP.name}` : ""}${lingP ? `、铃星在${lingP.name}` : ""}都在和这颗陀罗联动，提醒你遇到${stripGong(tuoP.name)}相关课题时别在原地反复钻牛角尖，先做小步落地动作才能破局。`
        : "本命陀罗未定位。"
    );

    const jiP = byIdx[mJi.palaceIndex];
    const jiOppP = jiP ? byIdx[jiP.oppositeIndex] : null;
    const luP = byIdx[mLu.palaceIndex];
    const isJiInMing = jiP && jiP.name === "命宫";
    const isLuInHealth = luP && luP.name === "疾厄宫";
    const isLuCunInHealth = luCunP && luCunP.name === "疾厄宫";

    const luFillDesc = isLuInHealth
      ? `不过生年${mLu.star}化禄落在疾厄宫，在健康层面切忌当成旺运填补看，更多提醒你别因为过度弥补空缺把身体累出代谢或慢性负担`
      : `生年${mLu.star}化禄落在${mLu.palace}，代表你天生最顺手调动${stripGong(mLu.palace)}领域的精力、人缘或资源，按禄随忌走的方向，去填补${mJi.palace}的心里空缺`;
    const luCunFillDesc = luCunP
      ? (isLuCunInHealth
        ? `；本命禄存在疾厄宫同样偏重提醒身体保养，切忌拿健康透支去换心里踏实`
        : `；本命禄存落在${luCunP.name}，也同步提供了一笔踏实后援流向${mJi.palace}`)
      : "";

    const jiLuText = cleanSurfaceProse(
      `四化底层是起于忌、终于禄。你的生年${mJi.star}化忌落在${mJi.palace}，代表你内心深处总觉得${stripGong(mJi.palace)}这块做得还不够圆满，容易反复挂念并想抓牢。${
        isJiInMing
          ? `好在化忌落在命宫属于十二宫都来补自己，反而自带收敛自足的缓冲，比化忌冲命宫稳得多。`
          : `当${mJi.palace}得不到满足时，你很容易向对宫${jiOppP ? jiOppP.name : ""}抓救命稻草，因此${jiOppP ? jiOppP.name : ""}承受的忌冲动荡往往比化忌本宫更大。`
      }${luFillDesc}${luCunFillDesc}。切记禄随忌走只能去补化忌所在的${mJi.palace}，千万别把资源盲目砸进被忌冲的对宫。`
    );

    const sanjiHints = [];
    if (mKe.palace === "命宫") sanjiHints.push("生年化科正落命宫，天生自带斯文体面与逢凶化吉的口碑护城河");
    else if (mKe.palace === "财帛宫") sanjiHints.push("生年化科落在财帛宫，不等同于天生会赚大钱，主要体现为花钱重体面、敢拿钱做体面投资，更需要靠稳健账本守财");
    else sanjiHints.push(`生年${mKe.star}化科落在${mKe.palace}，是你天生容易赢得口碑认可与体面缓冲的领域`);

    if (mQuan.palace === "官禄宫") sanjiHints.push(`生年${mQuan.star}化权正落官禄宫，做事掌控欲与执行魄力极强，天生有挑大梁的底牌`);
    else if (mQuan.palace === "财帛宫") sanjiHints.push(`生年${mQuan.star}化权落在财帛宫，掌控金钱与自己掌舵创业的企图心很强`);
    else sanjiHints.push(`生年${mQuan.star}化权落在${mQuan.palace}，代表你在${stripGong(mQuan.palace)}领域很有主见、习惯自己说了算`);

    const quanKeText = cleanSurfaceProse(`${sanjiHints.join("；")}。`);

    const sec02 = {
      id: "zw-sec-02",
      code: "02",
      title: "先天功课与空缺弥补",
      brief: `陀罗在${tuoP ? stripGong(tuoP.name) : ""} · ${mJi.star}忌落${stripGong(mJi.palace)}`,
      tuoLuoText,
      jiLuText,
      quanKeText,
      derivation: [
        `本命陀罗落${tuoP ? `${tuoP.ganZhi} ${tuoP.name}` : "-"}，联动本命擎羊${yangP ? yangP.name : "-"}、火星${huoP ? huoP.name : "-"}、铃星${lingP ? lingP.name : "-"}。`,
        `起于忌终于禄：生年${mJi.star}化忌落${mJi.palace}${mJi.ganZhi}${jiOppP ? `，直冲对宫${jiOppP.name}${jiOppP.ganZhi}` : ""}；生年${mLu.star}化禄落${mLu.palace}${mLu.ganZhi}；本命禄存落${luCunP ? `${luCunP.name}${luCunP.ganZhi}` : "-"}。`,
        `生年权科：${mQuan.star}化权落${mQuan.palace}${mQuan.ganZhi}；${mKe.star}化科落${mKe.palace}${mKe.ganZhi}。`
      ]
    };

    // ---- 03 福德精神底盘与痛点改运 ----
    const fudeAnhe = byIdx[fudeP.anheIndex];
    const fudeSha = (fudeP.shaStars || []).map((s) => s.name);
    const fudeJi = [...fudeP.majorStars, ...fudeP.jiStars].find((s) => s.mutagen === "忌");
    const fudeLu = [...fudeP.majorStars, ...fudeP.jiStars].find((s) => s.mutagen === "禄");
    const fudeQuan = [...fudeP.majorStars, ...fudeP.jiStars].find((s) => s.mutagen === "权");
    const fudeKe = [...fudeP.majorStars, ...fudeP.jiStars].find((s) => s.mutagen === "科");
    const investHint = fudeQuan
      ? "投资与来财态度偏重自己掌控节奏，不爱把决定权交给别人"
      : fudeLu
        ? "来财思路多元活络，愿意靠人缘与多渠道拓展生活质量"
        : fudeKe
          ? "投资决策最忌人云亦云或为了面子跟风，下单前务必自己把账算透"
          : fudeJi
            ? "对钱和精神安稳总有一丝紧绷感，越焦虑越容易反复盘算，先稳情绪再做大决定"
            : "花钱和来财心态偏向顺着主星本色走，注重生活质感与内心平衡";

    const fudeText = cleanSurfaceProse(
      `命宫是车子配置，福德宫才是坐在里面开车的人。你的福德宫落${getEffMajorLabel(fudeP)}，对宫财帛牵动用钱和来财，暗合${fudeAnhe.name}。${investHint}。${
        fudeSha.length
          ? `宫内带着${joinZh(fudeSha)}，平时遇压力容易心里紧绷或睡不踏实，但真遇到大风浪时反而能激出一股咬牙过关的狠劲。`
          : "宫内没有四煞直冲，精神内核相对平和从容，懂得自我回血和留出余地。"
      }`
    );

    const painList = [top1, top2].filter(Boolean).map((item, idx) => ({
      rank: idx + 1,
      palaceIndex: item.palaceIndex,
      palaceName: item.palaceName,
      ganZhi: item.ganZhi,
      score: item.score,
      plainReason: cleanSurfaceProse(
        `${item.palaceName}在全盘四维比对里压力排第${idx + 1}，主要因为${item.reasons.length ? item.reasons.join("、") : "三方煞忌偏重、吉星护持偏少"}。碰到与${stripGong(item.palaceName)}相关的重大选择时，凡事多留一份缓冲和书面底线，千万别凭一时上头硬赌。`
      )
    }));

    const sec03 = {
      id: "zw-sec-03",
      code: "03",
      title: "福德精神底盘与痛点改运",
      brief: `头号避坑${stripGong(top1.palaceName)} · 表演${stripGong(perfPlan.performPalaceName)}`,
      fudeText,
      painPoints: painList,
      performancePlan: perfPlan,
      derivation: [
        `福德宫${fudeP.ganZhi}：${getEffMajorLabel(fudeP)}，同宫辅煞${[...fudeP.jiStars, ...fudeP.luMaStars, ...fudeP.shaStars].map((s) => s.name).join("、") || "无"}，暗合${fudeAnhe.name}${fudeAnhe.ganZhi}。`,
        `全盘痛点四维量化 Top 2：第1位 ${top1.palaceName}${top1.ganZhi}（风险值 ${top1.score}，三方煞忌 ${top1.sfShaCount} / 吉禄 ${top1.sfAuspCount}）；第2位 ${top2 ? `${top2.palaceName}${top2.ganZhi}（风险值 ${top2.score}，三方煞忌 ${top2.sfShaCount} / 吉禄 ${top2.sfAuspCount}）` : "-"}。`,
        `表演宫位选法：从${top1.palaceName}三方四正中择优挑出相对最稳的${perfPlan.performPalaceName}${perfPlan.performGanZhi}作为单一执行锚点。`
      ]
    };

    return {
      overviewCard,
      sections: [sec01, sec02, sec03],
      vulnerabilityRank: vulnRank,
      performancePlan: perfPlan
    };
  }

  // =========================================================================
  // 5. 模块 ②：立太极「12 宫真盘白话换算总表 + 防走火边界」
  // =========================================================================
  const TAIJI_LENS_CONFIG = {
    "财帛": {
      intro: "以财帛宫立太极，专门用来透视你的现金流运转、手头活钱池子、不动产留存以及投资合伙的资金结构。把财务拆成进水、周转、契约与蓄水四个环节，一眼看清钱从哪里来、又容易漏在哪里。",
      highlights: [
        { role: "田宅", title: "手头流动现金库", note: "财之田宅，看随时能调动的存款与活钱安全垫" },
        { role: "财帛", title: "主业现金周转回流力", note: "财之财帛，看赚钱渠道的造血速度与持续性" },
        { role: "迁移", title: "来财气场与用钱心态", note: "财之迁移，看花钱品味、投资情绪与来财门路" },
        { role: "父母", title: "投资合伙契约与杠杆压力", note: "财之父母，看对外投资协议、融资规则与合作账目" },
        { role: "疾厄", title: "不动产总家底与资产根基", note: "财之疾厄正落原盘田宅，看最终能否沉淀成硬资产" },
        { role: "官禄", title: "掌财定力与财务气数", note: "财之官禄正落原盘命宫，看自己稳住财富盘子的本事" }
      ]
    },
    "官禄": {
      intro: "以官禄宫立太极，专门用来透视事业盘子、办公大本营、团队合作结构以及外部竞争格局。帮你分清哪块靠自己实干、哪块靠平台制度、哪块靠团队班底托举。",
      highlights: [
        { role: "田宅", title: "办公场所与业务大本营", note: "官之田宅，看老板厂房、门店选址与公司内部运营底座" },
        { role: "兄弟", title: "核心合伙与业务帮手", note: "官之兄弟正落原盘田宅，看一家人式合伙底盘与门店资金池" },
        { role: "财帛", title: "自身实力与业务变现力", note: "官之财帛正落原盘命宫，看个人核心能力能不能直接换来回报" },
        { role: "迁移", title: "事业对外口碑与伴侣映照", note: "官之迁移正落原盘夫妻，看外部形象展现与职场对外张力" },
        { role: "仆役", title: "老板直管员工与对外拓展", note: "官之仆役正落原盘子女，看自掏腰包直带团队与业务延伸" },
        { role: "福德", title: "上级权威与行业规章气场", note: "官之福德正落原盘父母，看顶头平台规则与长辈支持度" }
      ]
    },
    "夫妻": {
      intro: "以夫妻宫立太极，专门用来透视亲密关系里的互动结构、对方呈现出的性格财力，以及婚后居家与沟通默契。记住本命立太极看的是关系底盘，实际流年看伴侣本人仍以运限官禄宫为主。",
      highlights: [
        { role: "迁移", title: "伴侣外在形象与相处画面", note: "夫之迁移正落原盘官禄，看对方对外展现的脾气与事业气场" },
        { role: "官禄", title: "感情维系气数与现实基础", note: "夫之官禄正落原盘福德，看两人精神三观与长久相处耐力" },
        { role: "财帛", title: "感情里的物质付出与交换", note: "夫之财帛正落原盘迁移，看彼此愿不愿意为关系投入资源与时间" },
        { role: "兄弟", title: "亲密生活与子女家庭纽带", note: "夫之兄弟正落原盘子女，看日常甜蜜度与孩子话题对感情的影响" },
        { role: "仆役", title: "婚后居家氛围与双方家底", note: "夫之仆役正落原盘田宅，看同住后的家庭环境与生活习惯磨合" }
      ]
    },
    "田宅": {
      intro: "以田宅宫立太极，专门用来透视房产置业、居家周边环境、家里的大财库留存以及家人日常互动。把买房、装修、邻里与现金缓冲拆开来看，避免单看一宫遗漏资金压力。",
      highlights: [
        { role: "迁移", title: "屋后环境与搬迁变动线", note: "田之迁移正落原盘子女，看买房卖房、租房搬家与进出变动" },
        { role: "财帛", title: "房产资金来源与买房底气", note: "田之财帛正落原盘兄弟，看首付现钱与月供周转宽不宽裕" },
        { role: "官禄", title: "房屋资产气数与长线保值", note: "田之官禄正落原盘疾厄，看房子本身结构质量与居住舒适度" },
        { role: "兄弟", title: "居家左前环境与事业关联", note: "田之兄弟正落原盘官禄，看居住环境对日常工作状态的托举" },
        { role: "父母", title: "买房审批与产权合约稳妥度", note: "田之父母正落原盘福德，看置业心态与长线安稳福气" }
      ]
    },
    "子女": {
      intro: "以子女宫立太极，专门用来透视孩子教养、老板自己掏钱直接管带的员工团队，以及对外合伙拓展的盈亏底盘。既看晚辈与团队能不能带顺手，也看对外投入值不值得。",
      highlights: [
        { role: "迁移", title: "家庭大本营与团队落地", note: "子之迁移正落原盘田宅，看孩子成长环境或合伙项目能否真正落袋" },
        { role: "田宅", title: "停车位与私密空间根基", note: "子之田宅正落原盘命宫，也看你自己对晚辈下属的管教定力" },
        { role: "财帛", title: "带团队与投资的回报效率", note: "子之财帛正落原盘仆役，看下属产出与外部客户反馈" },
        { role: "官禄", title: "孩子学业与项目推进气数", note: "子之官禄正落原盘父母，看规则训练、学习自律与合约背书" },
        { role: "父母", title: "对晚辈或下属的相处态度", note: "子之父母正落原盘夫妻，看沟通氛围是温和商量还是强硬施压" }
      ]
    },
    "福德": {
      intro: "以福德宫立太极，专门用来透视精神状态、来财福气、晚年生活品质以及隐藏在台面下的心理需求。帮你看清自己真正靠什么回血、什么事最容易消耗情绪。",
      highlights: [
        { role: "迁移", title: "用钱出口与现实回报反馈", note: "福之迁移正落原盘财帛，看花钱和赚钱怎样直接牵动心情松紧" },
        { role: "财帛", title: "精神滋养与亲密情绪供给", note: "福之财帛正落原盘夫妻，看感情氛围和喜爱的事物能不能让你回血" },
        { role: "田宅", title: "祖上阴宅与隐性人脉福荫", note: "福之田宅正落原盘仆役，看深层圈子福气与长线依靠" },
        { role: "官禄", title: "抗压意志与出门散心回血", note: "福之官禄正落原盘迁移，看换环境走动对恢复精气神的帮助" },
        { role: "父母", title: "长辈影响与内心规矩负担", note: "福之父母正落原盘父母，看家庭期待对精神压力的影响" }
      ]
    }
  };

  function getGenericTaijiHighlights(anchorKey) {
    return [
      { role: "命宫", title: `${anchorKey}核心主体状态`, note: "立太极起点本身的结构底气" },
      { role: "财帛", title: `${anchorKey}的资源与回报效率`, note: "看这件事的投入产出和价值流动" },
      { role: "官禄", title: `${anchorKey}的推进气数位`, note: "看这件事能不能顺畅推进并稳住格局" },
      { role: "迁移", title: `${anchorKey}的外部反馈与对宫牵动`, note: "看外界环境与对宫带来的直接推力" },
      { role: "田宅", title: `${anchorKey}的最终沉淀与留存`, note: "看投入精力后能不能真正留住结果" }
    ];
  }

  function buildTaijiSynthesis(chart, anchorPalace) {
    if (!chart || !chart.palacesByBranchIndex) return null;
    const anchorKey = normKey(anchorPalace || "财帛");
    const tj = Core.convertTaiji(chart, anchorKey);
    const byIdx = chart.palacesByBranchIndex;
    const cfg = TAIJI_LENS_CONFIG[anchorKey];

    const introText = cleanSurfaceProse(
      cfg
        ? cfg.intro
        : `以${tj.anchorPalace}立太极作为新起点，逆时针重排十二宫，用来专门透视与${stripGong(tj.anchorPalace)}直接挂钩的资金、气数、外部反馈与沉淀结果。把同一张原盘换个切面细看，能更立体地抓出藏在细节里的因果关系。`
    );

    const allTwelve = tj.mapping.map((row, stepIdx) => {
      const p = byIdx[row.palaceIndex];
      const opp = byIdx[p.oppositeIndex];
      const roleKey = normKey(row.taijiPalace);
      const originKey = normKey(row.originPalace);
      const isHealth = isHealthPalace(originKey) && (anchorKey === "命宫" || anchorKey === "疾厄");

      let starDesc = "";
      if (!p.isEmptyPalace) {
        starDesc = getMajorPairDesc(p.majorStars, isHealth);
      } else if (p.borrowBlocked) {
        starDesc = `原盘${p.name}为空宫，因宫内坐着${joinZh(p.borrowBlockedBy)}阻断借星，不能借对宫${opp.name}主星，直接看坐守星曜的直白劲头`;
      } else {
        const bor = p.borrowedStars.map((s) => s.name).join("与");
        starDesc = `原盘${p.name}为空宫且无煞星昌曲阻断，可顺畅借来对宫${opp.name}的${bor}撑场，${getMajorPairDesc(opp.majorStars, isHealth)}`;
      }

      const season = describeAuxAndMutagens(p, isHealth ? "疾厄" : roleKey, { dynSihuaByStar: {}, dynChips: [] }, "natal");
      const oppJi = [...opp.majorStars, ...opp.jiStars].find((s) => s.mutagen === "忌");
      const oppNote = oppJi ? `；同时对宫${opp.name}带生年${oppJi.name}化忌直冲，这块最怕临时受外部牵连起波动` : "";

      const plainText = cleanSurfaceProse(
        `在${stripGong(tj.anchorPalace)}视角下对应${row.taijiPalace}，落回你的原盘${p.name}。${starDesc}${season ? `；${season}` : ""}${oppNote}。`
      );
      const stepLabel = stepIdx === 0 ? `起点本身即为太极${row.taijiPalace}` : `从${tj.anchorPalace}逆数第${stepIdx + 1}格等于太极${row.taijiPalace}`;
      const chipsSummary = [...p.majorStars, ...p.jiStars, ...p.luMaStars, ...p.luanXiStars, ...p.shaStars]
        .map((s) => `${s.name}${s.brightness || ""}${s.mutagen ? `生年化${s.mutagen}` : ""}`)
        .join("、") || "空宫无纯净星曜";

      return {
        step: stepIdx + 1,
        palaceIndex: p.index,
        ganZhi: p.ganZhi,
        taijiPalace: row.taijiPalace,
        taijiRoleKey: roleKey,
        originPalace: p.name,
        meaningHint: row.meaningHint,
        plainText,
        derivation: `${stepLabel}，落原盘${p.name}${p.ganZhi}；宫内筹码：${chipsSummary}。`
      };
    });

    const hlDefs = cfg ? cfg.highlights : getGenericTaijiHighlights(anchorKey);
    const keyConversions = hlDefs.map((def) => {
      const targetRole = normKey(def.role);
      const matched = allTwelve.find((x) => x.taijiRoleKey === targetRole);
      if (!matched) return null;
      return {
        ...matched,
        customTitle: def.title,
        customNote: def.note,
        relationLabel: `${stripGong(tj.anchorPalace)}之${stripGong(matched.taijiPalace)} · 落原盘${matched.originPalace}`
      };
    }).filter(Boolean);

    const boundaryNotice = cleanSurfaceProse(
      "防走火边界：立太极专门用来透视本命静态结构关系或做单层定向取象，切忌拿立太极新盘去硬叠原盘，也不要多层无限套娃导致失焦，所有推论都绝不能越过原命盘本具的底盘格局。"
    );

    return {
      anchorKey,
      anchorPalace: tj.anchorPalace,
      anchorGanZhi: tj.anchorGanZhi,
      anchorIndex: tj.anchorIndex,
      introText,
      keyConversions,
      allTwelve,
      boundaryNotice
    };
  }

  // =========================================================================
  // 6. 模块 ③：五层盘级 × 真盘事件量级推演（L0 / L1 / L2×小限 / L3 节气流月）
  // =========================================================================
  const PALACE_EVENT_DOMAINS = {
    "命宫": { decadal: "个人核心赛道定位与人生大方向重塑", yearly: "个人年度主线与公开状态明显换挡" },
    "兄弟": { decadal: "流动现金盘子与核心平辈帮手调整", yearly: "活钱周转、平辈协作或母亲近况变化" },
    "夫妻": { decadal: "婚恋关系大基调、成家或长期一对一合作", yearly: "脱单恋爱、定亲结婚或感情冷暖起伏" },
    "子女": { decadal: "生育育儿规划、自掏腰包直管员工团队与深度合伙", yearly: "孩子事务、直管下属变动、合伙分合或搬家出行" },
    "财帛": { decadal: "十年赚钱主门路升级、创业掌财权或收入结构切换", yearly: "当年进账高低、奖金业绩与大额现金进出" },
    "疾厄": { decadal: "长期体质管理、慢病保养与过劳底线预警", yearly: "体检信号、劳累发炎或身体调理提醒" },
    "迁移": { decadal: "跨城发展、外部舞台扩张与长期口碑建立", yearly: "频繁出差、外派调动、换城市或公开曝光" },
    "仆役": { decadal: "人脉圈层洗牌、客户大盘与职场同僚协作班底", yearly: "客户增减、同事下属流动或人际边界摩擦" },
    "官禄": { decadal: "十年事业主赛道切换、职级天花板突破或转型创业", yearly: "跳槽转岗、升职调动、核心项目推进与伴侣境遇" },
    "田宅": { decadal: "买房置业背长贷、安家立业与家里大财库蓄水", yearly: "买房卖房过户、装修搬迁或年底利润落袋" },
    "福德": { decadal: "长期心态松紧、投资理念升级与抗压底气打磨", yearly: "心情起伏、旅游消费与避免情绪化决策" },
    "父母": { decadal: "大平台长辈托举、长期资质牌照与合规体系建立", yearly: "重要考证、签大合同、银行审批或上级变动" }
  };

  function ensureHoroscopeChart(chart, options = {}) {
    const birthRaw = chart.basicInfo && chart.basicInfo.lunarDateRaw;
    const birthYear = birthRaw ? birthRaw.lunarYear : 1995;
    const nowY = new Date().getFullYear();
    const targetYear = options.targetYear || (chart.horoscope && chart.horoscope.targetYear) || (nowY >= birthYear && nowY <= birthYear + 110 ? nowY : birthYear + 30);

    // 若现有 chart 已经包含同一年且非强行指定别的大限，则直接复用
    if (
      chart.horoscope &&
      chart.horoscope.targetYear === targetYear &&
      (options.decadeIndex === undefined || options.decadeIndex === null || (chart.horoscope.decadal && chart.horoscope.decadal.decadeIndex === options.decadeIndex))
    ) {
      return chart;
    }

    // 重算一份完整含运限的影子盘（绝不改动原 chart）
    const meta = chart.meta;
    const b = chart.basicInfo;
    const input = {
      calendar: "solar",
      date: b.solarDatePadded,
      time: meta.isLateZi ? "晚子" : b.time,
      gender: meta.gender,
      useTrueSolarTime: false,
      targetYear,
      decadeIndex: options.decadeIndex !== undefined && options.decadeIndex !== null ? options.decadeIndex : undefined,
      targetMonth: options.activeMonth || undefined,
      targetMonthIsLeap: Boolean(options.activeMonthIsLeap)
    };
    return Core.calculateChart(input);
  }

  // 三层彻底错开语感，且每层均贯通「起于忌终于禄（禄随忌走）」因果链
  function buildDecadalCausalNarrative(dec, byIdx) {
    const mutagens = dec.mutagens || [];
    const lu = mutagens.find((m) => m.mutagen === "禄");
    const quan = mutagens.find((m) => m.mutagen === "权");
    const ke = mutagens.find((m) => m.mutagen === "科");
    const ji = mutagens.find((m) => m.mutagen === "忌");
    const lyt = dec.luYangTuo;

    const jiOpp = ji && ji.palaceIndex >= 0 ? byIdx[(ji.palaceIndex + 6) % 12] : null;
    const luIsHealth = Boolean(lu && (isHealthPalace(lu.horoPalace) || isHealthPalace(lu.originPalaceName)));
    const quanIsHealth = Boolean(quan && (isHealthPalace(quan.horoPalace) || isHealthPalace(quan.originPalaceName)));
    const luCunHealth = Boolean(lyt && lyt.lu && (isHealthPalace(lyt.lu.scopePalace) || isHealthPalace(lyt.lu.originPalace)));

    const chainParts = [];
    if (ji && ji.palaceIndex >= 0) {
      const jiPart = `这十年的长线瓶颈起于大限${ji.star}化忌落在${ji.horoPalace}叠本命${ji.originPalaceName}，压力同时向对宫本命${jiOpp ? jiOpp.name : ""}外溢`;
      if (lu && lu.palaceIndex >= 0) {
        if (luIsHealth) {
          chainParts.push(`${jiPart}；而大限${lu.star}化禄落在疾厄线不能当旺运补给看，反而提醒这十年别拿透支身体去硬顶缺口，必须靠稳住作息与常规调理托底`);
        } else {
          const lcTail = lyt && lyt.lu && !luCunHealth ? `连同大限禄存在本命${lyt.lu.originPalace}的稳妥资源一起` : "";
          chainParts.push(`${jiPart}；按禄随忌走的破局路径，正可调动大限${lu.star}化禄在${lu.horoPalace}叠本命${lu.originPalaceName}攒出的筹码${lcTail}，定向反哺填平${ji.originPalaceName}这块长线缺口，切忌把资源反手砸向被忌冲的对宫`);
        }
      } else {
        chainParts.push(jiPart);
      }
    }

    const boostBits = [];
    if (quan && quan.palaceIndex >= 0) {
      boostBits.push(quanIsHealth
        ? `大限${quan.star}化权牵动疾厄线，忌硬扛过劳`
        : `大限${quan.star}化权落在${quan.horoPalace}叠本命${quan.originPalaceName}为你撑起阶段话语权与扩张底气`);
    }
    if (ke && ke.palaceIndex >= 0) {
      boostBits.push(`大限${ke.star}化科落在${ke.horoPalace}叠本命${ke.originPalaceName}护住体面与贵人口碑`);
    }
    if (boostBits.length) {
      chainParts.push(`同时${boostBits.join("，")}`);
    }

    return { lu, quan, ke, ji, text: chainParts.join("。") };
  }

  function buildYearlyCausalNarrative(yr, byIdx) {
    const mutagens = yr.mutagens || [];
    const lu = mutagens.find((m) => m.mutagen === "禄");
    const quan = mutagens.find((m) => m.mutagen === "权");
    const ke = mutagens.find((m) => m.mutagen === "科");
    const ji = mutagens.find((m) => m.mutagen === "忌");
    const lyt = yr.luYangTuo;

    const jiOpp = ji && ji.palaceIndex >= 0 ? byIdx[(ji.palaceIndex + 6) % 12] : null;
    const luIsHealth = Boolean(lu && (isHealthPalace(lu.horoPalace) || isHealthPalace(lu.originPalaceName)));
    const quanIsHealth = Boolean(quan && (isHealthPalace(quan.horoPalace) || isHealthPalace(quan.originPalaceName)));
    const luCunHealth = Boolean(lyt && lyt.lu && (isHealthPalace(lyt.lu.scopePalace) || isHealthPalace(lyt.lu.originPalace)));

    const parts = [];
    if (ji && ji.palaceIndex >= 0) {
      const jiLead = `今年外部抛到桌上的考题先看流年${ji.star}化忌落入流年${ji.horoPalace}叠本命${ji.originPalaceName}，容易牵动对宫本命${jiOpp ? jiOpp.name : ""}跟着起波澜`;
      if (lu && lu.palaceIndex >= 0) {
        if (luIsHealth) {
          parts.push(`${jiLead}；但流年${lu.star}化禄落在疾厄位切忌当成外财顺风看，当年更要防过度劳累或饮食代谢超负荷`);
        } else {
          const lcTxt = lyt && lyt.lu && !luCunHealth ? `加上流年禄存落在${lyt.lu.originPalace}托底` : "";
          parts.push(`${jiLead}；好在流年${lu.star}化禄打开了流年${lu.horoPalace}叠本命${lu.originPalaceName}的顺风出口${lcTxt}，把那边拿到的现成机会顺着禄随忌走引回${ji.originPalaceName}补位最省力`);
        }
      } else {
        parts.push(jiLead);
      }
    }

    const auxNotes = [];
    if (quan && quan.palaceIndex >= 0) {
      auxNotes.push(quanIsHealth
        ? `流年${quan.star}化权触及疾厄线，遇身体报警要立刻停下来检查`
        : `流年${quan.star}化权在流年${quan.horoPalace}叠本命${quan.originPalaceName}给出直接抢占主导的推手`);
    }
    if (ke && ke.palaceIndex >= 0) {
      auxNotes.push(`流年${ke.star}化科落在流年${ke.horoPalace}让成果与口碑更易被看见`);
    }
    if (yr.luanXi) {
      auxNotes.push(`流年红鸾照入本命${yr.luanXi.luan.originPalace}、天喜照入本命${yr.luanXi.xi.originPalace}，带来喜庆曝光与人缘升温`);
    }
    if (auxNotes.length) {
      parts.push(auxNotes.join("；"));
    }

    return { lu, quan, ke, ji, text: parts.join("。") };
  }

  function buildSmallLimitCausalNarrative(sl, byIdx) {
    const mutagens = sl.mutagens || [];
    const lu = mutagens.find((m) => m.mutagen === "禄");
    const quan = mutagens.find((m) => m.mutagen === "权");
    const ji = mutagens.find((m) => m.mutagen === "忌");
    const jiOpp = ji && ji.palaceIndex >= 0 ? byIdx[(ji.palaceIndex + 6) % 12] : null;
    const luIsHealth = Boolean(lu && (isHealthPalace(lu.horoPalace) || isHealthPalace(lu.originPalaceName)));

    const parts = [];
    if (ji && ji.palaceIndex >= 0) {
      const innerJi = `心里暗暗放不下的是小限${ji.star}化忌落在本命${ji.originPalaceName}，一焦虑就容易往对宫本命${jiOpp ? jiOpp.name : ""}找出口`;
      if (lu && lu.palaceIndex >= 0) {
        if (luIsHealth) {
          parts.push(`${innerJi}；而小限${lu.star}化禄踩入疾厄位提示今年心理压力易转成饮食睡眠失衡，先照顾好作息比盲目折腾更管用`);
        } else {
          parts.push(`${innerJi}；你潜意识里最想靠小限${lu.star}化禄所在的本命${lu.originPalaceName}去寻找补偿与踏实感`);
        }
      } else {
        parts.push(innerJi);
      }
    }
    if (quan && quan.palaceIndex >= 0 && !isHealthPalace(quan.horoPalace) && !isHealthPalace(quan.originPalaceName)) {
      parts.push(`同时小限${quan.star}化权让你在本命${quan.originPalaceName}上很想主动试水自己说了算`);
    }
    return { lu, quan, ji, text: parts.join("，") };
  }

  const MONTH_GOOD_ACTION = {
    "命宫": "适合主动定节奏、公开亮观点并敲定关键个人决定",
    "财帛": "适合推进回款结算、谈价成交与落地变现动作",
    "官禄": "适合冲刺核心项目交付、汇报争职或洽谈新赛道机会",
    "田宅": "适合安排看房签约、利润落袋沉淀或整理居家办公环境",
    "迁移": "适合出差拜访、跨城拓展合作与借外部曝光打开局面",
    "夫妻": "适合约会升温、推近亲密共识或签下核心一对一合作",
    "子女": "适合招募培训直管团队、孵化新产品或推进创意试水",
    "福德": "适合复盘定策略、学习充电并用清醒心态筛选长线机会",
    "父母": "适合走资质审批、签正规合同或向资深前辈借力背书",
    "兄弟": "适合盘活手头现金池并联合靠谱平辈伙伴分工推进",
    "仆役": "适合维护大客户、参加同行交流并筛选长期协作班底",
    "疾厄": "适合安排体检休整、调整作息并把体能底盘养稳"
  };

  const MONTH_RISK_ACTION = {
    "命宫": "遇事别凭一时火气硬顶，重大决定尽量拖过交节再拍板",
    "财帛": "严控冲动花销与高杠杆投入，预算和账期提前留足缓冲",
    "官禄": "盯紧项目交付细节与沟通留痕，切忌在烦躁时草率提离职",
    "田宅": "居家大修、搬迁签约或大额置业先多核两轮条款别急着定",
    "迁移": "外出差旅预留机动时间，公开场合讲话收一分锋芒少树敌",
    "夫妻": "伴侣与一对一搭档间少翻旧账，把分歧摊开平心商量",
    "子女": "直管下属分工与合伙账目务必白纸黑字，别凭人情口头约定",
    "福德": "情绪上头或失眠疲惫时暂停做投资决定，先睡饱再算账",
    "父母": "合同文书、税务审批与合规流程逐字复核，防细小疏漏吃亏",
    "兄弟": "手头活钱别轻易外借担保，现金留存比面子更重要",
    "仆役": "平级同事与客户往来守住边界，防背后碎嘴或口头承诺落空",
    "疾厄": "别仗着底子硬熬夜硬扛，身体稍有不适就早点休息检查"
  };

  function scoreYearMonths(horoChart) {
    const mt = horoChart.horoscope && horoChart.horoscope.monthlyTimeline;
    if (!mt || !Array.isArray(mt.lunarMonths)) return { goodMonths: [], cautionMonths: [], scoredAll: [] };
    const h = horoChart.horoscope;
    const byIdx = horoChart.palacesByBranchIndex;
    const GOOD_PALACES = new Set(["命宫", "财帛宫", "官禄宫", "田宅宫", "迁移宫", "夫妻宫"]);

    const scoredAll = mt.lunarMonths.map((entry) => {
      let goodScore = 0;
      let riskScore = 0;
      const goodReasons = [];
      const riskReasons = [];
      let goodTargetKey = normKey(entry.monthMingPalace.originPalace);
      let riskTargetKey = normKey(entry.monthMingPalace.originPalace);
      const mm = entry.monthMingPalace;

      if (byIdx[mm.palaceIndex] && byIdx[mm.palaceIndex].hasJieKong) {
        riskScore += 6;
        riskReasons.push("流月命宫踩入截空开门");
      }
      if (byIdx[mm.palaceIndex] && byIdx[mm.palaceIndex].hasXunKong) {
        riskScore += 5;
        riskReasons.push("流月命宫踩中旬空十天悬空窗口");
      }

      for (const seg of entry.segments || []) {
        const sameYear = h.yearly && seg.stem === h.yearly.yearlyStem;
        const sameDec = h.decadal && !h.decadal.isChildLimit && seg.stem === h.decadal.heavenlyStem;
        if (sameYear || sameDec) {
          riskScore += 14;
          riskReasons.push(`${seg.stem}干触发同干倍增`);
        }

        const lu = (seg.mutagens || []).find((m) => m.mutagen === "禄");
        const quan = (seg.mutagens || []).find((m) => m.mutagen === "权");
        const ke = (seg.mutagens || []).find((m) => m.mutagen === "科");
        const ji = (seg.mutagens || []).find((m) => m.mutagen === "忌");

        if (lu && GOOD_PALACES.has(lu.horoPalace) && !isHealthPalace(lu.horoPalace) && !isHealthPalace(lu.originPalaceName)) {
          goodScore += 12;
          if (!goodReasons.length) goodTargetKey = normKey(lu.horoPalace);
          goodReasons.push(`${lu.star}化禄点亮流月${stripGong(lu.horoPalace)}`);
        }
        if (quan && (lu ? lu.horoPalace !== "疾厄宫" : true) && ["命宫", "官禄宫", "财帛宫"].includes(quan.horoPalace) && !isHealthPalace(quan.originPalaceName)) {
          goodScore += 9;
          if (!goodReasons.length) goodTargetKey = normKey(quan.horoPalace);
          goodReasons.push(`${quan.star}化权助推流月${stripGong(quan.horoPalace)}`);
        }
        if (ke && ["命宫", "官禄宫", "父母宫", "迁移宫"].includes(ke.horoPalace)) {
          goodScore += 7;
          if (!goodReasons.length) goodTargetKey = normKey(ke.horoPalace);
          goodReasons.push(`${ke.star}化科带来曝光与口碑`);
        }
        if (ji) {
          const isHealthJi = isHealthPalace(ji.horoPalace) || isHealthPalace(ji.originPalaceName);
          riskScore += isHealthJi ? 10 : 9;
          riskTargetKey = normKey(ji.horoPalace);
          riskReasons.push(`${ji.star}化忌落流月${stripGong(ji.horoPalace)}并冲对宫`);
        }
        if (seg.stackedJiHits && seg.stackedJiHits.length) {
          riskScore += 13 * seg.stackedJiHits.length;
          riskReasons.push(`化忌${seg.stackedJiHits.join("并")}`);
        }
        if (seg.dynamicEmptyBlockers && seg.dynamicEmptyBlockers.some((b) => !b.alreadyOriginBlocked)) {
          riskScore += 8;
          riskReasons.push("流月羊陀踩入空宫暂时阻断借星");
        }
      }

      const shortLbl = entry.shortMonthLabel.replace(/\(.*\)/, "");
      const net = goodScore - riskScore;
      return {
        lunarMonth: entry.lunarMonth,
        isLeapMonth: Boolean(entry.isLeapMonth),
        label: shortLbl,
        solarSpan: `${entry.solarStart.slice(5)}至${entry.solarEnd.slice(5)}`,
        mingOverlay: `流月命宫叠流年${mm.yearlyPalace}与本命${mm.originPalace}`,
        goodScore,
        riskScore,
        net,
        goodTargetKey,
        riskTargetKey,
        originKey: normKey(mm.originPalace),
        goodReason: cleanSurfaceProse(goodReasons[0] || `流月命宫走${mm.originPalace}相对顺畅`),
        riskReason: cleanSurfaceProse(riskReasons[0] || `跨节气节奏波动较大宜先稳后动`)
      };
    });

    const chronoSort = (a, b) => (a.lunarMonth - b.lunarMonth) || (Number(a.isLeapMonth) - Number(b.isLeapMonth));

    const usedGoodAdvice = new Set();
    const goodMonths = [...scoredAll]
      .sort((a, b) => (b.net - a.net) || (b.goodScore - a.goodScore))
      .slice(0, 3)
      .sort(chronoSort)
      .map((m) => {
        let advice = MONTH_GOOD_ACTION[m.goodTargetKey] || MONTH_GOOD_ACTION[m.originKey] || MONTH_GOOD_ACTION["命宫"];
        if (usedGoodAdvice.has(advice)) {
          advice = MONTH_GOOD_ACTION[m.originKey] && !usedGoodAdvice.has(MONTH_GOOD_ACTION[m.originKey])
            ? MONTH_GOOD_ACTION[m.originKey]
            : `可趁本月顺势把${stripGong(m.originKey === "命宫" ? "命" : m.originKey)}相关待办推进落地`;
        }
        usedGoodAdvice.add(advice);
        return {
          lunarMonth: m.lunarMonth,
          isLeapMonth: m.isLeapMonth,
          label: m.label,
          solarSpan: m.solarSpan,
          tag: "顺风点火",
          tone: "positive",
          reason: cleanSurfaceProse(`${m.label}，${m.mingOverlay}，${m.goodReason}，${advice}。`)
        };
      });

    const goodSet = new Set(goodMonths.map((g) => `${g.lunarMonth}_${g.isLeapMonth}`));
    const usedRiskAdvice = new Set();
    const cautionMonths = [...scoredAll]
      .filter((m) => !goodSet.has(`${m.lunarMonth}_${m.isLeapMonth}`))
      .sort((a, b) => (b.riskScore - a.riskScore) || (a.net - b.net))
      .slice(0, 3)
      .sort(chronoSort)
      .map((m) => {
        let advice = MONTH_RISK_ACTION[m.riskTargetKey] || MONTH_RISK_ACTION[m.originKey] || MONTH_RISK_ACTION["命宫"];
        if (usedRiskAdvice.has(advice)) {
          advice = MONTH_RISK_ACTION[m.originKey] && !usedRiskAdvice.has(MONTH_RISK_ACTION[m.originKey])
            ? MONTH_RISK_ACTION[m.originKey]
            : `围绕本命${fullGong(m.originKey)}的事务先收紧节奏、复核底线再动`;
        }
        usedRiskAdvice.add(advice);
        return {
          lunarMonth: m.lunarMonth,
          isLeapMonth: m.isLeapMonth,
          label: m.label,
          solarSpan: m.solarSpan,
          tag: "稳守避坑",
          tone: "risk",
          reason: cleanSurfaceProse(`${m.label}，${m.mingOverlay}，${m.riskReason}，${advice}。`)
        };
      });

    return { goodMonths, cautionMonths, scoredAll };
  }

  function buildEventLevelAnalysis(chart, options = {}) {
    if (!chart || !chart.palacesByBranchIndex) return null;
    const activeLayer = options.activeLayer || "natal";
    const horoChart = ensureHoroscopeChart(chart, options);
    const h = horoChart.horoscope;
    if (!h) return null;
    const byIdx = horoChart.palacesByBranchIndex;
    const dec = h.decadal;
    const yr = h.yearly;
    const sl = h.smallLimit;

    // 1. 顶部五层时间权重导览卡
    const activeMonthEntry = activeLayer === "monthly" && options.activeMonth && h.monthlyTimeline
      ? (h.monthlyTimeline.lunarMonths || []).find((m) => m.lunarMonth === options.activeMonth && Boolean(m.isLeapMonth) === Boolean(options.activeMonthIsLeap))
      : null;

    const scaleCards = [
      { key: "natal", code: "L0 本命", name: "一生底色", desc: "只论脾气不断事件", active: activeLayer === "natal" },
      { key: "decadal", code: "L1 大限", name: dec && !dec.isChildLimit ? `${dec.ganZhi}十年` : "童限", desc: "实岁赛道大转向", active: activeLayer === "decadal" },
      { key: "yearly", code: "L2 流年", name: `${h.targetYear}${yr.yearGanZhi}`, desc: "当年外部大事开关", active: activeLayer === "yearly" },
      { key: "smallLimit", code: "镜像 小限", name: sl ? `虚${sl.nominalAge}岁${sl.ganZhi}` : "虚岁小限", desc: "今年内心主动念头", active: activeLayer === "smallLimit" },
      { key: "monthly", code: "L3 流月", name: activeMonthEntry ? activeMonthEntry.shortMonthLabel.replace(/\(.*\)/, "") : "全年12月", desc: "节气双干月份点火", active: activeLayer === "monthly" }
    ];

    // 2. L1 十年实岁大限推演
    let l1Decadal;
    if (dec && !dec.isChildLimit && dec.ganZhi) {
      const decOrigKey = normKey(dec.overOriginPalace);
      const decDomain = PALACE_EVENT_DOMAINS[decOrigKey] ? PALACE_EVENT_DOMAINS[decOrigKey].decadal : "十年核心主线";
      const yrInDec = dec.yearIndexInDecadal || 1;
      let timingHint = "";
      if (yrInDec <= 2) {
        timingHint = `当前${h.targetYear}年正处在这十年大限头两年交接期，属于头尾两成最容易出现大转折的窗口，也是大限禄权科率先发力的前半段`;
      } else if (yrInDec === 3) {
        timingHint = `当前${h.targetYear}年走在大限第3年，仍处在前三年大限禄权科容易兑现的推进期`;
      } else if (yrInDec >= 8) {
        timingHint = `当前${h.targetYear}年已经进入大限最后三年收尾期，既是头尾两成交接带，也是大限化忌最容易集中显影与倒逼换挡的阶段`;
      } else {
        timingHint = `当前${h.targetYear}年走在大限第${yrInDec}年，处于十年中段稳步落地与积累检验期`;
      }

      const decMutInfo = buildDecadalCausalNarrative(dec, byIdx);
      const decP = byIdx[dec.palaceIndex];
      const decJieKong = decP && decP.hasJieKong ? "这十年大限命宫正好踩入本命截空位，原本拉下铁门藏起来的贵人机会或隐藏课题会在这十年陆续打开显影。" : "";
      const decSignals = typeof Core.analyzeDecadalPalaceSignals === "function" ? Core.analyzeDecadalPalaceSignals(horoChart, dec.palaceIndex) : [];

      // 推断这十年最易发生的十年级现实大事清单（按宫位自然去重）
      const bigEventThemes = [];
      const seenThemes = new Set();
      const addTheme = (palName) => {
        const k = normKey(palName);
        let label = "";
        if (k === "官禄" || k === "迁移") label = "事业主赛道切换或外部发展舞台放大";
        else if (k === "田宅" || k === "子女") label = "买房安家、生育育儿或直管团队合伙重组";
        else if (k === "财帛" || k === "兄弟") label = "赚钱门路升级、创业掌财权或现金盘子重塑";
        else if (k === "夫妻") label = "成家婚恋定型或长期一对一深度合作";
        else if (k === "疾厄" || k === "父母") label = "大额合约资质审批、长辈大平台变动与长线体质保养";
        else if (k === "仆役") label = "核心人脉圈层洗牌与客户同僚班底调整";
        else if (k === "福德") label = "投资理念升级与长期心态换挡";
        if (label && !seenThemes.has(label)) {
          seenThemes.add(label);
          bigEventThemes.push(label);
        }
      };
      addTheme(dec.overOriginPalace);
      if (decMutInfo.ji) addTheme(decMutInfo.ji.originPalaceName);
      if (decMutInfo.lu) addTheme(decMutInfo.lu.originPalaceName);

      l1Decadal = {
        code: "L1",
        tierName: "十年实岁大限",
        scopeLabel: "赛道与人生阶段大事级",
        activeLabel: `${dec.ganZhi}大限 · ${dec.rangeText} · 第${yrInDec}年`,
        tone: decMutInfo.ji && (isHealthPalace(decMutInfo.ji.horoPalace) || decMutInfo.ji.horoPalace === "命宫") ? "warn" : "positive",
        battlefieldText: cleanSurfaceProse(
          `这十年实岁大限落在${dec.ganZhi}，大限命宫叠入本命${dec.overOriginPalace}，战略重心围绕${decDomain}展开。${timingHint}。${decJieKong}`
        ),
        likelyEventsText: cleanSurfaceProse(
          `${decMutInfo.text}。落地到十年人生里程碑，最值得提前布局的大事集中在${joinZh(bigEventThemes.slice(0, 3))}。`
        ),
        derivation: [
          `实岁大限坐标：${dec.ganZhi}大限，${dec.rangeText}，大限命宫叠本命${dec.overOriginPalace}。`,
          `大限${dec.heavenlyStem}干四化：${dec.mutagens.map((m) => `${m.star}化${m.mutagen}入大限${m.horoPalace}叠本命${m.originPalaceName}`).join(" ｜ ")}。`,
          dec.luYangTuo ? `大限禄羊陀：大限禄存落${dec.luYangTuo.lu.ganZhi} ｜ 大限擎羊落${dec.luYangTuo.yang.ganZhi} ｜ 大限陀罗落${dec.luYangTuo.tuo.ganZhi}。` : "大限禄羊陀无。",
          ...(decSignals.length ? [`大限特殊机关：${decSignals.map((s) => s.title).join("、")}。`] : [])
        ]
      };
    } else {
      l1Decadal = {
        code: "L1",
        tierName: "十年实岁大限",
        scopeLabel: "起运前童限阶段",
        activeLabel: dec ? dec.rangeText : "童限",
        tone: "neutral",
        battlefieldText: cleanSurfaceProse(`当前实岁${h.realAge}岁尚未起第一大限，现阶段以本命盘和父母宫、兄弟宫承接原生家庭照护为主。`),
        likelyEventsText: cleanSurfaceProse("待进入第一实岁大限后，再按十年主战场逐级展开赛道与大事推演。"),
        derivation: [`当前实岁 ${h.realAge} 岁，未达第一大限起运实岁。`]
      };
    }

    // 3. L2 一年流年 × 虚岁小限双轨推演（语感完全错开，绝不同屏复读模板句）
    const yrMutInfo = buildYearlyCausalNarrative(yr, byIdx);
    const yrP = byIdx[yr.palaceIndex];
    const yrOrigKey = normKey(yr.overOriginPalace);
    const yrDomain = PALACE_EVENT_DOMAINS[yrOrigKey] ? PALACE_EVENT_DOMAINS[yrOrigKey].yearly : "当年外部重点事务";
    const yrJieKong = yrP && yrP.hasJieKong ? "今年流年命宫踩入本命截空位，铁门临时打开，藏在宫里的机会或小麻烦会冒出水面。" : "";

    const yearlyExternalText = cleanSurfaceProse(
      `${h.targetYear}${yr.yearGanZhi}年外部大环境把聚光灯打在${yr.palaceGanZhi}，三代同堂叠入大限${yr.overDecadalPalace}与本命${yr.overOriginPalace}，推到你面前的现实议题聚焦在${yrDomain}。${yrMutInfo.text}。${yrJieKong}`
    );

    let smallLimitInnerText = "";
    let comparisonVerdict = "";
    let alignmentTag = "内外交叉";
    if (sl) {
      const slMutInfo = buildSmallLimitCausalNarrative(sl, byIdx);
      const slOrigKey = normKey(sl.overOriginPalaceName);
      const slTheme = (Dict.PALACE_BASICS[slOrigKey] && Dict.PALACE_BASICS[slOrigKey].layerGuide && Dict.PALACE_BASICS[slOrigKey].layerGuide.smallLimit) || `心里格外挂念${sl.overOriginPalaceName}相关事务`;

      const samePalace = sl.palaceIndex === yr.palaceIndex;
      const oppositePalace = (sl.palaceIndex + 6) % 12 === yr.palaceIndex;
      const triadAligned = byIdx[yr.palaceIndex].triadIndices.includes(sl.palaceIndex);

      if (samePalace || triadAligned) {
        alignmentTag = "内外合拍";
        comparisonVerdict = `今年外部环境节奏与你自己心里的念头落在同一条三方线上，属于内外合拍的顺风年，顺着感觉往前推最省力。`;
      } else if (oppositePalace) {
        alignmentTag = "外推内拉";
        comparisonVerdict = `今年流年命宫与虚岁小限正落对宫拉扯，外界推着你处理${yr.overOriginPalace}，心里却总惦记着${sl.overOriginPalaceName}，先稳住主线再兼顾个人想法。`;
      } else {
        alignmentTag = "外稳内动";
        comparisonVerdict = `外部机会与考题主要落在${yr.overOriginPalace}，你自己心里却在${sl.overOriginPalaceName}暗暗起意想折腾，属于外场与内场各有焦点的年份，切忌拿心里焦虑去冲撞外部好局。`;
      }

      smallLimitInnerText = cleanSurfaceProse(
        `反观虚岁${sl.nominalAge}岁小限落入${sl.ganZhi}叠大限${sl.overDecadalPalace}与本命${sl.overOriginPalaceName}，${slTheme}。${slMutInfo.text}。小限按虚岁独立起盘，绝不与流年混叠禄存。`
      );
    }

    const l2YearlyAndSmallLimit = {
      code: "L2",
      tierName: "流年 × 虚岁小限",
      scopeLabel: "当年外部开关与内心体感双轨",
      activeLabel: `${h.targetYear}${yr.yearGanZhi}流年 · 实${h.realAge}岁 / 小限虚${h.nominalAge}岁`,
      alignmentTag,
      tone: alignmentTag === "内外合拍" ? "positive" : "warn",
      yearlyExternalText,
      smallLimitInnerText,
      comparisonVerdict: cleanSurfaceProse(comparisonVerdict),
      derivation: [
        `流年三代同堂：${h.targetYear}${yr.yearGanZhi}年流命落${yr.palaceGanZhi}，叠大限${yr.overDecadalPalace}与本命${yr.overOriginPalace}。`,
        `流年${yr.yearlyStem}干四化：${yr.mutagens.map((m) => `${m.star}化${m.mutagen}入流年${m.horoPalace}`).join(" ｜ ")}；流年禄羊陀：禄存${yr.luYangTuo.lu.branch} / 擎羊${yr.luYangTuo.yang.branch} / 陀罗${yr.luYangTuo.tuo.branch}；流鸾${yr.luanXi.luan.branch} / 流喜${yr.luanXi.xi.branch}。`,
        sl
          ? `虚岁小限独立账本：虚${sl.nominalAge}岁${sl.direction}落${sl.ganZhi}叠本命${sl.overOriginPalaceName}；${sl.heavenlyStem}干小限四化：${sl.mutagens.map((m) => `${m.star}化${m.mutagen}入小限${m.horoPalace}`).join(" ｜ ")}；小限禄羊陀：小禄存${sl.luYangTuo.lu.branch} / 小擎羊${sl.luYangTuo.yang.branch} / 小陀罗${sl.luYangTuo.tuo.branch}，绝不与流年混叠。`
          : "小限未定位。"
      ]
    };

    // 4. L3 节气双干流月推演（全年速览 + 指定流月前后节气双干精拆）
    const monthScan = scoreYearMonths(horoChart);
    let selectedMonthAnalysis = null;
    if (activeLayer === "monthly" && activeMonthEntry) {
      const mm = activeMonthEntry.monthMingPalace;
      const segSummaries = (activeMonthEntry.segments || []).map((seg, sIdx) => {
        const cleanPhase = cleanSurfaceProse(seg.phaseLabel || `第${sIdx + 1}段`);
        const sLu = (seg.mutagens || []).find((m) => m.mutagen === "禄");
        const sJi = (seg.mutagens || []).find((m) => m.mutagen === "忌");
        const trigList = (seg.specialTriggers || []).map((t) => cleanSurfaceProse(t.tag)).filter(Boolean);

        const luTxt = sLu
          ? (isHealthPalace(sLu.horoPalace) || isHealthPalace(sLu.originPalaceName)
            ? `${sLu.star}化禄入疾厄提醒控制熬夜饮食`
            : `${sLu.star}化禄点亮流月${sLu.horoPalace}，利于推进相关沟通与收成`)
          : "";
        const jiTxt = sJi
          ? `${sJi.star}化忌落流月${sJi.horoPalace}并冲对宫，这块琐事容易反复卡壳`
          : "";

        return {
          segIdx: sIdx,
          phaseLabel: cleanPhase,
          stem: seg.stem,
          monthGanZhi: seg.monthGanZhi,
          dateRange: `${seg.startDate.slice(5)}至${seg.endDate.slice(5)}`,
          triggers: trigList,
          plainText: cleanSurfaceProse(
            `${cleanPhase}走${seg.stem}干：${[luTxt, jiTxt].filter(Boolean).join("；")}${trigList.length ? `，并触发${joinZh(trigList)}` : ""}。`
          )
        };
      });

      const isDual = segSummaries.length >= 2;
      selectedMonthAnalysis = {
        monthLabel: activeMonthEntry.shortMonthLabel.replace(/\(.*\)/, ""),
        solarRange: `${activeMonthEntry.solarStart}至${activeMonthEntry.solarEnd}`,
        mingOverlayText: cleanSurfaceProse(
          `本月斗君流月命宫落在${mm.ganZhi}，叠入流年${mm.yearlyPalace}、大限${mm.decadalPalace}与本命${mm.originPalace}。`
        ),
        jieqiShiftText: cleanSurfaceProse(
          isDual
            ? `本月横跨节气换了天干，上半月与下半月体感会明显换挡：${segSummaries.map((x) => x.plainText).join(" ")}`
            : `本月全月同干节奏连贯：${segSummaries[0] ? segSummaries[0].plainText : ""}`
        ),
        segments: segSummaries,
        executionScaleNote: cleanSurfaceProse(
          "量级提醒：流月只管当月执行节奏、短期点火或生活琐事；只有大限和流年已经把底子垫厚，或者触发同干倍增与攒煞引爆，这个月才会成为年度大事的真正落地窗口。"
        )
      };
    }

    const l3Monthly = {
      code: "L3",
      tierName: "节气双干流月",
      scopeLabel: "月份点火与落地窗口级",
      mode: selectedMonthAnalysis ? "month_detail" : "year_overview",
      activeLabel: selectedMonthAnalysis
        ? `${h.targetYear}年 ${selectedMonthAnalysis.monthLabel}`
        : `${h.targetYear}年 全年12斗君流月扫描`,
      tone: selectedMonthAnalysis ? "positive" : "neutral",
      overviewLead: cleanSurfaceProse(
        `按斗君定出${h.targetYear}年十二流月，并逐月比对24节气双天干四化、同干倍增、截空开门与空宫按月阻断，挑出全年最值得发力的顺风点火月与最需要稳守防冲动的避坑月。点任意月份即可把方盘切到该月细看前后节气换挡。`
      ),
      goodMonths: monthScan.goodMonths,
      cautionMonths: monthScan.cautionMonths,
      selectedMonthAnalysis,
      derivation: [
        `流年斗君定位：本命寅位为${h.monthlyTimeline.targetYearDoujun.natalYinPalace}，故${h.targetYear}年流年斗君落${h.monthlyTimeline.targetYearDoujun.doujunGanZhi}起农历正月，顺时针排十二月。`,
        `流月四化与流月禄羊陀一律跟随农民历24节气交节切换，严禁使用小限月。`,
        selectedMonthAnalysis
          ? `当月节气段：${selectedMonthAnalysis.segments.map((s) => `${s.phaseLabel} ${s.monthGanZhi} ${s.dateRange}`).join(" ｜ ")}。`
          : `全年扫描共覆盖 ${h.monthlyTimeline.lunarMonths.length} 个农历月及其全部跨节气双天干切分段。`
      ]
    };

    return {
      activeLayer,
      targetYear: h.targetYear,
      realAge: h.realAge,
      nominalAge: h.nominalAge,
      scaleCards,
      l1Decadal,
      l2YearlyAndSmallLimit,
      l3Monthly
    };
  }

  return {
    VERSION: "1.0.0",
    cleanSurfaceProse,
    buildPalaceJuiceSynthesis,
    buildFullChartSynthesis,
    buildTaijiSynthesis,
    buildEventLevelAnalysis,
    scoreAllPalaceVulnerabilities,
    pickPerformancePalace
  };
});
