#!/usr/bin/env node
/**
 * server.js — 纯净三合紫微排盘与渐进下钻 MCP Server（零依赖无状态开源版）
 *
 * 协议与兼容：
 * - 支持 MCP protocolVersion: '2024-11-05' 与 '2025-03-26'
 * - 自动兼容按行分隔 JSON-RPC 2.0 (NDJSON) 与 Content-Length 帧头两种 stdio 传输格式
 * - stdout 严格只输出 JSON-RPC 报文，任何日志走 stderr
 * - 提供 4 个纯净无状态工具：ziwei_paipan / ziwei_drilldown_palace / ziwei_drilldown_star / ziwei_convert_taiji
 */
"use strict";

const ZiweiCore = require("./ziwei-core.js");
const StarDict = require("./star-dictionary.js");

if (process.stdout && typeof process.stdout.on === "function") {
  process.stdout.on("error", (err) => {
    if (err && err.code === "EPIPE") process.exit(0);
  });
}

const SERVER_INFO = {
  name: "ziwei-pure-mcp",
  version: "1.0.0"
};
const SUPPORTED_PROTOCOL_VERSIONS = ["2025-03-26", "2024-11-05"];

const COMMON_BIRTH_PROPERTIES = {
  calendar: {
    type: "string",
    enum: ["solar", "lunar"],
    description: "历法类型：solar（阳历，默认）或 lunar（农历）"
  },
  date: {
    type: "string",
    description: "出生日期 YYYY-MM-DD（阳历模式为公历日期，农历模式也可直接传农历日期）"
  },
  lunarYear: { type: "integer", description: "农历出生年份（仅农历分字段输入时使用）" },
  lunarMonth: { type: "integer", description: "农历出生月份 1~12（仅农历分字段输入时使用）" },
  lunarDay: { type: "integer", description: "农历出生日期 1~30（仅农历分字段输入时使用）" },
  isLeapMonth: { type: "boolean", description: "农历出生月是否为闰月（默认 false）" },
  time: {
    type: "string",
    description: "出生时间或时辰：支持 HH:mm（如 13:30）、0-23，或 早子/子/丑/寅/卯/辰/巳/午/未/申/酉/戌/亥/晚子"
  },
  gender: {
    type: "string",
    enum: ["男", "女"],
    description: "性别：男 或 女"
  },
  longitude: {
    type: "number",
    description: "可选：出生地东经度数（如 120、104.06），传入时默认启用真太阳时校正（除非 useTrueSolarTime=false）"
  },
  useTrueSolarTime: {
    type: "boolean",
    description: "可选：是否开启真太阳时校正（默认 false；传入 longitude 时自动为 true）"
  },
  decadeIndex: {
    type: "integer",
    minimum: 0,
    maximum: 11,
    description: "可选：指定第几大限（0~11，0 为第一大限）"
  },
  targetYear: {
    type: "integer",
    description: "可选：推算目标流年公历年份（如 2027），自动匹配实岁大限、流年、虚岁小限（含小限十二宫/宫干四化/小限禄羊陀，平行独立于流年）与斗君 12 流月跨节气双天干"
  },
  targetMonth: {
    type: "integer",
    minimum: 1,
    maximum: 12,
    description: "可选：推算指定农历流月（1~12），展开该月跨节气完整十二宫叠盘详情"
  },
  targetMonthIsLeap: {
    type: "boolean",
    description: "可选：目标流月是否为当年农历闰月（默认 false）"
  }
};

