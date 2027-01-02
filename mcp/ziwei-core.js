/**
 * ziwei-core.js — 前后端同构零依赖纯净三合紫微排盘内核
 *
 * 特性：
 * - 零外部依赖，兼容浏览器 <script> (window.ZiweiPureCore) 与 Node.js CommonJS
 * - 纯净实战档：14 主星 + 六吉六煞 + 禄存天马 + 红鸾天喜 + 本命/大限/流年/流月四层四化
 * - 实岁大限（虚岁 - 1）与虚岁小限对照
 * - 早子（00:00~01:00 当日）与晚子（23:00~24:00 隔日）精准换日
 * - 可选真太阳时换算（经度差 + 均时差，支持跨零点自动调整日期）
 * - 斗君十二流月 + 24 节气双天干精准切分
 * - 空宫逢四煞（羊陀火铃）或文昌、文曲（含运限/流月羊陀）自动标记借星阻断
 * - 十二宫立太极映射
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ZiweiPureCore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function () {
  "use strict";

  // =========================================================================
  // 1. 基础干支、宫位与星曜常量表（索引约定：宫位 index 0=寅 .. 11=丑）
  // =========================================================================
  const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const PALACE_BRANCHES = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"];
  const ZODIAC_LIST = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];
  const PALACE_ORDER_CCW = [
    "命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄",
    "迁移", "仆役", "官禄", "田宅", "福德", "父母"
  ];
  const MUTAGEN_LABELS = ["禄", "权", "科", "忌"];
  const TIME_NAMES = [
    "早子时", "丑时", "寅时", "卯时", "辰时", "巳时",
    "午时", "未时", "申时", "酉时", "戌时", "亥时", "晚子时"
  ];
  const TIME_RANGES = [
    "00:00~01:00", "01:00~03:00", "03:00~05:00", "05:00~07:00",
    "07:00~09:00", "09:00~11:00", "11:00~13:00", "13:00~15:00",
    "15:00~17:00", "17:00~19:00", "19:00~21:00", "21:00~23:00",
    "23:00~00:00"
  ];
  const LUNAR_MONTH_LABELS = [
    "", "正月", "二月", "三月", "四月", "五月", "六月",
    "七月", "八月", "九月", "十月", "十一月(冬月)", "十二月(腊月)"
  ];
  const LUNAR_DAY_LABELS = [
    "", "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
    "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"
  ];
  const CN_DIGITS = ["〇", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

  // 五虎遁（年干 -> 寅宫天干）
  const FIVE_TIGER_STEM = {
    "甲": "丙", "乙": "戊", "丙": "庚", "丁": "壬", "戊": "甲",
    "己": "丙", "庚": "戊", "辛": "庚", "壬": "壬", "癸": "甲"
  };

  // 五鼠遁（日干 -> 子时天干）
  const FIVE_RAT_STEM = {
    "甲": "甲", "乙": "丙", "丙": "戊", "丁": "庚", "戊": "壬",
    "己": "甲", "庚": "丙", "辛": "戊", "壬": "庚", "癸": "壬"
  };

  // 六合暗合地支映射
  const LIUHE_MAP = {
    "子": "丑", "丑": "子",
    "寅": "亥", "亥": "寅",
    "卯": "戌", "戌": "卯",
    "辰": "酉", "酉": "辰",
    "巳": "申", "申": "巳",
    "午": "未", "未": "午"
  };

  // 十天干四化表（与标准排盘引擎完全对齐）
  const STEM_MUTAGEN_MAP = {
    "甲": ["廉贞", "破军", "武曲", "太阳"],
    "乙": ["天机", "天梁", "紫微", "太阴"],
    "丙": ["天同", "天机", "文昌", "廉贞"],
    "丁": ["太阴", "天同", "天机", "巨门"],
    "戊": ["贪狼", "太阴", "右弼", "天机"],
    "己": ["武曲", "贪狼", "天梁", "文曲"],
    "庚": ["太阳", "武曲", "太阴", "天同"],
    "辛": ["巨门", "太阳", "文曲", "文昌"],
    "壬": ["天梁", "紫微", "左辅", "武曲"],
    "癸": ["破军", "巨门", "太阴", "贪狼"]
  };

  // 禄存落宫地支（顺一格擎羊，逆一格陀罗）
  const LUCUN_BRANCH_MAP = {
    "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳",
    "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子"
  };

  // 命主、身主表（按地支索引 0=子 .. 11=亥）
  const SOUL_MASTER_BY_BRANCH = {
    "子": "贪狼", "丑": "巨门", "寅": "禄存", "卯": "文曲",
    "辰": "廉贞", "巳": "武曲", "午": "破军", "未": "武曲",
    "申": "廉贞", "酉": "文曲", "戌": "禄存", "亥": "巨门"
  };
  const BODY_MASTER_BY_BRANCH = {
    "子": "火星", "丑": "天相", "寅": "天梁", "卯": "天同",
    "辰": "文昌", "巳": "天机", "午": "火星", "未": "天相",
    "申": "天梁", "酉": "天同", "戌": "文昌", "亥": "天机"
  };

  // 五行局表
  const FIVE_ELEMENTS_TABLE = [
    { name: "木三局", value: 3 },
    { name: "金四局", value: 4 },
    { name: "水二局", value: 2 },
    { name: "火六局", value: 6 },
    { name: "土五局", value: 5 }
  ];

  // 星曜庙旺亮度表（索引 0=寅, 1=卯, 2=辰, 3=巳, 4=午, 5=未, 6=申, 7=酉, 8=戌, 9=亥, 10=子, 11=丑）
  const STAR_BRIGHTNESS = {
    "紫微": ["旺", "旺", "得", "旺", "庙", "庙", "旺", "旺", "得", "旺", "平", "庙"],
    "天机": ["得", "旺", "利", "平", "庙", "陷", "得", "旺", "利", "平", "庙", "陷"],
    "太阳": ["旺", "庙", "旺", "旺", "旺", "得", "得", "平", "不", "陷", "陷", "不"],
    "武曲": ["得", "利", "庙", "平", "旺", "庙", "得", "利", "庙", "平", "旺", "庙"],
    "天同": ["利", "平", "平", "庙", "陷", "不", "旺", "平", "平", "庙", "旺", "不"],
    "廉贞": ["庙", "平", "利", "陷", "平", "利", "庙", "平", "利", "陷", "平", "利"],
    "天府": ["庙", "得", "庙", "得", "旺", "庙", "得", "旺", "庙", "得", "庙", "庙"],
    "太阴": ["旺", "陷", "陷", "陷", "不", "不", "利", "旺", "旺", "庙", "庙", "庙"],
    "贪狼": ["平", "利", "庙", "陷", "旺", "庙", "平", "利", "庙", "陷", "旺", "庙"],
    "巨门": ["庙", "庙", "陷", "旺", "旺", "不", "庙", "庙", "陷", "旺", "旺", "不"],
    "天相": ["庙", "陷", "得", "得", "庙", "得", "庙", "陷", "得", "得", "庙", "庙"],
    "天梁": ["庙", "庙", "庙", "陷", "庙", "旺", "陷", "得", "庙", "陷", "庙", "旺"],
    "七杀": ["庙", "旺", "庙", "平", "旺", "庙", "庙", "旺", "庙", "平", "旺", "庙"],
    "破军": ["得", "陷", "旺", "平", "庙", "旺", "得", "陷", "旺", "平", "庙", "旺"],
    "文昌": ["陷", "利", "得", "庙", "陷", "利", "得", "庙", "陷", "利", "得", "庙"],
    "文曲": ["平", "旺", "得", "庙", "陷", "旺", "得", "庙", "陷", "旺", "得", "庙"],
    "火星": ["庙", "利", "陷", "得", "庙", "利", "陷", "得", "庙", "利", "陷", "得"],
    "铃星": ["庙", "利", "陷", "得", "庙", "利", "陷", "得", "庙", "利", "陷", "得"],
    "擎羊": ["", "陷", "庙", "", "陷", "庙", "", "陷", "庙", "", "陷", "庙"],
    "陀罗": ["陷", "", "庙", "陷", "", "庙", "陷", "", "庙", "陷", "", "庙"]
  };

  // 空宫借星阻断星曜（四煞 + 文昌文曲）
  const FOUR_SHA_SET = new Set(["擎羊", "陀罗", "火星", "铃星"]);
  const SIX_SHA_SET = new Set(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]);
  const SIX_JI_SET = new Set(["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"]);
  const BLOCK_BORROW_SET = new Set(["擎羊", "陀罗", "火星", "铃星", "文昌", "文曲"]);

  // 12 节气（定义干支月交界）
  const JIE_DEFS = [
    { name: "小寒", lon: 285, monthBranchIdx: 1, monthOrder: 11, approxMonth: 1, approxDay: 5 },
    { name: "立春", lon: 315, monthBranchIdx: 2, monthOrder: 0, approxMonth: 2, approxDay: 4 },
    { name: "惊蛰", lon: 345, monthBranchIdx: 3, monthOrder: 1, approxMonth: 3, approxDay: 6 },
    { name: "清明", lon: 15, monthBranchIdx: 4, monthOrder: 2, approxMonth: 4, approxDay: 5 },
    { name: "立夏", lon: 45, monthBranchIdx: 5, monthOrder: 3, approxMonth: 5, approxDay: 5 },
    { name: "芒种", lon: 75, monthBranchIdx: 6, monthOrder: 4, approxMonth: 6, approxDay: 6 },
    { name: "小暑", lon: 105, monthBranchIdx: 7, monthOrder: 5, approxMonth: 7, approxDay: 7 },
    { name: "立秋", lon: 135, monthBranchIdx: 8, monthOrder: 6, approxMonth: 8, approxDay: 8 },
    { name: "白露", lon: 165, monthBranchIdx: 9, monthOrder: 7, approxMonth: 9, approxDay: 8 },
    { name: "寒露", lon: 195, monthBranchIdx: 10, monthOrder: 8, approxMonth: 10, approxDay: 8 },
    { name: "立冬", lon: 225, monthBranchIdx: 11, monthOrder: 9, approxMonth: 11, approxDay: 7 },
    { name: "大雪", lon: 255, monthBranchIdx: 0, monthOrder: 10, approxMonth: 12, approxDay: 7 }
  ];

  // =========================================================================
  // 2. 基础工具函数
  // =========================================================================
  function fixIndex(i, mod = 12) {
    const r = i % mod;
    return r < 0 ? r + mod : r;
  }

  function branchToPalaceIndex(branch) {
    return fixIndex(BRANCHES.indexOf(branch) - 2, 12);
  }

  function palaceIndexToBranch(pIdx) {
    return PALACE_BRANCHES[fixIndex(pIdx, 12)];
  }

  function formatPalaceName(name) {
    if (!name) return "";
    return name.endsWith("宫") ? name : `${name}宫`;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatYmd(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  function formatYmdUnpadded(y, m, d) {
    return `${y}-${m}-${d}`;
  }

  function parseYmd(dateStr) {
    if (!dateStr) throw new Error("缺少日期参数");
    const cleaned = String(dateStr).trim().replace(/[./年月日]/g, "-").replace(/-+/g, "-").replace(/-$/, "");
    const parts = cleaned.split("-").map((x) => parseInt(x, 10));
    if (parts.length !== 3 || parts.some((x) => Number.isNaN(x))) {
      throw new Error(`日期格式无效: "${dateStr}"，请使用 YYYY-MM-DD`);
    }
    const [y, m, d] = parts;
    if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
      throw new Error(`日期超出支持范围(1900-2100): "${dateStr}"`);
    }
    return { year: y, month: m, day: d };
  }

  function isLeapSolarYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function daysInSolarMonth(y, m) {
    const table = [0, 31, isLeapSolarYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return table[m];
  }

  function addDaysToYmd(y, m, d, deltaDays) {
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
    return {
      year: dt.getUTCFullYear(),
      month: dt.getUTCMonth() + 1,
      day: dt.getUTCDate()
    };
  }

  function dayOfYear(y, m, d) {
    let total = 0;
    for (let i = 1; i < m; i++) total += daysInSolarMonth(y, i);
    return total + d;
  }

  function compareYmd(a, b) {
    if (a.year !== b.year) return a.year - b.year;
    if (a.month !== b.month) return a.month - b.month;
    return a.day - b.day;
  }

  // 儒略日（格里高利历，UTC）
  function toJulianDay(y, m, d, hour = 0, minute = 0, second = 0) {
    let Y = y;
    let M = m;
    if (M <= 2) {
      Y -= 1;
      M += 12;
    }
    const A = Math.floor(Y / 100);
    const B = 2 - A + Math.floor(A / 4);
    const dayFraction = (hour + minute / 60 + second / 3600) / 24;
    return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + dayFraction + B - 1524.5;
  }

  // 儒略日转公历 UTC+8 时间
  function julianDayToChinaDateTime(jdUtc) {
    const jdChina = jdUtc + 8 / 24;
    const Z = Math.floor(jdChina + 0.5);
    const F = (jdChina + 0.5) - Z;
    let A = Z;
    if (Z >= 2299161) {
      const alpha = Math.floor((Z - 1867216.25) / 36524.25);
      A = Z + 1 + alpha - Math.floor(alpha / 4);
    }
    const B = A + 1524;
    const C = Math.floor((B - 122.1) / 365.25);
    const D = Math.floor(365.25 * C);
    const E = Math.floor((B - D) / 30.6001);
    const day = B - D - Math.floor(30.6001 * E);
    const month = E < 14 ? E - 1 : E - 13;
    const year = month > 2 ? C - 4716 : C - 4715;
    let totalSec = Math.round(F * 86400);
    if (totalSec >= 86400) {
      totalSec -= 86400;
      const next = addDaysToYmd(year, month, day, 1);
      return {
        year: next.year,
        month: next.month,
        day: next.day,
        hour: Math.floor(totalSec / 3600),
        minute: Math.floor((totalSec % 3600) / 60),
        second: totalSec % 60
      };
    }
    return {
      year,
      month,
      day,
      hour: Math.floor(totalSec / 3600),
      minute: Math.floor((totalSec % 3600) / 60),
      second: totalSec % 60
    };
  }

  function formatChinaDateTime(dt, withSeconds = false) {
    const base = `${formatYmd(dt.year, dt.month, dt.day)} ${pad2(dt.hour)}:${pad2(dt.minute)}`;
    return withSeconds ? `${base}:${pad2(dt.second)}` : base;
  }

  // =========================================================================
  // 3. 纯标准 JS 农历转换（1900-2100 官方紫金山历表零误差 + Intl 兜底）
  // =========================================================================
  const chineseCalFmt = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Shanghai"
  });

  // 1900~2100 农历年编码表（base36）：低 4 位=闰月(0无,1~12闰月)，高 13 位=各月大小(1=30天,0=29天)，起点 1900-01-31 正月初一
  const LUNAR_YEAR_TABLE_B36 =
    "204o,n4w,1aa8,1yg5,jw0,xio,1vfo,h40,zv4,21pe,n4w,2dsm,z80,wj4,1tbp,8gg,h4g,102a,1768,2lgn,1a1s,15jk,2b4l,wo0,8kg,1wlw,lkw,1ac0,2oma,1a1s,15k6,gc0,wog,1n51,zvk,lkw,1aqb,n0w,1zcn,xf4,gc0,wqe,xqo,h40,2edw,10sg,zo0,2bzm,xg0,1uxj,ggw,xqo,1wh1,i00,174g,2kkj,1600,xg8,xgw,gv4,xue,y8g,lk0,1aac,1aa8,jvk,13sj,xio,1vhj,h40,1028,21ph,zs0,z80,1ygk,wj4,1tbs,8gg,h5c,102e,1768,16w0,2k44,15jk,2b4q,wo0,8kg,i1i,llc,1ac0,2omd,1a1s,15k0,wo3,wog,1tuw,alc,llc,200l,n0w,ks0,1uwk,gc0,wq8,1vhe,h40,2edz,10sg,zo0,2bzp,xg0,gcw,xqs,xu8,1wh5,ie8,174g,2kkm,1600,13rk,1uxw,gv4,xu8,1wki,lk0,1aae,mkw,jw0,13sl,141c,gww,y8z,1028,21pn,zs0,z80,2b3q,wj4,er4,gxh,hxs,102o,2eci,16w0,2k47,15jk,wnk,1tcl,ew0,i1c,176r,1aq8,2omg,1a1s,15k0,wo6,wog,fa8,llg,n68,n0w,1a2b,ks0,1uwn,gc0,wq8,1vhh,h40,100g,21lw,zog,2c0o,xg0,gcw,xqu,xu8,hwg,10t0,174g,1600,2ic3,13s0,27zb,gv4,xu8,1wkl,lk0,1aa8,195w,kog,13so,er4,gxc,y92,102o,n4w,215g,zm8,xbk,1t4i,er4";
  const LUNAR_YEAR_MASKS = LUNAR_YEAR_TABLE_B36.split(",").map((s) => parseInt(s, 36));
  const LUNAR_BASE_UTC_DAY = Math.floor(Date.UTC(1900, 0, 31) / 86400000);
  const LUNAR_YEAR_START_OFFSETS = (() => {
    const offsets = new Array(LUNAR_YEAR_MASKS.length + 1);
    offsets[0] = 0;
    for (let i = 0; i < LUNAR_YEAR_MASKS.length; i++) {
      const m = LUNAR_YEAR_MASKS[i];
      const leap = m & 0xf;
      const count = leap > 0 ? 13 : 12;
      let days = 0;
      for (let j = 0; j < count; j++) days += ((m >> (4 + j)) & 1) ? 30 : 29;
      offsets[i + 1] = offsets[i] + days;
    }
    return offsets;
  })();

  function utcDayToYmd(utcDay) {
    const dt = new Date(utcDay * 86400000);
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  function ymdToUtcDay(y, m, d) {
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  }

  const MONTH_TEXT_MAP = {
    "正": 1, "一": 1, "1": 1,
    "二": 2, "2": 2,
    "三": 3, "3": 3,
    "四": 4, "4": 4,
    "五": 5, "5": 5,
    "六": 6, "6": 6,
    "七": 7, "7": 7,
    "八": 8, "8": 8,
    "九": 9, "9": 9,
    "十": 10, "10": 10,
    "冬": 11, "十一": 11, "11": 11,
    "腊": 12, "臘": 12, "十二": 12, "12": 12
  };

  const solarToLunarCache = new Map();
  const lunarYearMonthsCache = new Map();

  function parseChineseMonthToken(rawVal) {
    let s = String(rawVal || "").trim();
    let isLeap = false;
    if (/^(闰|閏|bis)/i.test(s) || s.includes("闰") || s.includes("閏") || /bis/i.test(s)) {
      isLeap = true;
      s = s.replace(/闰|閏|bis/gi, "").trim();
    }
    s = s.replace(/月$/g, "").trim();
    const num = MONTH_TEXT_MAP[s] || parseInt(s, 10);
    if (!num || num < 1 || num > 12) {
      throw new Error(`无法解析农历月份标记: "${rawVal}"`);
    }
    return { lunarMonth: num, isLeap };
  }

  function solarToLunarByTable(y, m, d) {
    const offset = ymdToUtcDay(y, m, d) - LUNAR_BASE_UTC_DAY;
    if (offset < 0 || offset >= LUNAR_YEAR_START_OFFSETS[LUNAR_YEAR_MASKS.length]) {
      return null;
    }
    // 二分查找农历年
    let lo = 0;
    let hi = LUNAR_YEAR_MASKS.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (LUNAR_YEAR_START_OFFSETS[mid] <= offset && offset < LUNAR_YEAR_START_OFFSETS[mid + 1]) {
        lo = mid;
        break;
      }
      if (LUNAR_YEAR_START_OFFSETS[mid] > offset) hi = mid - 1;
      else lo = mid + 1;
    }
    const yearIdx = lo;
    const lunarYear = 1900 + yearIdx;
    let rem = offset - LUNAR_YEAR_START_OFFSETS[yearIdx];
    const mask = LUNAR_YEAR_MASKS[yearIdx];
    const leap = mask & 0xf;
    const count = leap > 0 ? 13 : 12;
    let curMonth = 1;
    let passedLeap = false;
    for (let i = 0; i < count; i++) {
      const isLeapSlot = leap > 0 && !passedLeap && curMonth === leap + 1;
      const actualMonth = isLeapSlot ? leap : curMonth;
      const days = ((mask >> (4 + i)) & 1) ? 30 : 29;
      if (rem < days) {
        return {
          lunarYear,
          lunarMonth: actualMonth,
          lunarDay: rem + 1,
          isLeap: isLeapSlot
        };
      }
      rem -= days;
      if (isLeapSlot) passedLeap = true;
      else curMonth++;
    }
    return null;
  }

  function solarToLunar(y, m, d) {
    const key = `${y}-${m}-${d}`;
    const cached = solarToLunarCache.get(key);
    if (cached) return cached;

    const fromTable = solarToLunarByTable(y, m, d);
    if (fromTable) {
      solarToLunarCache.set(key, fromTable);
      return fromTable;
    }

    // 超出 1900~2100 范围时由原生 Intl.DateTimeFormat 兜底
    const dt = new Date(Date.UTC(y, m - 1, d, 4, 0, 0));
    const parts = chineseCalFmt.formatToParts(dt);
    let relatedYear = null;
    let monthRaw = "";
    let dayRaw = "";
    for (const part of parts) {
      if (part.type === "relatedYear" || part.type === "year") {
        const parsedY = parseInt(part.value, 10);
        if (!Number.isNaN(parsedY)) relatedYear = parsedY;
      } else if (part.type === "month") {
        monthRaw = part.value;
      } else if (part.type === "day") {
        dayRaw = part.value;
      }
    }
    const { lunarMonth, isLeap } = parseChineseMonthToken(monthRaw);
    const lunarDay = parseInt(dayRaw, 10);
    if (relatedYear === null) {
      relatedYear = m <= 2 && lunarMonth >= 11 ? y - 1 : y;
    }

    const res = {
      lunarYear: relatedYear,
      lunarMonth,
      lunarDay,
      isLeap
    };
    solarToLunarCache.set(key, res);
    return res;
  }

  function lunarToSolar(lunarYear, lunarMonth, lunarDay, isLeapMonth = false) {
    const months = getLunarYearMonths(lunarYear);
    const target = months.find(
      (item) => item.lunarMonth === lunarMonth && item.isLeap === Boolean(isLeapMonth)
    );
    if (!target) {
      throw new Error(`农历 ${lunarYear} 年不存在 ${isLeapMonth ? "闰" : ""}${lunarMonth}月`);
    }
    if (lunarDay < 1 || lunarDay > target.dayCount) {
      throw new Error(`农历 ${lunarYear}年${isLeapMonth ? "闰" : ""}${lunarMonth}月 无 ${lunarDay} 日（该月共 ${target.dayCount} 天）`);
    }
    return addDaysToYmd(target.startSolar.year, target.startSolar.month, target.startSolar.day, lunarDay - 1);
  }

  function findChineseNewYearSolar(lunarYear) {
    if (lunarYear >= 1900 && lunarYear <= 2100) {
      return utcDayToYmd(LUNAR_BASE_UTC_DAY + LUNAR_YEAR_START_OFFSETS[lunarYear - 1900]);
    }
    let cur = { year: lunarYear, month: 1, day: 20 };
    for (let i = 0; i < 36; i++) {
      const l = solarToLunar(cur.year, cur.month, cur.day);
      if (l.lunarYear === lunarYear && l.lunarMonth === 1 && !l.isLeap && l.lunarDay === 1) {
        return cur;
      }
      cur = addDaysToYmd(cur.year, cur.month, cur.day, 1);
    }
    throw new Error(`未定位到农历 ${lunarYear} 年正月初一`);
  }

  function getLunarYearMonths(lunarYear) {
    const cached = lunarYearMonthsCache.get(lunarYear);
    if (cached) return cached;

    if (lunarYear >= 1900 && lunarYear <= 2100) {
      const idx = lunarYear - 1900;
      const mask = LUNAR_YEAR_MASKS[idx];
      const leap = mask & 0xf;
      const count = leap > 0 ? 13 : 12;
      let curUtcDay = LUNAR_BASE_UTC_DAY + LUNAR_YEAR_START_OFFSETS[idx];
      const months = [];
      let curMonth = 1;
      let passedLeap = false;
      for (let i = 0; i < count; i++) {
        const isLeapSlot = leap > 0 && !passedLeap && curMonth === leap + 1;
        const actualMonth = isLeapSlot ? leap : curMonth;
        const dayCount = ((mask >> (4 + i)) & 1) ? 30 : 29;
        months.push({
          lunarYear,
          lunarMonth: actualMonth,
          isLeap: isLeapSlot,
          signedMonth: isLeapSlot ? -actualMonth : actualMonth,
          dayCount,
          startSolar: utcDayToYmd(curUtcDay),
          endSolar: utcDayToYmd(curUtcDay + dayCount - 1)
        });
        curUtcDay += dayCount;
        if (isLeapSlot) passedLeap = true;
        else curMonth++;
      }
      lunarYearMonthsCache.set(lunarYear, months);
      return months;
    }

    const months = [];
    let curStart = findChineseNewYearSolar(lunarYear);
    for (let guard = 0; guard < 14; guard++) {
      const curLunar = solarToLunar(curStart.year, curStart.month, curStart.day);
      if (curLunar.lunarYear !== lunarYear) break;
      const d29 = addDaysToYmd(curStart.year, curStart.month, curStart.day, 29);
      const l29 = solarToLunar(d29.year, d29.month, d29.day);
      const dayCount = l29.lunarDay === 1 ? 29 : 30;
      const endSolar = addDaysToYmd(curStart.year, curStart.month, curStart.day, dayCount - 1);
      months.push({
        lunarYear,
        lunarMonth: curLunar.lunarMonth,
        isLeap: curLunar.isLeap,
        signedMonth: curLunar.isLeap ? -curLunar.lunarMonth : curLunar.lunarMonth,
        dayCount,
        startSolar: curStart,
        endSolar
      });
      curStart = addDaysToYmd(curStart.year, curStart.month, curStart.day, dayCount);
    }
    lunarYearMonthsCache.set(lunarYear, months);
    return months;
  }

  function formatLunarDateChinese(lunarYear, lunarMonth, lunarDay, isLeap) {
    const yStr = String(lunarYear).split("").map((ch) => CN_DIGITS[Number(ch)]).join("");
    const mNames = ["", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
    const mStr = `${isLeap ? "闰" : ""}${mNames[lunarMonth]}月`;
    const dStr = LUNAR_DAY_LABELS[lunarDay] || `${lunarDay}日`;
    return `${yStr}年${mStr}${dStr}`;
  }

  // =========================================================================
  // 4. 24 节气天文算法（Meeus 太阳视黄经 + 章动 + 光行差 + ΔT + 牛顿迭代）
  // =========================================================================
  function estimateDeltaTSeconds(year) {
    // NASA / Espenak & Meeus 多项式近似 ΔT（秒）
    if (year >= 2005 && year < 2050) {
      const t = year - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    }
    if (year >= 1986 && year < 2005) {
      const t = year - 2000;
      return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5);
    }
    if (year >= 1961 && year < 1986) {
      const t = year - 1975;
      return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718;
    }
    if (year >= 1941 && year < 1961) {
      const t = year - 1950;
      return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547;
    }
    if (year >= 1920 && year < 1941) {
      const t = year - 1920;
      return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t;
    }
    if (year >= 1900 && year < 1920) {
      const t = year - 1900;
      return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * Math.pow(t, 4);
    }
    const t = year - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }

  // 太阳视黄经（度，输入为力学时儒略日 JDE）
  function sunApparentLongitudeDeg(jde) {
    const T = (jde - 2451545.0) / 36525.0;
    const T2 = T * T;
    const T3 = T2 * T;
    const deg2rad = Math.PI / 180;

    // 太阳平黄经 L0
    let L0 = 280.4664567 + 36000.76982779 * T + 0.0003032028 * T2 + T3 / 49931000;
    L0 = ((L0 % 360) + 360) % 360;

    // 太阳平近点角 M
    let M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
    M = ((M % 360) + 360) % 360;
    const Mrad = M * deg2rad;

    // 中心差 C
    const C =
      (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(Mrad) +
      (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
      0.000289 * Math.sin(3 * Mrad);

    // 真黄经
    const trueLon = L0 + C;

    // 月球升交点平黄经 Ω（章动与光行差修正）
    const omega = 125.04 - 1934.136 * T;
    const apparentLon = trueLon - 0.00569 - 0.00478 * Math.sin(omega * deg2rad);
    return ((apparentLon % 360) + 360) % 360;
  }

  function normalizeAngleDiff(angle) {
    let diff = ((angle % 360) + 360) % 360;
    if (diff > 180) diff -= 360;
    return diff;
  }

  const jieCacheBySolarYear = new Map();

  function computeJieEventsForSolarYear(solarYear) {
    const cached = jieCacheBySolarYear.get(solarYear);
    if (cached) return cached;

    const deltaT = estimateDeltaTSeconds(solarYear);
    const events = JIE_DEFS.map((def) => {
      let jde = toJulianDay(solarYear, def.approxMonth, def.approxDay, 12, 0, 0);
      for (let iter = 0; iter < 8; iter++) {
        const curLon = sunApparentLongitudeDeg(jde);
        const diff = normalizeAngleDiff(def.lon - curLon);
        // 太阳平均角速度约 0.98564736 度/天
        jde += diff / 0.98564736;
        if (Math.abs(diff) < 1e-6) break;
      }
      const jdUtc = jde - deltaT / 86400;
      const chinaDt = julianDayToChinaDateTime(jdUtc);

      // 该节气起进入的新月干支
      const gzYear = def.monthOrder === 11 ? solarYear - 1 : solarYear;
      const yearStemIdx = fixIndex(gzYear - 4, 10);
      const yearStem = STEMS[yearStemIdx];
      const yinStemIdx = STEMS.indexOf(FIVE_TIGER_STEM[yearStem]);
      const monthStem = STEMS[fixIndex(yinStemIdx + def.monthOrder, 10)];
      const monthBranch = BRANCHES[def.monthBranchIdx];
      return {
        name: def.name,
        lon: def.lon,
        solarYear,
        jdUtc,
        chinaDt,
        ymd: formatYmd(chinaDt.year, chinaDt.month, chinaDt.day),
        timeStr: formatChinaDateTime(chinaDt, false),
        timeHms: formatChinaDateTime(chinaDt, true),
        stem: monthStem,
        branch: monthBranch,
        monthGanZhi: `${monthStem}${monthBranch}`
      };
    });

    jieCacheBySolarYear.set(solarYear, events);
    return events;
  }

  function getSurroundingJieEvents(solarYear) {
    return [
      ...computeJieEventsForSolarYear(solarYear - 1),
      ...computeJieEventsForSolarYear(solarYear),
      ...computeJieEventsForSolarYear(solarYear + 1)
    ];
  }

  function getExactJieMonthAtJdUtc(jdUtc, solarYearHint) {
    const events = getSurroundingJieEvents(solarYearHint);
    let prev = events[0];
    let next = events[events.length - 1];
    for (let i = 0; i < events.length; i++) {
      if (events[i].jdUtc <= jdUtc) {
        prev = events[i];
      } else {
        next = events[i];
        break;
      }
    }
    return { prevJie: prev, nextJie: next };
  }

  // 按 24 节气将一段公历日期（含起止日 00:00:00 ~ 23:59:59 东八区）切分为单干或双干分段
  function splitSpanByJieQi(startSolar, endSolar) {
    const limitJdUtc = toJulianDay(endSolar.year, endSolar.month, endSolar.day, 23, 59, 59) - 8 / 24;
    let curJdUtc = toJulianDay(startSolar.year, startSolar.month, startSolar.day, 0, 0, 0) - 8 / 24;
    let segStartDateStr = formatYmd(startSolar.year, startSolar.month, startSolar.day);
    let segStartTimeStr = segStartDateStr;
    let isAfterTransition = false;
    let transitionJie = null;
    const rawSegments = [];
    let guard = 0;

    while (curJdUtc <= limitJdUtc + 1e-6 && guard++ < 6) {
      const curDt = julianDayToChinaDateTime(curJdUtc);
      const { prevJie, nextJie } = getExactJieMonthAtJdUtc(curJdUtc, curDt.year);
      if (nextJie.jdUtc <= limitJdUtc && nextJie.jdUtc > curJdUtc) {
        rawSegments.push({
          monthGanZhi: prevJie.monthGanZhi,
          stem: prevJie.stem,
          branch: prevJie.branch,
          startDate: segStartDateStr,
          endDate: nextJie.ymd,
          startTime: segStartTimeStr,
          endTime: nextJie.timeStr,
          startsAtJie: isAfterTransition ? { name: transitionJie.name, time: transitionJie.timeStr } : null,
          endsAtJie: { name: nextJie.name, time: nextJie.timeStr },
          prevJieName: prevJie.name,
          prevJieTime: prevJie.timeStr
        });
        segStartDateStr = nextJie.ymd;
        segStartTimeStr = nextJie.timeStr;
        isAfterTransition = true;
        transitionJie = nextJie;
        curJdUtc = nextJie.jdUtc + 2 / 86400;
      } else {
        const endYmd = formatYmd(endSolar.year, endSolar.month, endSolar.day);
        rawSegments.push({
          monthGanZhi: prevJie.monthGanZhi,
          stem: prevJie.stem,
          branch: prevJie.branch,
          startDate: segStartDateStr,
          endDate: endYmd,
          startTime: segStartTimeStr,
          endTime: endYmd,
          startsAtJie: isAfterTransition ? { name: transitionJie.name, time: transitionJie.timeStr } : null,
          endsAtJie: null,
          prevJieName: prevJie.name,
          prevJieTime: prevJie.timeStr
        });
        break;
      }
    }

    return rawSegments.map((seg) => {
      let phaseLabel = "";
      let dateRangeDisplay = "";
      if (rawSegments.length === 1) {
        phaseLabel = `全月同干（${seg.monthGanZhi}）`;
        dateRangeDisplay = `${seg.startDate} ~ ${seg.endDate}（全月 ${seg.stem}干 · ${seg.monthGanZhi}）`;
      } else if (!seg.startsAtJie && seg.endsAtJie) {
        phaseLabel = `${seg.endsAtJie.name}前（${seg.monthGanZhi}）`;
        dateRangeDisplay = `${seg.startDate} ~ ${seg.endsAtJie.time}（${seg.endsAtJie.name}前 · ${seg.stem}干）`;
      } else if (seg.startsAtJie && seg.endsAtJie) {
        phaseLabel = `${seg.startsAtJie.name}至${seg.endsAtJie.name}前（${seg.monthGanZhi}）`;
        dateRangeDisplay = `${seg.startsAtJie.time}（${seg.startsAtJie.name}）~ ${seg.endsAtJie.time}（${seg.endsAtJie.name}前 · ${seg.stem}干）`;
      } else {
        phaseLabel = `${seg.startsAtJie.name}后（${seg.monthGanZhi}）`;
        dateRangeDisplay = `${seg.startsAtJie.time}（${seg.startsAtJie.name}交节）~ ${seg.endDate}（${seg.stem}干）`;
      }
      return {
        ...seg,
        phaseLabel,
        dateRangeDisplay
      };
    });
  }

  // =========================================================================
  // 5. 真太阳时换算与时辰解析
  // =========================================================================
  function calcEquationOfTimeMinutes(y, m, d) {
    const N = dayOfYear(y, m, d);
    const B = (2 * Math.PI * (N - 81)) / 365;
    return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  }

  function parseClockTime(raw) {
    if (raw === null || raw === undefined || raw === "") {
      throw new Error("缺少出生时间或时辰参数");
    }
    const s = String(raw).trim().replace(/时|時/g, "");
    if (s === "早子" || s === "子") return { mode: "shichen", timeIndex: 0, hour: 0, minute: 30 };
    if (s === "晚子" || s === "夜子") return { mode: "shichen", timeIndex: 12, hour: 23, minute: 30 };
    const bIdx = BRANCHES.indexOf(s);
    if (bIdx > 0) {
      return { mode: "shichen", timeIndex: bIdx, hour: bIdx * 2, minute: 0 };
    }
    const hm = s.replace(/点|點|：/g, ":").split(":");
    const h = parseInt(hm[0], 10);
    const min = hm.length > 1 && hm[1] !== "" ? parseInt(hm[1], 10) : 0;
    if (!Number.isNaN(h) && h >= 0 && h <= 23 && !Number.isNaN(min) && min >= 0 && min <= 59) {
      const timeIndex = h === 0 ? 0 : h === 23 ? 12 : Math.floor((h + 1) / 2);
      return { mode: "clock", timeIndex, hour: h, minute: min };
    }
    throw new Error(`无法识别的时辰/时间: "${raw}"（请传 子~亥 / 早子 / 晚子 或 HH:mm）`);
  }

  function applyTrueSolarTime(solarYmd, parsedTime, longitude, enableTrueSolar) {
    const lon = longitude !== undefined && longitude !== null && longitude !== "" ? Number(longitude) : 120;
    if (!enableTrueSolar || Number.isNaN(lon)) {
      return {
        solarYmd,
        timeIndex: parsedTime.timeIndex,
        trueSolarInfo: {
          enabled: false,
          longitude: lon,
          longitudeOffsetMin: 0,
          eotMin: 0,
          totalOffsetMin: 0,
          originalDateTime: `${formatYmd(solarYmd.year, solarYmd.month, solarYmd.day)} ${pad2(parsedTime.hour)}:${pad2(parsedTime.minute)}`,
          adjustedDateTime: `${formatYmd(solarYmd.year, solarYmd.month, solarYmd.day)} ${pad2(parsedTime.hour)}:${pad2(parsedTime.minute)}`,
          dayShift: 0
        }
      };
    }

    const lonOffsetMin = (lon - 120) * 4;
    const eotMin = calcEquationOfTimeMinutes(solarYmd.year, solarYmd.month, solarYmd.day);
    const totalOffsetMin = Math.round((lonOffsetMin + eotMin) * 10) / 10;

    let totalMinutes = parsedTime.hour * 60 + parsedTime.minute + Math.round(lonOffsetMin + eotMin);
    let dayShift = 0;
    while (totalMinutes < 0) {
      totalMinutes += 1440;
      dayShift -= 1;
    }
    while (totalMinutes >= 1440) {
      totalMinutes -= 1440;
      dayShift += 1;
    }
    const adjYmd = dayShift === 0 ? solarYmd : addDaysToYmd(solarYmd.year, solarYmd.month, solarYmd.day, dayShift);
    const adjHour = Math.floor(totalMinutes / 60);
    const adjMin = totalMinutes % 60;
    const adjTimeIndex = adjHour === 0 ? 0 : adjHour === 23 ? 12 : Math.floor((adjHour + 1) / 2);

    return {
      solarYmd: adjYmd,
      timeIndex: adjTimeIndex,
      trueSolarInfo: {
        enabled: true,
        longitude: lon,
        longitudeOffsetMin: Math.round(lonOffsetMin * 10) / 10,
        eotMin: Math.round(eotMin * 10) / 10,
        totalOffsetMin,
        originalDateTime: `${formatYmd(solarYmd.year, solarYmd.month, solarYmd.day)} ${pad2(parsedTime.hour)}:${pad2(parsedTime.minute)}`,
        adjustedDateTime: `${formatYmd(adjYmd.year, adjYmd.month, adjYmd.day)} ${pad2(adjHour)}:${pad2(adjMin)}`,
        dayShift
      }
    };
  }

  // =========================================================================
  // 6. 四柱干支与星座计算（与标准排盘口径完全一致）
  // =========================================================================
  function getDayGanZhi(y, m, d) {
    // 2000-01-01 为 戊午日（stem=4, branch=6），JD(2000-01-01 00:00) = 2451544.5
    const jd0 = Math.floor(toJulianDay(y, m, d, 12, 0, 0) + 0.5);
    const refJd = 2451545; // 2000-01-01 12:00 UTC 的整数儒略日
    const diff = jd0 - refJd;
    const stem = STEMS[fixIndex(4 + diff, 10)];
    const branch = BRANCHES[fixIndex(6 + diff, 12)];
    return { stem, branch, ganZhi: `${stem}${branch}` };
  }

  function getFourPillars(calcSolarYmd, calcLunar, normalizedTimeIndex) {
    const yearStemIdx = fixIndex(calcLunar.lunarYear - 4, 10);
    const yearBranchIdx = fixIndex(calcLunar.lunarYear - 4, 12);
    const yearStem = STEMS[yearStemIdx];
    const yearBranch = BRANCHES[yearBranchIdx];

    // 月柱（与排盘软件默认口径一致：按农历月 + 闰月十五后顺进一月 + 五虎遁）
    const leapFix = calcLunar.isLeap && calcLunar.lunarDay > 15 ? 1 : 0;
    const yinStemIdx = STEMS.indexOf(FIVE_TIGER_STEM[yearStem]);
    const monthStem = STEMS[fixIndex(yinStemIdx + calcLunar.lunarMonth - 1 + leapFix, 10)];
    const monthBranch = BRANCHES[fixIndex(2 + calcLunar.lunarMonth - 1 + leapFix, 12)];

    // 日柱
    const dayGz = getDayGanZhi(calcSolarYmd.year, calcSolarYmd.month, calcSolarYmd.day);

    // 时柱（五鼠遁）
    const ratStemIdx = STEMS.indexOf(FIVE_RAT_STEM[dayGz.stem]);
    const hourStem = STEMS[fixIndex(ratStemIdx + normalizedTimeIndex, 10)];
    const hourBranch = BRANCHES[fixIndex(normalizedTimeIndex, 12)];

    return {
      yearly: [yearStem, yearBranch],
      monthly: [monthStem, monthBranch],
      daily: [dayGz.stem, dayGz.branch],
      hourly: [hourStem, hourBranch],
      text: `${yearStem}${yearBranch} ${monthStem}${monthBranch} ${dayGz.stem}${dayGz.branch} ${hourStem}${hourBranch}`
    };
  }

  function getConstellation(m, d) {
    const cuts = [20, 19, 21, 20, 21, 22, 23, 23, 23, 24, 23, 22];
    const names = [
      "摩羯座", "水瓶座", "双鱼座", "白羊座", "金牛座", "双子座",
      "巨蟹座", "狮子座", "处女座", "天秤座", "天蝎座", "射手座", "摩羯座"
    ];
    return d < cuts[m - 1] ? names[m - 1] : names[m];
  }

  // =========================================================================
  // 7. 紫微安星核心（纯净实战档：14 主星 + 六吉六煞 + 禄存天马 + 红鸾天喜）
  // =========================================================================
  function getFiveElementsClass(stem, branch) {
    const stemNum = Math.floor(STEMS.indexOf(stem) / 2) + 1;
    const branchNum = Math.floor(fixIndex(BRANCHES.indexOf(branch), 6) / 2) + 1;
    let idx = stemNum + branchNum;
    while (idx > 5) idx -= 5;
    return FIVE_ELEMENTS_TABLE[idx - 1];
  }

  function getZiweiTianfuIndex(lunarDay, bureauValue) {
    let offset = -1;
    let quotient = 0;
    let remainder = -1;
    do {
      offset++;
      const divisor = lunarDay + offset;
      quotient = Math.floor(divisor / bureauValue);
      remainder = divisor % bureauValue;
    } while (remainder !== 0);
    quotient %= 12;
    let ziweiIndex = quotient - 1;
    ziweiIndex = offset % 2 === 0 ? ziweiIndex + offset : ziweiIndex - offset;
    ziweiIndex = fixIndex(ziweiIndex, 12);
    const tianfuIndex = fixIndex(12 - ziweiIndex, 12);
    return { ziweiIndex, tianfuIndex };
  }

  function getStarMutagen(starName, stem) {
    const list = STEM_MUTAGEN_MAP[stem];
    if (!list) return "";
    const idx = list.indexOf(starName);
    return idx >= 0 ? MUTAGEN_LABELS[idx] : "";
  }

  function getStarBrightness(starName, palaceIndex) {
    const arr = STAR_BRIGHTNESS[starName];
    if (!arr) return "";
    return arr[fixIndex(palaceIndex, 12)] || "";
  }

  function buildPalaceNamesFromMing(mingIndex) {
    const names = new Array(12);
    for (let step = 0; step < 12; step++) {
      const idx = fixIndex(mingIndex - step, 12);
      names[idx] = PALACE_ORDER_CCW[step];
    }
    return names;
  }

  function getKuiYueIndex(yearStem) {
    switch (yearStem) {
      case "甲": case "戊": case "庚":
        return { kuiIndex: branchToPalaceIndex("丑"), yueIndex: branchToPalaceIndex("未") };
      case "乙": case "己":
        return { kuiIndex: branchToPalaceIndex("子"), yueIndex: branchToPalaceIndex("申") };
      case "辛":
        return { kuiIndex: branchToPalaceIndex("午"), yueIndex: branchToPalaceIndex("寅") };
      case "丙": case "丁":
        return { kuiIndex: branchToPalaceIndex("亥"), yueIndex: branchToPalaceIndex("酉") };
      case "壬": case "癸":
        return { kuiIndex: branchToPalaceIndex("卯"), yueIndex: branchToPalaceIndex("巳") };
      default:
        return { kuiIndex: 0, yueIndex: 0 };
    }
  }

  function getLuYangTuoMaIndex(stem, branch) {
    const luBranch = LUCUN_BRANCH_MAP[stem];
    const luIndex = branchToPalaceIndex(luBranch);
    let maBranch = "申";
    if (["寅", "午", "戌"].includes(branch)) maBranch = "申";
    else if (["申", "子", "辰"].includes(branch)) maBranch = "寅";
    else if (["巳", "酉", "丑"].includes(branch)) maBranch = "亥";
    else if (["亥", "卯", "未"].includes(branch)) maBranch = "巳";
    return {
      luIndex,
      maIndex: branchToPalaceIndex(maBranch),
      yangIndex: fixIndex(luIndex + 1, 12),
      tuoIndex: fixIndex(luIndex - 1, 12)
    };
  }

  function getHuoLingIndex(yearBranch, timeIdx) {
    const t = fixIndex(timeIdx, 12);
    let huoBase = 0;
    let lingBase = 0;
    if (["寅", "午", "戌"].includes(yearBranch)) {
      huoBase = branchToPalaceIndex("丑");
      lingBase = branchToPalaceIndex("卯");
    } else if (["申", "子", "辰"].includes(yearBranch)) {
      huoBase = branchToPalaceIndex("寅");
      lingBase = branchToPalaceIndex("戌");
    } else if (["巳", "酉", "丑"].includes(yearBranch)) {
      huoBase = branchToPalaceIndex("卯");
      lingBase = branchToPalaceIndex("戌");
    } else {
      huoBase = branchToPalaceIndex("酉");
      lingBase = branchToPalaceIndex("戌");
    }
    return {
      huoIndex: fixIndex(huoBase + t, 12),
      lingIndex: fixIndex(lingBase + t, 12)
    };
  }

  function getLuanXiIndex(branch) {
    const bIdx = BRANCHES.indexOf(branch);
    const hongluanIndex = fixIndex(branchToPalaceIndex("卯") - bIdx, 12);
    const tianxiIndex = fixIndex(hongluanIndex + 6, 12);
    return { hongluanIndex, tianxiIndex };
  }

  function getJieKongXunKongIndex(yearStem, yearBranch) {
    const sIdx = STEMS.indexOf(yearStem);
    const bIdx = BRANCHES.indexOf(yearBranch);
    const jieluBranches = ["申", "午", "辰", "寅", "子"];
    const jiekongIndex = sIdx >= 0 ? branchToPalaceIndex(jieluBranches[sIdx % 5]) : -1;
    let xunkongIndex = -1;
    if (sIdx >= 0 && bIdx >= 0) {
      const yinyang = bIdx % 2;
      let base = fixIndex(branchToPalaceIndex(yearBranch) + (9 - sIdx) + 1, 12);
      if (yinyang !== base % 2) {
        base = fixIndex(base + 1, 12);
      }
      xunkongIndex = base;
    }
    return { jiekongIndex, xunkongIndex };
  }

  function getSmallLimitStartIndex(yearBranch) {
    if (["寅", "午", "戌"].includes(yearBranch)) return branchToPalaceIndex("辰");
    if (["申", "子", "辰"].includes(yearBranch)) return branchToPalaceIndex("戌");
    if (["巳", "酉", "丑"].includes(yearBranch)) return branchToPalaceIndex("未");
    return branchToPalaceIndex("丑");
  }

  function getOriginBorrowBlockers(palace) {
    const allMinors = [
      ...(palace.jiStars || []),
      ...(palace.shaStars || [])
    ];
    return allMinors.filter((s) => BLOCK_BORROW_SET.has(s.name)).map((s) => s.name);
  }

  function findStarPalace(palaces, starName) {
    return palaces.find((p) => {
      const all = [
        ...p.majorStars,
        ...p.jiStars,
        ...p.shaStars,
        ...p.luMaStars,
        ...p.luanXiStars
      ];
      return all.some((s) => s.name === starName);
    });
  }

  function getStemLuYangTuo(stem, palaces, scopePalaceNames = null) {
    const luBranch = LUCUN_BRANCH_MAP[stem];
    if (!luBranch) return null;
    const luIdx = branchToPalaceIndex(luBranch);
    const yangIdx = fixIndex(luIdx + 1, 12);
    const tuoIdx = fixIndex(luIdx - 1, 12);
    const makeItem = (pIdx) => {
      const p = palaces[pIdx];
      return {
        branch: p.earthlyBranch,
        palaceIndex: pIdx,
        ganZhi: p.ganZhi,
        originPalace: p.name,
        scopePalace: scopePalaceNames ? formatPalaceName(scopePalaceNames[pIdx]) : ""
      };
    };
    return {
      stem,
      lu: makeItem(luIdx),
      yang: makeItem(yangIdx),
      tuo: makeItem(tuoIdx)
    };
  }

  function getYearlyLuanXi(yearlyBranch, palaces, yearlyPalaceNames = null) {
    const { hongluanIndex, tianxiIndex } = getLuanXiIndex(yearlyBranch);
    const makeItem = (pIdx) => {
      const p = palaces[pIdx];
      return {
        branch: p.earthlyBranch,
        palaceIndex: pIdx,
        ganZhi: p.ganZhi,
        originPalace: p.name,
        yearlyPalace: yearlyPalaceNames ? formatPalaceName(yearlyPalaceNames[pIdx]) : ""
      };
    };
    return {
      yearlyBranch,
      luan: makeItem(hongluanIndex),
      xi: makeItem(tianxiIndex)
    };
  }

  function mapScopeMutagenTargets(stem, palaces, scopePalaceNames, yearlyPalaceNames = null, decadalPalaceNames = null, isChildLimit = false) {
    const stars = STEM_MUTAGEN_MAP[stem] || [];
    return stars.map((sName, mIdx) => {
      const p = findStarPalace(palaces, sName);
      const oppP = p ? palaces[fixIndex(p.index + 6, 12)] : null;
      const hName = p && scopePalaceNames ? formatPalaceName(scopePalaceNames[p.index]) : "";
      const oppHName = oppP && scopePalaceNames ? formatPalaceName(scopePalaceNames[oppP.index]) : "";
      const yName = p && yearlyPalaceNames ? formatPalaceName(yearlyPalaceNames[p.index]) : "";
      const oppYName = oppP && yearlyPalaceNames ? formatPalaceName(yearlyPalaceNames[oppP.index]) : "";
      const dName = p && decadalPalaceNames ? formatPalaceName(decadalPalaceNames[p.index]) : isChildLimit ? "童限" : "-";
      let clashInfo = null;
      if (MUTAGEN_LABELS[mIdx] === "忌" && oppP) {
        clashInfo = yearlyPalaceNames
          ? `冲流月${oppHName} / 流年${oppYName} / 本命${oppP.name}(${oppP.ganZhi})`
          : `冲${oppHName} / 本命${oppP.name}(${oppP.ganZhi})`;
      }
      return {
        mutagen: MUTAGEN_LABELS[mIdx],
        star: sName,
        palaceIndex: p ? p.index : -1,
        ganZhi: p ? p.ganZhi : "",
        originPalace: p ? `${p.name}(${p.ganZhi})` : "",
        originPalaceName: p ? p.name : "",
        horoPalace: hName,
        yearlyPalace: yName,
        decadalPalace: dName,
        clashInfo
      };
    });
  }

  // =========================================================================
  // 8. 运限、流年与斗君十二流月引擎
  // =========================================================================
  function computeYearRuntimeContext(palaces, mingIndex, birthLunarYear, targetLunarYear, forcedDecadeIndex = null) {
    const nominalAge = targetLunarYear - birthLunarYear + 1;
    const realAge = Math.max(0, nominalAge - 1);

    let decP = null;
    if (forcedDecadeIndex !== null && forcedDecadeIndex !== undefined && forcedDecadeIndex >= 0 && forcedDecadeIndex < 12) {
      const sortedDecs = [...palaces].sort((a, b) => a.decadal.range[0] - b.decadal.range[0]);
      decP = sortedDecs[forcedDecadeIndex] || null;
    } else {
      decP = palaces.find((p) => p.decadal.range[0] <= realAge && realAge <= p.decadal.range[1]) || null;
    }

    const firstDecStart = palaces[mingIndex].decadal.range[0];
    const isChildLimit = !decP && realAge < firstDecStart;
    const decadalPalaceNames = decP ? buildPalaceNamesFromMing(decP.index) : null;
    const decadalStem = decP ? decP.heavenlyStem : null;
    const decadalLuYangTuo = decadalStem ? getStemLuYangTuo(decadalStem, palaces, decadalPalaceNames) : null;
    const decadalMutagens = decP ? mapScopeMutagenTargets(decadalStem, palaces, decadalPalaceNames) : [];

    // 流年（按农历年干支，流年命宫在当年地支宫）
    const yearlyStem = STEMS[fixIndex(targetLunarYear - 4, 10)];
    const yearlyBranch = BRANCHES[fixIndex(targetLunarYear - 4, 12)];
    const yearlyIndex = branchToPalaceIndex(yearlyBranch);
    const yearlyPalaceNames = buildPalaceNamesFromMing(yearlyIndex);
    const yearlyLuYangTuo = getStemLuYangTuo(yearlyStem, palaces, yearlyPalaceNames);
    const yearlyMutagens = mapScopeMutagenTargets(yearlyStem, palaces, yearlyPalaceNames);
    const yearlyLuanXi = getYearlyLuanXi(yearlyBranch, palaces, yearlyPalaceNames);

    // 虚岁小限（虚岁起盘、男顺女逆；以小限命宫宫干定小限四化与小限禄羊陀，无鸾喜昌曲魁钺，不与流年混叠）
    let smallLimitP = palaces.find((p) => p.ages.includes(nominalAge)) || null;
    if (!smallLimitP && nominalAge >= 1) {
      const cycleAge = ((nominalAge - 1) % 12) + 1;
      smallLimitP = palaces.find((p) => p.ages.includes(cycleAge)) || null;
    }
    const smallLimitPalaceNames = smallLimitP ? buildPalaceNamesFromMing(smallLimitP.index) : null;
    const smallLimitStem = smallLimitP ? smallLimitP.heavenlyStem : null;
    const smallLimitLuYangTuo = smallLimitStem ? getStemLuYangTuo(smallLimitStem, palaces, smallLimitPalaceNames) : null;
    const smallLimitMutagens = smallLimitP
      ? mapScopeMutagenTargets(smallLimitStem, palaces, smallLimitPalaceNames, null, decadalPalaceNames, isChildLimit)
      : [];

    // 斗君定位：找本命盘寅位（index = 0）宫名，在当年流年盘找同名宫位即为流年斗君（起农历一月）
    const yinPalaceName = palaces[0].name;
    let doujunIndex = yearlyPalaceNames.findIndex((nm) => formatPalaceName(nm) === yinPalaceName);
    if (doujunIndex < 0) {
      doujunIndex = fixIndex(yearlyIndex - mingIndex, 12);
    }
    const doujunP = palaces[doujunIndex];

    return {
      lunarYear: targetLunarYear,
      nominalAge,
      realAge,
      isChildLimit,
      firstDecStart,
      decadalPalace: decP,
      decadalStem,
      decadalGanZhi: decP ? decP.ganZhi : "",
      decadalPalaceNames,
      decadalLuYangTuo,
      decadalMutagens,
      yearlyIndex,
      yearlyStem,
      yearlyBranch,
      yearGanZhi: `${yearlyStem}${yearlyBranch}`,
      yearlyPalaceNames,
      yearlyLuYangTuo,
      yearlyMutagens,
      yearlyLuanXi,
      smallLimitPalace: smallLimitP,
      smallLimitStem,
      smallLimitPalaceNames,
      smallLimitLuYangTuo,
      smallLimitMutagens,
      doujunInfo: {
        natalYinPalace: yinPalaceName,
        yearlyMingGanZhi: palaces[yearlyIndex].ganZhi,
        doujunIndex,
        doujunGanZhi: doujunP.ganZhi,
        doujunOverOrigin: doujunP.name,
        doujunOverYearly: formatPalaceName(yearlyPalaceNames[doujunIndex]),
        doujunOverDecadal: decadalPalaceNames ? formatPalaceName(decadalPalaceNames[doujunIndex]) : isChildLimit ? "童限" : "-"
      }
    };
  }

  function buildMonthlyEntry(yearCtx, palaces, lunarYear, signedLunarMonth, startSolar, endSolar, isPreNewYearBridge = false, dayCount = null) {
    const absMonth = Math.abs(signedLunarMonth);
    const isLeapMonth = signedLunarMonth < 0;
    const baseLabel = LUNAR_MONTH_LABELS[absMonth] || `${absMonth}月`;
    const monthName = isLeapMonth ? `闰${baseLabel}` : baseLabel;
    const monthMingIndex = fixIndex(yearCtx.doujunInfo.doujunIndex + (absMonth - 1), 12);
    const lateHalfMingIndex = isLeapMonth ? fixIndex(yearCtx.doujunInfo.doujunIndex + absMonth, 12) : null;
    const monthPalaceNames = buildPalaceNamesFromMing(monthMingIndex);
    const monthMingP = palaces[monthMingIndex];
    const lateHalfMingP = lateHalfMingIndex !== null ? palaces[lateHalfMingIndex] : null;

    const rawSegments = splitSpanByJieQi(startSolar, endSolar);
    const segments = rawSegments.map((seg) => {
      const mutagens = mapScopeMutagenTargets(
        seg.stem,
        palaces,
        monthPalaceNames,
        yearCtx.yearlyPalaceNames,
        yearCtx.decadalPalaceNames,
        yearCtx.isChildLimit
      );
      const lytBase = getStemLuYangTuo(seg.stem, palaces, monthPalaceNames);
      const enrichLyt = (item) => {
        if (!item || item.palaceIndex < 0) return item;
        return {
          ...item,
          monthlyPalace: item.scopePalace,
          yearlyPalace: formatPalaceName(yearCtx.yearlyPalaceNames[item.palaceIndex]),
          decadalPalace: yearCtx.decadalPalaceNames
            ? formatPalaceName(yearCtx.decadalPalaceNames[item.palaceIndex])
            : yearCtx.isChildLimit ? "童限" : "-"
        };
      };
      const luYangTuo = lytBase
        ? {
            stem: lytBase.stem,
            lu: enrichLyt(lytBase.lu),
            yang: enrichLyt(lytBase.yang),
            tuo: enrichLyt(lytBase.tuo)
          }
        : null;

      // 空宫按月动态借星阻断检测（流月擎羊/陀罗入空宫）
      const dynamicEmptyBlockers = [];
      if (luYangTuo) {
        const checks = [
          { chip: "流月擎羊", entry: luYangTuo.yang },
          { chip: "流月陀罗", entry: luYangTuo.tuo }
        ];
        for (const chk of checks) {
          if (!chk.entry || chk.entry.palaceIndex < 0) continue;
          const tp = palaces[chk.entry.palaceIndex];
          if (tp && tp.isEmptyPalace) {
            const originBlockers = tp.borrowBlockedBy;
            const alreadyOriginBlocked = originBlockers.length > 0;
            const opp = palaces[fixIndex(tp.index + 6, 12)];
            const oppMajors = opp.majorStars.map((s) => s.name).join("、") || "空";
            dynamicEmptyBlockers.push({
              chip: chk.chip,
              palaceIndex: tp.index,
              ganZhi: chk.entry.ganZhi,
              monthlyPalace: chk.entry.monthlyPalace,
              yearlyPalace: chk.entry.yearlyPalace,
              originPalace: chk.entry.originPalace,
              alreadyOriginBlocked,
              originBlockers,
              oppPalace: opp.name,
              oppMajors,
              label: alreadyOriginBlocked
                ? `${chk.chip}落入空宫，这里是流月${chk.entry.monthlyPalace}、本命${chk.entry.originPalace}，原本就坐着${originBlockers.join("和")}挡住借星，这段节气又添了流月煞星`
                : `${chk.chip}落入空宫，这里是流月${chk.entry.monthlyPalace}、本命${chk.entry.originPalace}，当场挡住对宫${opp.name}的${oppMajors}`
            });
          }
        }
      }

      const specialTriggers = [];
      if (monthMingP && monthMingP.hasJieKong) {
        specialTriggers.push({
          tag: "[截空开门]",
          detail: `流月命宫踩入本命截空位（${monthMingP.ganZhi}·本命${monthMingP.name}），截空铁门当月打开`
        });
      }
      if (monthMingP && monthMingP.hasXunKong) {
        specialTriggers.push({
          tag: "[旬空触发]",
          detail: `流月命宫踩入本命旬空位（${monthMingP.ganZhi}·本命${monthMingP.name}），配流日查十天落空窗口`
        });
      }
      const sameAsYearly = seg.stem === yearCtx.yearlyStem;
      const sameAsDecadal = Boolean(yearCtx.decadalStem && seg.stem === yearCtx.decadalStem);
      if (sameAsYearly && sameAsDecadal) {
        specialTriggers.push({
          tag: "[大限/流年同干倍增]",
          detail: `本段${seg.stem}干同时与大限干(${yearCtx.decadalStem})、流年干(${yearCtx.yearlyStem})相同，同星三忌与羊陀重叠加乘`
        });
      } else if (sameAsYearly) {
        specialTriggers.push({
          tag: "[流年同干倍增]",
          detail: `本段${seg.stem}干与当年流年干(${yearCtx.yearlyStem})相同，引发双忌/双羊/双陀重叠倍增`
        });
      } else if (sameAsDecadal) {
        specialTriggers.push({
          tag: "[大限同干倍增]",
          detail: `本段${seg.stem}干与当前实岁大限干(${yearCtx.decadalStem})相同，引发双忌/双羊/双陀重叠倍增`
        });
      }
      const newlyBlocked = dynamicEmptyBlockers.filter((b) => !b.alreadyOriginBlocked);
      if (newlyBlocked.length > 0) {
        specialTriggers.push({
          tag: "[空宫按月阻断借星]",
          detail: newlyBlocked.map((b) => b.label).join("；")
        });
      }

      const jiTarget = mutagens.find((m) => m.mutagen === "忌");
      const stackedJiHits = [];
      if (jiTarget && jiTarget.palaceIndex >= 0) {
        if (yearCtx.yearlyMutagens.some((ym) => ym.mutagen === "忌" && ym.palaceIndex === jiTarget.palaceIndex)) {
          stackedJiHits.push("叠流年化忌");
        }
        if (yearCtx.decadalMutagens.some((dm) => dm.mutagen === "忌" && dm.palaceIndex === jiTarget.palaceIndex)) {
          stackedJiHits.push("叠大限化忌");
        }
        const tp = palaces[jiTarget.palaceIndex];
        if (tp && [...tp.majorStars, ...tp.jiStars].some((s) => s.mutagen === "忌")) {
          stackedJiHits.push("叠生年化忌");
        }
      }

      return {
        ...seg,
        mutagens,
        luYangTuo,
        dynamicEmptyBlockers,
        specialTriggers,
        stackedJiHits
      };
    });

    return {
      isPreNewYearBridge,
      lunarYear,
      yearGanZhi: yearCtx.yearGanZhi,
      lunarMonth: absMonth,
      isLeapMonth,
      monthLabel: isPreNewYearBridge
        ? `上一农历年(${lunarYear}${yearCtx.yearGanZhi}年)${monthName}`
        : `农历${lunarYear}年${monthName}`,
      shortMonthLabel: isPreNewYearBridge ? `${yearCtx.yearGanZhi}年${monthName}(年初交接)` : monthName,
      solarStart: formatYmd(startSolar.year, startSolar.month, startSolar.day),
      solarEnd: formatYmd(endSolar.year, endSolar.month, endSolar.day),
      dayCount,
      monthMingPalace: {
        palaceIndex: monthMingIndex,
        ganZhi: monthMingP.ganZhi,
        originPalace: monthMingP.name,
        yearlyPalace: formatPalaceName(yearCtx.yearlyPalaceNames[monthMingIndex]),
        decadalPalace: yearCtx.decadalPalaceNames
          ? formatPalaceName(yearCtx.decadalPalaceNames[monthMingIndex])
          : yearCtx.isChildLimit ? "童限" : "-",
        majorStars: monthMingP.majorStars.map((s) => s.name),
        borrowBlocked: monthMingP.borrowBlocked
      },
      ...(isLeapMonth && lateHalfMingP
        ? {
            leapMonthRuleNote: `闰月处理：初一到十五按${baseLabel}宫位看，落在${monthMingP.ganZhi}即本命${monthMingP.name}；十六到月底按次月宫位看，落在${lateHalfMingP.ganZhi}即本命${lateHalfMingP.name}；四化和流月禄羊陀一律跟着 24 节气天干走。`,
            lateHalfMingPalace: {
              palaceIndex: lateHalfMingIndex,
              ganZhi: lateHalfMingP.ganZhi,
              originPalace: lateHalfMingP.name,
              yearlyPalace: formatPalaceName(yearCtx.yearlyPalaceNames[lateHalfMingIndex]),
              decadalPalace: yearCtx.decadalPalaceNames
                ? formatPalaceName(yearCtx.decadalPalaceNames[lateHalfMingIndex])
                : yearCtx.isChildLimit ? "童限" : "-"
            }
          }
        : {}),
      isDualStemMonth: segments.length > 1,
      segments
    };
  }

  function buildMonthTwelvePalaceDetail(entry, yearCtx, palaces) {
    const monthPalaceNames = buildPalaceNamesFromMing(entry.monthMingPalace.palaceIndex);
    const orderedIndices = [];
    for (let step = 0; step < 12; step++) {
      orderedIndices.push(fixIndex(entry.monthMingPalace.palaceIndex - step, 12));
    }

    const segmentTables = entry.segments.map((seg) => {
      const rows = orderedIndices.map((i) => {
        const p = palaces[i];
        const mName = formatPalaceName(monthPalaceNames[i]);
        const yName = formatPalaceName(yearCtx.yearlyPalaceNames[i]);
        const dName = yearCtx.decadalPalaceNames ? formatPalaceName(yearCtx.decadalPalaceNames[i]) : yearCtx.isChildLimit ? "童限" : "-";

        const baseDynChips = [];
        const baseBlockers = [];
        if (yearCtx.decadalLuYangTuo) {
          if (yearCtx.decadalLuYangTuo.lu.palaceIndex === i) baseDynChips.push("大限禄存");
          if (yearCtx.decadalLuYangTuo.yang.palaceIndex === i) {
            baseDynChips.push("大限擎羊");
            baseBlockers.push("大限擎羊");
          }
          if (yearCtx.decadalLuYangTuo.tuo.palaceIndex === i) {
            baseDynChips.push("大限陀罗");
            baseBlockers.push("大限陀罗");
          }
        }
        if (yearCtx.yearlyLuYangTuo) {
          if (yearCtx.yearlyLuYangTuo.lu.palaceIndex === i) baseDynChips.push("流年禄存");
          if (yearCtx.yearlyLuYangTuo.yang.palaceIndex === i) {
            baseDynChips.push("流年擎羊");
            baseBlockers.push("流年擎羊");
          }
          if (yearCtx.yearlyLuYangTuo.tuo.palaceIndex === i) {
            baseDynChips.push("流年陀罗");
            baseBlockers.push("流年陀罗");
          }
        }
        if (yearCtx.yearlyLuanXi) {
          if (yearCtx.yearlyLuanXi.luan.palaceIndex === i) baseDynChips.push("流年红鸾");
          if (yearCtx.yearlyLuanXi.xi.palaceIndex === i) baseDynChips.push("流年天喜");
        }
        for (const dm of yearCtx.decadalMutagens) {
          if (dm.palaceIndex === i) baseDynChips.push(`大限${dm.star}化${dm.mutagen}`);
        }
        for (const ym of yearCtx.yearlyMutagens) {
          if (ym.palaceIndex === i) baseDynChips.push(`流年${ym.star}化${ym.mutagen}`);
        }

        const monthDynChips = [];
        const monthBlockers = [];
        if (seg.luYangTuo) {
          if (seg.luYangTuo.lu.palaceIndex === i) monthDynChips.push("流月禄存");
          if (seg.luYangTuo.yang.palaceIndex === i) {
            monthDynChips.push("流月擎羊");
            monthBlockers.push("流月擎羊");
          }
          if (seg.luYangTuo.tuo.palaceIndex === i) {
            monthDynChips.push("流月陀罗");
            monthBlockers.push("流月陀罗");
          }
        }
        for (const mm of seg.mutagens) {
          if (mm.palaceIndex === i) monthDynChips.push(`流月${mm.star}化${mm.mutagen}`);
        }

        const allDynamicBlockers = [...baseBlockers, ...monthBlockers];
        const totalBlockers = p.isEmptyPalace ? [...p.borrowBlockedBy, ...allDynamicBlockers] : [];
        const borrowBlockedInMonth = p.isEmptyPalace && totalBlockers.length > 0;

        return {
          palaceIndex: i,
          ganZhi: p.ganZhi,
          monthlyPalace: mName,
          yearlyPalace: yName,
          decadalPalace: dName,
          originPalace: p.name,
          isMonthMing: i === entry.monthMingPalace.palaceIndex,
          hasJieKong: Boolean(p.hasJieKong),
          hasXunKong: Boolean(p.hasXunKong),
          isEmptyPalace: p.isEmptyPalace,
          borrowBlocked: borrowBlockedInMonth,
          borrowBlockedBy: totalBlockers,
          baseDynChips,
          monthDynChips
        };
      });

      return {
        phaseLabel: seg.phaseLabel,
        dateRangeDisplay: seg.dateRangeDisplay,
        monthGanZhi: seg.monthGanZhi,
        stem: seg.stem,
        specialTriggers: seg.specialTriggers,
        rows
      };
    });

    return {
      monthLabel: entry.monthLabel,
      solarStart: entry.solarStart,
      solarEnd: entry.solarEnd,
      isLeapMonth: entry.isLeapMonth,
      leapMonthRuleNote: entry.leapMonthRuleNote || null,
      monthMingPalace: entry.monthMingPalace,
      segmentTables
    };
  }

  function buildYearlyMonthlyTimeline(palaces, mingIndex, birthLunarYear, targetYear, targetYearCtx, selectedMonth = null, selectedMonthIsLeap = false, forcedDecadeIndex = null) {
    const solarJan1 = { year: targetYear, month: 1, day: 1 };
    const yearMonths = getLunarYearMonths(targetYear);
    const targetCnySolar = yearMonths[0].startSolar;

    // 1. 年初公历跨农历年交接段（公历 1月1日 ~ 正月初一前一天）
    const preNewYearBridge = [];
    if (compareYmd(solarJan1, targetCnySolar) < 0) {
      const prevYearCtx = computeYearRuntimeContext(palaces, mingIndex, birthLunarYear, targetYear - 1, forcedDecadeIndex);
      const prevMonths = getLunarYearMonths(targetYear - 1);
      const preEndSolar = addDaysToYmd(targetCnySolar.year, targetCnySolar.month, targetCnySolar.day, -1);
      for (const lm of prevMonths) {
        if (compareYmd(lm.endSolar, solarJan1) < 0 || compareYmd(lm.startSolar, preEndSolar) > 0) continue;
        const clampedStart = compareYmd(lm.startSolar, solarJan1) < 0 ? solarJan1 : lm.startSolar;
        const clampedEnd = compareYmd(lm.endSolar, preEndSolar) > 0 ? preEndSolar : lm.endSolar;
        preNewYearBridge.push(
          buildMonthlyEntry(prevYearCtx, palaces, targetYear - 1, lm.signedMonth, clampedStart, clampedEnd, true, lm.dayCount)
        );
      }
    }

    // 2. 当年农历 12 个月（含闰月）
    const lunarMonths = [];
    let leapMonthOfLunarYear = 0;
    for (const lm of yearMonths) {
      if (lm.isLeap) leapMonthOfLunarYear = lm.lunarMonth;
      lunarMonths.push(
        buildMonthlyEntry(targetYearCtx, palaces, targetYear, lm.signedMonth, lm.startSolar, lm.endSolar, false, lm.dayCount)
      );
    }

    let selectedMonthDetail = null;
    if (selectedMonth !== null && selectedMonth !== undefined && selectedMonth !== "") {
      const mNum = parseInt(String(selectedMonth).replace(/[^\d]/g, ""), 10);
      const wantLeap = Boolean(selectedMonthIsLeap) || /闰|閏/.test(String(selectedMonth));
      const found =
        lunarMonths.find((x) => x.lunarMonth === mNum && x.isLeapMonth === wantLeap) ||
        (!wantLeap ? lunarMonths.find((x) => x.lunarMonth === mNum && !x.isLeapMonth) : null);
      if (!found) {
        throw new Error(`农历 ${targetYear} 年不存在指定月份（${wantLeap ? "闰" : ""}${mNum}月）`);
      }
      selectedMonthDetail = buildMonthTwelvePalaceDetail(found, targetYearCtx, palaces);
    }

    return {
      targetYear,
      targetYearGanZhi: targetYearCtx.yearGanZhi,
      leapMonthOfLunarYear,
      doujunRuleNote: "斗君法：取本命盘寅位宫名，在当年流年盘找同名宫位作流年斗君起农历正月，顺时针排十二月；流月四化与流月禄羊陀一律按 24 节气天干切换。",
      targetYearDoujun: targetYearCtx.doujunInfo,
      preNewYearBridge,
      lunarMonths,
      allEntries: [...preNewYearBridge, ...lunarMonths],
      selectedMonthDetail
    };
  }

  // =========================================================================
  // 9. 立太极（十二宫视角转换）
  // =========================================================================
  const TAIJI_ROLE_HINTS = {
    "命宫": "核心主体本身的状态与底气",
    "兄弟": "同级资源、现金流池或最亲近的内部协助",
    "夫妻": "一对一合作关系、外在匹配对象或直接对接方",
    "子女": "对外拓展延伸、团队下属、合伙衍生与投资去向",
    "财帛": "直接现金流转、进账方式与价值交换效率",
    "疾厄": "内部体质、隐性风险、核心压力点与底层结构",
    "迁移": "对外舞台、外在口碑、远行机会与外部环境反馈",
    "仆役": "外部人脉、客户群、供应链与竞争对手",
    "官禄": "运行气数位、执行推进力与长期事业轨道",
    "田宅": "沉淀蓄水池、固定资产、大本营与最终留存",
    "福德": "精神底气、隐性来财思路、抗压意志与福报护持",
    "父母": "上位规则、资质牌照、文书契约、顶头权威与后台资源"
  };

  function resolvePalaceIndex(palaces, target) {
    if (typeof target === "number" && Number.isInteger(target) && target >= 0 && target < 12) {
      return target;
    }
    const raw = String(target || "").trim();
    if (!raw) throw new Error("请指定立太极或查询的目标宫位（如 财帛、官禄、夫妻 或地支 子~亥）");
    // 按地支匹配
    if (BRANCHES.includes(raw)) {
      return branchToPalaceIndex(raw);
    }
    // 按宫名匹配（兼容 命/命宫、交友/仆役、福德/福德宫）
    const normalized = raw.replace(/宫$/, "").replace(/^交友$/, "仆役");
    const found = palaces.find((p) => p.name.replace(/宫$/, "") === normalized);
    if (found) return found.index;
    throw new Error(`未识别的宫位名称: "${target}"`);
  }

  function convertTaiji(chart, taijiPalace) {
    const palaces = chart.palacesByBranchIndex;
    const baseIdx = resolvePalaceIndex(palaces, taijiPalace);
    const basePalace = palaces[baseIdx];
    const taijiNames = buildPalaceNamesFromMing(baseIdx);

    const mapping = [];
    for (let step = 0; step < 12; step++) {
      const idx = fixIndex(baseIdx - step, 12);
      const p = palaces[idx];
      const newRole = PALACE_ORDER_CCW[step];
      const newName = formatPalaceName(newRole);
      const oppP = palaces[fixIndex(idx + 6, 12)];
      mapping.push({
        palaceIndex: idx,
        ganZhi: p.ganZhi,
        earthlyBranch: p.earthlyBranch,
        taijiPalace: newName,
        originPalace: p.name,
        relationFormula: `${basePalace.name.replace(/宫$/, "")}之${newRole.replace(/宫$/, "")} = 原盘${p.name}`,
        meaningHint: TAIJI_ROLE_HINTS[newRole] || "",
        majorStars: p.majorStars.map((s) => `${s.name}${s.brightness ? `(${s.brightness})` : ""}${s.mutagen ? `[${s.mutagen}]` : ""}`),
        isEmptyPalace: p.isEmptyPalace,
        borrowBlocked: p.borrowBlocked,
        oppositeOriginPalace: oppP.name
      });
    }

    return {
      anchorPalace: basePalace.name,
      anchorGanZhi: basePalace.ganZhi,
      anchorIndex: baseIdx,
      principle: `以${basePalace.name}（${basePalace.ganZhi}）立太极作为新命宫，逆时针重排十二宫；立太极属于独立切面，推演结论不能脱离原命盘的底层结构。`,
      palaceNamesByBranchIndex: taijiNames.map(formatPalaceName),
      mapping
    };
  }

  // =========================================================================
  // 10. 主排盘入口 calculateChart(input)
  // =========================================================================
  function calculateChart(input = {}) {
    const gender = String(input.gender || "").trim();
    if (!["男", "女"].includes(gender)) {
      throw new Error('性别参数无效，请传 "男" 或 "女"');
    }

    // 1. 解析阳历或农历输入
    const isLunarInput =
      input.calendar === "lunar" ||
      (input.lunarYear !== undefined && input.lunarMonth !== undefined && input.lunarDay !== undefined) ||
      Boolean(input.lunarDate);

    const rawTime = input.time !== undefined ? input.time : input.shichen !== undefined ? input.shichen : input.hour;
    const parsedTime = parseClockTime(rawTime);

    let inputSolarYmd;
    let inputLunarObj = null;
    if (isLunarInput) {
      let ly;
      let lm;
      let ld;
      if (input.lunarDate) {
        const parsed = parseYmd(input.lunarDate);
        ly = parsed.year;
        lm = parsed.month;
        ld = parsed.day;
      } else {
        ly = parseInt(input.lunarYear, 10);
        lm = parseInt(input.lunarMonth, 10);
        ld = parseInt(input.lunarDay, 10);
      }
      const isLeap = Boolean(input.isLeapMonth || input.leap);
      inputSolarYmd = lunarToSolar(ly, lm, ld, isLeap);
      inputLunarObj = { lunarYear: ly, lunarMonth: lm, lunarDay: ld, isLeap };
    } else {
      const dateStr = input.date || input.solarDate || input.solar;
      inputSolarYmd = parseYmd(dateStr);
    }

    // 2. 可选真太阳时修正（仅阳历精确时间或显式开启 useTrueSolarTime 时生效）
    const enableTrueSolar =
      input.useTrueSolarTime === true ||
      (input.longitude !== undefined && input.longitude !== null && input.longitude !== "" && input.useTrueSolarTime !== false);

    const tstResult = applyTrueSolarTime(inputSolarYmd, parsedTime, input.longitude, enableTrueSolar);
    const effectiveSolarYmd = tstResult.solarYmd;
    const rawTimeIndex = tstResult.timeIndex; // 0=早子 .. 11=亥, 12=晚子

    // 3. 早子/晚子日界处理（23:00~24:00 晚子算隔日早子）
    const isLateZi = rawTimeIndex === 12;
    const calcSolarYmd = isLateZi
      ? addDaysToYmd(effectiveSolarYmd.year, effectiveSolarYmd.month, effectiveSolarYmd.day, 1)
      : effectiveSolarYmd;
    const calcTimeIndex = isLateZi ? 0 : rawTimeIndex;
    const calcLunar = solarToLunar(calcSolarYmd.year, calcSolarYmd.month, calcSolarYmd.day);

    // 4. 四柱与生年干支
    const fourPillars = getFourPillars(calcSolarYmd, calcLunar, calcTimeIndex);
    const yearStem = fourPillars.yearly[0];
    const yearBranch = fourPillars.yearly[1];
    const yearBranchYinYang = BRANCHES.indexOf(yearBranch) % 2 === 0 ? "阳" : "阴";
    const genderYinYang = gender === "男" ? "阳" : "阴";

    // 5. 命宫、身宫（闰月过十五顺进一月）
    const leapFix = calcLunar.isLeap && calcLunar.lunarDay > 15 ? 1 : 0;
    const effectiveMonthIdx = fixIndex(calcLunar.lunarMonth - 1 + leapFix, 12); // 0=正月(寅) .. 11=腊月(丑)
    const mingIndex = fixIndex(effectiveMonthIdx - calcTimeIndex, 12);
    const bodyIndex = fixIndex(effectiveMonthIdx + calcTimeIndex, 12);

    const palaceNamesByIdx = buildPalaceNamesFromMing(mingIndex);
    const yinStemIdx = STEMS.indexOf(FIVE_TIGER_STEM[yearStem]);
    const palaceStemsByIdx = Array.from({ length: 12 }, (_, i) => STEMS[fixIndex(yinStemIdx + i, 10)]);
    const mingStem = palaceStemsByIdx[mingIndex];
    const mingBranch = palaceIndexToBranch(mingIndex);
    const bodyBranch = palaceIndexToBranch(bodyIndex);

    // 6. 五行局与实岁大限、虚岁小限
    const bureau = getFiveElementsClass(mingStem, mingBranch);
    const isForwardDecadal = genderYinYang === yearBranchYinYang; // 阳男阴女顺，阴男阳女逆
    const decadalsByIdx = new Array(12);
    const decadalList = [];
    for (let step = 0; step < 12; step++) {
      const idx = isForwardDecadal ? fixIndex(mingIndex + step, 12) : fixIndex(mingIndex - step, 12);
      const startAge = bureau.value + step * 10;
      const endAge = startAge + 9;
      const decObj = {
        decadeIndex: step,
        palaceIndex: idx,
        originPalace: formatPalaceName(palaceNamesByIdx[idx]),
        heavenlyStem: palaceStemsByIdx[idx],
        earthlyBranch: palaceIndexToBranch(idx),
        ganZhi: `${palaceStemsByIdx[idx]}${palaceIndexToBranch(idx)}`,
        range: [startAge, endAge],
        rangeText: `${startAge}~${endAge}实岁`,
        yearRange: [calcLunar.lunarYear + startAge, calcLunar.lunarYear + endAge]
      };
      decadalsByIdx[idx] = decObj;
      decadalList.push(decObj);
    }

    const smallLimitStartIdx = getSmallLimitStartIndex(yearBranch);
    const agesByIdx = new Array(12);
    for (let step = 0; step < 12; step++) {
      const idx = gender === "男" ? fixIndex(smallLimitStartIdx + step, 12) : fixIndex(smallLimitStartIdx - step, 12);
      const list = [];
      for (let cycle = 0; cycle < 10; cycle++) list.push(cycle * 12 + step + 1);
      agesByIdx[idx] = list;
    }

    // 7. 安 14 主星
    const { ziweiIndex, tianfuIndex } = getZiweiTianfuIndex(calcLunar.lunarDay, bureau.value);
    const majorBuckets = Array.from({ length: 12 }, () => []);
    const ziweiOffsets = [
      ["紫微", 0], ["天机", -1], ["太阳", -3], ["武曲", -4], ["天同", -5], ["廉贞", -8]
    ];
    const tianfuOffsets = [
      ["天府", 0], ["太阴", 1], ["贪狼", 2], ["巨门", 3], ["天相", 4], ["天梁", 5], ["七杀", 6], ["破军", 10]
    ];
    for (const [starName, off] of ziweiOffsets) {
      const idx = fixIndex(ziweiIndex + off, 12);
      majorBuckets[idx].push({
        name: starName,
        type: "major",
        brightness: getStarBrightness(starName, idx),
        mutagen: getStarMutagen(starName, yearStem)
      });
    }
    for (const [starName, off] of tianfuOffsets) {
      const idx = fixIndex(tianfuIndex + off, 12);
      majorBuckets[idx].push({
        name: starName,
        type: "major",
        brightness: getStarBrightness(starName, idx),
        mutagen: getStarMutagen(starName, yearStem)
      });
    }

    // 8. 安纯净实战档辅煞神煞（仅六吉、六煞、禄存天马、红鸾天喜）
    const jiBuckets = Array.from({ length: 12 }, () => []);
    const shaBuckets = Array.from({ length: 12 }, () => []);
    const luMaBuckets = Array.from({ length: 12 }, () => []);
    const luanXiBuckets = Array.from({ length: 12 }, () => []);

    // 左辅右弼（按有效农历月）
    const zuoIndex = fixIndex(branchToPalaceIndex("辰") + effectiveMonthIdx, 12);
    const youIndex = fixIndex(branchToPalaceIndex("戌") - effectiveMonthIdx, 12);
    // 文昌文曲（按时辰）
    const changIndex = fixIndex(branchToPalaceIndex("戌") - calcTimeIndex, 12);
    const quIndex = fixIndex(branchToPalaceIndex("辰") + calcTimeIndex, 12);
    // 天魁天钺（按年干）
    const { kuiIndex, yueIndex } = getKuiYueIndex(yearStem);
    // 禄存天马擎羊陀罗（按年干支）
    const { luIndex, maIndex, yangIndex, tuoIndex } = getLuYangTuoMaIndex(yearStem, yearBranch);
    // 火星铃星（按年支+时辰）
    const { huoIndex, lingIndex } = getHuoLingIndex(yearBranch, calcTimeIndex);
    // 地空地劫（按时辰）
    const haiIndex = branchToPalaceIndex("亥");
    const kongIndex = fixIndex(haiIndex - calcTimeIndex, 12);
    const jieIndex = fixIndex(haiIndex + calcTimeIndex, 12);
    // 红鸾天喜（按年支）
    const { hongluanIndex, tianxiIndex } = getLuanXiIndex(yearBranch);
    // 截空与旬空落宫（仅作内部流月机关检测元数据，不入纯净方盘星表）
    const { jiekongIndex, xunkongIndex } = getJieKongXunKongIndex(yearStem, yearBranch);

    const pushStar = (bucket, idx, name, type) => {
      bucket[idx].push({
        name,
        type,
        brightness: getStarBrightness(name, idx),
        mutagen: getStarMutagen(name, yearStem)
      });
    };

    pushStar(jiBuckets, zuoIndex, "左辅", "ji");
    pushStar(jiBuckets, youIndex, "右弼", "ji");
    pushStar(jiBuckets, changIndex, "文昌", "ji");
    pushStar(jiBuckets, quIndex, "文曲", "ji");
    pushStar(jiBuckets, kuiIndex, "天魁", "ji");
    pushStar(jiBuckets, yueIndex, "天钺", "ji");

    pushStar(luMaBuckets, luIndex, "禄存", "luma");
    pushStar(luMaBuckets, maIndex, "天马", "luma");

    pushStar(shaBuckets, kongIndex, "地空", "sha");
    pushStar(shaBuckets, jieIndex, "地劫", "sha");
    pushStar(shaBuckets, huoIndex, "火星", "sha");
    pushStar(shaBuckets, lingIndex, "铃星", "sha");
    pushStar(shaBuckets, yangIndex, "擎羊", "sha");
    pushStar(shaBuckets, tuoIndex, "陀罗", "sha");

    pushStar(luanXiBuckets, hongluanIndex, "红鸾", "luanxi");
    pushStar(luanXiBuckets, tianxiIndex, "天喜", "luanxi");

    // 9. 组装十二宫（先按 0=寅..11=丑 建基准数组，补齐空宫借星与阻断状态）
    const palacesByBranchIndex = Array.from({ length: 12 }, (_, idx) => {
      const stem = palaceStemsByIdx[idx];
      const branch = palaceIndexToBranch(idx);
      const anheIdx = branchToPalaceIndex(LIUHE_MAP[branch]);
      return {
        index: idx,
        name: formatPalaceName(palaceNamesByIdx[idx]),
        heavenlyStem: stem,
        earthlyBranch: branch,
        ganZhi: `${stem}${branch}`,
        isBodyPalace: idx === bodyIndex,
        decadal: decadalsByIdx[idx],
        decadalRange: decadalsByIdx[idx].rangeText,
        ages: agesByIdx[idx],
        oppositeIndex: fixIndex(idx + 6, 12),
        triadIndices: [fixIndex(idx + 4, 12), fixIndex(idx + 8, 12)],
        anheIndex: anheIdx,
        anhePalace: `${formatPalaceName(palaceNamesByIdx[anheIdx])}(${palaceStemsByIdx[anheIdx]}${palaceIndexToBranch(anheIdx)})`,
        majorStars: majorBuckets[idx],
        jiStars: jiBuckets[idx],
        shaStars: shaBuckets[idx],
        luMaStars: luMaBuckets[idx],
        luanXiStars: luanXiBuckets[idx],
        isEmptyPalace: majorBuckets[idx].length === 0,
        hasJieKong: idx === jiekongIndex,
        hasXunKong: idx === xunkongIndex,
        borrowBlocked: false,
        borrowBlockedBy: [],
        borrowBlockedReason: "",
        borrowedStars: [],
        oppositeMajorStars: []
      };
    });

    for (const p of palacesByBranchIndex) {
      const opp = palacesByBranchIndex[p.oppositeIndex];
      p.oppositePalace = `${opp.name}(${opp.ganZhi})`;
      p.oppositeMajorStars = opp.majorStars.map((s) => ({ ...s }));
      if (p.isEmptyPalace) {
        const blockers = getOriginBorrowBlockers(p);
        p.borrowBlockedBy = blockers;
        p.borrowBlocked = blockers.length > 0;
        if (p.borrowBlocked) {
          p.borrowedStars = [];
          p.borrowBlockedReason = `本宫为空宫，因宫内坐着${blockers.join("和")}，阻断借对宫${opp.name}主星`;
        } else {
          p.borrowedStars = opp.majorStars.map((s) => ({ ...s, borrowedFrom: opp.name }));
          p.borrowBlockedReason = "";
        }
      }
    }

    // 按命宫起逆时针排列的十二宫（命、兄、夫、子、财、疾、迁、仆、官、田、福、父）
    const palaces = [];
    for (let step = 0; step < 12; step++) {
      palaces.push(palacesByBranchIndex[fixIndex(mingIndex - step, 12)]);
    }

    // 生年四化定位
    const birthMutagens = {};
    (STEM_MUTAGEN_MAP[yearStem] || []).forEach((sName, i) => {
      const label = MUTAGEN_LABELS[i];
      const targetP = findStarPalace(palacesByBranchIndex, sName);
      const oppP = targetP ? palacesByBranchIndex[targetP.oppositeIndex] : null;
      const anheP = targetP ? palacesByBranchIndex[targetP.anheIndex] : null;
      birthMutagens[label] = {
        mutagen: label,
        star: sName,
        palaceIndex: targetP ? targetP.index : -1,
        palace: targetP ? targetP.name : "",
        ganZhi: targetP ? targetP.ganZhi : "",
        earthlyBranch: targetP ? targetP.earthlyBranch : "",
        oppositePalace: oppP ? `${oppP.name}(${oppP.ganZhi})` : "",
        anhePalace: anheP ? `${anheP.name}(${anheP.ganZhi})` : ""
      };
    });

    // 10. 可选运限投射（大限、流年、虚岁小限、斗君 12 流月跨节气双天干）
    const hasTargetYear = input.targetYear !== undefined && input.targetYear !== null && input.targetYear !== "";
    const hasDecadeIndex = input.decadeIndex !== undefined && input.decadeIndex !== null && input.decadeIndex !== "";
    let horoscope = null;

    if (hasTargetYear || hasDecadeIndex) {
      const forcedDecadeIdx = hasDecadeIndex ? parseInt(input.decadeIndex, 10) : null;
      const targetYear = hasTargetYear
        ? parseInt(input.targetYear, 10)
        : decadalList[forcedDecadeIdx]
          ? decadalList[forcedDecadeIdx].yearRange[0]
          : new Date().getFullYear();

      const yearCtx = computeYearRuntimeContext(
        palacesByBranchIndex,
        mingIndex,
        calcLunar.lunarYear,
        targetYear,
        forcedDecadeIdx
      );

      // 组装流年/大限十二宫叠宫详表（含空宫动态借星阻断标示）
      const overlays = palacesByBranchIndex.map((p, i) => {
        const yName = formatPalaceName(yearCtx.yearlyPalaceNames[i]);
        const dName = yearCtx.decadalPalaceNames ? formatPalaceName(yearCtx.decadalPalaceNames[i]) : yearCtx.isChildLimit ? "童限" : "-";
        const dynChips = [];
        const dynBlockers = [];

        if (yearCtx.decadalLuYangTuo) {
          if (yearCtx.decadalLuYangTuo.lu.palaceIndex === i) dynChips.push("大禄");
          if (yearCtx.decadalLuYangTuo.yang.palaceIndex === i) {
            dynChips.push("大羊");
            dynBlockers.push("大羊");
          }
          if (yearCtx.decadalLuYangTuo.tuo.palaceIndex === i) {
            dynChips.push("大陀");
            dynBlockers.push("大陀");
          }
        }
        if (yearCtx.yearlyLuYangTuo) {
          if (yearCtx.yearlyLuYangTuo.lu.palaceIndex === i) dynChips.push("流禄");
          if (yearCtx.yearlyLuYangTuo.yang.palaceIndex === i) {
            dynChips.push("流羊");
            dynBlockers.push("流羊");
          }
          if (yearCtx.yearlyLuYangTuo.tuo.palaceIndex === i) {
            dynChips.push("流陀");
            dynBlockers.push("流陀");
          }
        }
        if (yearCtx.yearlyLuanXi) {
          if (yearCtx.yearlyLuanXi.luan.palaceIndex === i) dynChips.push("流鸾");
          if (yearCtx.yearlyLuanXi.xi.palaceIndex === i) dynChips.push("流喜");
        }
        for (const dm of yearCtx.decadalMutagens) {
          if (dm.palaceIndex === i) dynChips.push(`大${dm.mutagen}(${dm.star})`);
        }
        for (const ym of yearCtx.yearlyMutagens) {
          if (ym.palaceIndex === i) dynChips.push(`流${ym.mutagen}(${ym.star})`);
        }

        const totalBlockers = p.isEmptyPalace ? [...p.borrowBlockedBy, ...dynBlockers] : [];
        return {
          palaceIndex: i,
          ganZhi: p.ganZhi,
          yearlyPalace: yName,
          decadalPalace: dName,
          originPalace: p.name,
          dynamicChips: dynChips,
          dynamicBorrowBlockers: p.isEmptyPalace ? dynBlockers : [],
          borrowBlockedInHoroscope: p.isEmptyPalace && totalBlockers.length > 0,
          borrowBlockedByAll: totalBlockers
        };
      });

      const monthlyTimeline = buildYearlyMonthlyTimeline(
        palacesByBranchIndex,
        mingIndex,
        calcLunar.lunarYear,
        targetYear,
        yearCtx,
        input.targetMonth !== undefined ? input.targetMonth : input.month,
        Boolean(input.targetMonthIsLeap || input.monthIsLeap),
        forcedDecadeIdx
      );

      const decP = yearCtx.decadalPalace;
      const yrP = palacesByBranchIndex[yearCtx.yearlyIndex];
      const slP = yearCtx.smallLimitPalace;

      // 组装虚岁小限（大限 × 小限）十二宫平行叠盘详表（绝不混入流年筹码，含空宫小羊/小陀动态借星阻断）
      const smallLimitOverlays = slP
        ? palacesByBranchIndex.map((p, i) => {
            const sName = formatPalaceName(yearCtx.smallLimitPalaceNames[i]);
            const dName = yearCtx.decadalPalaceNames ? formatPalaceName(yearCtx.decadalPalaceNames[i]) : yearCtx.isChildLimit ? "童限" : "-";
            const decChips = [];
            const decBlockers = [];
            const slChips = [];
            const slBlockers = [];

            if (yearCtx.decadalLuYangTuo) {
              if (yearCtx.decadalLuYangTuo.lu.palaceIndex === i) decChips.push("大禄");
              if (yearCtx.decadalLuYangTuo.yang.palaceIndex === i) {
                decChips.push("大羊");
                decBlockers.push("大羊");
              }
              if (yearCtx.decadalLuYangTuo.tuo.palaceIndex === i) {
                decChips.push("大陀");
                decBlockers.push("大陀");
              }
            }
            for (const dm of yearCtx.decadalMutagens) {
              if (dm.palaceIndex === i) decChips.push(`大${dm.mutagen}(${dm.star})`);
            }

            if (yearCtx.smallLimitLuYangTuo) {
              if (yearCtx.smallLimitLuYangTuo.lu.palaceIndex === i) slChips.push("小禄存");
              if (yearCtx.smallLimitLuYangTuo.yang.palaceIndex === i) {
                slChips.push("小羊");
                slBlockers.push("小羊");
              }
              if (yearCtx.smallLimitLuYangTuo.tuo.palaceIndex === i) {
                slChips.push("小陀");
                slBlockers.push("小陀");
              }
            }
            for (const sm of yearCtx.smallLimitMutagens) {
              if (sm.palaceIndex === i) slChips.push(`小${sm.mutagen}(${sm.star})`);
            }

            const combinedChips = [...decChips, ...slChips];
            const combinedBlockers = [...decBlockers, ...slBlockers];
            const totalBlockers = p.isEmptyPalace ? [...p.borrowBlockedBy, ...combinedBlockers] : [];
            return {
              palaceIndex: i,
              ganZhi: p.ganZhi,
              smallLimitPalace: sName,
              decadalPalace: dName,
              originPalace: p.name,
              smallLimitChips: slChips,
              dynamicChips: combinedChips,
              smallLimitBorrowBlockers: p.isEmptyPalace ? slBlockers : [],
              dynamicBorrowBlockers: p.isEmptyPalace ? combinedBlockers : [],
              borrowBlockedInSmallLimit: p.isEmptyPalace && totalBlockers.length > 0,
              borrowBlockedByAll: totalBlockers
            };
          })
        : [];

      horoscope = {
        targetYear,
        realAge: yearCtx.realAge,
        nominalAge: yearCtx.nominalAge,
        ageRuleNote: "大限按实岁（虚岁减1），小限按虚岁男顺女逆；流年与小限平行交叉检验（不混叠禄存，流月随流年斗君与节气推算，不用小限月）。",
        decadal: decP
          ? {
              isChildLimit: false,
              decadeIndex: decP.decadal.decadeIndex,
              palaceIndex: decP.index,
              ganZhi: decP.ganZhi,
              heavenlyStem: decP.heavenlyStem,
              earthlyBranch: decP.earthlyBranch,
              range: decP.decadal.range,
              rangeText: decP.decadal.rangeText,
              yearIndexInDecadal: yearCtx.realAge - decP.decadal.range[0] + 1,
              overOriginPalace: decP.name,
              palaceNamesByBranchIndex: yearCtx.decadalPalaceNames.map(formatPalaceName),
              mutagens: yearCtx.decadalMutagens,
              luYangTuo: yearCtx.decadalLuYangTuo
            }
          : {
              isChildLimit: yearCtx.isChildLimit,
              note: yearCtx.isChildLimit
                ? `当前实岁 ${yearCtx.realAge} 岁，尚未起第一大限（${yearCtx.firstDecStart}实岁起），参考父母宫与本命盘。`
                : `未匹配到对应实岁大限区间（实岁 ${yearCtx.realAge} 岁）。`,
              ganZhi: "",
              range: [0, Math.max(0, yearCtx.firstDecStart - 1)],
              rangeText: yearCtx.isChildLimit ? `童限（0~${yearCtx.firstDecStart - 1}实岁）` : "",
              overOriginPalace: "",
              mutagens: [],
              luYangTuo: null
            },
        yearly: {
          yearGanZhi: yearCtx.yearGanZhi,
          yearlyStem: yearCtx.yearlyStem,
          yearlyBranch: yearCtx.yearlyBranch,
          palaceIndex: yearCtx.yearlyIndex,
          palaceGanZhi: yrP.ganZhi,
          overOriginPalace: yrP.name,
          overDecadalPalace: yearCtx.decadalPalaceNames
            ? formatPalaceName(yearCtx.decadalPalaceNames[yearCtx.yearlyIndex])
            : yearCtx.isChildLimit ? "童限" : "-",
          palaceNamesByBranchIndex: yearCtx.yearlyPalaceNames.map(formatPalaceName),
          mutagens: yearCtx.yearlyMutagens,
          luYangTuo: yearCtx.yearlyLuYangTuo,
          luanXi: yearCtx.yearlyLuanXi,
          overlays
        },
        smallLimit: slP
          ? {
              nominalAge: yearCtx.nominalAge,
              direction: gender === "男" ? "顺行" : "逆行",
              startBranch: palaceIndexToBranch(smallLimitStartIdx),
              palaceIndex: slP.index,
              heavenlyStem: slP.heavenlyStem,
              earthlyBranch: slP.earthlyBranch,
              ganZhi: slP.ganZhi,
              overOriginPalace: `${slP.name}(${slP.ganZhi})`,
              overOriginPalaceName: slP.name,
              overDecadalPalace: yearCtx.decadalPalaceNames
                ? formatPalaceName(yearCtx.decadalPalaceNames[slP.index])
                : yearCtx.isChildLimit ? "童限" : "-",
              palaceNamesByBranchIndex: yearCtx.smallLimitPalaceNames.map(formatPalaceName),
              mutagens: yearCtx.smallLimitMutagens,
              luYangTuo: yearCtx.smallLimitLuYangTuo,
              overlays: smallLimitOverlays,
              isolationNote: "小限按虚岁男顺女逆起盘，以小限命宫宫干定四化与禄羊陀（无鸾喜昌曲魁钺），专用于与流年做自身主动心态交叉检验，绝不与流年混叠禄存，亦不用小限月。"
            }
          : null,
        monthlyTimeline
      };
    }

    const displaySolarStr = formatYmdUnpadded(effectiveSolarYmd.year, effectiveSolarYmd.month, effectiveSolarYmd.day);
    const chartObj = {
      tier: "pure_practical",
      meta: {
        inputMode: isLunarInput ? "lunar" : "solar",
        gender,
        timeIndex: rawTimeIndex,
        isLateZi,
        trueSolarInfo: tstResult.trueSolarInfo,
        decadalAgeRule: "realAge (nominalAge - 1)",
        smallLimitAgeRule: "nominalAge",
        decadalDirection: isForwardDecadal ? "顺行" : "逆行"
      },
      basicInfo: {
        solarDate: displaySolarStr,
        solarDatePadded: formatYmd(effectiveSolarYmd.year, effectiveSolarYmd.month, effectiveSolarYmd.day),
        lunarDate: formatLunarDateChinese(calcLunar.lunarYear, calcLunar.lunarMonth, calcLunar.lunarDay, calcLunar.isLeap),
        lunarDateRaw: calcLunar,
        chineseDate: fourPillars.text,
        fourPillars,
        time: TIME_NAMES[rawTimeIndex],
        timeRange: TIME_RANGES[rawTimeIndex],
        fiveElementsClass: bureau.name,
        fiveElementsValue: bureau.value,
        ziweiBranch: palaceIndexToBranch(ziweiIndex),
        ziweiPalaceName: palacesByBranchIndex[ziweiIndex].name,
        mingBranch,
        mingIndex,
        shenBranch: bodyBranch,
        shenIndex: bodyIndex,
        shenPalaceName: palacesByBranchIndex[bodyIndex].name,
        soulMaster: SOUL_MASTER_BY_BRANCH[mingBranch],
        bodyMaster: BODY_MASTER_BY_BRANCH[yearBranch],
        zodiac: ZODIAC_LIST[BRANCHES.indexOf(yearBranch)],
        sign: getConstellation(effectiveSolarYmd.month, effectiveSolarYmd.day),
        realAge: horoscope ? horoscope.realAge : null,
        nominalAge: horoscope ? horoscope.nominalAge : null,
        birthMutagens
      },
      decadalList,
      palaces,
      palacesByBranchIndex,
      horoscope,
      taiji: null
    };

    if (input.taijiPalace !== undefined && input.taijiPalace !== null && input.taijiPalace !== "") {
      chartObj.taiji = convertTaiji(chartObj, input.taijiPalace);
    }

    return chartObj;
  }

  // =========================================================================
  // 11. 单宫下钻结构提取与清爽 Markdown 摘要
  // =========================================================================
  function getPalaceDrilldown(chart, targetPalace) {
    const byIdx = chart.palacesByBranchIndex;
    const idx = resolvePalaceIndex(byIdx, targetPalace);
    const selfP = byIdx[idx];
    const oppP = byIdx[selfP.oppositeIndex];
    const tri1P = byIdx[selfP.triadIndices[0]];
    const tri2P = byIdx[selfP.triadIndices[1]];
    const anheP = byIdx[selfP.anheIndex];
    const prevP = byIdx[fixIndex(idx - 1, 12)];
    const nextP = byIdx[fixIndex(idx + 1, 12)];

    let horoscopeOverlay = null;
    if (chart.horoscope) {
      const ov = chart.horoscope.yearly.overlays[idx];
      let monthOverlay = null;
      if (chart.horoscope.monthlyTimeline && chart.horoscope.monthlyTimeline.selectedMonthDetail) {
        const sm = chart.horoscope.monthlyTimeline.selectedMonthDetail;
        monthOverlay = {
          monthLabel: sm.monthLabel,
          segments: sm.segmentTables.map((st) => {
            const row = st.rows.find((r) => r.palaceIndex === idx);
            return {
              phaseLabel: st.phaseLabel,
              dateRangeDisplay: st.dateRangeDisplay,
              monthlyPalace: row ? row.monthlyPalace : "",
              monthDynChips: row ? row.monthDynChips : [],
              borrowBlocked: row ? row.borrowBlocked : selfP.borrowBlocked,
              borrowBlockedBy: row ? row.borrowBlockedBy : selfP.borrowBlockedBy
            };
          })
        };
      }
      const slObj = chart.horoscope.smallLimit;
      const smallLimitOverlay = slObj && slObj.overlays && slObj.overlays[idx]
        ? {
            nominalAge: slObj.nominalAge,
            direction: slObj.direction,
            stem: slObj.heavenlyStem,
            mingGanZhi: slObj.ganZhi,
            smallLimitPalace: slObj.overlays[idx].smallLimitPalace,
            smallLimitChips: slObj.overlays[idx].smallLimitChips,
            dynamicChips: slObj.overlays[idx].dynamicChips,
            smallLimitBorrowBlockers: slObj.overlays[idx].smallLimitBorrowBlockers,
            dynamicBorrowBlockers: slObj.overlays[idx].dynamicBorrowBlockers,
            borrowBlockedInSmallLimit: slObj.overlays[idx].borrowBlockedInSmallLimit,
            borrowBlockedByAll: slObj.overlays[idx].borrowBlockedByAll
          }
        : null;
      horoscopeOverlay = {
        targetYear: chart.horoscope.targetYear,
        realAge: chart.horoscope.realAge,
        nominalAge: chart.horoscope.nominalAge,
        decadalPalace: ov.decadalPalace,
        yearlyPalace: ov.yearlyPalace,
        dynamicChips: ov.dynamicChips,
        dynamicBorrowBlockers: ov.dynamicBorrowBlockers,
        borrowBlockedInHoroscope: ov.borrowBlockedInHoroscope,
        smallLimitOverlay,
        monthOverlay
      };
    }

    return {
      palace: selfP,
      opposite: oppP,
      triads: [tri1P, tri2P],
      anhe: anheP,
      flanking: [prevP, nextP],
      horoscopeOverlay
    };
  }

  function formatStarBrief(s) {
    return `${s.name}${s.brightness ? `(${s.brightness})` : ""}${s.mutagen ? `[生年${s.mutagen}]` : ""}`;
  }

  function formatChartMarkdown(chart) {
    const b = chart.basicInfo;
    const lines = [];
    lines.push(`# 纯净三合紫微命盘（${chart.meta.gender}命 · ${b.solarDatePadded} ${b.time}）`);
    lines.push("");
    lines.push(`- **公历 / 农历**：${b.solarDatePadded}（${b.time} ${b.timeRange}） ／ ${b.lunarDate}`);
    if (chart.meta.trueSolarInfo.enabled) {
      const tst = chart.meta.trueSolarInfo;
      lines.push(`- **真太阳时校正**：经度 ${tst.longitude}°E（经度差 ${tst.longitudeOffsetMin >= 0 ? "+" : ""}${tst.longitudeOffsetMin} 分 + 均时差 ${tst.eotMin >= 0 ? "+" : ""}${tst.eotMin} 分） → ${tst.adjustedDateTime}`);
    }
    lines.push(`- **四柱干支**：${b.chineseDate} ｜ **五行局**：${b.fiveElementsClass}（大限${chart.meta.decadalDirection}）`);
    lines.push(`- **基本盘位**：紫微在${b.ziweiBranch}（${b.ziweiPalaceName}） ｜ **命宫**：${b.mingBranch} ｜ **身宫**：${b.shenPalaceName}（${b.shenBranch}）`);
    lines.push(`- **命主 / 身主**：${b.soulMaster} / ${b.bodyMaster} ｜ **生肖 / 星座**：${b.zodiac} / ${b.sign}`);
    lines.push(
      `- **生年四化（${b.fourPillars.yearly[0]}干）**：` +
      MUTAGEN_LABELS.map((k) => {
        const m = b.birthMutagens[k];
        return `${m.star}化${k}→${m.palace}(${m.ganZhi})`;
      }).join(" ｜ ")
    );
    lines.push("");
    lines.push("## 十二宫纯净盘面（仅 14 主星 + 六吉六煞 + 禄马 + 鸾喜）");
    lines.push("");
    lines.push("| 宫位 | 干支 | 实岁大限 | 主星 / 空宫借星状态 | 六吉 / 禄马 / 鸾喜 | 六煞 |");
    lines.push("| :---: | :---: | :---: | :--- | :--- | :--- |");
    for (const p of chart.palaces) {
      const bodyMark = p.isBodyPalace ? "★身" : "";
      let majorText = "";
      if (!p.isEmptyPalace) {
        majorText = p.majorStars.map(formatStarBrief).join("、");
      } else if (p.borrowBlocked) {
        majorText = `空宫，借星阻断（坐${p.borrowBlockedBy.join("、")}，对宫${p.oppositePalace}为${p.oppositeMajorStars.map(formatStarBrief).join("、")}）`;
      } else {
        majorText = `空宫（借对宫${p.oppositePalace}：${p.borrowedStars.map(formatStarBrief).join("、")}）`;
      }
      const good = [...p.jiStars, ...p.luMaStars, ...p.luanXiStars].map(formatStarBrief).join("、") || "-";
      const sha = p.shaStars.map(formatStarBrief).join("、") || "-";
      lines.push(`| **${p.name}**${bodyMark} | ${p.ganZhi} | ${p.decadalRange} | ${majorText} | ${good} | ${sha} |`);
    }

    if (chart.horoscope) {
      const h = chart.horoscope;
      lines.push("");
      lines.push(`## ${h.targetYear} 年运限叠盘（实岁 ${h.realAge} 岁 / 虚岁 ${h.nominalAge} 岁）`);
      lines.push("");
      if (!h.decadal.isChildLimit && h.decadal.ganZhi) {
        lines.push(`- **实岁大限**：${h.decadal.ganZhi}大限（${h.decadal.rangeText}，第 ${h.decadal.yearIndexInDecadal}/10 年，叠本命${h.decadal.overOriginPalace}）`);
        lines.push(`  - 大限四化（${h.decadal.heavenlyStem}干）：` + h.decadal.mutagens.map((m) => `${m.star}化${m.mutagen}→大${m.horoPalace.replace(/宫$/, "")}/本${m.originPalace}`).join(" ｜ "));
      } else {
        lines.push(`- **实岁大限**：${h.decadal.rangeText}（${h.decadal.note || ""}）`);
      }
      lines.push(`- **流年（${h.yearly.yearGanZhi}年）**：流年命宫在 ${h.yearly.palaceGanZhi}（叠大限${h.yearly.overDecadalPalace} / 本命${h.yearly.overOriginPalace}）`);
      lines.push(`  - 流年四化（${h.yearly.yearlyStem}干）：` + h.yearly.mutagens.map((m) => `${m.star}化${m.mutagen}→流${m.horoPalace.replace(/宫$/, "")}/本${m.originPalace}`).join(" ｜ "));
      if (h.smallLimit) {
        const sl = h.smallLimit;
        lines.push(`- **虚岁小限（${sl.nominalAge}岁 · ${sl.direction} · 个人心态交叉检验）**：小限命宫在 ${sl.ganZhi}（叠大限${sl.overDecadalPalace} / 本命${sl.overOriginPalaceName}）`);
        if (sl.mutagens && sl.mutagens.length) {
          lines.push(`  - 小限四化（${sl.heavenlyStem}干）：` + sl.mutagens.map((m) => `${m.star}化${m.mutagen}→小${m.horoPalace.replace(/宫$/, "")}/本${m.originPalace}`).join(" ｜ "));
        }
        if (sl.luYangTuo) {
          const lyt = sl.luYangTuo;
          lines.push(`  - 小限禄羊陀（${sl.heavenlyStem}干 · 不与流年混叠）：小禄存→${lyt.lu.ganZhi}(小${lyt.lu.scopePalace.replace(/宫$/, "")}) ｜ 小擎羊→${lyt.yang.ganZhi}(小${lyt.yang.scopePalace.replace(/宫$/, "")}) ｜ 小陀罗→${lyt.tuo.ganZhi}(小${lyt.tuo.scopePalace.replace(/宫$/, "")})`);
        }
      }
      if (h.monthlyTimeline) {
        const mt = h.monthlyTimeline;
        const dj = mt.targetYearDoujun;
        lines.push(`- **斗君定位**：本命寅位为${dj.natalYinPalace}，流年${dj.doujunOverYearly}落 ${dj.doujunGanZhi}（本命${dj.doujunOverOrigin}），从这格起农历正月`);
        lines.push("");
        lines.push("| 农历月份与公历节气段 | 流月命宫 | 节气月干支 | 流月四化（禄/权/科/忌） | 流月禄羊陀与特殊提醒 |");
        lines.push("| :--- | :--- | :---: | :--- | :--- |");
        for (const entry of mt.allEntries) {
          const mm = entry.monthMingPalace;
          for (let sIdx = 0; sIdx < entry.segments.length; sIdx++) {
            const seg = entry.segments[sIdx];
            const mCol = sIdx === 0 ? `**${entry.shortMonthLabel}** (${seg.dateRangeDisplay})` : `↳ 换节气 (${seg.dateRangeDisplay})`;
            const pCol = sIdx === 0 ? `${mm.ganZhi}(流${mm.yearlyPalace.replace(/宫$/, "")}/本${mm.originPalace})` : "同上";
            const mutCol = seg.mutagens.map((m) => `${m.star}${m.mutagen}→流月${m.horoPalace.replace(/宫$/, "")}`).join("、");
            const lyt = seg.luYangTuo;
            const lytTxt = lyt ? `禄${lyt.lu.branch}/羊${lyt.yang.branch}/陀${lyt.tuo.branch}` : "-";
            const trigs = seg.specialTriggers.map((t) => t.tag).join(" ");
            lines.push(`| ${mCol} | ${pCol} | ${seg.monthGanZhi} | ${mutCol} | ${lytTxt}${trigs ? ` ${trigs}` : ""} |`);
          }
        }
      }
    }

    if (chart.taiji) {
      lines.push("");
      lines.push(`## 立太极视角：以${chart.taiji.anchorPalace}（${chart.taiji.anchorGanZhi}）为新命宫`);
      lines.push("");
      for (const row of chart.taiji.mapping) {
        lines.push(`- **${row.taijiPalace}**（${row.relationFormula} · ${row.ganZhi}）：${row.majorStars.join("、") || "空宫"} — ${row.meaningHint}`);
      }
    }

    return lines.join("\n");
  }

  function analyzeMonthlyPalaceSignals(chart, targetPalace, lunarMonth, isLeapMonth = false, segIdx = 0) {
    if (!chart || !chart.horoscope || !chart.horoscope.monthlyTimeline) return [];
    const byIdx = chart.palacesByBranchIndex;
    const idx = resolvePalaceIndex(byIdx, targetPalace);
    const p = byIdx[idx];
    const h = chart.horoscope;
    const list = h.monthlyTimeline.lunarMonths || [];
    const mNum = parseInt(String(lunarMonth || "").replace(/[^\d]/g, ""), 10);
    if (Number.isNaN(mNum)) return [];
    const entry = list.find((m) => m.lunarMonth === mNum && Boolean(m.isLeapMonth) === Boolean(isLeapMonth))
      || list.find((m) => m.lunarMonth === mNum && !m.isLeapMonth);
    if (!entry || !entry.segments || !entry.segments.length) return [];

    const clampedSegIdx = Math.max(0, Math.min(segIdx || 0, entry.segments.length - 1));
    const seg = entry.segments[clampedSegIdx];
    const signals = [];

    // 统计底盘（生年 + 大限 + 流年）已在本宫攒下的煞星与化忌（不含地空地劫，遵循空劫非煞星法则）
    const baseShaJi = [];
    for (const s of p.shaStars || []) {
      if (FOUR_SHA_SET.has(s.name)) baseShaJi.push(`生年${s.name}`);
    }
    for (const s of [...(p.majorStars || []), ...(p.jiStars || [])]) {
      if (s.mutagen === "忌") baseShaJi.push(`生年${s.name}化忌`);
    }
    const baseYang = [];
    const baseTuo = [];
    const baseJi = [];
    if (h.decadal && !h.decadal.isChildLimit) {
      if (h.decadal.luYangTuo) {
        if (h.decadal.luYangTuo.yang.palaceIndex === idx) { baseShaJi.push("大限擎羊"); baseYang.push("大限"); }
        if (h.decadal.luYangTuo.tuo.palaceIndex === idx) { baseShaJi.push("大限陀罗"); baseTuo.push("大限"); }
      }
      for (const dm of h.decadal.mutagens || []) {
        if (dm.palaceIndex === idx && dm.mutagen === "忌") {
          baseShaJi.push(`大限${dm.star}化忌`);
          baseJi.push({ layer: "大限", star: dm.star });
        }
      }
    }
    if (h.yearly) {
      if (h.yearly.luYangTuo) {
        if (h.yearly.luYangTuo.yang.palaceIndex === idx) { baseShaJi.push("流年擎羊"); baseYang.push("流年"); }
        if (h.yearly.luYangTuo.tuo.palaceIndex === idx) { baseShaJi.push("流年陀罗"); baseTuo.push("流年"); }
      }
      for (const ym of h.yearly.mutagens || []) {
        if (ym.palaceIndex === idx && ym.mutagen === "忌") {
          baseShaJi.push(`流年${ym.star}化忌`);
          baseJi.push({ layer: "流年", star: ym.star });
        }
      }
    }

    // 统计当月节气段落在本宫的新增煞星与化忌
    const monthShaJi = [];
    let monthHasYang = false;
    let monthHasTuo = false;
    const monthJiStars = [];
    if (seg.luYangTuo) {
      if (seg.luYangTuo.yang.palaceIndex === idx) { monthShaJi.push("流月擎羊"); monthHasYang = true; }
      if (seg.luYangTuo.tuo.palaceIndex === idx) { monthShaJi.push("流月陀罗"); monthHasTuo = true; }
    }
    for (const mm of seg.mutagens || []) {
      if (mm.palaceIndex === idx && mm.mutagen === "忌") {
        monthShaJi.push(`流月${mm.star}化忌`);
        monthJiStars.push(mm.star);
      }
    }

    // 1. 同干倍增 / 二煞等三 攒煞引爆检测
    const sameAsYearly = h.yearly && seg.stem === h.yearly.yearlyStem;
    const sameAsDecadal = Boolean(h.decadal && !h.decadal.isChildLimit && h.decadal.heavenlyStem && seg.stem === h.decadal.heavenlyStem);
    const doubledItems = [];
    if (monthHasYang && baseYang.length > 0) doubledItems.push("双擎羊");
    if (monthHasTuo && baseTuo.length > 0) doubledItems.push("双陀罗");
    if (monthJiStars.length > 0 && baseJi.length > 0) doubledItems.push("双化忌");

    if ((sameAsYearly || sameAsDecadal) && doubledItems.length > 0) {
      const sameSource = sameAsYearly && sameAsDecadal ? "大限和流年" : sameAsYearly ? "流年" : "大限";
      signals.push({
        type: "escalation",
        severity: "warn",
        title: "同干倍增",
        detail: `这段节气走${seg.stem}干，正好和${sameSource}同干，让本宫叠出了${doubledItems.join("和")}。平时单看流月多半只是小打小闹，但同干叠加后力道直接翻倍，原本全年里就在酝酿的事，很容易借着这个月真正落地。`
      });
    } else if (baseShaJi.length >= 2 && monthShaJi.length >= 1) {
      signals.push({
        type: "escalation",
        severity: "warn",
        title: "攒煞引爆",
        detail: `本宫原本就攒着${baseShaJi.join("、")}，这段节气又补进了${monthShaJi.join("、")}。单看流月不算大事，可大限和流年已经把底子垫厚了，筹码凑齐之后，原本悬着的事这个月最容易动起来。`
      });
    } else if (entry.monthMingPalace.palaceIndex === idx && baseShaJi.length >= 2) {
      signals.push({
        type: "escalation",
        severity: "info",
        title: "流月命宫踩入",
        detail: `本宫原本就攒着${baseShaJi.join("、")}，这个月流月命宫正好踩到这里，平时压在水面下的问题，这个月更容易被推到台面上需要你正面处理。`
      });
    }

    // 2. 跨节气双干换挡检测（仅在前后段本宫流月筹码确实变化时触发）
    if (entry.segments.length >= 2) {
      const summarizeSegChips = (s) => {
        const arr = [];
        for (const mm of s.mutagens || []) {
          if (mm.palaceIndex === idx) arr.push(`流月${mm.star}化${mm.mutagen}`);
        }
        if (s.luYangTuo) {
          if (s.luYangTuo.lu.palaceIndex === idx) arr.push("流月禄存");
          if (s.luYangTuo.yang.palaceIndex === idx) arr.push("流月擎羊");
          if (s.luYangTuo.tuo.palaceIndex === idx) arr.push("流月陀罗");
        }
        return arr;
      };
      const segChipSummaries = entry.segments.map((s) => ({
        cleanPhase: String(s.phaseLabel || "").replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim(),
        stem: s.stem,
        chips: summarizeSegChips(s)
      }));
      const uniqueKeySet = new Set(segChipSummaries.map((x) => x.chips.join("|")));
      if (uniqueKeySet.size > 1) {
        const desc = segChipSummaries
          .map((x) => `${x.cleanPhase}走${x.stem}干，本宫${x.chips.length ? `多出${x.chips.join("、")}` : "没有额外流月筹码"}`)
          .join("；");
        signals.push({
          type: "jieqi_shift",
          severity: "info",
          title: "跨节气换挡",
          detail: `这个农历月横跨节气换了天干，前后半个月的体感会明显换挡：${desc}。前段和后段的节奏不同，处理这宫对应的事可以顺着节气前后错开安排。`
        });
      }
    }

    // 3. 流月空宫借星焊死检测
    if (p.isEmptyPalace && (monthHasYang || monthHasTuo)) {
      const monthBlockers = [];
      if (monthHasYang) monthBlockers.push("流月擎羊");
      if (monthHasTuo) monthBlockers.push("流月陀罗");
      const oppP = byIdx[p.oppositeIndex];
      const oppStars = (oppP.majorStars || []).map((s) => s.name).join("、") || "对宫主星";
      const baseBlockers = [...(p.borrowBlockedBy || [])];
      if (baseYang.length > 0) baseBlockers.push("运限擎羊");
      if (baseTuo.length > 0) baseBlockers.push("运限陀罗");
      if (baseBlockers.length === 0) {
        signals.push({
          type: "borrow_lock",
          severity: "warn",
          title: "流月阻断借星",
          detail: `本宫原本空着，全年平时都能借对宫${oppP.name}的${oppStars}来撑场面，但这段节气正好被${monthBlockers.join("和")}踩进来，借星的路暂时挡住了。这阵子在这件事上容易觉得少点主心骨，或者拿不定主意，等跨过下一个节气就会重新接上。`
        });
      } else {
        signals.push({
          type: "borrow_lock",
          severity: "info",
          title: "空宫叠入流月煞星",
          detail: `本宫原本就不能借对宫主星，这段节气又踩进了${monthBlockers.join("和")}，这个月直接看宫里坐着的煞星并结合三方四正来判断就好。`
        });
      }
    }

    // 4. 流月命宫踩入截空开门检测
    if (p.hasJieKong && entry.monthMingPalace.palaceIndex === idx) {
      signals.push({
        type: "jiekong_open",
        severity: "info",
        title: "截空开门",
        detail: "截空平时像店面拉下铁门，只有运限命宫踩进去才会当场打开。这个月流月命宫正好走到本宫，平时被关在门里的贵人机会或潜藏小麻烦会临时冒头，下个月离开后铁门又会合上。"
      });
    }

    // 5. 旬空十天落空窗口检测（旬空专用于流月盘）
    if (p.hasXunKong) {
      signals.push({
        type: "xunkong_window",
        severity: "info",
        title: "旬空落空窗口",
        detail: "旬空专门管流月里的十天窗口，效果像一颗只管十天的地空。这个月本宫对应的短期约定或临时计划容易有一阵子悬在半空落不下来，具体落在上旬、中旬还是下旬，需要再配流日细看。"
      });
    }

    return signals;
  }

  function analyzeDecadalPalaceSignals(chart, targetPalace) {
    if (!chart || !chart.horoscope || !chart.horoscope.decadal || chart.horoscope.decadal.isChildLimit) return [];
    const byIdx = chart.palacesByBranchIndex;
    const idx = resolvePalaceIndex(byIdx, targetPalace);
    const p = byIdx[idx];
    const dec = chart.horoscope.decadal;
    const signals = [];

    const decYang = Boolean(dec.luYangTuo && dec.luYangTuo.yang.palaceIndex === idx);
    const decTuo = Boolean(dec.luYangTuo && dec.luYangTuo.tuo.palaceIndex === idx);
    if (p.isEmptyPalace && (decYang || decTuo)) {
      const decBlockers = [];
      if (decYang) decBlockers.push("大限擎羊");
      if (decTuo) decBlockers.push("大限陀罗");
      const oppP = byIdx[p.oppositeIndex];
      const oppStars = (oppP.majorStars || []).map((s) => s.name).join("、") || "对宫主星";
      if (p.borrowBlockedBy.length === 0) {
        signals.push({
          type: "decadal_borrow_lock",
          severity: "warn",
          title: "大限阻断借星",
          detail: `本宫原本空着，平时能借对宫${oppP.name}的${oppStars}来用，但在这十年大限里被${decBlockers.join("和")}踩进来，借星的路暂时挡住了。这十年看这宫，直接以宫里的煞星配上三方四正来判断。`
        });
      } else {
        signals.push({
          type: "decadal_borrow_lock",
          severity: "info",
          title: "大限阻断借星",
          detail: `本宫原本就坐着${p.borrowBlockedBy.join("和")}不能借星，这十年大限又叠进${decBlockers.join("和")}，直接看宫内星曜和三方四正的联动就好。`
        });
      }
    }

    if (p.hasJieKong && dec.palaceIndex === idx) {
      signals.push({
        type: "decadal_jiekong_open",
        severity: "info",
        title: "大限截空开门",
        detail: "截空平时像拉下铁门，只有运限命宫踩进来才会打开。这十年大限命宫正好落在本宫，平时被遮住的贵人助力或者隐藏课题，会在这十年里慢慢显露出来。"
      });
    }

    return signals;
  }

  return {
    VERSION: "1.1.0",
    CONSTANTS: {
      STEMS,
      BRANCHES,
      PALACE_BRANCHES,
      PALACE_ORDER_CCW,
      MUTAGEN_LABELS,
      STEM_MUTAGEN_MAP,
      LUCUN_BRANCH_MAP,
      LIUHE_MAP,
      STAR_BRIGHTNESS,
      FOUR_SHA: Array.from(FOUR_SHA_SET),
      SIX_SHA: Array.from(SIX_SHA_SET),
      SIX_JI: Array.from(SIX_JI_SET),
      BLOCK_BORROW_STARS: Array.from(BLOCK_BORROW_SET)
    },
    solarToLunar,
    lunarToSolar,
    getLunarYearMonths,
    computeJieEventsForSolarYear,
    splitSpanByJieQi,
    applyTrueSolarTime,
    calculateChart,
    convertTaiji,
    getPalaceDrilldown,
    analyzeMonthlyPalaceSignals,
    analyzeDecadalPalaceSignals,
    formatChartMarkdown
  };
});