const TOOLS = [
  {
    name: "ziwei_paipan",
    description:
      "纯净实战档三合紫微排盘：输出 14 主星+庙旺平陷、六吉六煞、禄存天马、红鸾天喜、本命/大限/流年/流月及虚岁小限（男顺女逆、小限宫干四化与小限禄羊陀，平行交叉检验不与流年混叠），含实岁大限（虚岁-1）、斗君 12 流月跨 24 节气双天干、空宫逢四煞昌曲借星阻断标示及清爽 Markdown 摘要。",
    inputSchema: {
      type: "object",
      properties: {
        ...COMMON_BIRTH_PROPERTIES,
        taijiPalace: {
          type: "string",
          description: "可选：同时附带以指定宫位立太极的十二宫视角映射（如 财帛、官禄）"
        }
      },
      required: ["gender", "time"]
    }
  },
  {
    name: "ziwei_drilldown_palace",
    description:
      "单宫无缝下钻：输入生辰与目标宫位（可叠加大限/流年/流月），返回本宫筹码、空宫借星及是否被四煞昌曲阻断、对宫照冲、三合两翼、六合暗合、夹邻以及宫内核心星曜的按宫取义大白话速查。",
    inputSchema: {
      type: "object",
      properties: {
        ...COMMON_BIRTH_PROPERTIES,
        palace: {
          type: "string",
          description: "目标下钻宫位名（如 命宫、财帛、官禄、夫妻、田宅、福德等）或地支（子~亥）"
        }
      },
      required: ["gender", "time", "palace"]
    }
  },
  {
    name: "ziwei_drilldown_star",
    description:
      "星曜与四化渐进下钻词典：查询 14 主星、六吉六煞、禄存天马、红鸾天喜或四化（化禄/化权/化科/化忌）的本质特质；传入所在宫位、庙旺平陷或四化状态时，自动精准高亮该星落在该宫位的实战取义与碰撞反应。",
    inputSchema: {
      type: "object",
      properties: {
        star: {
          type: "string",
          description: "星曜名称（如 天相、巨门、紫微、擎羊、文昌、禄存、地空、红鸾）或四化名称（化禄/化权/化科/化忌）"
        },
        palace: {
          type: "string",
          description: "可选：星曜所在宫位（如 官禄、财帛、命宫、夫妻），返回按宫精准取义"
        },
        brightness: {
          type: "string",
          description: "可选：星曜当前庙陷状态（如 庙、旺、得、利、平、不、陷）"
        },
        mutagen: {
          type: "string",
          description: "可选：星曜当前四化（如 禄、权、科、忌）"
        },
        stem: {
          type: "string",
          description: "可选：顺便查询指定天干（甲~癸）的完整四化与禄羊陀落地心法"
        }
      },
      required: ["star"]
    }
  },
  {
    name: "ziwei_convert_taiji",
    description:
      "十二宫立太极转换：以任意本命宫位为新命宫（如以财帛立太极看现金流运转、以官禄立太极看事业结构），逆时针重排十二宫身份、换算公式与白话看盘逻辑。",
    inputSchema: {
      type: "object",
      properties: {
        ...COMMON_BIRTH_PROPERTIES,
        taijiPalace: {
          type: "string",
          description: "作为新太极点的宫位名（如 财帛、官禄、夫妻、田宅、兄弟）或地支（子~亥）"
        }
      },
      required: ["gender", "time", "taijiPalace"]
    }
  }
];

function buildChartInputFromArgs(args) {
  const calendar = args.calendar || (args.lunarYear ? "lunar" : "solar");
  return {
    calendar,
    date: calendar === "solar" ? args.date : undefined,
    lunarDate: calendar === "lunar" && args.date ? args.date : undefined,
    lunarYear: args.lunarYear,
    lunarMonth: args.lunarMonth,
    lunarDay: args.lunarDay,
    isLeapMonth: Boolean(args.isLeapMonth),
    time: args.time,
    gender: args.gender,
    longitude: args.longitude,
    useTrueSolarTime: args.useTrueSolarTime,
    decadeIndex: args.decadeIndex,
    targetYear: args.targetYear,
    targetMonth: args.targetMonth,
    targetMonthIsLeap: Boolean(args.targetMonthIsLeap),
    taijiPalace: args.taijiPalace
  };
}

function executeTool(name, args = {}) {
  switch (name) {
    case "ziwei_paipan": {
      const chart = ZiweiCore.calculateChart(buildChartInputFromArgs(args));
      return {
        summaryMarkdown: ZiweiCore.formatChartMarkdown(chart),
        chart
      };
    }

    case "ziwei_drilldown_palace": {
      const chart = ZiweiCore.calculateChart(buildChartInputFromArgs(args));
      const dd = ZiweiCore.getPalaceDrilldown(chart, args.palace);
      const p = dd.palace;
      const palaceKey = p.name === "命宫" ? "命宫" : p.name.replace(/宫$/, "");
      const palaceBase = StarDict.PALACE_BASICS[palaceKey] || null;

      const activeMajors = !p.isEmptyPalace ? p.majorStars : p.borrowBlocked ? [] : p.borrowedStars;
      const majorReferences = activeMajors.map((s) =>
        StarDict.lookupStar(s.name, { palace: p.name, brightness: s.brightness, mutagen: s.mutagen })
      );
      const minorReferences = [...p.jiStars, ...p.shaStars, ...p.luMaStars, ...p.luanXiStars].map((s) =>
        StarDict.lookupStar(s.name, { palace: p.name, mutagen: s.mutagen })
      );

      const summarizePalace = (pl) => ({
        name: pl.name,
        ganZhi: pl.ganZhi,
        majorStars: pl.majorStars,
        isEmptyPalace: pl.isEmptyPalace,
        borrowBlocked: pl.borrowBlocked,
        borrowBlockedBy: pl.borrowBlockedBy,
        borrowedStars: pl.borrowedStars,
        jiStars: pl.jiStars,
        shaStars: pl.shaStars,
        luMaStars: pl.luMaStars,
        luanXiStars: pl.luanXiStars
      });

      const lines = [];
      lines.push(`## 宫位下钻：${p.name}（${p.ganZhi}）${p.isBodyPalace ? " ★身宫" : ""}`);
      if (palaceBase) {
        lines.push(`- **宫位定位**：本命看「${palaceBase.natal}」 ｜ 运限看「${palaceBase.horoscope}」`);
      }
      if (!p.isEmptyPalace) {
        lines.push(`- **本宫主星**：${p.majorStars.map((s) => `${s.name}(${s.brightness || "-"}${s.mutagen ? `/生年${s.mutagen}` : ""})`).join("、")}`);
      } else if (p.borrowBlocked) {
        lines.push(`- **空宫借星状态**：**已阻断借星**（${p.borrowBlockedReason}）`);
      } else {
        lines.push(`- **空宫借星状态**：可借对宫 ${dd.opposite.name}(${dd.opposite.ganZhi}) 主星：${p.borrowedStars.map((s) => s.name).join("、") || "无"}`);
      }
      lines.push(`- **对宫照冲**：${dd.opposite.name}（${dd.opposite.ganZhi}）— ${dd.opposite.majorStars.map((s) => s.name).join("、") || "空宫"}`);
      lines.push(`- **三合两翼**：${dd.triads.map((t) => `${t.name}(${t.ganZhi}): ${t.majorStars.map((s) => s.name).join("、") || "空宫"}`).join(" ｜ ")}`);
      lines.push(`- **六合暗合**：${dd.anhe.name}（${dd.anhe.ganZhi}）— ${dd.anhe.majorStars.map((s) => s.name).join("、") || "空宫"}`);
      if (dd.horoscopeOverlay) {
        const ho = dd.horoscopeOverlay;
        lines.push(`- **${ho.targetYear} 年叠限重点**：流年${ho.yearlyPalace} / 大限${ho.decadalPalace} / 本命${p.name} ｜ 动态筹码：${ho.dynamicChips.join("、") || "无"}`);
        if (ho.dynamicBorrowBlockers && ho.dynamicBorrowBlockers.length > 0) {
          lines.push(`  - ⚠️ **运限空宫阻断提醒**：${ho.dynamicBorrowBlockers.join("、")}踩入空宫，当年当场阻断借对宫主星。`);
        }
        if (ho.smallLimitOverlay) {
          const slo = ho.smallLimitOverlay;
          lines.push(`- **${ho.targetYear} 年虚岁小限（${slo.nominalAge}岁 · ${slo.mingGanZhi}宫${slo.stem}干 · 平行心态检验）**：小限${slo.smallLimitPalace} / 大限${ho.decadalPalace} / 本命${p.name} ｜ 小限筹码：${slo.smallLimitChips.join("、") || "无"}`);
          if (slo.smallLimitBorrowBlockers.length > 0) {
            lines.push(`  - ⚠️ **小限空宫阻断提醒**：${slo.smallLimitBorrowBlockers.join("、")}踩入空宫，小限视图下当场阻断借对宫主星。`);
          }
        }
      }

      return {
        summaryMarkdown: lines.join("\n"),
        palaceBase,
        self: summarizePalace(p),
        opposite: summarizePalace(dd.opposite),
        triads: dd.triads.map(summarizePalace),
        anhe: summarizePalace(dd.anhe),
        flanking: dd.flanking.map((f) => ({ name: f.name, ganZhi: f.ganZhi, jiStars: f.jiStars, shaStars: f.shaStars, luMaStars: f.luMaStars })),
        horoscopeOverlay: dd.horoscopeOverlay,
        majorReferences,
        minorReferences
      };
    }

    case "ziwei_drilldown_star": {
      const info = StarDict.lookupStar(args.star, {
        palace: args.palace,
        brightness: args.brightness,
        mutagen: args.mutagen
      });
      const stemInfo = args.stem && StarDict.TEN_STEMS_SIHUA[args.stem] ? StarDict.TEN_STEMS_SIHUA[args.stem] : null;
      const lines = [];
      if (!info.found) {
        lines.push(info.message);
      } else if (info.type === "major") {
        lines.push(`## ${info.star}星（${info.yinYangWuXing} · ${info.huaQi}）`);
        lines.push(`- **核心底色**：${info.essence}`);
        if (info.palaceContext) {
          lines.push(`- **落【${info.palaceContext.palace}】取义**：${info.palaceContext.starInPalaceMeaning}`);
        }
        lines.push(info.currentBrightnessNote ? `- **庙陷体感**：${info.currentBrightnessNote}` : `- **庙旺**：${info.brightness.strong} ｜ **平陷**：${info.brightness.weak}`);
        if (info.currentMutagenNote) lines.push(`- **四化反应**：${info.currentMutagenNote}`);
        lines.push(`- **逢四煞**：${info.sihuaAndSha.fourSha}`);
        lines.push(`- **逢空劫**：${info.sihuaAndSha.kongJie}`);
      } else if (info.type === "auxiliary") {
        lines.push(`## ${info.star}（${info.yinYangWuXing} · ${info.role}）`);
        lines.push(`- **阻断空宫借星**：${info.blocksEmptyBorrow ? "是" : "否"}`);
        lines.push(`- **核心作用**：${info.essence}`);
        for (const pt of info.practicalPoints) lines.push(`  - ${pt}`);
      } else if (info.type === "sihua") {
        lines.push(`## ${info.mutagen}`);
        lines.push(`- **总纲心法**：${info.corePrinciple}`);
        lines.push(`- **本质**：${info.detail.essence}`);
        lines.push(`- **本命**：${info.detail.natalRule}`);
        lines.push(`- **运限**：${info.detail.horoscopeRule}`);
      }
      if (stemInfo) {
        lines.push(`### ${stemInfo.stem}天干四化速查（${stemInfo.wuXing}）`);
        lines.push(`- 四化：禄=${stemInfo.mutagens["禄"]} / 权=${stemInfo.mutagens["权"]} / 科=${stemInfo.mutagens["科"]} / 忌=${stemInfo.mutagens["忌"]}`);
        lines.push(`- 心法：${stemInfo.summary}`);
      }
      return {
        summaryMarkdown: lines.join("\n"),
        starInfo: info,
        stemInfo
      };
    }

    case "ziwei_convert_taiji": {
      const chart = ZiweiCore.calculateChart(buildChartInputFromArgs(args));
      const taiji = ZiweiCore.convertTaiji(chart, args.taijiPalace);
      const lines = [
        `## 立太极视角：以【${taiji.anchorPalace}（${taiji.anchorGanZhi}）】作新命宫`,
        `> ${taiji.principle}`,
        ""
      ];
      for (const row of taiji.mapping) {
        lines.push(`- **${row.taijiPalace}**（${row.relationFormula} · ${row.ganZhi}）：${row.majorStars.join("、") || (row.borrowBlocked ? "空宫(借星阻断)" : "空宫")} — ${row.meaningHint}`);
      }
      return {
        summaryMarkdown: lines.join("\n"),
        taiji
      };
    }

    default:
      throw new Error(`未知工具: ${name}`);
  }
}

let responseFraming = "ndjson";

function writeMessage(payload) {
  const json = JSON.stringify(payload);
  if (responseFraming === "content-length") {
    const byteLen = Buffer.byteLength(json, "utf8");
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function sendResult(id, result) {
  writeMessage({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message, data) {
  const errObj = { code, message };
  if (data !== undefined) errObj.data = data;
  writeMessage({ jsonrpc: "2.0", id, error: errObj });
}

function handleJsonRpcMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    if (msg && msg.id !== undefined) sendError(msg.id, -32600, "Invalid Request");
    return;
  }
  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;
  if (method === "notifications/initialized" || method === "notifications/cancelled") return;

  if (method === "initialize") {
    const clientVer = params && params.protocolVersion ? String(params.protocolVersion) : "2024-11-05";
    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(clientVer) ? clientVer : "2024-11-05";
    sendResult(id, {
      protocolVersion: negotiated,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO
    });
    return;
  }
  if (method === "ping") {
    if (!isNotification) sendResult(id, {});
    return;
  }
  if (method === "tools/list") {
    sendResult(id, { tools: TOOLS });
    return;
  }
  if (method === "resources/list") {
    sendResult(id, { resources: [] });
    return;
  }
  if (method === "prompts/list") {
    sendResult(id, { prompts: [] });
    return;
  }
  if (method === "tools/call") {
    const toolName = params && params.name;
    const toolArgs = (params && params.arguments) || {};
    if (!toolName || typeof toolName !== "string") {
      sendError(id, -32602, "Missing tool name");
      return;
    }
    try {
      const output = executeTool(toolName, toolArgs);
      sendResult(id, {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
        isError: false
      });
    } catch (err) {
      sendResult(id, {
        content: [{ type: "text", text: `执行失败: ${err && err.message ? err.message : String(err)}` }],
        isError: true
      });
    }
    return;
  }
  if (!isNotification) {
    sendError(id, -32601, `Method not found: ${method}`);
  }
}

let rawBuffer = Buffer.alloc(0);

function drainBuffer() {
  while (rawBuffer.length > 0) {
    let leadingTrim = 0;
    while (leadingTrim < rawBuffer.length && (rawBuffer[leadingTrim] === 0x0d || rawBuffer[leadingTrim] === 0x0a || rawBuffer[leadingTrim] === 0x20 || rawBuffer[leadingTrim] === 0x09)) {
      leadingTrim++;
    }
    if (leadingTrim > 0) {
      rawBuffer = rawBuffer.subarray(leadingTrim);
      if (rawBuffer.length === 0) break;
    }
    const headPreview = rawBuffer.subarray(0, Math.min(rawBuffer.length, 32)).toString("ascii");
    if (/^content-length:/i.test(headPreview)) {
      const sepCrlf = rawBuffer.indexOf("\r\n\r\n");
      const sepLf = rawBuffer.indexOf("\n\n");
      let sepIdx = -1;
      let sepLen = 0;
      if (sepCrlf !== -1 && (sepLf === -1 || sepCrlf < sepLf)) {
        sepIdx = sepCrlf;
        sepLen = 4;
      } else if (sepLf !== -1) {
        sepIdx = sepLf;
        sepLen = 2;
      }
      if (sepIdx === -1) break;
      const headerText = rawBuffer.subarray(0, sepIdx).toString("ascii");
      const m = headerText.match(/content-length:\s*(\d+)/i);
      if (!m) {
        rawBuffer = rawBuffer.subarray(sepIdx + sepLen);
        continue;
      }
      const contentLen = parseInt(m[1], 10);
      const bodyStart = sepIdx + sepLen;
      if (rawBuffer.length < bodyStart + contentLen) break;
      responseFraming = "content-length";
      const bodyStr = rawBuffer.subarray(bodyStart, bodyStart + contentLen).toString("utf8");
      rawBuffer = rawBuffer.subarray(bodyStart + contentLen);
      try {
        handleJsonRpcMessage(JSON.parse(bodyStr));
      } catch (err) {
        sendError(null, -32700, `Parse error: ${err.message}`);
      }
      continue;
    }
    const nlIdx = rawBuffer.indexOf(0x0a);
    if (nlIdx === -1) break;
    const lineStr = rawBuffer.subarray(0, nlIdx).toString("utf8").trim();
    rawBuffer = rawBuffer.subarray(nlIdx + 1);
    if (!lineStr) continue;
    responseFraming = "ndjson";
    try {
      handleJsonRpcMessage(JSON.parse(lineStr));
    } catch (err) {
      sendError(null, -32700, `Parse error: ${err.message}`);
    }
  }
}

process.stdin.on("data", (chunk) => {
  const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
  rawBuffer = Buffer.concat([rawBuffer, buf]);
  drainBuffer();
});

process.stdin.on("end", () => {
  const rest = rawBuffer.toString("utf8").trim();
  if (rest && rest.startsWith("{")) {
    try {
      handleJsonRpcMessage(JSON.parse(rest));
    } catch (_) {}
  }
});

process.stdin.resume();
