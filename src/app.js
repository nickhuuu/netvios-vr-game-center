"use strict";

(() => {
  const STORAGE_TOKEN_KEY = "game_forum_session_token";
  const STORAGE_RECENT_KEY = "netvios_hub_recent_v1";
  const STORAGE_PREFS_KEY = "netvios_hub_pref_games_v1";
  const STORAGE_DRAFT_PREFIX = "netvios_hub_post_draft_";
  const PAGE_SIZE = 10;

  const ERROR_MESSAGES = {
    AUTH_REQUIRED: "请先登录后再执行此操作。",
    INVALID_TOKEN: "登录状态已失效，请重新登录。",
    INVALID_USERNAME: "用户名需为 3–20 位英文字母、数字或下划线。",
    USERNAME_TAKEN: "该用户名已被注册，请换一个试试。",
    INVALID_PASSWORD: "密码长度需为 8–64 个字符。",
    INVALID_NICKNAME: "昵称需为 1–30 个字符。",
    INVALID_CREDENTIALS: "用户名或密码不正确。",
    OLD_PASSWORD_MISMATCH: "当前密码不正确。",
    INVALID_BOARD: "所选版块不存在。",
    INVALID_GAME: "所选游戏不存在。",
    INVALID_STATUS: "无效的招募状态。",
    INVALID_TITLE: "标题需为 1–80 个字符。",
    INVALID_CONTENT: "内容长度不符合要求或为空白。",
    INVALID_PARENT: "回复的目标评论不存在或不属于当前帖子。",
    FORBIDDEN: "你没有权限执行此操作。",
    NOT_FOUND: "目标内容不存在或已被删除。",
    ALREADY_FOLLOWING: "你已经关注了这条帖子。",
    NOT_FOLLOWING: "当前未关注这条帖子。",
    ALREADY_BOOKMARKED: "你已经收藏了这条帖子。",
    NOT_BOOKMARKED: "当前未收藏这条帖子。",
    SELF_MESSAGE: "不能给自己发送私聊消息。",
    INVALID_SQUAD: "结构化招募配置无效，请检查人数规模、起止时间与角色名额。",
    SQUAD_NOT_STRUCTURED: "该招募帖未启用结构化队伍槽位，请直接私聊或跟帖联系队长。",
    CANNOT_APPLY_OWN_SQUAD: "不能申请加入自己发起的队伍。",
    ALREADY_MEMBER: "你已经是该队伍的成员。",
    ALREADY_APPLIED: "你已提交过待审批申请，请等待队长处理。",
    SQUAD_FULL: "该队伍当前已满员，暂时无法加入。",
    SQUAD_CLOSED: "该队伍招募已结束，无法提交申请。",
    INVALID_STATE: "当前申请状态不允许执行此操作。",
    NOT_MEMBER: "目标用户不在当前队伍中。",
    INVALID_PROFILE: "玩家组队画像格式无效，请检查时段和角色设置。",
    INVALID_COMMENT: "目标评论不存在或不属于当前帖子。",
    NOT_ACCEPTED: "该帖子当前尚未采纳最佳答案。",
    ALREADY_LIKED: "你已经赞过这条回复了。",
    NOT_LIKED: "你尚未赞过这条回复。",
    INVALID_FOLDER_NAME: "收藏夹名称需为 1–24 个字符。",
    FOLDER_NAME_TAKEN: "已存在同名的收藏夹。",
    INVALID_FOLDER: "所选收藏夹不存在。",
    INVALID_NOTE: "个人笔记最多 500 个字符。",
    INVALID_TAG: "单个标签最多 20 字，每条收藏最多 10 个标签。",
    INVALID_VR_DEVICE: "设备档案信息格式无效，请检查字段长度或选项。",
    INVALID_VR_REPORT: "体验报告内容无效，请检查头显型号、标签或正文长度。",
    INVALID_POST: "关联帖子不存在或不属于当前选择的游戏。",
    DUPLICATE_VR_REPORT: "你已经提交过相同设备与内容的体验报告。",
    INVALID_SCHEDULE_TIME: "活动开始或结束时间无效（结束须晚于开始且不超过 12 小时）。",
    EVENT_CANCELLED: "该活动已取消，无法执行此操作。",
    ALREADY_CANCELLED: "该活动已经处于取消状态。",
    SQUAD_NOT_FULL: "该队伍目前仍有空位，请直接前往原招募帖申请加入。",
    ALREADY_WAITLISTED: "你已经在该活动的候补名单中。",
    NOT_WAITLISTED: "你当前不在该活动的候补名单中。",
    INVALID_REPORT: "举报对象或原因格式无效，请检查输入。",
    CANNOT_REPORT_OWN: "不能举报自己发布的内容。",
    DUPLICATE_REPORT: "你已经举报过该内容，请勿重复提交。",
    INVALID_SAFETY_PREF: "安全与剧透偏好参数无效。",
    CANNOT_BLOCK_SELF: "不能屏蔽自己的账号。",
    ALREADY_BLOCKED: "该玩家已在你的屏蔽列表中。",
    NOT_BLOCKED: "该玩家不在你的屏蔽列表中。",
    ALREADY_HIDDEN: "该帖子已在你的隐藏列表中。",
    NOT_HIDDEN: "该帖子不在你的隐藏列表中。",
    INVALID_SCOPE: "请至少选择一项要清理的新增私有数据。",
    ALREADY_SUBSCRIBED: "你已经订阅了这款游戏。",
    NOT_SUBSCRIBED: "你当前尚未订阅这款游戏。",
    BODY_TOO_LARGE: "提交的内容过大。",
    INVALID_JSON: "请求数据格式异常。",
    SERVER_ERROR: "服务暂时不可用，请稍后重试。"
  };

  const BOARD_INTENT_RULES = [
    {
      boardName: "组队招募",
      keywords: [
        "开黑", "招募", "找队友", "缺一位", "缺一", "缺人", "缺个", "缺俩",
        "组队", "车队", "五黑", "双排", "三排", "四排", "拉人", "约局",
        "来队友", "蹲队友", "固定队", "联机搭子",
        "发车", "缺辅助", "缺奶妈", "缺输出", "缺坦克", "缺打野"
      ]
    },
    {
      boardName: "问题求助",
      keywords: [
        "求助", "求解", "卡关", "卡住了", "卡住", "怎么办", "请问", "帮帮忙",
        "求问", "报错", "打不过", "进不去", "闪退", "黑屏", "崩溃", "怎么过", "求教"
      ]
    },
    {
      boardName: "攻略交流",
      keywords: [
        "攻略", "心得", "配装", "教程", "技巧", "指南", "打法", "通关路线",
        "思路分享", "加点", "阵容推荐", "出装", "速通", "保姆级"
      ]
    }
  ];

  const NEGATION_RE =
    /(?:不想|不是|并非|不用|无需|不需要|不要|不打算|没有|不再|算不上|还没|别|非|不)(?:来|去|再|太|很|什么|找我|找人|求|想|要|打算|会|用|需要|再找|再打)?$/;
  const CLAUSE_SPLIT_RE = /[，,。.！!？?；;、\n\r]/;

  function suggestPostPlacement(rawTitle, games, boards) {
    const title = String(rawTitle || "").trim();
    if (!title) {
      return { gameId: null, boardId: null, gameName: null, boardName: null, reasons: [] };
    }

    const matchedGames = (games || []).filter((g) => g && g.name && title.includes(g.name));
    let gameId = null;
    let gameName = null;
    const reasons = [];

    if (matchedGames.length === 1) {
      gameId = matchedGames[0].id;
      gameName = matchedGames[0].name;
      reasons.push(`游戏名「${gameName}」`);
    }

    const boardByName = new Map((boards || []).map((b) => [b.name, b]));
    const clauses = title.split(CLAUSE_SPLIT_RE).filter(Boolean);
    const matchedBoards = [];

    for (const rule of BOARD_INTENT_RULES) {
      const board = boardByName.get(rule.boardName);
      if (!board) continue;
      let hitKeyword = null;
      for (const clause of clauses) {
        for (const kw of rule.keywords) {
          let idx = clause.indexOf(kw);
          while (idx !== -1) {
            const prefix = clause.slice(Math.max(0, idx - 7), idx);
            if (!NEGATION_RE.test(prefix)) {
              hitKeyword = kw;
              break;
            }
            idx = clause.indexOf(kw, idx + kw.length);
          }
          if (hitKeyword) break;
        }
        if (hitKeyword) break;
      }
      if (hitKeyword) {
        matchedBoards.push({ board, keyword: hitKeyword });
      }
    }

    let boardId = null;
    let boardName = null;
    if (matchedBoards.length === 1) {
      boardId = matchedBoards[0].board.id;
      boardName = matchedBoards[0].board.name;
      reasons.push(`意图词「${matchedBoards[0].keyword}」`);
    }

    return { gameId, boardId, gameName, boardName, reasons };
  }

  window.__forumHelpers = { suggestPostPlacement };

  /* ---------- Xiaohe Local Multi-Turn Dialogue & Slot-Filling Engine ---------- */
  const GAME_SHORTHAND_ALIASES = {
    101: ["星轨"],
    102: ["农场"],
    103: ["峡谷"],
    104: ["迷雾"],
    105: ["深海"],
    106: ["疾风"],
    107: ["棋局"],
    108: ["旅店"]
  };

  function matchGamesInText(rawText, games) {
    const text = String(rawText || "").replace(/\s/g, "");
    if (!text) return [];
    const found = [];
    const seen = new Set();
    for (const g of games || []) {
      if (g && g.name && text.includes(g.name)) {
        found.push(g);
        seen.add(g.id);
      }
    }
    for (const g of games || []) {
      if (!g || seen.has(g.id)) continue;
      const aliases = GAME_SHORTHAND_ALIASES[g.id] || [];
      if (aliases.some((alias) => text.includes(alias))) {
        found.push(g);
        seen.add(g.id);
      }
    }
    return found;
  }

  function trimHalfWidth(str) {
    return String(str || "").replace(/^ +| +$/g, "");
  }

  const VALID_RECRUIT_STATUSES = new Set(["open", "full", "closed"]);

  function normalizeForumQuery(input = {}) {
    const boardId =
      input && input.boardId !== undefined && input.boardId !== null && input.boardId !== ""
        ? String(input.boardId)
        : "";
    const gameId =
      input && input.gameId !== undefined && input.gameId !== null && input.gameId !== ""
        ? String(input.gameId)
        : "";
    const rawRecruit = (input && input.recruitStatus) || "";
    const recruitStatus = boardId === "4" && VALID_RECRUIT_STATUSES.has(rawRecruit) ? rawRecruit : "";
    const rawQ =
      input && input.q !== undefined
        ? input.q
        : input && input.keyword !== undefined
          ? input.keyword
          : "";
    const q = trimHalfWidth(rawQ);
    const sort = input && input.sort === "hot" ? "hot" : "latest";
    const pageNum = Number.parseInt(String((input && input.page) || "1"), 10);
    const page = Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1;
    return { gameId, boardId, recruitStatus, q, sort, page };
  }

  const SQUAD_CLOCK_SRC =
    "(?:\\d{1,2}(?:[:：]\\d{2}|[点时](?:半|\\d{1,2}分?)?)|[一二三四五六七八九十两]{1,2}[点时](?:半|[一二三四五六七八九十]{1,2}分?)?)";
  const SQUAD_DAY_SRC = "(?:今[晚天夜]|明[天晚夜]|大?后天|本?周[一二三四五六日天末])";
  const SQUAD_DAY_PERIOD_SRC = "(?:早上|上午|中午|下午|傍晚|晚上|夜里|凌晨|[晚夜])";
  const SQUAD_STANDALONE_PERIOD_SRC = "(?:随时|现在|早上|上午|中午|下午|傍晚|晚上|夜里|凌晨)";
  const SQUAD_TIME_RE = new RegExp(
    `(?:${SQUAD_DAY_SRC}(?:\\s*${SQUAD_DAY_PERIOD_SRC})?(?:\\s*${SQUAD_CLOCK_SRC})?|${SQUAD_STANDALONE_PERIOD_SRC}(?:\\s*${SQUAD_CLOCK_SRC})?|${SQUAD_CLOCK_SRC})`
  );
  const SQUAD_SLOTS_RE =
    /(?:(?:四排|三排|五黑|双排)\s*缺\s*[一二三四五两俩1-9]\s*[位个人名]?|缺\s*[一二三四五两俩1-9]\s*[位个人名]?|缺个|来\s*[1-9一二三四两俩]\s*[位个人名]?|招募\s*[1-9一二三四两俩]\s*[人位个名]?|招\s*[1-9一二三四两俩]\s*[人位个名]?)/;
  const SQUAD_PARTY_RE = /(?:五黑|四排|三排|双排)/;
  const SQUAD_MODE_RE = /(?:排位赛?|天梯|匹配赛?|大乱斗|娱乐赛?|休闲|速刷|剧情|开荒|冲分|五黑|四排|三排|双排)/g;
  const SQUAD_ROLE_RE =
    /(?:位置不限|不限位置|随便位置|任意位置|辅助|输出|坦克|治疗|奶妈|打野|中单|上单|射手|车手|指挥|前排|后排|对抗路|发育路|游走)/;
  const SQUAD_NOTE_TAGS_RE =
    /(?:新手友好|萌新友好|带萌新|可语音|有麦|开麦|闭麦|语音|心态好|不压力|佛系|不喷人|稳定在线|效率队)/g;
  const SQUAD_PLACEHOLDER_RE = /^(?:待定|待确认|帖内协商|无|暂无)$/;
  const SQUAD_MODIFY_CLAUSE_RE = /(?:改成|换成|改为|改到|改一下|换一下|改玩|换玩|游戏换成)/;

  function uniqueStrings(list) {
    const out = [];
    const seen = new Set();
    for (const item of list || []) {
      const clean = trimHalfWidth(item);
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
    }
    return out;
  }

  function formatSquadNotes(notes) {
    return uniqueStrings(notes).join("，");
  }

  function extractPublishableSquadNotes(rawText, games, extracted) {
    const text = String(rawText || "").trim();
    if (!text) return [];
    const collected = [];
    const tagMatches = text.match(SQUAD_NOTE_TAGS_RE) || [];
    for (const tag of tagMatches) collected.push(tag);

    const clauses = text.split(/[，,。.！!？?；;\n\r]+/).map((s) => s.trim()).filter(Boolean);
    for (const clause of clauses) {
      if (SQUAD_MODIFY_CLAUSE_RE.test(clause)) continue;
      // Skip clauses that carry time/slots/role/game/mode so old slot values never leak into notes
      const hasSlotSignal =
        SQUAD_TIME_RE.test(clause) ||
        SQUAD_SLOTS_RE.test(clause) ||
        SQUAD_ROLE_RE.test(clause) ||
        SQUAD_PARTY_RE.test(clause) ||
        matchGamesInText(clause, games).length > 0;
      if (hasSlotSignal) continue;
      if (SQUAD_PLACEHOLDER_RE.test(clause)) continue;

      let stripped = clause
        .replace(SQUAD_NOTE_TAGS_RE, "")
        .replace(SQUAD_MODE_RE, "")
        .replace(/(?:写组队帖|发起组队|想开黑|要开黑|开黑|组队|招募|找队友|帮我发|我要发|来个|开个|位置|时间|人数|缺几人|不限|随便|都可以|都行|任意|没要求|无要求)/g, "")
        .replace(/^[的了啊吧吗呢和与及、\s]+|[的了啊吧吗呢和与及、\s]+$/g, "")
        .trim();

      if (stripped.length >= 2 && stripped.length <= 40) {
        collected.push(stripped);
      }
    }
    return uniqueStrings(collected);
  }

  function extractSquadSlots(rawText, games, askedSlot = null) {
    const text = String(rawText || "").trim();
    const matchedGames = matchGamesInText(text, games);
    const game = matchedGames.length === 1 ? matchedGames[0] : null;

    const timeMatch = text.match(SQUAD_TIME_RE);
    let slotMatch = text.match(SQUAD_SLOTS_RE);
    if (!slotMatch && askedSlot === "slots") {
      const bareSlot = text.match(/^([1-9一二三四五两俩])\s*[位个人名]?$/);
      if (bareSlot) slotMatch = [`缺${bareSlot[1]}位`];
    }

    const slots = slotMatch ? slotMatch[0].replace(/\s+/g, "").trim() : "";
    const partyMatch = text.match(SQUAD_PARTY_RE);
    const ambiguousSlotsParty = !slots && partyMatch ? partyMatch[0] : "";

    const rawModes = text.match(SQUAD_MODE_RE) || [];
    const modes = uniqueStrings(
      rawModes.filter((m) => !(slots && slots.includes(m)))
    );
    const mode = modes.join(" / ");

    let roleMatch = text.match(SQUAD_ROLE_RE);
    if (
      !roleMatch &&
      askedSlot === "role" &&
      /^(?:不限|随便|都可以|都行|任意|没要求|无要求)$/.test(text.replace(/[。.！!？?\s]/g, ""))
    ) {
      roleMatch = ["不限位置"];
    }
    let normalizedRole = roleMatch ? roleMatch[0].trim() : "";
    if (/^(?:位置不限|不限位置|随便位置|任意位置)$/.test(normalizedRole)) {
      normalizedRole = "不限位置";
    }

    const notes = extractPublishableSquadNotes(text, games, {
      game,
      time: timeMatch ? timeMatch[0].trim() : "",
      slots,
      mode,
      role: normalizedRole
    });

    return {
      matchedGames,
      game,
      time: timeMatch ? timeMatch[0].trim() : "",
      slots,
      mode,
      role: normalizedRole,
      notes,
      ambiguousSlotsParty,
      hasAny: Boolean(game || timeMatch || slots || mode || normalizedRole || notes.length)
    };
  }

  function parseSquadSummary(title, content) {
    const body = String(content || "");
    const readLabeled = (re) => {
      const m = body.match(re);
      if (!m) return "";
      const val = trimHalfWidth(m[1]).trim();
      return val && !SQUAD_PLACEHOLDER_RE.test(val) ? val : "";
    };
    const labeledTime = readLabeled(/【集合时间】([^\n\r]+)/);
    const labeledSlots = readLabeled(/【缺口人数】([^\n\r]+)/);
    const labeledMode = readLabeled(/【玩法模式】([^\n\r]+)/);
    const labeledRole = readLabeled(/【位置\s*\/\s*(?:要求|玩法)】([^\n\r]+)/);

    const parsed = extractSquadSlots(`${title || ""}\n${body}`, [], null);
    const time = labeledTime || parsed.time;
    const slots = labeledSlots || parsed.slots;
    const mode = labeledMode || parsed.mode;
    let role = labeledRole || parsed.role;
    if (/^(?:位置不限|不限位置|随便位置|任意位置)$/.test(role)) role = "不限位置";

    return {
      time,
      slots,
      mode,
      role,
      notes: parsed.notes,
      hasAny: Boolean(time || slots || mode || role)
    };
  }

  function createAssistantMemory() {
    return {
      game: null,
      boardId: null,
      sort: "latest",
      recruitStatus: "",
      q: "",
      squadDraft: null,
      pendingClarify: null,
      lastIntent: null
    };
  }

  function cloneAssistantMemory(mem) {
    const base = mem || createAssistantMemory();
    return {
      game: base.game ? { ...base.game } : null,
      boardId: base.boardId ?? null,
      sort: base.sort || "latest",
      recruitStatus: base.recruitStatus || "",
      q: base.q || "",
      squadDraft: base.squadDraft
        ? {
            ...base.squadDraft,
            notes: Array.isArray(base.squadDraft.notes) ? [...base.squadDraft.notes] : [],
            rawUtterances: Array.isArray(base.squadDraft.rawUtterances) ? [...base.squadDraft.rawUtterances] : []
          }
        : null,
      pendingClarify: base.pendingClarify
        ? { ...base.pendingClarify, candidates: (base.pendingClarify.candidates || []).map((g) => ({ ...g })) }
        : null,
      lastIntent: base.lastIntent || null
    };
  }

  function parseAssistantClauses(rawText) {
    const normalized = String(rawText || "").replace(/\s+/g, "");
    const parts = normalized
      .split(/[，,。.！!？?；;、\n\r]|(?=(?:但是|不过|而是|只想|只看|改看|改为看|换成看|还是看|还是想))/)
      .filter(Boolean);

    const intentPatterns = [
      { id: "squad", boardId: 4, re: /(?:组队|开黑|队友|招募|双排|三排|四排|五黑|车队|拉人|约局|缺[一二三四五两俩1-9]|缺个)/ },
      { id: "guide", boardId: 2, re: /(?:攻略|心得|配装|教程|技巧|指南|打法|路线|出装|加点|阵容|速通)/ },
      { id: "help", boardId: 3, re: /(?:求助|卡关|卡住|怎么办|报错|闪退|黑屏|崩溃|打不过|进不去|求问|求教)/ }
    ];

    const positive = new Set();
    const negated = new Set();

    for (const clause of parts) {
      for (const item of intentPatterns) {
        const m = item.re.exec(clause);
        if (!m) continue;
        const prefix = clause.slice(Math.max(0, m.index - 8), m.index);
        if (NEGATION_RE.test(prefix)) {
          negated.add(item.id);
        } else {
          positive.add(item.id);
        }
      }
    }
    return { positive, negated, clauses: parts };
  }

  function getMissingSquadSlots(draft) {
    const missing = [];
    if (!draft.gameId) missing.push("game");
    if (!draft.time) missing.push("time");
    if (!draft.slots) missing.push("slots");
    if (!draft.role) missing.push("role");
    return missing;
  }

  function buildSquadDraftTitle(draft) {
    const parts = [];
    if (draft.gameName) parts.push(draft.gameName);
    if (draft.time) parts.push(draft.time);
    if (draft.mode) parts.push(draft.mode.replace(/\s*\/\s*/g, ""));
    parts.push("开黑");
    if (draft.slots) parts.push(draft.slots);
    if (draft.role && draft.role !== "不限位置") parts.push(draft.role);
    return parts.join("").slice(0, 80);
  }

  function buildSquadPostDraft(draft, options = {}) {
    const safe = draft || {};
    const title =
      safe.title ||
      buildSquadDraftTitle(safe) ||
      (options.fallbackTitle ? trimHalfWidth(options.fallbackTitle).slice(0, 80) : "");
    const lines = [
      `【集合时间】${safe.time || "待定"}`,
      `【缺口人数】${safe.slots || "待确认"}`
    ];
    if (safe.mode) {
      lines.push(`【玩法模式】${safe.mode}`);
    }
    lines.push(`【位置 / 要求】${safe.role || "待确认"}`);
    const publicNote = formatSquadNotes(safe.notes);
    lines.push(`【补充说明】${publicNote || "欢迎评论或直接私聊我约局！"}`);
    return {
      gameId: safe.gameId ? String(safe.gameId) : "",
      boardId: safe.boardId ? String(safe.boardId) : "4",
      title,
      content: lines.join("\n")
    };
  }

  function makeSearchFilter({ gameId = "", gameName = "", boardId = "", sort = "latest", recruitStatus = "", q = "" } = {}) {
    const norm = normalizeForumQuery({ gameId, boardId, sort, recruitStatus, q });
    return {
      gameId: norm.gameId,
      gameName: gameName || "",
      boardId: norm.boardId ? Number(norm.boardId) : "",
      sort: norm.sort,
      recruitStatus: norm.recruitStatus,
      q: norm.q,
      keyword: norm.q
    };
  }

  function analyzeAssistantTurn(rawQuestion, prevMemory, ctx = {}) {
    const games = ctx.games || [];
    const memory = cloneAssistantMemory(prevMemory);
    const question = String(rawQuestion || "").trim();
    const q = question.replace(/\s/g, "");
    const inPost = ctx.currentPost || null;
    const viewGame = ctx.currentViewGame || null;

    if (!q) {
      return { kind: "noop", memory };
    }

    // 1. Explicit cancel / reset of pending flow
    if (/^(?:取消|算了|不发了|不写了|取消草稿|取消组队|不用了|重来|清空上下文)$/.test(q)) {
      const hadFlow = Boolean(memory.squadDraft || memory.pendingClarify);
      memory.squadDraft = null;
      memory.pendingClarify = null;
      return {
        kind: "cancelled",
        hadFlow,
        memory
      };
    }

    // 1b. Explicit filter reset
    if (/^(?:清除筛选|清空筛选|重置筛选|取消筛选|看全部帖子|看全部讨论|全部帖子)$/.test(q)) {
      memory.game = null;
      memory.boardId = null;
      memory.recruitStatus = "";
      memory.q = "";
      memory.sort = "latest";
      memory.lastIntent = "search";
      return {
        kind: "search",
        filter: makeSearchFilter({ sort: "latest" }),
        memory
      };
    }

    const { positive, negated } = parseAssistantClauses(question);
    const matchedGames = matchGamesInText(q, games);
    const isFollowUp = /^(?:那|它|这款|这个|还有|换成|改看|换个|只看|再看)|呢[?？]?$/.test(q);
    const isModifyPhrase = /(?:改成|换成|改为|改到|改一下|换一下|改成缺|换成缺|改玩|换玩)/.test(q);
    const isCancelSquad = negated.has("squad") && !positive.has("squad");
    const isExplicitAmbiguousGame =
      !(memory.squadDraft && memory.squadDraft.askedSlot === "role" && /^(?:都行|都可以|随便|不限)$/.test(q)) &&
      /(?:两个|两款|这两款|这两个|哪[个款])(?:游戏)?都(?:行|可以)|游戏都行|玩哪个都行|哪个游戏都行/.test(q);

    // 2. Resolve pending game clarification
    if (memory.pendingClarify && memory.pendingClarify.type === "game_choice") {
      let pickedGame = null;
      if (matchedGames.length === 1) {
        pickedGame = matchedGames[0];
      } else {
        const ord = q.match(/^(?:选|看|要|玩)?(?:第)?([1-4一二三四])[个款]?$/);
        if (ord) {
          const mapIdx = { "1": 0, "一": 0, "2": 1, "二": 1, "3": 2, "三": 2, "4": 3, "四": 3 };
          pickedGame = memory.pendingClarify.candidates[mapIdx[ord[1]]] || null;
        }
      }
      if (pickedGame) {
        const clarify = memory.pendingClarify;
        memory.pendingClarify = null;
        memory.game = pickedGame;
        if (clarify.targetIntent === "squad_draft") {
          const extractedOrig = extractSquadSlots(clarify.originalQuery || "", games, null);
          const baseDraft = memory.squadDraft || {
            gameId: "",
            gameName: "",
            time: extractedOrig.time || "",
            slots: extractedOrig.slots || "",
            mode: extractedOrig.mode || "",
            role: extractedOrig.role || "",
            notes: extractedOrig.notes || [],
            rawUtterances: clarify.originalQuery ? [clarify.originalQuery] : [],
            title: "",
            askedSlot: null
          };
          baseDraft.gameId = String(pickedGame.id);
          baseDraft.gameName = pickedGame.name;
          baseDraft.title = buildSquadDraftTitle(baseDraft);
          const missing = getMissingSquadSlots(baseDraft);
          baseDraft.askedSlot = missing[0] || null;
          memory.squadDraft = baseDraft;
          memory.lastIntent = "squad_draft";
          return {
            kind: "squad_draft",
            draft: { ...baseDraft, notes: [...(baseDraft.notes || [])] },
            updatedFields: ["game"],
            missingSlots: missing,
            nextMissingSlot: missing[0] || null,
            memory
          };
        }
        const boardId = clarify.boardId || "";
        const sort = clarify.sort || (boardId === 2 ? "hot" : "latest");
        const recruitStatus = boardId === 4 ? (clarify.recruitStatus || "") : "";
        const searchQ = clarify.q || clarify.keyword || "";
        memory.boardId = boardId || null;
        memory.sort = sort;
        memory.recruitStatus = recruitStatus;
        memory.q = searchQ;
        memory.lastIntent = "search";
        return {
          kind: "search",
          filter: makeSearchFilter({
            gameId: String(pickedGame.id),
            gameName: pickedGame.name,
            boardId,
            sort,
            recruitStatus,
            q: searchQ
          }),
          memory
        };
      }
      // If user moved on to a clearly different command, drop clarification
      if (/未读|通知|私聊|私信|收藏|关注|玩什么|抽卡/.test(q) || isCancelSquad) {
        memory.pendingClarify = null;
      }
    }

    // 3. Help / FAQ / Relation / Post-scoped Actions
    if (/收藏.*关注|关注.*收藏|怎么关注|怎么收藏/.test(q)) {
      return { kind: "faq_relation", memory };
    }
    if (/(?:收藏|关注)/.test(q) && !/^(?:搜|搜索|查找)/.test(q)) {
      const follow = q.includes("关注");
      const remove = /取消|移除/.test(q);
      const goMyList = /我的|列表|看看我的/.test(q);
      if (inPost && !goMyList) {
        return { kind: "confirm_relation", follow, remove, post: inPost, memory };
      }
      return { kind: "guide_relation", follow, memory };
    }
    if (inPost && Number(inPost.boardId) === 4 && /(?:标记已?满员|满员了|已满员|结束招募|关闭招募|重新开放招募|重开招募)/.test(q)) {
      const nextStatus = /满员/.test(q) ? "full" : /结束|关闭/.test(q) ? "closed" : "open";
      return { kind: "confirm_recruit_status", nextStatus, post: inPost, memory };
    }
    if (/未读/.test(q)) {
      return { kind: "unread", memory };
    }
    if (/通知/.test(q) && !positive.size && !matchedGames.length) {
      return { kind: "faq_notifications", memory };
    }
    if (/私聊|私信|聊天/.test(q) && !positive.has("squad") && !matchedGames.length) {
      return { kind: "faq_chats", memory };
    }
    if (/玩什么|随机|抽卡|选游戏|挑一款/.test(q)) {
      return { kind: "picker", memory };
    }
    if (/怎么发帖|如何发帖|我要发帖|^发帖$/.test(q)) {
      return { kind: "guide_post", game: memory.game || viewGame, memory };
    }

    // 4. Multi-game ambiguity check (NEVER guess when 2+ games or "两个游戏都行")
    const wantsSquadDraftRaw =
      !isCancelSquad &&
      (/(?:写|发起|生成|发布|帮我发|我要发|开个|来个).*(?:组队|招募|开黑)|缺[一二三四五两俩1-9]|缺个|(?:今晚|明晚|明天|后天|大后天|周末|周[一二三四五六日天]|晚上|下午).*(?:开黑|组队|双排|三排|四排|五黑)|^写组队帖$|^发起组队$/.test(q)) &&
      !/吗[？?]?$|找帖|^(?:搜|搜索|查找)|有.*(?:组队|招募|开黑|队友)/.test(q);

    const positiveBoardId = positive.has("guide")
      ? 2
      : positive.has("help")
        ? 3
        : positive.has("squad")
          ? 4
          : null;

    if (matchedGames.length >= 2 || isExplicitAmbiguousGame) {
      const candidates = matchedGames.length >= 2 ? matchedGames : games;
      const targetIntent = memory.squadDraft || wantsSquadDraftRaw ? "squad_draft" : "search";
      const searchBoard = isCancelSquad ? (positiveBoardId || "") : (positiveBoardId || memory.boardId || "");
      memory.pendingClarify = {
        type: "game_choice",
        candidates,
        targetIntent,
        boardId: searchBoard,
        sort: /热门|热帖/.test(q) || searchBoard === 2 ? "hot" : "latest",
        recruitStatus: /仅看招募中|只看招募中|还在招/.test(q) ? "open" : "",
        q: "",
        keyword: "",
        originalQuery: question
      };
      return {
        kind: "clarify_game",
        candidates,
        explicitIndecision: isExplicitAmbiguousGame && matchedGames.length < 2,
        targetIntent,
        memory
      };
    }

    // 5. Negation & contrast handling (e.g. "不组队，只想看攻略" or "峡谷竞技场不想开黑")
    if (isCancelSquad) {
      memory.squadDraft = null;
      const resolvedGame = matchedGames[0] || memory.game || viewGame;
      if (matchedGames[0]) memory.game = matchedGames[0];
      if (positiveBoardId) {
        const sort = positiveBoardId === 2 || /热门|热帖/.test(q) ? "hot" : "latest";
        memory.boardId = positiveBoardId;
        memory.sort = sort;
        memory.recruitStatus = "";
        memory.q = "";
        memory.lastIntent = "search";
        return {
          kind: "search",
          switchedFromNegation: true,
          filter: makeSearchFilter({
            gameId: resolvedGame ? String(resolvedGame.id) : "",
            gameName: resolvedGame ? resolvedGame.name : "",
            boardId: positiveBoardId,
            sort,
            recruitStatus: "",
            q: ""
          }),
          memory
        };
      }
      return {
        kind: "negated_squad",
        game: resolvedGame,
        memory
      };
    }

    // 6. Active squad draft continuation / mid-conversation modification
    const explicitSearchQuery = question.match(/^(?:搜索|搜|查找|找帖)\s*[：:]?\s*(.+)/)?.[1]?.trim() || "";
    const looksLikeSearchQuestion =
      Boolean(explicitSearchQuery) ||
      Boolean(positiveBoardId && positiveBoardId !== 4) ||
      /(?:有.*吗|找帖|看看.*(?:攻略|求助|讨论|热帖)|^(?:热门|最新|热帖|按热门|按最新)|仅看招募中|只看招募中|还在招)/.test(q);

    if (memory.squadDraft && !looksLikeSearchQuestion) {
      const askedSlot = memory.squadDraft.askedSlot;
      const extracted = extractSquadSlots(question, games, askedSlot);
      if (extracted.hasAny || isModifyPhrase || extracted.ambiguousSlotsParty) {
        const draft = {
          ...memory.squadDraft,
          notes: Array.isArray(memory.squadDraft.notes) ? [...memory.squadDraft.notes] : [],
          rawUtterances: [...(memory.squadDraft.rawUtterances || []), question]
        };
        const updatedFields = [];
        if (extracted.game) {
          draft.gameId = String(extracted.game.id);
          draft.gameName = extracted.game.name;
          memory.game = extracted.game;
          updatedFields.push("game");
        }
        if (extracted.time) {
          draft.time = extracted.time;
          updatedFields.push("time");
        }
        if (extracted.slots) {
          draft.slots = extracted.slots;
          updatedFields.push("slots");
        }
        if (extracted.mode) {
          draft.mode = extracted.mode;
          updatedFields.push("mode");
        }
        if (extracted.role) {
          draft.role = extracted.role;
          updatedFields.push("role");
        }
        if (extracted.notes && extracted.notes.length) {
          draft.notes = uniqueStrings([...draft.notes, ...extracted.notes]);
          updatedFields.push("notes");
        }

        const partyClarify = askedSlot === "slots" && !extracted.slots && extracted.ambiguousSlotsParty
          ? extracted.ambiguousSlotsParty
          : "";

        if (updatedFields.length > 0 || partyClarify) {
          draft.title = buildSquadDraftTitle(draft);
          const missing = getMissingSquadSlots(draft);
          draft.askedSlot = missing[0] || null;
          memory.squadDraft = draft;
          memory.lastIntent = "squad_draft";
          return {
            kind: "squad_draft",
            draft: { ...draft, notes: [...draft.notes] },
            updatedFields,
            isModified: isModifyPhrase,
            ambiguousSlotsParty: partyClarify,
            missingSlots: missing,
            nextMissingSlot: missing[0] || null,
            memory
          };
        }
      }
    }

    // 7. Start a new squad draft (actively asks for missing slots, never invents values)
    if (wantsSquadDraftRaw) {
      const extracted = extractSquadSlots(question, games, null);
      const inheritedGame = extracted.game || (isFollowUp ? memory.game : null) || (/^写组队帖$|^发起组队$/.test(q) ? (memory.game || viewGame) : null);
      if (extracted.game) memory.game = extracted.game;
      const draft = {
        gameId: inheritedGame ? String(inheritedGame.id) : "",
        gameName: inheritedGame ? inheritedGame.name : "",
        time: extracted.time || "",
        slots: extracted.slots || "",
        mode: extracted.mode || "",
        role: extracted.role || "",
        notes: extracted.notes || [],
        rawUtterances: [question],
        title: "",
        askedSlot: null
      };
      draft.title = buildSquadDraftTitle(draft);
      const missing = getMissingSquadSlots(draft);
      draft.askedSlot = missing[0] || null;
      memory.squadDraft = draft;
      memory.boardId = 4;
      memory.lastIntent = "squad_draft";
      return {
        kind: "squad_draft",
        draft: { ...draft, notes: [...draft.notes] },
        updatedFields: [
          draft.gameId && "game",
          draft.time && "time",
          draft.slots && "slots",
          draft.mode && "mode",
          draft.role && "role"
        ].filter(Boolean),
        missingSlots: missing,
        nextMissingSlot: missing[0] || null,
        memory
      };
    }

    // 8. Forum search, tag/genre game discovery, and multi-turn follow-ups
    const namedGame = matchedGames[0] || null;
    const wantsOpenOnly = /(?:仅看招募中|只看招募中|还在招|招募中的|没满员|还有空位)/.test(q);
    const wantsClearStatus = /(?:全部状态|不限状态|不限招募状态|看全部状态)/.test(q);
    const wantsHot = /(?:热门|热帖|最热|高赞)/.test(q);
    const wantsLatest = /(?:最新|新帖|最近)/.test(q);

    const searchKeyword = explicitSearchQuery
      ? trimHalfWidth(
          explicitSearchQuery
            .replace(namedGame?.name || "", "")
            .replace(/^(攻略|组队|招募|求助)$/, "")
        )
      : "";

    const isSortOnlyFollowUp =
      (wantsHot || wantsLatest) &&
      !namedGame &&
      !positiveBoardId &&
      !explicitSearchQuery &&
      !wantsOpenOnly &&
      !wantsClearStatus;

    const isStatusOnlyFollowUp =
      (wantsOpenOnly || wantsClearStatus) &&
      !namedGame &&
      !positiveBoardId &&
      !explicitSearchQuery;

    // Preserve active search filters on sort-only or status-only follow-ups; reset on new topic
    let resolvedGame = null;
    let boardId = "";
    let recruitStatus = "";
    let finalQ = "";
    let sort = "latest";

    if (isSortOnlyFollowUp && memory.lastIntent === "search") {
      resolvedGame = memory.game || null;
      boardId = memory.boardId || "";
      recruitStatus = boardId === 4 ? (memory.recruitStatus || "") : "";
      finalQ = memory.q || "";
      sort = wantsHot ? "hot" : "latest";
    } else if (isStatusOnlyFollowUp) {
      resolvedGame = memory.game || viewGame || null;
      boardId = wantsOpenOnly ? 4 : (memory.boardId || 4);
      recruitStatus = boardId === 4 && wantsOpenOnly ? "open" : "";
      finalQ = memory.boardId === 4 ? (memory.q || "") : "";
      sort = wantsHot ? "hot" : wantsLatest ? "latest" : (memory.boardId === 4 && memory.sort ? memory.sort : "latest");
    } else if (explicitSearchQuery) {
      // Explicit search is a fresh topic unless game/board/status were stated in this turn
      resolvedGame = namedGame || null;
      if (namedGame) memory.game = namedGame;
      else memory.game = null;
      boardId = positiveBoardId || (wantsOpenOnly ? 4 : "");
      recruitStatus = boardId === 4 && wantsOpenOnly ? "open" : "";
      finalQ = searchKeyword;
      sort = wantsHot ? "hot" : wantsLatest ? "latest" : boardId === 2 ? "hot" : "latest";
    } else {
      if (namedGame) memory.game = namedGame;
      resolvedGame = namedGame || (isFollowUp ? memory.game : null) || viewGame;
      boardId = positiveBoardId || "";
      if (!boardId && wantsOpenOnly) boardId = 4;
      if (!boardId && isFollowUp && memory.boardId) {
        boardId = memory.boardId;
      }

      const genreMatches = games.filter((g) => [g.genre, ...(g.tags || [])].some((tag) => q.includes(tag)));
      if (!boardId && !searchKeyword && !namedGame && !wantsHot && !wantsLatest && !wantsOpenOnly && genreMatches.length) {
        return { kind: "recommend_games", games: genreMatches, memory };
      }

      if (!boardId && !namedGame && !searchKeyword && !wantsHot && !wantsLatest && !wantsOpenOnly && !/讨论|帖子/.test(q)) {
        return { kind: "fallback", question, memory };
      }

      const isSameSquadBoard = boardId === 4 && memory.boardId === 4 && (!namedGame || namedGame.id === memory.game?.id);
      recruitStatus = boardId === 4 ? (wantsOpenOnly ? "open" : (isFollowUp && isSameSquadBoard ? memory.recruitStatus : "")) : "";
      finalQ = "";
      sort = wantsHot ? "hot" : wantsLatest ? "latest" : boardId === 2 ? "hot" : "latest";
    }

    memory.game = resolvedGame || null;
    memory.boardId = boardId || null;
    memory.sort = sort;
    memory.recruitStatus = recruitStatus;
    memory.q = finalQ;
    memory.lastIntent = "search";

    return {
      kind: "search",
      filter: makeSearchFilter({
        gameId: resolvedGame ? String(resolvedGame.id) : "",
        gameName: resolvedGame ? resolvedGame.name : "",
        boardId,
        sort,
        recruitStatus,
        q: finalQ
      }),
      memory
    };
  }

  window.__assistantHelpers = {
    createAssistantMemory,
    analyzeAssistantTurn,
    extractSquadSlots,
    parseSquadSummary,
    buildSquadDraftTitle,
    buildSquadPostDraft,
    normalizeForumQuery,
    matchGamesInText
  };

  const RECRUIT_STATUS_META = {
    open: { label: "招募中", pillClass: "pill-recruit-open", cardClass: "is-open" },
    full: { label: "已满员", pillClass: "pill-recruit-full", cardClass: "is-full" },
    closed: { label: "已结束", pillClass: "pill-recruit-closed", cardClass: "is-closed" }
  };

  function getRecruitStatus(post) {
    if (!post || Number(post.boardId) !== 4) return null;
    return RECRUIT_STATUS_META[post.recruitStatus] ? post.recruitStatus : "open";
  }

  function createRecruitStatusPill(status) {
    const meta = RECRUIT_STATUS_META[status] || RECRUIT_STATUS_META.open;
    const pill = document.createElement("span");
    pill.className = `pill recruit-status-pill ${meta.pillClass}`;
    const dot = document.createElement("span");
    dot.className = "recruit-status-dot";
    dot.setAttribute("aria-hidden", "true");
    const txt = document.createElement("span");
    txt.textContent = meta.label;
    pill.append(dot, txt);
    return pill;
  }

  /* ---------- Squad & Text Utilities (unified above with __assistantHelpers) ---------- */

  function evaluatePasswordStrength(pwd) {
    const val = String(pwd || "");
    if (!val) {
      return { level: 0, label: "待输入", tip: "可混用字母、数字和符号。" };
    }
    const hasLower = /[a-z]/.test(val);
    const hasUpper = /[A-Z]/.test(val);
    const hasDigit = /\d/.test(val);
    const hasSymbol = /[^A-Za-z0-9]/.test(val);
    const classes = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

    if (val.length < 8) {
      return { level: -1, label: "长度不足", tip: `当前 ${val.length} 位，至少需要 8 位。` };
    }
    if (val.length > 64) {
      return { level: -1, label: "超出上限", tip: `当前 ${val.length} 位，最多支持 64 位字符。` };
    }
    if (classes <= 1 && val.length < 12) {
      return { level: 1, label: "基础可用", tip: "长度达标，可再加些数字或符号。" };
    }
    if (classes === 2 || (classes <= 1 && val.length >= 12)) {
      return { level: 2, label: "中等", tip: "可再加入大写字母或符号。" };
    }
    if (classes === 3 && val.length < 12) {
      return { level: 3, label: "较强", tip: "多字符类型组合，安全性良好。" };
    }
    return { level: 4, label: "极强", tip: "已满足注册要求。" };
  }

  const POST_TEMPLATES = {
    squad: {
      boardName: "组队招募",
      body: "【集合时间】待定\n【缺口人数】待确认\n【位置 / 玩法】待确认\n【补充说明】欢迎留言或私聊。"
    },
    guide: {
      boardName: "攻略交流",
      body: "【适用阶段】新手入门 / 进阶提升\n【核心思路】\n1. \n2. \n【避坑提醒】\n欢迎大家在评论区补充不同流派打法！"
    },
    help: {
      boardName: "问题求助",
      body: "【当前进度 / 场景】\n【遇到的具体问题】\n【已尝试过的方法】\n先谢谢各位热心大佬解答！"
    }
  };

  const CHAT_ICEBREAKERS = [
    "你好！看到你的帖子，请问现在还缺队友吗？",
    "嗨！方便晚上一起开黑吗？我随时可以上线～",
    "这篇分享太实用了，想向你请教一个小细节！",
    "加个好友以后常一起联机呀！"
  ];

  const AVATAR_PALETTE = [
    "#1f6feb", "#0f8a5f", "#9a5b13", "#6e56cf",
    "#b43b5a", "#0e7c86", "#3d63dd", "#8f4f9e"
  ];

  const SVG_NS = "http://www.w3.org/2000/svg";
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReducedMotion = () => reducedMotionQuery.matches;

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function makeSvgIcon(paths, size = 16) {
    const svg = svgEl("svg", {
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.9",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    });
    for (const d of paths) svg.append(svgEl("path", { d }));
    return svg;
  }

  const ICONS = {
    comment: () => makeSvgIcon(["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"], 14),
    reply: () => makeSvgIcon(["M9 14L4 9l5-5", "M20 20v-7a4 4 0 0 0-4-4H4"], 15),
    follow: () => makeSvgIcon(["M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"], 15),
    bookmark: () => makeSvgIcon(["M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"], 15),
    message: () => makeSvgIcon(["M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z", "M22 6l-10 7L2 6"], 15),
    inbox: () => makeSvgIcon(["M22 12h-6l-2 3h-4l-2-3H2", "M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"], 20)
  };

  /* ---------- Articulated Vios («小核») VR Mascot SVG Factory ---------- */
  let mascotUidCounter = 0;

  function createViosMascot(mood = "idle") {
    const uid = `vm${++mascotUidCounter}`;
    const wrap = document.createElement("div");
    wrap.className = "vios-rig";
    wrap.dataset.mood = mood;
    wrap.style.width = "100%";
    wrap.style.height = "100%";

    const svg = svgEl("svg", { viewBox: "0 0 220 200", fill: "none", class: "vios-svg", "aria-hidden": "true" });
    const defs = svgEl("defs");

    const glow = svgEl("radialGradient", { id: `${uid}-glow`, cx: "50%", cy: "50%", r: "50%" });
    glow.append(
      svgEl("stop", { offset: "0%", "stop-color": "#00e5ff", "stop-opacity": "0.38" }),
      svgEl("stop", { offset: "100%", "stop-color": "#00e5ff", "stop-opacity": "0" })
    );

    const shell = svgEl("linearGradient", { id: `${uid}-shell`, x1: "45", y1: "26", x2: "175", y2: "155", gradientUnits: "userSpaceOnUse" });
    shell.append(
      svgEl("stop", { offset: "0%", "stop-color": "#fafdff" }),
      svgEl("stop", { offset: "52%", "stop-color": "#d8e5f5" }),
      svgEl("stop", { offset: "100%", "stop-color": "#899fba" })
    );

    const visor = svgEl("linearGradient", { id: `${uid}-visor`, x1: "60", y1: "62", x2: "160", y2: "124", gradientUnits: "userSpaceOnUse" });
    visor.append(
      svgEl("stop", { offset: "0%", "stop-color": "#071528" }),
      svgEl("stop", { offset: "52%", "stop-color": "#0e2847" }),
      svgEl("stop", { offset: "100%", "stop-color": "#060e1c" })
    );

    const cyanGrad = svgEl("linearGradient", { id: `${uid}-cyan`, x1: "0", y1: "0", x2: "1", y2: "1" });
    cyanGrad.append(
      svgEl("stop", { offset: "0%", "stop-color": "#80f8ff" }),
      svgEl("stop", { offset: "55%", "stop-color": "#00d8ff" }),
      svgEl("stop", { offset: "100%", "stop-color": "#0070d1" })
    );

    const suit = svgEl("linearGradient", { id: `${uid}-suit`, x1: "80", y1: "130", x2: "140", y2: "184", gradientUnits: "userSpaceOnUse" });
    suit.append(
      svgEl("stop", { offset: "0%", "stop-color": "#1e2a3d" }),
      svgEl("stop", { offset: "100%", "stop-color": "#0c121e" })
    );

    defs.append(glow, shell, visor, cyanGrad, suit);
    svg.append(defs);

    // Shadow holo platform
    svg.append(svgEl("ellipse", { cx: "110", cy: "184", rx: "62", ry: "11", fill: `url(#${uid}-glow)` }));

    const bodyG = svgEl("g", { class: "vios-body-group" });

    // Torso
    bodyG.append(
      svgEl("path", {
        d: "M74 142C74 132 88 128 110 128C132 128 146 132 146 142L152 169C152 176 136 181 110 181C84 181 68 176 68 169L74 142Z",
        fill: `url(#${uid}-suit)`,
        stroke: "rgba(128,248,255,0.3)",
        "stroke-width": "1.5"
      }),
      svgEl("polygon", { points: "110,145 102,158 118,158", fill: "#00e5ff", opacity: "0.9" })
    );

    // Head group
    const headG = svgEl("g", { class: "vios-head-group" });

    // Orbital NetVios halo behind head
    headG.append(
      svgEl("ellipse", {
        cx: "110",
        cy: "39",
        rx: "48",
        ry: "10.5",
        transform: "rotate(-7 110 39)",
        stroke: `url(#${uid}-cyan)`,
        "stroke-width": "2.4",
        "stroke-opacity": "0.8"
      })
    );

    // Comms headband (visible in bot mood)
    const botHeadset = svgEl("g", { class: "vios-mood-bot" });
    botHeadset.append(
      svgEl("path", { d: "M52 74C52 38 78 24 110 24C142 24 168 38 168 74", stroke: "#00e5ff", "stroke-width": "4", "stroke-linecap": "round" }),
      svgEl("path", { d: "M176 62C186 73 186 95 176 106", stroke: "#00e5ff", "stroke-width": "2", "stroke-linecap": "round", opacity: "0.7" }),
      svgEl("path", { d: "M184 54C198 69 198 99 184 114", stroke: "#00e5ff", "stroke-width": "1.6", "stroke-linecap": "round", opacity: "0.35" })
    );
    headG.append(botHeadset);

    // Cyber ears (Switch cyan left + neon coral right)
    headG.append(
      svgEl("rect", { x: "43", y: "75", width: "14", height: "34", rx: "7", fill: "#162032", stroke: "#00e5ff", "stroke-width": "1.8" }),
      svgEl("rect", { x: "163", y: "75", width: "14", height: "34", rx: "7", fill: "#162032", stroke: "#ff4d7d", "stroke-width": "1.8" })
    );

    // Helmet shell + specular crown
    headG.append(
      svgEl("rect", { x: "54", y: "42", width: "112", height: "92", rx: "44", fill: `url(#${uid}-shell)`, stroke: "rgba(255,255,255,0.7)", "stroke-width": "1.5" }),
      svgEl("path", { d: "M76 52C94 44 126 44 144 52", stroke: "#ffffff", "stroke-width": "3.4", "stroke-linecap": "round", opacity: "0.8" }),
      svgEl("rect", { x: "65", y: "64", width: "90", height: "54", rx: "22", fill: `url(#${uid}-visor)`, stroke: "#00d8ff", "stroke-width": "2", "stroke-opacity": "0.72" }),
      svgEl("path", { d: "M78 69L106 69L90 112L74 112Z", fill: "#ffffff", opacity: "0.08" })
    );

    // Face group (tracks gaze!)
    const faceG = svgEl("g", { class: "vios-face-group" });

    // Normal / Watch eyes
    const normalFace = svgEl("g", { class: "vios-mood-normal vios-eye-blink" });
    normalFace.append(
      svgEl("rect", { x: "82", y: "80", width: "16", height: "20", rx: "8", fill: "#00f0ff" }),
      svgEl("rect", { x: "122", y: "80", width: "16", height: "20", rx: "8", fill: "#00f0ff" }),
      svgEl("circle", { cx: "87", cy: "85", r: "2.6", fill: "#ffffff" }),
      svgEl("circle", { cx: "127", cy: "85", r: "2.6", fill: "#ffffff" }),
      svgEl("path", { d: "M101 106Q110 112 119 106", stroke: "#80f8ff", "stroke-width": "2.6", "stroke-linecap": "round" })
    );

    // Cover eyes standby dots
    const coverFace = svgEl("g", { class: "vios-mood-cover" });
    coverFace.append(
      svgEl("circle", { cx: "96", cy: "91", r: "3", fill: "#6d88ff", opacity: "0.75" }),
      svgEl("circle", { cx: "110", cy: "91", r: "3", fill: "#00e5ff", opacity: "0.85" }),
      svgEl("circle", { cx: "124", cy: "91", r: "3", fill: "#6d88ff", opacity: "0.75" })
    );

    // Peek face (one cheeky eye open on the right)
    const peekFace = svgEl("g", { class: "vios-mood-peek" });
    peekFace.append(
      svgEl("rect", { x: "121", y: "81", width: "17", height: "19", rx: "8.5", fill: "#00f0ff" }),
      svgEl("circle", { cx: "127", cy: "86", r: "2.8", fill: "#ffffff" }),
      svgEl("path", { d: "M104 107Q112 111 119 105", stroke: "#80f8ff", "stroke-width": "2.5", "stroke-linecap": "round" })
    );

    // Celebrate face (^ ^ + holo stars)
    const celFace = svgEl("g", { class: "vios-mood-celebrate" });
    celFace.append(
      svgEl("path", { d: "M80 94Q89 80 98 94", stroke: "#1ed760", "stroke-width": "4.2", "stroke-linecap": "round" }),
      svgEl("path", { d: "M122 94Q131 80 140 94", stroke: "#1ed760", "stroke-width": "4.2", "stroke-linecap": "round" }),
      svgEl("path", { d: "M99 104Q110 114 121 104", stroke: "#00f0ff", "stroke-width": "2.8", "stroke-linecap": "round" }),
      svgEl("circle", { cx: "79", cy: "102", r: "3.5", fill: "#ff4d7d", opacity: "0.6" }),
      svgEl("circle", { cx: "141", cy: "102", r: "3.5", fill: "#ff4d7d", opacity: "0.6" }),
      svgEl("path", { d: "M34 40L37 47L44 50L37 53L34 60L31 53L24 50L31 47Z", fill: "#1ed760" }),
      svgEl("path", { d: "M186 34L188.5 40L194.5 42.5L188.5 45L186 51L183.5 45L177.5 42.5L183.5 40Z", fill: "#00e5ff" })
    );

    // Confused face (asymmetric eyes + floating ?)
    const confFace = svgEl("g", { class: "vios-mood-confused" });
    confFace.append(
      svgEl("circle", { cx: "89", cy: "90", r: "9", stroke: "#ffb84d", "stroke-width": "3.2" }),
      svgEl("circle", { cx: "131", cy: "91", r: "5.5", fill: "#ffb84d" }),
      svgEl("path", { d: "M102 108Q110 103 118 108", stroke: "#ffb84d", "stroke-width": "2.6", "stroke-linecap": "round" }),
      svgEl("path", { d: "M176 34C176 28 186 28 186 34C186 38 181 39 181 43", stroke: "#ff6b81", "stroke-width": "3.4", "stroke-linecap": "round" }),
      svgEl("circle", { cx: "181", cy: "49", r: "2.2", fill: "#ff6b81" })
    );

    // Bot face (friendly comms smile + mic boom)
    const botFace = svgEl("g", { class: "vios-mood-bot" });
    botFace.append(
      svgEl("path", { d: "M80 92Q89 80 98 92", stroke: "#00f0ff", "stroke-width": "4", "stroke-linecap": "round" }),
      svgEl("path", { d: "M122 92Q131 80 140 92", stroke: "#00f0ff", "stroke-width": "4", "stroke-linecap": "round" }),
      svgEl("path", { d: "M100 105Q110 112 120 105", stroke: "#1ed760", "stroke-width": "2.6", "stroke-linecap": "round" }),
      svgEl("path", { d: "M166 106Q160 124 134 124", stroke: "#00e5ff", "stroke-width": "2.4", "stroke-linecap": "round" }),
      svgEl("circle", { cx: "131", cy: "124", r: "4", fill: "#00e5ff" })
    );

    faceG.append(normalFace, coverFace, peekFace, celFace, confFace, botFace);
    headG.append(faceG);
    bodyG.append(headG);

    // Articulated Paws (slide up to cover visor eyes dead-center on password focus!)
    const pawL = svgEl("g", { class: "vios-paw-l" });
    pawL.append(
      svgEl("ellipse", { cx: "60", cy: "152", rx: "19", ry: "15", fill: `url(#${uid}-shell)`, stroke: "#00d8ff", "stroke-width": "1.8" }),
      svgEl("circle", { cx: "60", cy: "152", r: "4.2", fill: "#00e5ff", opacity: "0.72" })
    );

    const pawR = svgEl("g", { class: "vios-paw-r" });
    pawR.append(
      svgEl("ellipse", { cx: "160", cy: "152", rx: "19", ry: "15", fill: `url(#${uid}-shell)`, stroke: "#ff4d7d", "stroke-width": "1.8" }),
      svgEl("circle", { cx: "160", cy: "152", r: "4.2", fill: "#ff4d7d", opacity: "0.72" })
    );

    bodyG.append(pawL, pawR);
    svg.append(bodyG);
    wrap.append(svg);
    return wrap;
  }

  /* ---------- Lightweight Local Particle FX Engine ---------- */
  const fxParticles = [];
  let fxRafId = null;

  function burstParticles(originEl, palette = ["#00e5ff", "#1ed760", "#ff3b6b", "#58adff"]) {
    if (isReducedMotion()) return;
    const canvas = document.getElementById("fx-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(window.innerWidth * dpr) || canvas.height !== Math.floor(window.innerHeight * dpr)) {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    }

    let cx = window.innerWidth / 2;
    let cy = window.innerHeight / 2;
    if (originEl && typeof originEl.getBoundingClientRect === "function") {
      const rect = originEl.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
    }

    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 2.2 + Math.random() * 4.2;
      fxParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        size: 2.2 + Math.random() * 2.8,
        alpha: 1,
        decay: 0.025 + Math.random() * 0.02,
        color: palette[i % palette.length]
      });
    }

    if (fxRafId !== null) return;
    const step = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = fxParticles.length - 1; i >= 0; i--) {
        const p = fxParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.vx *= 0.97;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          fxParticles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (fxParticles.length > 0) {
        fxRafId = window.requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        fxRafId = null;
      }
    };
    fxRafId = window.requestAnimationFrame(step);
  }

  /* ---------- Local Persistence Helpers (Preferences, Recent, Drafts) ---------- */
  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function getGameCoverUrl(gameId) {
    return `./assets/covers/game-${gameId}.jpg`;
  }

  function avatarColorFor(userId) {
    return AVATAR_PALETTE[Math.abs(Number(userId) || 0) % AVATAR_PALETTE.length];
  }

  function avatarInitialFor(label) {
    const clean = String(label || "?").trim();
    return clean ? Array.from(clean)[0].toUpperCase() : "?";
  }

  function createAvatarEl(userId, label, sizeClass = "") {
    const span = document.createElement("span");
    span.className = `avatar ${sizeClass}`.trim();
    span.style.setProperty("--avatar-bg", avatarColorFor(userId));
    span.setAttribute("aria-hidden", "true");
    span.textContent = avatarInitialFor(label);
    return span;
  }

  function styleExistingAvatar(el, userId, label) {
    if (!el) return;
    el.style.setProperty("--avatar-bg", avatarColorFor(userId));
    el.textContent = avatarInitialFor(label);
  }

  /* ---------- Application State ---------- */
  const state = {
    games: [],
    boards: [],
    gamesById: new Map(),
    boardsById: new Map(),
    usersCache: new Map(), // id -> { user, fetchedAt }
    token: sessionStorage.getItem(STORAGE_TOKEN_KEY) || null,
    user: null,
    view: "lobby",
    returnView: "forum",
    spotlightGameId: 101,
    spotlightTimer: null,
    spotlightPaused: false,
    spotlightHover: false,
    spotlightTickStart: 0,
    spotlightRemainingMs: 0,
    lobbyGames: [],
    lobbySearchQuery: "",
    activeGenreFilter: "",
    prefGameIds: new Set(),
    recentItems: readJsonStorage(`${STORAGE_RECENT_KEY}_guest`, []),
    forumFilter: {
      gameId: "",
      boardId: "",
      recruitStatus: "",
      qaStatus: "",
      q: "",
      sort: "latest",
      page: 1,
      searchMode: "normal",
      includeComments: true
    },
    cachedPostsForCmd: [],
    currentPostId: null,
    currentPost: null,
    currentPostSquad: null,
    currentPostQa: null,
    currentComments: [],
    playerProfile: null,
    squadMatchMode: false,
    squadMatchRole: "",
    squadMatchMic: "",
    squadBuilderRoles: {},
    squadApplyPostId: null,
    commentFilter: "all",
    highlightCommentId: null,
    replyParentId: null,
    replyParentLabel: "",
    commentDrafts: new Map(),
    bookmarkCategory: "",
    bookmarkedPostsCache: [],
    kb: {
      folders: [],
      tags: [],
      items: [],
      totalCount: 0,
      uncategorizedCount: 0,
      folderId: "",
      tag: "",
      q: "",
      editingFolderId: null,
      editingPostId: null
    },
    chats: [],
    activeChatPeerId: null,
    loadedChatPeerId: null,
    activeChatMessages: [],
    chatDrafts: new Map(),
    chatPostContext: null,
    notifications: [],
    notifUnreadCount: 0,
    notifFilter: "all",
    chatUnreadTotal: 0,
    editingPostId: null,
    postComposerSeq: 0,
    postComposerSession: null,
    knownPostUpdates: new Map(),
    editorMode: "write",
    currentSuggestion: null,
    pendingAction: null,
    confirmCallback: null,
    modalTriggerStack: new Map(),
    cmdItems: [],
    cmdActiveIdx: 0,
    pickerSpinning: false,
    seqs: {
      games: 0,
      posts: 0,
      detail: 0,
      chats: 0,
      messages: 0,
      notifications: 0,
      following: 0,
      bookmarks: 0
    },
    sync: {
      version: 0,
      epoch: 0,
      timer: null,
      inFlight: false,
      failCount: 0,
      offline: false,
      recoveredTimer: null,
      unreadChatJumpCount: 0,
      pendingDetailNewComments: 0
    }
  };

  const els = {
    brandHome: document.getElementById("brand-home"),
    brandHomeMobile: document.getElementById("brand-home-mobile"),
    navBtns: Array.from(document.querySelectorAll(".nav-btn")),
    mobileTabBtns: Array.from(document.querySelectorAll(".mobile-tab-btn")),
    navChatBadge: document.getElementById("nav-chat-badge"),
    navNotifBadge: document.getElementById("nav-notif-badge"),
    mobileChatBadge: document.getElementById("mobile-chat-badge"),
    mobileNotifBadge: document.getElementById("mobile-notif-badge"),
    railNewPostBtn: document.getElementById("rail-new-post-btn"),
    railPickerBtn: document.getElementById("rail-picker-btn"),
    railGamesList: document.getElementById("rail-games-list"),
    headerContextTitle: document.getElementById("header-context-title"),
    headerContextSub: document.getElementById("header-context-sub"),
    openCmdBtn: document.getElementById("open-cmd-btn"),
    openAuthBtn: document.getElementById("open-auth-btn"),
    userMenu: document.getElementById("user-menu"),
    openProfileBtn: document.getElementById("open-profile-btn"),
    logoutBtn: document.getElementById("logout-btn"),
    toastRegion: document.getElementById("toast-region"),
    syncStatusBanner: document.getElementById("sync-status-banner"),
    syncStatusText: document.getElementById("sync-status-text"),
    syncRetryBtn: document.getElementById("sync-retry-btn"),

    views: {
      lobby: document.getElementById("view-lobby"),
      forum: document.getElementById("view-forum"),
      postDetail: document.getElementById("view-post-detail"),
      following: document.getElementById("view-following"),
      bookmarks: document.getElementById("view-bookmarks"),
      chats: document.getElementById("view-chats"),
      notifications: document.getElementById("view-notifications")
    },

    heroSection: document.querySelector("#view-lobby .hero"),
    heroBackdropImg: document.getElementById("hero-backdrop-img"),
    heroProgressBar: document.getElementById("hero-progress-bar"),
    heroSpotlightCard: document.getElementById("hero-spotlight-card"),
    heroSpotlightThumbs: document.getElementById("hero-spotlight-thumbs"),
    lobbyRetentionShelf: document.getElementById("lobby-retention-shelf"),
    lobbyRecSection: document.getElementById("lobby-rec-section"),
    lobbyPickerBtn: document.getElementById("lobby-picker-btn"),
    searchForm: document.getElementById("search-form"),
    gameQuery: document.getElementById("game-query"),
    genreFilterBar: document.getElementById("genre-filter-bar"),
    gameGrid: document.getElementById("game-grid"),
    lobbyStatus: document.getElementById("status"),
    resultCount: document.getElementById("result-count"),
    teaserBoardPills: document.getElementById("teaser-board-pills"),
    teaserQuickSquadBtn: document.getElementById("teaser-quick-squad-btn"),
    forumEntry: document.getElementById("forum-entry"),

    forumGameFilter: document.getElementById("forum-game-filter"),
    forumRefreshBtn: document.getElementById("forum-refresh-btn"),
    newPostBtn: document.getElementById("new-post-btn"),
    boardTabs: document.getElementById("board-tabs"),
    recruitStatusBar: document.getElementById("recruit-status-bar"),
    qaStatusBar: document.getElementById("qa-status-bar"),
    squadMatchPanel: document.getElementById("squad-match-panel"),
    quickSquadForm: document.getElementById("quick-squad-form"),
    quickSquadInput: document.getElementById("quick-squad-input"),
    postSearchForm: document.getElementById("post-search-form"),
    postQuery: document.getElementById("post-query"),
    sortRelevanceBtn: document.getElementById("sort-relevance-btn"),
    sortBtns: Array.from(document.querySelectorAll(".sort-btn[data-sort]")),
    searchModeBtns: Array.from(document.querySelectorAll(".search-mode-btn")),
    searchCommentsWrap: document.getElementById("search-comments-wrap"),
    searchIncludeComments: document.getElementById("search-include-comments"),
    searchFacetsBar: document.getElementById("search-facets-bar"),
    clearFiltersBtn: document.getElementById("clear-filters-btn"),
    activeFilterChips: document.getElementById("active-filter-chips"),
    postListSummary: document.getElementById("post-list-summary"),
    postList: document.getElementById("post-list"),
    forumAside: document.getElementById("forum-aside"),
    postPagination: document.getElementById("post-pagination"),
    pagePrevBtn: document.getElementById("page-prev-btn"),
    pageInfo: document.getElementById("page-info"),
    pageNextBtn: document.getElementById("page-next-btn"),

    readingProgressBar: document.getElementById("reading-progress-bar"),
    detailBackBtn: document.getElementById("detail-back-btn"),
    detailJumpCommentsBtn: document.getElementById("detail-jump-comments-btn"),
    detailRefreshBtn: document.getElementById("detail-refresh-btn"),
    postDetailCard: document.getElementById("post-detail-card"),
    bestAnswerSlot: document.getElementById("best-answer-slot"),
    commentsPanel: document.getElementById("comments-panel"),
    detailCommentCount: document.getElementById("detail-comment-count"),
    commentFilterBtns: Array.from(document.querySelectorAll(".comment-filter-btn")),
    commentForm: document.getElementById("comment-form"),
    replyBanner: document.getElementById("reply-banner"),
    replyTargetText: document.getElementById("reply-target-text"),
    cancelReplyBtn: document.getElementById("cancel-reply-btn"),
    commentInput: document.getElementById("comment-input"),
    commentCharCount: document.getElementById("comment-char-count"),
    commentSubmitBtn: document.getElementById("comment-submit-btn"),
    detailNewCommentsPill: document.getElementById("detail-new-comments-pill"),
    detailNewCommentsBtn: document.getElementById("detail-new-comments-btn"),
    commentList: document.getElementById("comment-list"),

    followingRefreshBtn: document.getElementById("following-refresh-btn"),
    followingList: document.getElementById("following-list"),
    bookmarksRefreshBtn: document.getElementById("bookmarks-refresh-btn"),
    kbNewFolderBtn: document.getElementById("kb-new-folder-btn"),
    kbFolderBar: document.getElementById("kb-folder-bar"),
    kbFilterBar: document.getElementById("kb-filter-bar"),
    kbSearchInput: document.getElementById("kb-search-input"),
    kbTagSelect: document.getElementById("kb-tag-select"),
    kbClearBtn: document.getElementById("kb-clear-btn"),
    bookmarksCategoryBar: document.getElementById("bookmarks-category-bar"),
    bookmarksList: document.getElementById("bookmarks-list"),

    chatsRefreshBtn: document.getElementById("chats-refresh-btn"),
    chatsGuestBox: document.getElementById("chats-guest-box"),
    chatsWorkspace: document.getElementById("chats-workspace"),
    chatTotalUnread: document.getElementById("chat-total-unread"),
    chatList: document.getElementById("chat-list"),
    chatThreadEmpty: document.getElementById("chat-thread-empty"),
    chatThreadActive: document.getElementById("chat-thread-active"),
    chatMobileBack: document.getElementById("chat-mobile-back"),
    chatPeerAvatar: document.getElementById("chat-peer-avatar"),
    chatPeerName: document.getElementById("chat-peer-name"),
    chatPeerUnread: document.getElementById("chat-peer-unread"),
    chatReloadBtn: document.getElementById("chat-reload-btn"),
    chatMarkReadBtn: document.getElementById("chat-mark-read-btn"),
    chatMessages: document.getElementById("chat-messages"),
    chatNewMsgPill: document.getElementById("chat-new-msg-pill"),
    chatContextCard: document.getElementById("chat-context-card"),
    chatIcebreakers: document.getElementById("chat-icebreakers"),
    chatSendForm: document.getElementById("chat-send-form"),
    chatInput: document.getElementById("chat-input"),
    chatCharCount: document.getElementById("chat-char-count"),
    chatSendBtn: document.getElementById("chat-send-btn"),

    notifSummary: document.getElementById("notif-summary"),
    notifRefreshBtn: document.getElementById("notif-refresh-btn"),
    notifReadAllBtn: document.getElementById("notif-read-all-btn"),
    notifFilterBtns: Array.from(document.querySelectorAll(".notif-filter-btn")),
    notifList: document.getElementById("notif-list"),

    resetButton: document.getElementById("reset-button"),

    authModal: document.getElementById("auth-modal"),
    authMascotStage: document.getElementById("auth-mascot-stage"),
    authMascotSlot: document.getElementById("auth-mascot-slot"),
    authMascotBubble: document.getElementById("auth-mascot-bubble"),
    authTabBtns: Array.from(document.querySelectorAll("[data-auth-tab]")),
    authError: document.getElementById("auth-error"),
    loginForm: document.getElementById("login-form"),
    loginUsername: document.getElementById("login-username"),
    loginPassword: document.getElementById("login-password"),
    loginSubmitBtn: document.getElementById("login-submit-btn"),
    registerForm: document.getElementById("register-form"),
    regUsername: document.getElementById("reg-username"),
    regNickname: document.getElementById("reg-nickname"),
    regNicknameCount: document.getElementById("reg-nickname-count"),
    regPassword: document.getElementById("reg-password"),
    regChecklist: document.getElementById("reg-checklist"),
    regStrengthLabel: document.getElementById("reg-strength-label"),
    regStrengthBars: document.getElementById("reg-strength-bars"),
    regStrengthTip: document.getElementById("reg-strength-tip"),
    registerSubmitBtn: document.getElementById("register-submit-btn"),
    assistant: document.getElementById("vios-modal"),

    profileModal: document.getElementById("profile-modal"),
    profileAvatar: document.getElementById("profile-avatar"),
    profileHeroName: document.getElementById("profile-hero-name"),
    profileMeta: document.getElementById("profile-meta"),
    profileError: document.getElementById("profile-error"),
    profilePrefGames: document.getElementById("profile-pref-games"),
    playerProfileForm: document.getElementById("player-profile-form"),
    profileRoleChips: document.getElementById("profile-role-chips"),
    profileTimeDay: document.getElementById("profile-time-day"),
    profileTimeStart: document.getElementById("profile-time-start"),
    profileTimeEnd: document.getElementById("profile-time-end"),
    profilePlayStyle: document.getElementById("profile-play-style"),
    profileMicCheck: document.getElementById("profile-mic-check"),
    playerProfileSubmitBtn: document.getElementById("player-profile-submit-btn"),
    nicknameForm: document.getElementById("nickname-form"),
    profileNickname: document.getElementById("profile-nickname"),
    profileNicknameCount: document.getElementById("profile-nickname-count"),
    nicknameSubmitBtn: document.getElementById("nickname-submit-btn"),
    passwordForm: document.getElementById("password-form"),
    oldPassword: document.getElementById("old-password"),
    newPassword: document.getElementById("new-password"),
    passwordSubmitBtn: document.getElementById("password-submit-btn"),

    postModal: document.getElementById("post-modal"),
    postModalTitle: document.getElementById("post-modal-title"),
    postDraftBanner: document.getElementById("post-draft-banner"),
    postDraftText: document.getElementById("post-draft-text"),
    restoreDraftBtn: document.getElementById("restore-draft-btn"),
    discardDraftBtn: document.getElementById("discard-draft-btn"),
    postFormError: document.getElementById("post-form-error"),
    postForm: document.getElementById("post-form"),
    postLocationFields: document.getElementById("post-location-fields"),
    postSquadSection: document.getElementById("post-squad-section"),
    postSquadEnable: document.getElementById("post-squad-enable"),
    postSquadFields: document.getElementById("post-squad-fields"),
    postSquadCapacity: document.getElementById("post-squad-capacity"),
    postSquadCaptainRole: document.getElementById("post-squad-captain-role"),
    postSquadStart: document.getElementById("post-squad-start"),
    postSquadEnd: document.getElementById("post-squad-end"),
    postSquadRoleCounters: document.getElementById("post-squad-role-counters"),
    postSquadStyle: document.getElementById("post-squad-style"),
    postSquadReqNote: document.getElementById("post-squad-req-note"),
    postSquadMic: document.getElementById("post-squad-mic"),
    postSquadNewbie: document.getElementById("post-squad-newbie"),
    postGameSelect: document.getElementById("post-game-select"),
    postBoardSelect: document.getElementById("post-board-select"),
    postFixedMeta: document.getElementById("post-fixed-meta"),
    postTitleInput: document.getElementById("post-title-input"),
    postTitleCount: document.getElementById("post-title-count"),
    postSuggestionBox: document.getElementById("post-suggestion-box"),
    postSuggestionTitle: document.getElementById("post-suggestion-title"),
    postSuggestionReason: document.getElementById("post-suggestion-reason"),
    postSuggestionConflict: document.getElementById("post-suggestion-conflict"),
    applySuggestionBtn: document.getElementById("apply-suggestion-btn"),
    templateBtns: Array.from(document.querySelectorAll(".template-chip-btn")),
    editorModeBtns: Array.from(document.querySelectorAll(".editor-mode-btn")),
    postWritePane: document.getElementById("post-write-pane"),
    postPreviewPane: document.getElementById("post-preview-pane"),
    postContentInput: document.getElementById("post-content-input"),
    postContentCount: document.getElementById("post-content-count"),
    postAutosaveHint: document.getElementById("post-autosave-hint"),
    postSubmitBtn: document.getElementById("post-submit-btn"),

    confirmModal: document.getElementById("confirm-modal"),
    confirmTitle: document.getElementById("confirm-title"),
    confirmMessage: document.getElementById("confirm-message"),
    confirmOkBtn: document.getElementById("confirm-ok-btn"),

    squadApplyModal: document.getElementById("squad-apply-modal"),
    squadApplyError: document.getElementById("squad-apply-error"),
    squadApplyForm: document.getElementById("squad-apply-form"),
    squadApplyRole: document.getElementById("squad-apply-role"),
    squadApplyNote: document.getElementById("squad-apply-note"),
    squadApplySubmitBtn: document.getElementById("squad-apply-submit-btn"),

    squadAppsModal: document.getElementById("squad-apps-modal"),
    squadAppsSummary: document.getElementById("squad-apps-summary"),
    squadAppsList: document.getElementById("squad-apps-list"),

    kbFolderModal: document.getElementById("kb-folder-modal"),
    kbFolderTitle: document.getElementById("kb-folder-title"),
    kbFolderError: document.getElementById("kb-folder-error"),
    kbFolderForm: document.getElementById("kb-folder-form"),
    kbFolderNameInput: document.getElementById("kb-folder-name-input"),
    kbFolderSubmitBtn: document.getElementById("kb-folder-submit-btn"),

    kbMetaModal: document.getElementById("kb-meta-modal"),
    kbMetaPostTitle: document.getElementById("kb-meta-post-title"),
    kbMetaError: document.getElementById("kb-meta-error"),
    kbMetaForm: document.getElementById("kb-meta-form"),
    kbMetaFolderSelect: document.getElementById("kb-meta-folder-select"),
    kbMetaTagsInput: document.getElementById("kb-meta-tags-input"),
    kbMetaNoteInput: document.getElementById("kb-meta-note-input"),
    kbMetaNoteCount: document.getElementById("kb-meta-note-count"),
    kbMetaSubmitBtn: document.getElementById("kb-meta-submit-btn"),

    cmdModal: document.getElementById("cmd-modal"),
    cmdSearchInput: document.getElementById("cmd-search-input"),
    cmdResults: document.getElementById("cmd-results"),

    pickerModal: document.getElementById("picker-modal"),
    pickerMascotSlot: document.getElementById("picker-mascot-slot"),
    pickerReel: document.getElementById("picker-reel"),
    pickerResultActions: document.getElementById("picker-result-actions"),
    pickerOnlyPref: document.getElementById("picker-only-pref"),
    pickerSpinBtn: document.getElementById("picker-spin-btn")
  };

  /* ---------- Core Helpers ---------- */
  function formatError(errorCode, fallback) {
    if (!errorCode) return fallback || "操作失败，请稍后重试。";
    const msg = ERROR_MESSAGES[errorCode];
    return msg ? `${msg}（${errorCode}）` : `${fallback || "操作失败"}（${errorCode}）`;
  }

  function showToast(message, type = "info", options = {}) {
    const hasAction = Boolean(options && options.actionLabel && typeof options.onAction === "function");
    const last = els.toastRegion.lastElementChild;
    if (!hasAction && last && !last.classList.contains("has-action") && last.textContent === message) return;
    while (els.toastRegion.children.length >= 2) {
      els.toastRegion.firstElementChild.remove();
    }
    const item = document.createElement("div");
    item.className = `toast ${type === "success" ? "is-success" : type === "error" ? "is-error" : ""} ${hasAction ? "has-action" : ""}`.trim();
    const textSpan = document.createElement("span");
    textSpan.textContent = message;
    item.append(textSpan);
    if (hasAction) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-action-btn";
      btn.textContent = options.actionLabel;
      btn.addEventListener("click", () => {
        item.remove();
        options.onAction();
      });
      item.append(btn);
    }
    els.toastRegion.append(item);
    const duration = Number.isFinite(options?.duration)
      ? options.duration
      : hasAction
        ? 6000
        : type === "error"
          ? 3200
          : 2100;
    window.setTimeout(() => item.remove(), duration);
  }

  function updateCharCounter(input, counterEl, maxLen) {
    const len = input.value.length;
    counterEl.textContent = `${len} / ${maxLen}`;
    counterEl.classList.toggle("is-limit", len >= maxLen);
  }

  function renderSkeletonList(container, rows = 3) {
    const wrap = document.createElement("div");
    wrap.className = "skeleton-list";
    for (let i = 0; i < rows; i++) {
      const row = document.createElement("div");
      row.className = "skeleton-row";
      const circle = document.createElement("div");
      circle.className = "skeleton-circle";
      const lines = document.createElement("div");
      lines.className = "skeleton-lines";
      const l1 = document.createElement("div");
      l1.className = "skeleton-line w-40";
      const l2 = document.createElement("div");
      l2.className = "skeleton-line w-75";
      const l3 = document.createElement("div");
      l3.className = "skeleton-line w-92";
      lines.append(l1, l2, l3);
      row.append(circle, lines);
      wrap.append(row);
    }
    container.replaceChildren(wrap);
  }

  function chatDraftKey(peerId) {
    if (!state.user || !peerId) return null;
    return `${state.user.id}:${peerId}`;
  }

  function saveCurrentChatDraft() {
    const key = chatDraftKey(state.activeChatPeerId);
    if (!key) return;
    const val = els.chatInput.value;
    if (val) state.chatDrafts.set(key, val);
    else state.chatDrafts.delete(key);
  }

  function loadChatDraftFor(peerId) {
    const key = chatDraftKey(peerId);
    const saved = key ? state.chatDrafts.get(key) || "" : "";
    els.chatInput.value = saved;
    updateCharCounter(els.chatInput, els.chatCharCount, 1000);
  }

  function clearChatDraftInput() {
    els.chatInput.value = "";
    updateCharCounter(els.chatInput, els.chatCharCount, 1000);
  }

  function commentDraftKey(postId, parentId) {
    const uid = state.user ? state.user.id : 0;
    return `${uid}:${postId}:${parentId || 0}`;
  }

  function saveCurrentCommentDraft() {
    if (!state.currentPost) return;
    const key = commentDraftKey(state.currentPost.id, state.replyParentId);
    const val = els.commentInput.value;
    if (val) state.commentDrafts.set(key, val);
    else state.commentDrafts.delete(key);
  }

  function loadCommentDraftFor(postId, parentId) {
    const key = commentDraftKey(postId, parentId);
    els.commentInput.value = state.commentDrafts.get(key) || "";
    updateCharCounter(els.commentInput, els.commentCharCount, 1000);
  }

  function clearPrivateState() {
    resetAssistant();
    for (const key of ["following", "bookmarks", "notifications", "chats", "messages"]) state.seqs[key]++;
    for (const el of [els.chatMessages, els.chatList, els.notifList, els.followingList, els.bookmarksList]) el.replaceChildren();
    els.chatThreadActive.hidden = true;
    els.chatContextCard.replaceChildren();
    state.token = null;
    state.user = null;
    state.notifFilter = "all";
    sessionStorage.removeItem(STORAGE_TOKEN_KEY);
    state.chats = [];
    state.activeChatPeerId = null;
    state.loadedChatPeerId = null;
    state.activeChatMessages = [];
    state.chatDrafts.clear();
    state.commentDrafts.clear();
    state.chatPostContext = null;
    state.notifications = [];
    state.notifUnreadCount = 0;
    state.chatUnreadTotal = 0;
    state.bookmarkCategory = "";
    state.bookmarkedPostsCache = [];
    state.kb = {
      folders: [],
      tags: [],
      items: [],
      totalCount: 0,
      uncategorizedCount: 0,
      folderId: "",
      tag: "",
      q: "",
      editingFolderId: null,
      editingPostId: null
    };
    if (els.kbFolderBar) { els.kbFolderBar.hidden = true; els.kbFolderBar.replaceChildren(); }
    if (els.kbFilterBar) els.kbFilterBar.hidden = true;
    if (els.kbNewFolderBtn) els.kbNewFolderBtn.hidden = true;
    if (typeof resetExtPrivateState === "function") resetExtPrivateState();
    state.replyParentId = null;
    state.replyParentLabel = "";
    state.prefGameIds = new Set();
    state.playerProfile = null;
    state.currentPostSquad = null;
    state.currentPostQa = null;
    state.squadMatchMode = false;
    state.sync.epoch += 1;
    state.sync.version = 0;
    state.sync.unreadChatJumpCount = 0;
    state.sync.pendingDetailNewComments = 0;
    if (els.chatNewMsgPill) els.chatNewMsgPill.hidden = true;
    if (els.detailNewCommentsPill) els.detailNewCommentsPill.hidden = true;
    if (state.activeGenreFilter === "__PREF__") state.activeGenreFilter = "";
    state.recentItems = readJsonStorage(getRecentStorageKey(), []);
    els.commentInput.value = "";
    clearChatDraftInput();
    updateCharCounter(els.commentInput, els.commentCharCount, 1000);
    renderHeader();
    if (state.games.length) {
      renderGenreFilterBar();
      renderLobbyGames();
      renderRailGames();
      renderForumAside();
      renderRetentionShelf();
      loadLobbyRecommendations();
    }
  }

  function setSession(user, token) {
    state.token = token;
    state.user = user;
    sessionStorage.setItem(STORAGE_TOKEN_KEY, token);
    if (user) state.usersCache.set(user.id, { user, fetchedAt: Date.now() });
    state.sync.epoch += 1;
    state.sync.version = 0;
    state.prefGameIds = new Set(readJsonStorage(getPrefsStorageKey(), []));
    state.recentItems = readJsonStorage(getRecentStorageKey(), []);
    renderHeader();
    if (state.games.length) {
      renderGenreFilterBar();
      renderLobbyGames();
      renderRailGames();
      renderForumAside();
      renderRetentionShelf();
      loadLobbyRecommendations();
    }
  }

  async function api(method, path, body, options = {}) {
    const headers = { Accept: "application/json" };
    let payload;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json; charset=utf-8";
      payload = JSON.stringify(body);
    }
    const useToken = options.useToken !== false ? state.token : null;
    if (useToken) {
      headers.Authorization = `Bearer ${useToken}`;
    }

    let response;
    try {
      response = await fetch(path, { method, headers, body: payload });
    } catch {
      return { ok: false, error: "NETWORK_ERROR", message: "网络连接失败，请确认服务正在运行。" };
    }

    let data;
    try {
      data = await response.json();
    } catch {
      return { ok: false, error: "INVALID_JSON", message: "响应解析失败。" };
    }

    if (!data.ok && data.error === "INVALID_TOKEN" && state.token && state.token === useToken && !options.ignoreTokenInvalidation) {
      clearPrivateState();
      showToast(formatError("INVALID_TOKEN"), "error");
    }
    return data;
  }

  const USER_CACHE_TTL_MS = 30000;

  async function ensureUsersLoaded(userIds, options = {}) {
    const now = Date.now();
    const missing = [];
    const seen = new Set();
    for (const id of userIds) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const cached = state.usersCache.get(id);
      if (!options.force && cached && now - cached.fetchedAt < USER_CACHE_TTL_MS) continue;
      missing.push(id);
    }
    if (missing.length === 0) return;
    await Promise.all(
      missing.map(async (id) => {
        const res = await api("GET", `/api/users/${id}`, undefined, { useToken: false, ignoreTokenInvalidation: true });
        if (res.ok && res.user) {
          state.usersCache.set(res.user.id, { user: res.user, fetchedAt: Date.now() });
        }
      })
    );
  }

  function getUserLabel(userId) {
    const entry = state.usersCache.get(userId);
    return entry && entry.user ? entry.user.nickname : `玩家 #${userId}`;
  }

  function getGameName(gameId) {
    const g = state.gamesById.get(gameId);
    return g ? g.name : `游戏 #${gameId}`;
  }

  function getBoardName(boardId) {
    const b = state.boardsById.get(boardId);
    return b ? b.name : `版块 #${boardId}`;
  }

  /* ---------- Preferences & Recent History ---------- */
  function getPrefsStorageKey() {
    return state.user ? `${STORAGE_PREFS_KEY}_u${state.user.id}` : null;
  }

  function getRecentStorageKey() {
    return state.user ? `${STORAGE_RECENT_KEY}_u${state.user.id}` : `${STORAGE_RECENT_KEY}_guest`;
  }

  function togglePreferredGame(gameId, triggerEl) {
    const id = Number(gameId);
    if (!requireLogin("请先登录后再收藏常玩游戏偏好。", () => togglePreferredGame(id, triggerEl))) return;
    if (state.prefGameIds.has(id)) {
      state.prefGameIds.delete(id);
      if (state.prefGameIds.size === 0 && state.activeGenreFilter === "__PREF__") {
        state.activeGenreFilter = "";
      }
      showToast(`已取消「${getGameName(id)}」常玩偏好。`, "info");
    } else {
      state.prefGameIds.add(id);
      showToast(`已将「${getGameName(id)}」加入常玩偏好！`, "success");
      burstParticles(triggerEl, ["#ff3b6b", "#00e5ff", "#ffd166"]);
    }
    const prefKey = getPrefsStorageKey();
    if (prefKey) writeJsonStorage(prefKey, Array.from(state.prefGameIds));
    if (state.token && state.user) {
      api("PATCH", "/api/me/profile", { preferredGameIds: Array.from(state.prefGameIds) }, { ignoreTokenInvalidation: true }).then((r) => {
        if (r.ok && r.profile) state.playerProfile = r.profile;
        loadLobbyRecommendations();
      });
    }
    renderGenreFilterBar();
    renderLobbyGames();
    renderRailGames();
    renderForumAside();
    if (!els.profileModal.hidden) renderProfilePrefChips();
  }

  function recordRecentItem(item) {
    const filtered = state.recentItems.filter((x) => !(x.type === item.type && x.id === item.id));
    filtered.unshift({ ...item, ts: Date.now() });
    state.recentItems = filtered.slice(0, 6);
    writeJsonStorage(getRecentStorageKey(), state.recentItems);
    renderRetentionShelf();
  }

  function removeRecentPost(postId) {
    state.recentItems = state.recentItems.filter((x) => !(x.type === "post" && x.id === postId));
    writeJsonStorage(getRecentStorageKey(), state.recentItems);
    renderRetentionShelf();
  }

  function recordBehaviorEvent(type, payload = {}) {
    if (!state.token || !state.user) return;
    api("POST", "/api/recommendations/events", Object.assign({ type }, payload), { ignoreTokenInvalidation: true });
  }

  async function loadLobbyRecommendations() {
    if (!els.lobbyRecSection) return;
    const res = await api("GET", "/api/recommendations?limit=4", undefined, { ignoreTokenInvalidation: true });
    if (!res.ok) {
      els.lobbyRecSection.hidden = true;
      return;
    }
    const posts = res.posts || [];
    const games = res.games || [];
    if (posts.length === 0 && games.length === 0) {
      els.lobbyRecSection.hidden = true;
      return;
    }
    if (posts.length > 0) {
      await ensureUsersLoaded(posts.map((x) => x.post.authorId));
    }

    const head = document.createElement("div");
    head.className = "rec-section-head";
    const titleWrap = document.createElement("div");
    titleWrap.className = "rec-section-title-wrap";
    const h2 = document.createElement("h2");
    h2.className = "rec-section-title";
    h2.textContent = res.mode === "personalized" ? "为你推荐" : "热门内容与探索";
    const modeTag = document.createElement("span");
    modeTag.className = `rec-mode-tag ${res.mode === "personalized" ? "is-personal" : ""}`;
    modeTag.textContent = res.mode === "personalized"
      ? `基于你的 ${res.signalCount} 条真实互动动态计算`
      : "当前暂无足够个人行为，展示社区热门与精选游戏";
    titleWrap.append(h2, modeTag);

    const headOps = document.createElement("div");
    headOps.className = "action-group";
    if (state.user && ((res.mutedGameIds && res.mutedGameIds.length > 0) || (res.mutedBoardIds && res.mutedBoardIds.length > 0))) {
      const resetPrefBtn = document.createElement("button");
      resetPrefBtn.type = "button";
      resetPrefBtn.className = "btn btn-ghost btn-xs";
      resetPrefBtn.textContent = "恢复已隐藏推荐";
      resetPrefBtn.addEventListener("click", async () => {
        await api("POST", "/api/recommendations/feedback", { action: "reset_prefs" });
        showToast("已恢复全部推荐偏好。", "success");
        loadLobbyRecommendations();
      });
      headOps.append(resetPrefBtn);
    }
    const prefBtn = document.createElement("button");
    prefBtn.type = "button";
    prefBtn.className = "btn btn-outline btn-xs";
    prefBtn.textContent = state.user ? "管理兴趣偏好" : "登录开启个性化";
    prefBtn.addEventListener("click", () => {
      if (!state.user) openAuthModal("login");
      else els.openProfileBtn.click();
    });
    headOps.append(prefBtn);
    head.append(titleWrap, headOps);

    const grid = document.createElement("div");
    grid.className = "rec-grid";

    const itemsToShow = posts.length > 0 ? posts.slice(0, 4) : [];
    for (const item of itemsToShow) {
      const p = item.post;
      const card = document.createElement("article");
      card.className = "rec-card";

      const cHead = document.createElement("div");
      cHead.className = "rec-card-head";
      const gPill = document.createElement("span");
      gPill.className = "pill pill-game-chip";
      const thumb = document.createElement("img");
      thumb.className = "pill-game-thumb";
      thumb.src = getGameCoverUrl(p.gameId);
      thumb.alt = "";
      const gTxt = document.createElement("span");
      gTxt.textContent = getGameName(p.gameId);
      gPill.append(thumb, gTxt);
      const bPill = document.createElement("span");
      bPill.className = "pill pill-outline";
      bPill.textContent = getBoardName(p.boardId);
      cHead.append(gPill, bPill);

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "rec-card-title";
      titleBtn.textContent = p.title;
      titleBtn.addEventListener("click", () => navigateTo("postDetail", { postId: p.id, returnView: "lobby" }));

      const reasonLine = document.createElement("div");
      reasonLine.className = "rec-reason-line";
      reasonLine.textContent = `推荐理由：${(item.reasons || []).join(" · ")}`;

      const foot = document.createElement("div");
      foot.className = "rec-card-foot";
      const meta = document.createElement("span");
      meta.className = "muted mono";
      meta.style.fontSize = "12px";
      meta.textContent = `${getUserLabel(p.authorId)} · ${p.commentCount} 评论`;
      foot.append(meta);
      if (state.user) {
        const lessBtn = document.createElement("button");
        lessBtn.type = "button";
        lessBtn.className = "btn btn-ghost btn-xs";
        lessBtn.textContent = "减少此类";
        lessBtn.addEventListener("click", async () => {
          await api("POST", "/api/recommendations/feedback", { action: "dismiss_post", postId: p.id });
          showToast("已减少该内容推荐。", "info");
          loadLobbyRecommendations();
        });
        foot.append(lessBtn);
      }
      card.append(cHead, titleBtn, reasonLine, foot);
      grid.append(card);
    }

    const gameLimit = posts.length === 0 ? Math.min(4, games.length) : Math.max(0, 4 - itemsToShow.length);
    for (const gItem of games.slice(0, gameLimit)) {
      const g = gItem.game;
      const card = document.createElement("article");
      card.className = "rec-card";
      const cHead = document.createElement("div");
      cHead.className = "rec-card-head";
      const gPill = document.createElement("span");
      gPill.className = "pill";
      gPill.textContent = g.genre;
      const tagPill = document.createElement("span");
      tagPill.className = "pill pill-outline";
      tagPill.textContent = (g.tags || []).join(" / ");
      cHead.append(gPill, tagPill);

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "rec-card-title";
      titleBtn.textContent = `🎮 ${g.name}`;
      titleBtn.addEventListener("click", () => visitGame(g));

      const reasonLine = document.createElement("div");
      reasonLine.className = "rec-reason-line";
      reasonLine.textContent = `推荐理由：${(gItem.reasons || []).join(" · ")}`;

      const foot = document.createElement("div");
      foot.className = "rec-card-foot";
      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "btn btn-ghost btn-xs";
      goBtn.textContent = "逛逛社区 →";
      goBtn.addEventListener("click", () => visitGame(g));
      foot.append(goBtn);
      if (state.user) {
        const muteBtn = document.createElement("button");
        muteBtn.type = "button";
        muteBtn.className = "btn btn-ghost btn-xs";
        muteBtn.textContent = "减少此游戏";
        muteBtn.addEventListener("click", async () => {
          await api("POST", "/api/recommendations/feedback", { action: "mute_game", gameId: g.id });
          showToast(`已减少《${g.name}》推荐。`, "info");
          loadLobbyRecommendations();
        });
        foot.append(muteBtn);
      }
      card.append(cHead, titleBtn, reasonLine, foot);
      grid.append(card);
    }

    els.lobbyRecSection.replaceChildren(head, grid);
    els.lobbyRecSection.hidden = false;
  }

  async function loadForumAsideRecommendations(container) {
    if (!container) return;
    const params = new URLSearchParams({ limit: "3" });
    if (state.forumFilter.gameId) params.set("gameId", state.forumFilter.gameId);
    if (state.forumFilter.boardId) params.set("boardId", state.forumFilter.boardId);
    const res = await api("GET", `/api/recommendations?${params.toString()}`, undefined, { ignoreTokenInvalidation: true });
    if (!res.ok || !res.posts || res.posts.length === 0) {
      container.hidden = true;
      return;
    }
    const body = document.createElement("div");
    body.className = "aside-card-body";
    const h3 = document.createElement("h3");
    h3.className = "aside-card-title";
    h3.textContent = res.mode === "personalized" ? "为你推荐" : "热门讨论";
    const list = document.createElement("div");
    list.className = "aside-rec-list";
    for (const item of res.posts.slice(0, 3)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "aside-rec-item";
      const st = document.createElement("strong");
      st.textContent = item.post.title;
      const reason = document.createElement("span");
      reason.textContent = `${getGameName(item.post.gameId)} · ${(item.reasons && item.reasons[0]) || ""}`;
      btn.append(st, reason);
      btn.addEventListener("click", () => navigateTo("postDetail", { postId: item.post.id, returnView: "forum" }));
      list.append(btn);
    }
    body.append(h3, list);
    container.replaceChildren(body);
    container.hidden = false;
  }

  function renderRetentionShelf() {
    if (!els.lobbyRetentionShelf) return;
    if (!state.recentItems.length) {
      els.lobbyRetentionShelf.hidden = true;
      els.lobbyRetentionShelf.replaceChildren();
      return;
    }

    const head = document.createElement("div");
    head.className = "retention-shelf-head";
    const title = document.createElement("span");
    title.className = "retention-shelf-title";
    title.textContent = "🕒 继续探索 · 最近浏览";
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "btn btn-ghost btn-xs";
    clearBtn.textContent = "清空记录";
    clearBtn.addEventListener("click", () => {
      state.recentItems = [];
      writeJsonStorage(getRecentStorageKey(), []);
      renderRetentionShelf();
      renderForumAside();
    });
    head.append(title, clearBtn);

    const cards = document.createElement("div");
    cards.className = "retention-cards";

    for (const item of state.recentItems) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "retention-pill-card";

      const img = document.createElement("img");
      img.src = getGameCoverUrl(item.gameId || item.id);
      img.alt = "";
      img.loading = "lazy";

      const meta = document.createElement("span");
      meta.className = "retention-pill-meta";
      const strong = document.createElement("strong");
      strong.textContent = item.type === "post" ? `继续讨论：${item.title}` : `社区：${item.title}`;
      const sub = document.createElement("span");
      sub.textContent =
        item.type === "post"
          ? `${getGameName(item.gameId)} · ${getBoardName(item.boardId)}`
          : `${getGameName(item.id)} · 点击直达论坛`;
      meta.append(strong, sub);

      btn.append(img, meta);
      btn.addEventListener("click", () => {
        if (item.type === "post") {
          navigateTo("postDetail", { postId: item.id, returnView: "lobby" });
        } else {
          state.forumFilter.gameId = String(item.id);
          state.forumFilter.boardId = "";
          state.forumFilter.q = "";
          state.forumFilter.page = 1;
          navigateTo("forum");
        }
      });
      cards.append(btn);
    }

    els.lobbyRetentionShelf.replaceChildren(head, cards);
    els.lobbyRetentionShelf.hidden = false;
  }

  /* ---------- Accessible Modals (Focus Trap & Restore) ---------- */
  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }

  function openModal(modalEl) {
    if (modalEl.hidden) {
      state.modalTriggerStack.set(modalEl, document.activeElement);
    }
    modalEl.hidden = false;
    syncSpotlight();
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
    syncSpotlight();
    if (modalEl === els.authModal) {
      if (!state.user) state.pendingAction = null;
      for (const input of [els.loginPassword, els.regPassword]) {
        input.value = "";
        input.type = "password";
        const btn = modalEl.querySelector('[data-pwd-target="' + input.id + '"]');
        btn.textContent = "显示";
        btn.setAttribute("aria-label", "显示密码");
        btn.setAttribute("aria-pressed", "false");
      }
    }
    if (modalEl === els.confirmModal) {
      state.confirmCallback = null;
      els.confirmOkBtn.textContent = "确认执行";
      els.confirmOkBtn.className = "btn btn-danger";
    }
    if (modalEl === els.postModal) {
      state.postComposerSession = null;
      state.editingPostId = null;
    }
    const prev = state.modalTriggerStack.get(modalEl);
    state.modalTriggerStack.delete(modalEl);
    if (prev && typeof prev.focus === "function" && document.contains(prev)) {
      prev.focus();
    }
  }

  function openConfirm(title, message, onConfirm, options = {}) {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOkBtn.textContent = options.confirmLabel || "确认执行";
    els.confirmOkBtn.className = options.confirmClass || "btn btn-danger";
    state.confirmCallback = onConfirm;
    openModal(els.confirmModal);
    els.confirmOkBtn.focus();
  }

  /* ---------- Auth Mascot & Registration Checks ---------- */
  function setAuthMascotMood(mood, bubbleText) {
    if (!els.authMascotStage) return;
    els.authMascotStage.dataset.mood = mood;
    const rig = els.authMascotSlot.querySelector(".vios-rig");
    if (rig) rig.dataset.mood = mood;
    if (bubbleText && els.authMascotBubble) {
      els.authMascotBubble.textContent = bubbleText;
    }
  }

  function setAuthMascotGaze(inputEl) {
    const rig = els.authMascotSlot.querySelector(".vios-rig");
    if (!rig) return;
    const len = inputEl ? inputEl.value.length : 0;
    const ratio = Math.min(len, 22) / 22;
    const gx = (ratio - 0.5) * 14;
    const tilt = (ratio - 0.5) * 7;
    rig.style.setProperty("--gaze-x", `${gx.toFixed(1)}px`);
    rig.style.setProperty("--gaze-y", "3.5px");
    rig.style.setProperty("--vios-tilt", `${tilt.toFixed(1)}deg`);
  }

  function resetAuthMascotGaze() {
    const rig = els.authMascotSlot.querySelector(".vios-rig");
    if (!rig) return;
    rig.style.setProperty("--gaze-x", "0px");
    rig.style.setProperty("--gaze-y", "0px");
    rig.style.setProperty("--vios-tilt", "0deg");
  }

  function updateRegisterLiveChecklist() {
    const u = els.regUsername.value;
    const n = trimHalfWidth(els.regNickname.value);
    const p = els.regPassword.value;

    const rules = {
      username: u.length === 0 ? "idle" : /^[A-Za-z0-9_]{3,20}$/.test(u) ? "pass" : "fail",
      nickname: els.regNickname.value.length === 0 ? "idle" : n.length >= 1 && n.length <= 30 ? "pass" : "fail",
      password: p.length === 0 ? "idle" : p.length >= 8 && p.length <= 64 ? "pass" : "fail"
    };

    for (const li of els.regChecklist.querySelectorAll("li[data-rule]")) {
      const status = rules[li.dataset.rule];
      li.classList.toggle("is-pass", status === "pass");
      li.classList.toggle("is-fail", status === "fail");
    }

    const strength = evaluatePasswordStrength(p);
    els.regStrengthLabel.textContent = strength.label;
    els.regStrengthBars.dataset.level = String(strength.level);
    els.regStrengthTip.textContent = strength.tip;
  }

  function openAuthModal(tab = "login", notice = "") {
    if (!els.authMascotSlot.hasChildNodes()) {
      els.authMascotSlot.append(createViosMascot("idle"));
    }
    switchAuthTab(tab);
    resetAuthMascotGaze();
    if (notice) {
      els.authError.textContent = notice;
      els.authError.hidden = false;
      setAuthMascotMood("confused", "登录后可以继续刚才的操作。");
    } else {
      els.authError.hidden = true;
      setAuthMascotMood(
        "idle",
        tab === "register"
          ? "欢迎来到影核Game Center"
          : "欢迎回来，继续上次的讨论吧。"
      );
    }
    openModal(els.authModal);
    (tab === "login" ? els.loginUsername : els.regUsername).focus();
  }

  function switchAuthTab(tab) {
    for (const btn of els.authTabBtns) {
      const active = btn.dataset.authTab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    }
    els.loginForm.hidden = tab !== "login";
    els.registerForm.hidden = tab !== "register";
    els.authError.hidden = true;
    resetAuthMascotGaze();
    setAuthMascotMood(
      "idle",
      tab === "register"
        ? "欢迎来到影核Game Center"
        : "欢迎回来，继续上次的讨论吧。"
    );
    if (tab === "register") updateRegisterLiveChecklist();
  }

  function requireLogin(promptMessage, afterLogin) {
    if (state.user && state.token) return true;
    state.pendingAction = afterLogin || null;
    openAuthModal("login", promptMessage || "请先登录后继续操作。");
    return false;
  }

  /* ---------- Header, Rail & Badges ---------- */
  function updateHeaderContext() {
    for (const btn of [els.followingRefreshBtn, els.bookmarksRefreshBtn, els.kbNewFolderBtn, els.chatsRefreshBtn, els.notifRefreshBtn, els.notifReadAllBtn]) {
      if (btn) btn.hidden = !state.user;
    }
    const notifFilterBar = document.querySelector("#view-notifications .notif-filter-bar");
    if (notifFilterBar) notifFilterBar.hidden = !state.user;
    const titles = {
      lobby: ["游戏大厅", "发现游戏与玩家社区"],
      forum: [
        state.forumFilter.gameId ? `${getGameName(Number(state.forumFilter.gameId))} · 论坛` : "玩家论坛",
        state.forumFilter.boardId ? getBoardName(Number(state.forumFilter.boardId)) : "全部讨论"
      ],
      postDetail: ["帖子详情", state.currentPost ? `${getGameName(state.currentPost.gameId)} · ${getBoardName(state.currentPost.boardId)}` : "阅读与跟帖互动"],
      following: ["我的关注", "持续追踪已关注的讨论"],
      bookmarks: ["我的收藏", "保存的攻略与精华内容"],
      chats: ["私聊消息", state.activeChatPeerId ? `与 ${getUserLabel(state.activeChatPeerId)} 对话中` : "和队友聊聊"],
      notifications: ["消息通知", "评论、回复、关注与私聊动态"]
    };
    const [t, sub] = titles[state.view] || titles.lobby;
    if (els.headerContextTitle) els.headerContextTitle.textContent = t;
    if (els.headerContextSub) els.headerContextSub.textContent = sub;
  }

  function getOrderedGamesByPreference() {
    return [...state.games].sort((a, b) => {
      const pa = state.prefGameIds.has(a.id) ? 0 : 1;
      const pb = state.prefGameIds.has(b.id) ? 0 : 1;
      return pa - pb || a.id - b.id;
    });
  }

  function renderRailGames() {
    if (!els.railGamesList) return;
    const ordered = getOrderedGamesByPreference();
    const nodes = ordered.map((g) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isActive = state.view === "forum" && state.forumFilter.gameId === String(g.id);
      btn.className = `rail-game-item ${isActive ? "is-active" : ""}`;

      const img = document.createElement("img");
      img.className = "rail-game-thumb";
      img.src = getGameCoverUrl(g.id);
      img.alt = "";
      img.loading = "lazy";

      const span = document.createElement("span");
      span.className = "rail-game-name";
      span.textContent = state.prefGameIds.has(g.id) ? `♥ ${g.name}` : g.name;

      btn.append(img, span);
      btn.addEventListener("click", () => {
        recordRecentItem({ type: "game", id: g.id, gameId: g.id, title: g.name });
        state.forumFilter.gameId = String(g.id);
        state.forumFilter.boardId = "";
        state.forumFilter.q = "";
        state.forumFilter.page = 1;
        navigateTo("forum");
      });
      return btn;
    });
    els.railGamesList.replaceChildren(...nodes);
  }

  function renderHeader() {
    const syncNavCollection = (buttons) => {
      for (const btn of buttons) {
        const isCurrent =
          btn.dataset.view === state.view ||
          (state.view === "postDetail" && btn.dataset.view === state.returnView);
        if (isCurrent) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      }
    };
    syncNavCollection(els.navBtns);
    syncNavCollection(els.mobileTabBtns);

    if (state.user) {
      els.openAuthBtn.hidden = true;
      els.userMenu.hidden = false;
      const av = createAvatarEl(state.user.id, state.user.nickname, "avatar-xs");
      const nameSpan = document.createElement("span");
      nameSpan.textContent = state.user.nickname;
      els.openProfileBtn.replaceChildren(av, nameSpan);
    } else {
      els.openAuthBtn.hidden = false;
      els.userMenu.hidden = true;
    }

    const showChatBadge = Boolean(state.user && state.chatUnreadTotal > 0);
    const showNotifBadge = Boolean(state.user && state.notifUnreadCount > 0);

    els.navChatBadge.textContent = String(state.chatUnreadTotal);
    els.navChatBadge.hidden = !showChatBadge;
    els.mobileChatBadge.textContent = String(state.chatUnreadTotal);
    els.mobileChatBadge.hidden = !showChatBadge;

    els.navNotifBadge.textContent = String(state.notifUnreadCount);
    els.navNotifBadge.hidden = !showNotifBadge;
    els.mobileNotifBadge.textContent = String(state.notifUnreadCount);
    els.mobileNotifBadge.hidden = !showNotifBadge;

    updateHeaderContext();
    renderRailGames();
  }

  async function refreshBadges() {
    if (!state.token || !state.user) {
      state.chatUnreadTotal = 0;
      state.notifUnreadCount = 0;
      renderHeader();
      return;
    }
    const token = state.token;
    const [chatsRes, notifRes] = await Promise.all([
      api("GET", "/api/chats"),
      api("GET", "/api/notifications")
    ]);
    if (token !== state.token) return;
    if (chatsRes.ok) {
      state.chats = chatsRes.chats;
      state.chatUnreadTotal = chatsRes.chats.reduce((sum, ch) => sum + (ch.unreadCount || 0), 0);
    }
    if (notifRes.ok) {
      state.notifications = notifRes.notifications;
      state.notifUnreadCount = notifRes.unreadCount || 0;
    }
    renderHeader();
  }

  /* ---------- Routing & Hash Sync ---------- */
  function buildHash() {
    if (state.view === "lobby") return "#lobby";
    if (state.view === "following") return "#following";
    if (state.view === "bookmarks") return "#bookmarks";
    if (state.view === "notifications") return "#notifications";
    if (state.view === "chats") {
      return state.activeChatPeerId ? `#chats/${state.activeChatPeerId}` : "#chats";
    }
    if (state.view === "postDetail" && state.currentPostId) {
      return `#post/${state.currentPostId}`;
    }
    const params = new URLSearchParams();
    if (state.forumFilter.gameId) params.set("gameId", state.forumFilter.gameId);
    if (state.forumFilter.boardId) params.set("boardId", state.forumFilter.boardId);
    if (state.forumFilter.boardId === "4" && state.forumFilter.recruitStatus) {
      params.set("recruitStatus", state.forumFilter.recruitStatus);
    }
    if (state.forumFilter.boardId === "3" && state.forumFilter.qaStatus) {
      params.set("qaStatus", state.forumFilter.qaStatus);
    }
    if (state.forumFilter.q) params.set("q", state.forumFilter.q);
    if (state.forumFilter.searchMode === "enhanced") {
      params.set("mode", "enhanced");
      if (!state.forumFilter.includeComments) params.set("includeComments", "0");
    }
    if (state.forumFilter.sort && state.forumFilter.sort !== "latest") params.set("sort", state.forumFilter.sort);
    if (state.forumFilter.page > 1) params.set("page", String(state.forumFilter.page));
    const qs = params.toString();
    return qs ? `#forum?${qs}` : "#forum";
  }

  function syncHash(mode = "replace") {
    const next = buildHash();
    if (window.location.hash !== next) {
      if (mode === "push") history.pushState(null, "", next);
      else history.replaceState(null, "", next);
    }
  }

  function showViewSection(viewName, hashMode = "push") {
    if (viewName !== state.view && hashMode === "push") window.scrollTo({ top: 0, behavior: "instant" });
    const changed = viewName !== state.view;
    state.view = viewName;
    if (changed) {
      state.sync.epoch += 1;
      state.sync.unreadChatJumpCount = 0;
      state.sync.pendingDetailNewComments = 0;
      if (els.chatNewMsgPill) els.chatNewMsgPill.hidden = true;
      if (els.detailNewCommentsPill) els.detailNewCommentsPill.hidden = true;
      scheduleNextSync(true);
    }
    for (const [key, el] of Object.entries(els.views)) {
      el.hidden = key !== viewName;
    }
    if (viewName === "lobby") {
      state.spotlightHover = false;
      syncSpotlight(true);
      renderRetentionShelf();
      loadLobbyRecommendations();
    } else {
      syncSpotlight();
    }
    if (viewName === "postDetail") {
      updateReadingProgress();
    }
    renderHeader();
    syncHash(hashMode);
  }

  async function navigateTo(viewName, options = {}) {
    const hashMode = options.fromHash ? "replace" : "push";
    if (state.view === "postDetail" && (viewName !== "postDetail" || options.postId !== state.currentPostId)) {
      saveCurrentCommentDraft();
    }
    if (state.view === "chats" && viewName !== "chats") {
      saveCurrentChatDraft();
    }

    if (viewName === "lobby") {
      showViewSection("lobby", hashMode);
      return;
    }
    if (viewName === "forum") {
      state.returnView = "forum";
      showViewSection("forum", hashMode);
      syncForumFilterControls();
      await loadPosts();
      return;
    }
    if (viewName === "postDetail") {
      if (options.returnView) state.returnView = options.returnView;
      state.currentPostId = options.postId;
      state.highlightCommentId = options.commentId || null;
      state.commentFilter = "all";
      state.replyParentId = null;
      state.replyParentLabel = "";
      renderReplyBanner();
      showViewSection("postDetail", hashMode);
      window.scrollTo({ top: 0, behavior: "instant" });
      await loadPostDetail(options.postId);
      return;
    }
    if (viewName === "following") {
      state.returnView = "following";
      showViewSection("following", hashMode);
      await loadRelationList("following");
      return;
    }
    if (viewName === "bookmarks") {
      state.returnView = "bookmarks";
      showViewSection("bookmarks", hashMode);
      await loadRelationList("bookmarks");
      return;
    }
    if (viewName === "chats") {
      if (options.peerId !== undefined) {
        if (state.activeChatPeerId !== options.peerId) {
          saveCurrentChatDraft();
          if (!options.postContext) state.chatPostContext = null;
        }
        state.activeChatPeerId = options.peerId;
      }
      if (options.postContext) {
        state.chatPostContext = options.postContext;
      }
      showViewSection("chats", hashMode);
      await loadChatsView();
      return;
    }
    if (viewName === "notifications") {
      state.returnView = "notifications";
      showViewSection("notifications", hashMode);
      await loadNotificationsView();
    }
  }

  async function applyHashRoute() {
    const hash = window.location.hash || "#lobby";
    if (hash === "#lobby" || hash === "#games" || hash === "") {
      await navigateTo("lobby", { fromHash: true });
      return;
    }
    if (hash.startsWith("#forum")) {
      const qIndex = hash.indexOf("?");
      const params = new URLSearchParams(qIndex >= 0 ? hash.slice(qIndex + 1) : "");
      state.forumFilter.gameId = params.get("gameId") || "";
      state.forumFilter.boardId = params.get("boardId") || "";
      const rs = params.get("recruitStatus") || "";
      state.forumFilter.recruitStatus = state.forumFilter.boardId === "4" && RECRUIT_STATUS_META[rs] ? rs : "";
      const qs = params.get("qaStatus") || "";
      state.forumFilter.qaStatus = state.forumFilter.boardId === "3" && (qs === "solved" || qs === "unsolved") ? qs : "";
      state.forumFilter.q = params.get("q") || "";
      state.forumFilter.searchMode = params.get("mode") === "enhanced" ? "enhanced" : "normal";
      state.forumFilter.includeComments = params.get("includeComments") !== "0";
      const sParam = params.get("sort");
      state.forumFilter.sort =
        sParam === "hot"
          ? "hot"
          : (sParam === "relevance" && state.forumFilter.searchMode === "enhanced")
            ? "relevance"
            : "latest";
      const pageNum = Number.parseInt(params.get("page") || "1", 10);
      state.forumFilter.page = Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1;
      await navigateTo("forum", { fromHash: true });
      return;
    }
    const postMatch = /^#post\/(\d+)$/.exec(hash);
    if (postMatch) {
      await navigateTo("postDetail", { postId: Number(postMatch[1]), fromHash: true });
      return;
    }
    if (hash === "#following") {
      await navigateTo("following", { fromHash: true });
      return;
    }
    if (hash === "#bookmarks") {
      await navigateTo("bookmarks", { fromHash: true });
      return;
    }
    const chatMatch = /^#chats(?:\/(\d+))?$/.exec(hash);
    if (chatMatch) {
      await navigateTo("chats", { peerId: chatMatch[1] ? Number(chatMatch[1]) : null, fromHash: true });
      return;
    }
    if (hash === "#notifications") {
      await navigateTo("notifications", { fromHash: true });
      return;
    }
    await navigateTo("lobby", { fromHash: true });
  }

  /* ---------- Lobby: Spotlight, Genres & 3D Tilt Game Tiles ---------- */
  const SPOTLIGHT_INTERVAL_MS = 3000;
  const heroToggle = document.getElementById("hero-toggle");

  function browseForum(rawFilter = {}) {
    state.forumFilter = normalizeForumQuery({ ...rawFilter, page: 1 });
    navigateTo("forum");
  }

  function visitGame(game) {
    recordRecentItem({ type: "game", id: game.id, gameId: game.id, title: game.name });
    recordBehaviorEvent("view_game", { gameId: game.id });
    browseForum({ gameId: game.id });
  }

  function makeHeroToggleSvg(isPaused) {
    const svg = svgEl("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "currentColor", "aria-hidden": "true" });
    if (isPaused) {
      svg.append(svgEl("polygon", { points: "7,4 20,12 7,20" }));
    } else {
      svg.append(
        svgEl("rect", { x: 6, y: 4, width: 4, height: 16, rx: 1 }),
        svgEl("rect", { x: 14, y: 4, width: 4, height: 16, rx: 1 })
      );
    }
    return svg;
  }

  // Transient hover and visibility pauses never override an explicit pause.
  function syncSpotlight(reset = false) {
    if (state.spotlightTimer !== null) {
      window.clearTimeout(state.spotlightTimer);
      state.spotlightTimer = null;
      state.spotlightRemainingMs -= performance.now() - state.spotlightTickStart;
    }
    if (reset) {
      state.spotlightRemainingMs = SPOTLIGHT_INTERVAL_MS;
      els.heroProgressBar.style.animationDuration = SPOTLIGHT_INTERVAL_MS + "ms";
      els.heroProgressBar.classList.remove("is-running");
      void els.heroProgressBar.offsetWidth;
      els.heroProgressBar.classList.add("is-running");
    }
    const paused = state.spotlightPaused || state.spotlightHover || document.hidden ||
      state.view !== "lobby" || state.games.length < 2 || document.querySelector(".modal-backdrop:not([hidden])");
    els.heroSection.classList.toggle("is-autoplay-paused", Boolean(paused));
    heroToggle.replaceChildren(makeHeroToggleSvg(state.spotlightPaused));
    heroToggle.title = state.spotlightPaused ? "播放轮播" : "暂停轮播";
    heroToggle.setAttribute("aria-label", heroToggle.title);
    els.heroSpotlightCard.setAttribute("aria-live", state.spotlightPaused ? "polite" : "off");
    if (paused) return;
    state.spotlightTickStart = performance.now();
    state.spotlightTimer = window.setTimeout(() => changeSlide(1), Math.max(80, state.spotlightRemainingMs));
  }

  function changeSlide(step) {
    const games = state.games;
    if (!games.length) return;
    const i = games.findIndex(g => g.id === state.spotlightGameId);
    state.spotlightGameId = games[(i + step + games.length) % games.length].id;
    renderHeroSpotlight(true);
    syncSpotlight(true);
  }

  function renderHeroSpotlight(animate = false) {
    if (!state.games.length) return;
    const game = state.gamesById.get(state.spotlightGameId) || state.games[0];
    state.spotlightGameId = game.id;
    const index = state.games.indexOf(game);
    const pad = n => String(n).padStart(2, "0");
    document.getElementById("hero-counter").textContent = pad(index + 1) + " / " + pad(state.games.length);
    document.getElementById("hero-kicker").textContent = "精选游戏   /   " + [game.genre, ...game.tags].join(" · ");
    document.getElementById("hero-title").textContent = game.name;
    els.heroSpotlightCard.querySelector(".spotlight-desc").textContent = game.description;
    const nextSrc = getGameCoverUrl(game.id);
    if (animate && !isReducedMotion() && els.heroBackdropImg.getAttribute("src") !== nextSrc) {
      const previous = els.heroBackdropImg.cloneNode(false);
      previous.removeAttribute("id");
      els.heroBackdropImg.after(previous);
      previous.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: "ease-out", fill: "forwards" })
        .finished.then(() => previous.remove());
      els.heroSpotlightCard.animate([{ opacity: 0.45, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 330);
    }
    els.heroBackdropImg.src = nextSrc;
    if (!els.heroSpotlightThumbs.childElementCount) {
      state.games.forEach((g, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "spotlight-thumb-btn";
        btn.setAttribute("aria-label", "预览 " + g.name);
        btn.title = g.name;
        const img = document.createElement("img");
        img.src = getGameCoverUrl(g.id);
        img.alt = "";
        btn.append(img);
        btn.addEventListener("click", () => {
          state.spotlightGameId = state.games[i].id;
          renderHeroSpotlight(true);
          syncSpotlight(true);
        });
        els.heroSpotlightThumbs.append(btn);
      });
    }
    Array.from(els.heroSpotlightThumbs.children).forEach((btn, i) => {
      btn.classList.toggle("is-active", i === index);
      btn.setAttribute("aria-pressed", String(i === index));
    });
  }

  function bindSpotlight() {
    const hero = els.heroSection;
    let pausedBeforePointer;
    heroToggle.addEventListener("pointerdown", () => { pausedBeforePointer = state.spotlightPaused; });
    heroToggle.addEventListener("click", e => {
      state.spotlightPaused = !(e.detail && pausedBeforePointer !== undefined ? pausedBeforePointer : state.spotlightPaused);
      pausedBeforePointer = undefined;
      state.spotlightHover = false;
      syncSpotlight();
    });
    document.getElementById("hero-prev").addEventListener("click", () => changeSlide(-1));
    document.getElementById("hero-next").addEventListener("click", () => changeSlide(1));
    document.getElementById("hero-enter").addEventListener("click", () => {
      const game = state.gamesById.get(state.spotlightGameId);
      if (game) visitGame(game);
    });
    hero.addEventListener("keydown", e => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        changeSlide(e.key === "ArrowRight" ? 1 : -1);
      }
    });
    hero.addEventListener("focusin", e => {
      if (e.target.matches(":focus-visible")) {
        state.spotlightPaused = true;
        syncSpotlight();
      }
    });
    for (const area of hero.querySelectorAll(".hero-controls, .spotlight-thumbs, #hero-enter")) {
      for (const event of ["pointerenter", "pointerleave"]) {
        area.addEventListener(event, e => {
          if (e.pointerType !== "mouse") return;
          state.spotlightHover = event === "pointerenter";
          syncSpotlight();
        });
      }
    }
    let start = null;
    hero.addEventListener("touchstart", e => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    }, { passive: true });
    hero.addEventListener("touchend", e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      const dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) changeSlide(dx < 0 ? 1 : -1);
    }, { passive: true });
    reducedMotionQuery.addEventListener("change", () => {
      syncSpotlight();
    });
    document.addEventListener("visibilitychange", () => syncSpotlight());
  }

  function renderGenreFilterBar() {
    if (!els.genreFilterBar) return;
    const genres = Array.from(new Set(state.games.map((g) => g.genre).filter(Boolean)));
    const allPill = document.createElement("button");
    allPill.type = "button";
    allPill.className = `genre-pill ${state.activeGenreFilter === "" ? "is-active" : ""}`;
    allPill.textContent = "全部类型";
    allPill.addEventListener("click", () => {
      state.activeGenreFilter = "";
      renderGenreFilterBar();
      renderLobbyGames();
    });

    const nodes = [allPill];
    if (state.prefGameIds.size > 0) {
      const prefPill = document.createElement("button");
      prefPill.type = "button";
      prefPill.className = `genre-pill ${state.activeGenreFilter === "__PREF__" ? "is-active" : ""}`;
      prefPill.textContent = `♥ 我的偏好 (${state.prefGameIds.size})`;
      prefPill.addEventListener("click", () => {
        state.activeGenreFilter = state.activeGenreFilter === "__PREF__" ? "" : "__PREF__";
        renderGenreFilterBar();
        renderLobbyGames();
      });
      nodes.push(prefPill);
    }

    for (const genre of genres) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `genre-pill ${state.activeGenreFilter === genre ? "is-active" : ""}`;
      btn.textContent = genre;
      btn.addEventListener("click", () => {
        state.activeGenreFilter = state.activeGenreFilter === genre ? "" : genre;
        renderGenreFilterBar();
        renderLobbyGames();
      });
      nodes.push(btn);
    }
    els.genreFilterBar.replaceChildren(...nodes);
  }

  function renderTeaserBoards() {
    if (!els.teaserBoardPills) return;
    const nodes = state.boards.map((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "teaser-board-btn";
      btn.textContent = b.name;
      btn.addEventListener("click", () => {
        state.forumFilter.gameId = "";
        state.forumFilter.boardId = String(b.id);
        state.forumFilter.q = "";
        state.forumFilter.page = 1;
        navigateTo("forum");
      });
      return btn;
    });
    els.teaserBoardPills.replaceChildren(...nodes);
  }

  const finePointerQuery = window.matchMedia("(pointer: fine)");

  function createGameCard(game) {
    const article = document.createElement("article");
    article.className = "game-card";

    const openGameForum = () => visitGame(game);

    const coverWrap = document.createElement("div");
    coverWrap.className = "game-cover-wrap";
    coverWrap.addEventListener("click", openGameForum);

    const coverImg = document.createElement("img");
    coverImg.className = "game-cover-img";
    coverImg.src = getGameCoverUrl(game.id);
    coverImg.alt = `${game.name} 封面图`;
    coverImg.loading = "lazy";

    const sheen = document.createElement("div");
    sheen.className = "game-cover-sheen";

    const badges = document.createElement("div");
    badges.className = "game-cover-badges";

    const genre = document.createElement("p");
    genre.className = "genre";
    genre.textContent = game.genre;

    badges.append(genre);

    const isFav = Boolean(state.user && state.prefGameIds.has(game.id));
    const prefBtn = document.createElement("button");
    prefBtn.type = "button";
    prefBtn.className = `game-pref-btn ${isFav ? "is-fav" : ""}`;
    prefBtn.setAttribute("aria-label", isFav ? `取消常玩 ${game.name}` : `标记常玩 ${game.name}`);
    prefBtn.setAttribute("aria-pressed", String(isFav));
    prefBtn.title = !state.user ? "登录后可收藏常玩游戏偏好" : (isFav ? "取消常玩偏好" : "标记为常玩游戏");
    const heartSvg = svgEl("svg", {
      viewBox: "0 0 24 24",
      width: 15,
      height: 15,
      fill: isFav ? "currentColor" : "none",
      stroke: "currentColor",
      "stroke-width": "2.1",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    });
    heartSvg.append(svgEl("path", { d: "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" }));
    prefBtn.append(heartSvg);
    prefBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePreferredGame(game.id, prefBtn);
    });

    coverWrap.append(coverImg, sheen, badges, prefBtn);

    // Subtle 3D parallax tilt on desktop fine pointers
    article.addEventListener("pointermove", (e) => {
      if (!finePointerQuery.matches || isReducedMotion()) return;
      const rect = article.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 6;
      const ry = (px - 0.5) * 7;
      article.classList.add("is-tilting");
      article.style.transform = `perspective(760px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
      sheen.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      sheen.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    });
    article.addEventListener("pointerleave", () => {
      article.classList.remove("is-tilting");
      article.style.transform = "";
    });

    const body = document.createElement("div");
    body.className = "game-card-body";

    const name = document.createElement("h3");
    name.textContent = game.name;

    const description = document.createElement("p");
    description.className = "game-card-desc";
    description.textContent = game.description;

    const tags = document.createElement("div");
    tags.className = "tags";
    for (const value of game.tags) {
      const tag = document.createElement("span");
      tag.textContent = value;
      tags.append(tag);
    }

    const enterBtn = document.createElement("button");
    enterBtn.type = "button";
    enterBtn.className = "btn btn-outline btn-sm game-card-action";
    enterBtn.textContent = "进入游戏论坛";
    enterBtn.addEventListener("click", openGameForum);

    body.append(name, description, tags, enterBtn);
    article.append(coverWrap, body);
    return article;
  }

  function renderLobbyGames() {
    let visible = state.lobbyGames;
    if (state.activeGenreFilter === "__PREF__") {
      visible = visible.filter((g) => state.prefGameIds.has(g.id));
    } else if (state.activeGenreFilter) {
      visible = visible.filter((g) => g.genre === state.activeGenreFilter);
    }

    els.gameGrid.replaceChildren(...visible.map(createGameCard));
    els.resultCount.textContent =
      state.activeGenreFilter === "__PREF__"
        ? `共 ${visible.length} 款常玩游戏`
        : state.activeGenreFilter
          ? `共 ${visible.length} 款游戏（${state.activeGenreFilter}）`
          : `共 ${visible.length} 款游戏`;

    if (visible.length > 0) {
      els.lobbyStatus.textContent = "";
    } else if (state.activeGenreFilter && state.lobbyGames.length > 0) {
      els.lobbyStatus.textContent = "当前筛选条件下暂无匹配游戏，点击“全部类型”可查看其余匹配结果。";
    } else {
      els.lobbyStatus.textContent = "没有找到匹配的游戏，试试清空关键词或切换其他类型。";
    }
  }

  async function searchGames(query = "") {
    const reqSeq = ++state.seqs.games;
    els.lobbyStatus.textContent = "正在加载游戏…";
    const data = await api("GET", `/api/games/search?q=${encodeURIComponent(query)}`, undefined, { useToken: false });
    if (reqSeq !== state.seqs.games) return;
    if (!data.ok) {
      els.lobbyStatus.textContent = `加载失败：${formatError(data.error, data.message)}`;
      return;
    }
    state.lobbyGames = data.games;
    state.lobbySearchQuery = String(query || "").trim();
    renderLobbyGames();
  }

  function populateStaticSelectors() {
    const makeGameOptions = (selectEl, emptyLabel) => {
      const current = selectEl.value;
      const opts = [];
      const first = document.createElement("option");
      first.value = "";
      first.textContent = emptyLabel;
      opts.push(first);
      for (const g of state.games) {
        const opt = document.createElement("option");
        opt.value = String(g.id);
        opt.textContent = g.name;
        opts.push(opt);
      }
      selectEl.replaceChildren(...opts);
      selectEl.value = current;
    };

    makeGameOptions(els.forumGameFilter, "全部游戏");
    makeGameOptions(els.postGameSelect, "请选择游戏");

    const boardOpts = [];
    const firstBoard = document.createElement("option");
    firstBoard.value = "";
    firstBoard.textContent = "请选择版块";
    boardOpts.push(firstBoard);
    for (const b of state.boards) {
      const opt = document.createElement("option");
      opt.value = String(b.id);
      opt.textContent = b.name;
      boardOpts.push(opt);
    }
    els.postBoardSelect.replaceChildren(...boardOpts);

    renderBoardTabs();
    renderGenreFilterBar();
    renderHeroSpotlight();
    renderTeaserBoards();
    renderRailGames();
    renderForumAside();
    renderRetentionShelf();
  }

  /* ---------- Forum Boards, Filters & Context Aside ---------- */
  function renderBoardTabs() {
    const buttons = [];
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `board-tab ${state.forumFilter.boardId === "" ? "is-active" : ""}`;
    allBtn.setAttribute("role", "tab");
    allBtn.setAttribute("aria-selected", String(state.forumFilter.boardId === ""));
    allBtn.textContent = "全部版块";
    allBtn.addEventListener("click", () => {
      state.forumFilter.boardId = "";
      state.forumFilter.recruitStatus = "";
      state.forumFilter.page = 1;
      syncForumFilterControls();
      loadPosts();
    });
    buttons.push(allBtn);

    for (const b of state.boards) {
      const active = state.forumFilter.boardId === String(b.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `board-tab ${active ? "is-active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(active));
      btn.textContent = b.name;
      btn.addEventListener("click", () => {
        state.forumFilter.boardId = String(b.id);
        if (state.forumFilter.boardId !== "4") state.forumFilter.recruitStatus = "";
        state.forumFilter.page = 1;
        syncForumFilterControls();
        loadPosts();
      });
      buttons.push(btn);
    }
    els.boardTabs.replaceChildren(...buttons);
  }

  function renderRecruitStatusBar() {
    if (!els.recruitStatusBar) return;
    if (state.forumFilter.boardId !== "4") {
      state.squadMatchMode = false;
      els.recruitStatusBar.hidden = true;
      els.recruitStatusBar.replaceChildren();
      if (els.squadMatchPanel) {
        els.squadMatchPanel.hidden = true;
        els.squadMatchPanel.replaceChildren();
      }
      return;
    }
    const options = [
      { value: "", label: "全部状态" },
      { value: "open", label: "仅看招募中" },
      { value: "full", label: "已满员" },
      { value: "closed", label: "已结束" }
    ];
    const label = document.createElement("span");
    label.className = "recruit-filter-label";
    label.textContent = "招募状态：";
    const pills = options.map((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = !state.squadMatchMode && state.forumFilter.recruitStatus === opt.value;
      btn.className = `recruit-filter-btn ${active ? "is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(active));
      btn.textContent = opt.label;
      btn.addEventListener("click", () => {
        if (!state.squadMatchMode && state.forumFilter.recruitStatus === opt.value) return;
        state.squadMatchMode = false;
        state.forumFilter.recruitStatus = opt.value;
        state.forumFilter.page = 1;
        syncForumFilterControls();
        loadPosts();
      });
      return btn;
    });

    const matchBtn = document.createElement("button");
    matchBtn.type = "button";
    matchBtn.id = "squad-match-toggle-btn";
    matchBtn.className = `recruit-filter-btn ${state.squadMatchMode ? "is-active" : ""}`;
    matchBtn.setAttribute("aria-pressed", String(state.squadMatchMode));
    matchBtn.textContent = "🎯 适合我的队伍";
    matchBtn.addEventListener("click", () => {
      state.squadMatchMode = !state.squadMatchMode;
      state.forumFilter.page = 1;
      syncForumFilterControls();
      loadPosts();
    });

    els.recruitStatusBar.replaceChildren(label, ...pills, matchBtn);
    els.recruitStatusBar.hidden = false;
    renderSquadMatchPanel();
  }

  const SQUAD_ROLE_OPTIONS = ["输出", "坦克", "辅助", "打野", "指挥", "任意"];
  const PLAY_STYLE_LABELS = { any: "不限风格", ranked: "排位冲分", raid: "副本开荒", casual: "休闲娱乐" };

  function formatSquadTimeWindow(squad) {
    if (!squad || !squad.startTime || !squad.endTime) return "帖内协商";
    const sDate = squad.startTime.slice(5, 10);
    const sTime = squad.startTime.slice(11, 16);
    const eTime = squad.endTime.slice(11, 16);
    return `${sDate} ${sTime}–${eTime}`;
  }

  function minsToTimeStr(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function timeStrToMins(str) {
    const m = /^(\d{2}):(\d{2})$/.exec(String(str || ""));
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function defaultSquadDateTimes() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const ymd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return { start: `${ymd}T20:00`, end: `${ymd}T22:00` };
  }

  function renderSquadMatchPanel() {
    if (!els.squadMatchPanel) return;
    if (!state.squadMatchMode || state.forumFilter.boardId !== "4") {
      els.squadMatchPanel.hidden = true;
      els.squadMatchPanel.replaceChildren();
      return;
    }
    const roleLabel = document.createElement("label");
    roleLabel.className = "inline-select";
    const rSpan = document.createElement("span");
    rSpan.className = "muted";
    rSpan.textContent = "我的角色";
    const rSel = document.createElement("select");
    rSel.id = "squad-match-role-select";
    const optAuto = document.createElement("option");
    optAuto.value = "";
    optAuto.textContent = state.playerProfile && state.playerProfile.roles.length
      ? `按画像 (${state.playerProfile.roles.join("/")})`
      : "不限角色";
    rSel.append(optAuto);
    for (const r of SQUAD_ROLE_OPTIONS) {
      const o = document.createElement("option");
      o.value = r;
      o.textContent = r;
      rSel.append(o);
    }
    rSel.value = state.squadMatchRole;
    rSel.addEventListener("change", () => {
      state.squadMatchRole = rSel.value;
      loadPosts();
    });
    roleLabel.append(rSpan, rSel);

    const micLabel = document.createElement("label");
    micLabel.className = "inline-select";
    const mSpan = document.createElement("span");
    mSpan.className = "muted";
    mSpan.textContent = "语音";
    const mSel = document.createElement("select");
    mSel.id = "squad-match-mic-select";
    for (const [val, txt] of [["", "按画像/不限"], ["1", "可开麦"], ["0", "不便开麦"]]) {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = txt;
      mSel.append(o);
    }
    mSel.value = state.squadMatchMic;
    mSel.addEventListener("change", () => {
      state.squadMatchMic = mSel.value;
      loadPosts();
    });
    micLabel.append(mSpan, mSel);

    const profBtn = document.createElement("button");
    profBtn.type = "button";
    profBtn.className = "btn btn-outline btn-xs";
    profBtn.textContent = state.user ? "编辑我的组队画像" : "登录同步个人画像";
    profBtn.addEventListener("click", () => {
      if (!state.user) openAuthModal("login");
      else els.openProfileBtn.click();
    });

    const exitBtn = document.createElement("button");
    exitBtn.type = "button";
    exitBtn.className = "btn btn-ghost btn-xs";
    exitBtn.textContent = "返回普通列表";
    exitBtn.addEventListener("click", () => {
      state.squadMatchMode = false;
      syncForumFilterControls();
      loadPosts();
    });

    els.squadMatchPanel.replaceChildren(roleLabel, micLabel, profBtn, exitBtn);
    els.squadMatchPanel.hidden = false;
  }

  async function loadMatchedSquads(reqSeq) {
    const params = new URLSearchParams();
    if (state.forumFilter.gameId) params.set("gameId", state.forumFilter.gameId);
    if (state.squadMatchRole) params.set("role", state.squadMatchRole);
    if (state.squadMatchMic) params.set("mic", state.squadMatchMic);
    params.set("useProfile", "1");

    const data = await api("GET", `/api/squads/match?${params.toString()}`);
    if (reqSeq !== state.seqs.posts) return;
    if (!data.ok) {
      els.postListSummary.textContent = formatError(data.error, data.message);
      els.postList.replaceChildren(buildErrorRetryShell(formatError(data.error, data.message), loadPosts));
      els.postPagination.hidden = true;
      return;
    }

    const allPosts = [
      ...data.matches.map((m) => m.post),
      ...data.needsConfirm.map((m) => m.post)
    ];
    await ensureUsersLoaded(allPosts.map((p) => p.authorId));
    if (reqSeq !== state.seqs.posts) return;

    els.postPagination.hidden = true;
    els.postListSummary.textContent = `智能匹配结果：${data.matches.length} 支符合条件的队伍${data.needsConfirm.length ? ` · ${data.needsConfirm.length} 支待确认旧式招募` : ""}`;

    const nodes = [];
    if (data.matches.length === 0 && data.needsConfirm.length === 0) {
      const box = document.createElement("div");
      box.className = "empty-box";
      const p = document.createElement("p");
      p.textContent = "当前条件下暂无可加入的开放队伍。";
      box.append(p);
      if (data.relaxHints && data.relaxHints.length) {
        const hintList = document.createElement("div");
        hintList.className = "action-group";
        hintList.style.justifyContent = "center";
        hintList.style.flexWrap = "wrap";
        hintList.style.marginTop = "10px";
        for (const hint of data.relaxHints) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-outline btn-xs";
          btn.textContent = hint.message;
          btn.addEventListener("click", () => {
            if (hint.type === "role") state.squadMatchRole = "任意";
            else if (hint.type === "mic") state.squadMatchMic = "";
            else if (hint.type === "game") state.forumFilter.gameId = "";
            syncForumFilterControls();
            loadPosts();
          });
          hintList.append(btn);
        }
        box.append(hintList);
      }
      nodes.push(box);
    } else {
      for (const item of data.matches) {
        const card = createPostCard(item.post, "forum");
        const matchMeta = document.createElement("div");
        matchMeta.className = "squad-match-meta";
        const scorePill = document.createElement("span");
        scorePill.className = "match-score-pill";
        scorePill.textContent = `规则匹配分 ${item.score}`;
        matchMeta.append(scorePill);
        for (const r of item.reasons.slice(0, 4)) {
          const tag = document.createElement("span");
          tag.className = "match-reason-tag";
          tag.textContent = r;
          matchMeta.append(tag);
        }
        const mainEl = card.querySelector(".post-card-main");
        if (mainEl) mainEl.append(matchMeta);
        nodes.push(card);
      }
      if (data.needsConfirm.length > 0) {
        const sep = document.createElement("p");
        sep.className = "muted small-note";
        sep.style.margin = "14px 0 4px";
        sep.textContent = "以下为非结构化招募帖（人数与时段需进帖或私聊队长确认）：";
        nodes.push(sep);
        for (const item of data.needsConfirm) {
          const card = createPostCard(item.post, "forum");
          const matchMeta = document.createElement("div");
          matchMeta.className = "squad-match-meta";
          const tag = document.createElement("span");
          tag.className = "match-reason-tag";
          tag.textContent = item.reasons[0] || "需与队长确认";
          matchMeta.append(tag);
          const mainEl = card.querySelector(".post-card-main");
          if (mainEl) mainEl.append(matchMeta);
          nodes.push(card);
        }
      }
    }
    els.postList.replaceChildren(...nodes);
  }

  function renderQaStatusBar() {
    if (!els.qaStatusBar) return;
    if (state.forumFilter.boardId !== "3") {
      els.qaStatusBar.hidden = true;
      els.qaStatusBar.replaceChildren();
      return;
    }
    const options = [
      { value: "", label: "全部问题" },
      { value: "unsolved", label: "未解决" },
      { value: "solved", label: "✓ 已解决" }
    ];
    const label = document.createElement("span");
    label.className = "recruit-filter-label";
    label.textContent = "解答状态：";
    const pills = options.map((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = state.forumFilter.qaStatus === opt.value;
      btn.className = `recruit-filter-btn ${active ? "is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(active));
      btn.textContent = opt.label;
      btn.addEventListener("click", () => {
        if (state.forumFilter.qaStatus === opt.value) return;
        state.forumFilter.qaStatus = opt.value;
        state.forumFilter.page = 1;
        syncForumFilterControls();
        loadPosts();
      });
      return btn;
    });
    els.qaStatusBar.replaceChildren(label, ...pills);
    els.qaStatusBar.hidden = false;
  }

  function renderForumAside() {
    if (!els.forumAside) return;
    const selectedGame = state.forumFilter.gameId
      ? state.gamesById.get(Number(state.forumFilter.gameId))
      : null;

    const cards = [];

    if (selectedGame) {
      const card = document.createElement("div");
      card.className = "aside-card";

      const img = document.createElement("img");
      img.className = "aside-game-cover";
      img.src = getGameCoverUrl(selectedGame.id);
      img.alt = `${selectedGame.name} 封面`;

      const body = document.createElement("div");
      body.className = "aside-card-body";

      const meta = document.createElement("div");
      meta.className = "meta-tags";
      const idPill = document.createElement("span");
      idPill.className = "pill pill-outline mono";
      idPill.textContent = `#${selectedGame.id}`;
      const genrePill = document.createElement("span");
      genrePill.className = "pill";
      genrePill.textContent = selectedGame.genre;
      meta.append(idPill, genrePill);

      const h3 = document.createElement("h3");
      h3.className = "aside-card-title";
      h3.style.marginTop = "10px";
      h3.textContent = selectedGame.name;

      const desc = document.createElement("p");
      desc.className = "aside-card-desc";
      desc.textContent = selectedGame.description;

      const tags = document.createElement("div");
      tags.className = "tags";
      for (const t of selectedGame.tags) {
        const s = document.createElement("span");
        s.textContent = t;
        tags.append(s);
      }

      const actions = document.createElement("div");
      actions.className = "stack-form";
      actions.style.gap = "8px";

      const postBtn = document.createElement("button");
      postBtn.type = "button";
      postBtn.className = "btn btn-primary btn-sm btn-block";
      postBtn.textContent = `在《${selectedGame.name}》发帖`;
      postBtn.addEventListener("click", () => openCreatePostModal());

      const hubBtn = document.createElement("button");
      hubBtn.type = "button";
      hubBtn.className = "btn btn-outline btn-sm btn-block";
      hubBtn.textContent = "进入游戏社区中心 ›";
      hubBtn.addEventListener("click", () => openGameHubModal(selectedGame.id));

      const allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "btn btn-ghost btn-sm btn-block";
      allBtn.textContent = "切换到全部游戏";
      allBtn.addEventListener("click", () => {
        state.forumFilter.gameId = "";
        state.forumFilter.page = 1;
        syncForumFilterControls();
        loadPosts();
      });

      actions.append(postBtn, hubBtn, allBtn);
      body.append(meta, h3, desc, tags, actions);
      card.append(img, body);
      cards.push(card);
    }

    // Tonight's quick action card in aside
    const moodCard = document.createElement("div");
    moodCard.className = "aside-card template-card";
    const moodBody = document.createElement("div");
    moodBody.className = "aside-card-body";
    const mh3 = document.createElement("h3");
    mh3.className = "aside-card-title";
    mh3.textContent = "用模板发帖";
    const mBtns = document.createElement("div");
    mBtns.className = "action-group";
    mBtns.style.flexWrap = "wrap";

    const quickModes = [
      { label: "找队友", template: "squad" },
      { label: "写攻略", template: "guide" },
      { label: "提问题", template: "help" }
    ];
    for (const qm of quickModes) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-outline btn-xs";
      b.textContent = qm.label;
      b.addEventListener("click", () => openCreatePostModal({ templateKey: qm.template }));
      mBtns.append(b);
    }
    moodBody.append(mh3, mBtns);
    moodCard.append(moodBody);
    cards.push(moodCard);

    const recCard = document.createElement("div");
    recCard.className = "aside-card";
    recCard.hidden = true;
    cards.push(recCard);

    els.forumAside.replaceChildren(...cards);
    loadForumAsideRecommendations(recCard);
    els.views.forum.style.setProperty("--scene", "url(" + getGameCoverUrl(selectedGame?.id || 101) + ")");
  }

  function syncForumFilterControls() {
    els.forumGameFilter.value = state.forumFilter.gameId;
    els.postQuery.value = state.forumFilter.q;
    renderBoardTabs();
    renderRecruitStatusBar();
    renderQaStatusBar();
    const isEnh = state.forumFilter.searchMode === "enhanced";
    if (els.sortRelevanceBtn) els.sortRelevanceBtn.hidden = !isEnh;
    if (els.searchCommentsWrap) els.searchCommentsWrap.hidden = !isEnh;
    if (els.searchIncludeComments) els.searchIncludeComments.checked = state.forumFilter.includeComments !== false;
    if (!isEnh && state.forumFilter.sort === "relevance") state.forumFilter.sort = "latest";
    for (const btn of els.searchModeBtns || []) {
      btn.classList.toggle("is-active", btn.dataset.searchMode === (isEnh ? "enhanced" : "normal"));
    }
    if (!isEnh && els.searchFacetsBar) {
      els.searchFacetsBar.hidden = true;
      els.searchFacetsBar.replaceChildren();
    }
    for (const btn of els.sortBtns) {
      btn.classList.toggle("is-active", btn.dataset.sort === state.forumFilter.sort);
    }
    renderActiveFilterChips();
    renderForumAside();
    const forumHubBtn = document.getElementById("nv-ext-forum-hub-btn");
    if (forumHubBtn) forumHubBtn.hidden = !state.forumFilter.gameId;
    updateHeaderContext();
    renderRailGames();
    syncHash("replace");
  }

  function renderActiveFilterChips() {
    const chips = [];
    if (state.forumFilter.gameId) {
      chips.push({
        label: `游戏：${getGameName(Number(state.forumFilter.gameId))}`,
        onRemove: () => {
          state.forumFilter.gameId = "";
          state.forumFilter.page = 1;
          syncForumFilterControls();
          loadPosts();
        }
      });
    }
    if (state.forumFilter.boardId) {
      chips.push({
        label: `版块：${getBoardName(Number(state.forumFilter.boardId))}`,
        onRemove: () => {
          state.forumFilter.boardId = "";
          state.forumFilter.recruitStatus = "";
          state.forumFilter.qaStatus = "";
          state.forumFilter.page = 1;
          syncForumFilterControls();
          loadPosts();
        }
      });
    }
    if (state.forumFilter.boardId === "3" && state.forumFilter.qaStatus) {
      chips.push({
        label: `解答状态：${state.forumFilter.qaStatus === "solved" ? "已解决" : "未解决"}`,
        onRemove: () => {
          state.forumFilter.qaStatus = "";
          state.forumFilter.page = 1;
          syncForumFilterControls();
          loadPosts();
        }
      });
    }
    if (state.forumFilter.boardId === "4" && state.forumFilter.recruitStatus) {
      const meta = RECRUIT_STATUS_META[state.forumFilter.recruitStatus];
      if (meta) {
        chips.push({
          label: `状态：${meta.label}`,
          onRemove: () => {
            state.forumFilter.recruitStatus = "";
            state.forumFilter.page = 1;
            syncForumFilterControls();
            loadPosts();
          }
        });
      }
    }
    if (state.forumFilter.q.trim()) {
      chips.push({
        label: `关键词：「${state.forumFilter.q.trim()}」`,
        onRemove: () => {
          state.forumFilter.q = "";
          state.forumFilter.page = 1;
          syncForumFilterControls();
          loadPosts();
        }
      });
    }

    if (chips.length === 0) {
      els.activeFilterChips.hidden = true;
      els.activeFilterChips.replaceChildren();
      return;
    }

    const nodes = chips.map((c) => {
      const span = document.createElement("span");
      span.className = "chip";
      const txt = document.createElement("span");
      txt.textContent = c.label;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.setAttribute("aria-label", `移除${c.label}`);
      rm.textContent = "×";
      rm.addEventListener("click", c.onRemove);
      span.append(txt, rm);
      return span;
    });
    els.activeFilterChips.replaceChildren(...nodes);
    els.activeFilterChips.hidden = false;
  }

  /* ---------- Squad Intelligence Card Builder ---------- */
  async function updatePostRecruitStatus(postId, nextStatus, triggerBtn) {
    if (!requireLogin("请先登录后再管理招募状态。", () => updatePostRecruitStatus(postId, nextStatus, triggerBtn))) return;
    if (!state.currentPost || state.currentPost.id !== postId) return;
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api("PATCH", `/api/posts/${postId}/recruit-status`, { status: nextStatus });
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (!state.currentPost || state.currentPost.id !== postId) return;
    state.currentPost = res.post;
    syncPostChangeAcrossUI("recruit_status", res.post);
    renderPostDetail();
    const label = (RECRUIT_STATUS_META[nextStatus] || RECRUIT_STATUS_META.open).label;
    showToast(`招募状态已更新为「${label}」。`, "success");
    if (nextStatus === "open") {
      burstParticles(triggerBtn, ["#1ed760", "#00e5ff"]);
    }
  }

  function buildSquadIntelCard(post, options = {}) {
    if (Number(post.boardId) !== 4) return null;
    const parsed = parseSquadSummary(post.title, post.content);
    const status = getRecruitStatus(post) || "open";
    const statusMeta = RECRUIT_STATUS_META[status];

    const box = document.createElement("div");
    box.className = `squad-intel-card ${statusMeta.cardClass}`;
    box.dataset.recruitStatus = status;

    const head = document.createElement("div");
    head.className = "squad-intel-head";

    const headLeft = document.createElement("div");
    headLeft.className = "squad-intel-head-left";
    const title = document.createElement("span");
    title.className = "squad-intel-title";
    title.textContent = "🎯 组队招募情报卡";
    headLeft.append(title, createRecruitStatusPill(status));
    head.append(headLeft);

    const isAuthor = Boolean(state.user && post.authorId && state.user.id === post.authorId);
    if (options.showStatusControls && isAuthor && post.id) {
      const ctrlGroup = document.createElement("div");
      ctrlGroup.className = "squad-status-controls";
      const transitions =
        status === "open"
          ? [
              { next: "full", label: "标记已满员", cls: "btn-amber" },
              { next: "closed", label: "结束招募", cls: "btn-outline" }
            ]
          : status === "full"
            ? [
                { next: "open", label: "重新开放招募", cls: "btn-emerald" },
                { next: "closed", label: "结束招募", cls: "btn-outline" }
              ]
            : [{ next: "open", label: "重新开放招募", cls: "btn-emerald" }];
      for (const t of transitions) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn btn-xs ${t.cls}`;
        btn.dataset.recruitAction = t.next;
        btn.textContent = t.label;
        btn.addEventListener("click", () => updatePostRecruitStatus(post.id, t.next, btn));
        ctrlGroup.append(btn);
      }
      head.append(ctrlGroup);
    } else if (options.showContactBtn && post.authorId && !isAuthor) {
      const contactBtn = document.createElement("button");
      contactBtn.type = "button";
      contactBtn.className = status === "open" ? "btn btn-emerald btn-xs" : "btn btn-accent btn-xs";
      contactBtn.textContent = status === "open" ? "联系楼主组队" : "私聊楼主咨询";
      contactBtn.addEventListener("click", () =>
        startDirectChat(post.authorId, post, { fromSquadContact: true, expectedStatus: status })
      );
      head.append(contactBtn);
    }

    const squad = options.squad || post.squad || null;
    if (squad) {
      if (isAuthor && post.id) {
        const manageBtn = document.createElement("button");
        manageBtn.type = "button";
        manageBtn.className = "btn btn-primary btn-xs";
        manageBtn.dataset.action = "manage-squad-apps";
        manageBtn.textContent = squad.pendingCount > 0 ? `管理申请 (${squad.pendingCount})` : "管理申请";
        manageBtn.addEventListener("click", () => openSquadAppsModal(post, squad));
        const ctrlGroup = head.querySelector(".squad-status-controls");
        if (ctrlGroup) ctrlGroup.prepend(manageBtn);
        else head.append(manageBtn);
      }

      const grid = document.createElement("div");
      grid.className = "squad-intel-grid";
      const needText = squad.remainingRoleNeeds && squad.remainingRoleNeeds.length
        ? squad.remainingRoleNeeds.map((r) => `${r.role}×${r.count}`).join(" / ")
        : (squad.flexOpenSlots > 0 ? `自由补位×${squad.flexOpenSlots}` : "已满员");
      const reqParts = [
        PLAY_STYLE_LABELS[squad.requirements?.playStyle] || "不限风格",
        squad.requirements?.micRequired ? "需要开麦" : "开麦可选",
        squad.requirements?.newbieFriendly ? "新手友好" : ""
      ].filter(Boolean);
      const chips = [
        ["游戏", getGameName(Number(post.gameId))],
        ["集合时段", `${formatSquadTimeWindow(squad)} (+08:00)`],
        ["空缺位置", needText],
        ["队伍条件", reqParts.join(" · ")]
      ];
      for (const [k, v] of chips) {
        const chip = document.createElement("span");
        chip.className = "squad-slot-chip";
        const kSpan = document.createElement("span");
        kSpan.textContent = `${k}：`;
        const vStrong = document.createElement("strong");
        vStrong.textContent = v;
        chip.append(kSpan, vStrong);
        grid.append(chip);
      }
      box.append(head, grid);

      if (squad.requirements && squad.requirements.note) {
        const reqNote = document.createElement("p");
        reqNote.className = "small-note";
        reqNote.style.margin = "6px 0 0";
        reqNote.textContent = `参与说明：${squad.requirements.note}`;
        box.append(reqNote);
      }

      const slotsStrip = document.createElement("div");
      slotsStrip.className = "squad-slots-strip";
      for (const slot of squad.slots || []) {
        const pill = document.createElement("span");
        pill.className = `squad-slot-pill ${slot.isCaptain ? "is-captain" : slot.filled ? "is-filled" : "is-empty"}`;
        const nameEl = document.createElement("span");
        nameEl.textContent = slot.filled
          ? (slot.isCaptain ? `队长 · ${getUserLabel(slot.userId)}` : getUserLabel(slot.userId))
          : "空位";
        const roleEl = document.createElement("span");
        roleEl.className = "squad-slot-role";
        roleEl.textContent = slot.role || "任意";
        pill.append(nameEl, roleEl);
        if (isAuthor && slot.filled && !slot.isCaptain && post.id) {
          const kickBtn = document.createElement("button");
          kickBtn.type = "button";
          kickBtn.className = "squad-kick-btn";
          kickBtn.title = "移出队伍";
          kickBtn.setAttribute("aria-label", `移出成员 ${getUserLabel(slot.userId)}`);
          kickBtn.textContent = "×";
          kickBtn.addEventListener("click", () => {
            openConfirm(
              "确认移出成员",
              `确定将「${getUserLabel(slot.userId)}」移出当前队伍吗？移出后名额将释放。`,
              () => kickSquadMember(post.id, slot.userId)
            );
          });
          pill.append(kickBtn);
        }
        slotsStrip.append(pill);
      }
      box.append(slotsStrip);

      const progRow = document.createElement("div");
      progRow.className = "squad-progress-row";
      const countText = document.createElement("span");
      countText.className = "mono";
      countText.textContent = `成员 ${squad.memberCount}/${squad.capacity}`;
      const track = document.createElement("div");
      track.className = "squad-progress-track";
      const fill = document.createElement("div");
      fill.className = `squad-progress-fill ${squad.remainingSlots === 0 ? "is-full" : ""}`;
      fill.style.width = `${Math.min(100, Math.round((squad.memberCount / squad.capacity) * 100))}%`;
      track.append(fill);
      const remText = document.createElement("span");
      remText.textContent = squad.remainingSlots > 0 ? `还缺 ${squad.remainingSlots} 人` : "队伍已满员";
      progRow.append(countText, track, remText);
      box.append(progRow);

      if (!isAuthor && post.id) {
        const actRow = document.createElement("div");
        actRow.className = "squad-detail-actions";
        if (squad.myMembership) {
          const joinedBadge = document.createElement("span");
          joinedBadge.className = "pill pill-emerald";
          joinedBadge.textContent = "✓ 你已加入该队伍";
          const leaveBtn = document.createElement("button");
          leaveBtn.type = "button";
          leaveBtn.className = "btn btn-danger-outline btn-xs";
          leaveBtn.textContent = "退出队伍";
          leaveBtn.addEventListener("click", () => {
            openConfirm(
              "确认退出队伍",
              "退出后将释放你的队伍名额，是否继续？",
              () => leaveSquad(post.id)
            );
          });
          actRow.append(joinedBadge, leaveBtn);
        } else if (squad.myApplication && squad.myApplication.status === "pending") {
          const pendBadge = document.createElement("span");
          pendBadge.className = "pill pill-gold";
          pendBadge.textContent = `⏳ 等待队长审批（${squad.myApplication.role}）`;
          const withdrawBtn = document.createElement("button");
          withdrawBtn.type = "button";
          withdrawBtn.className = "btn btn-outline btn-xs";
          withdrawBtn.textContent = "撤回申请";
          withdrawBtn.addEventListener("click", () => withdrawSquadApp(post.id, squad.myApplication.id, withdrawBtn));
          actRow.append(pendBadge, withdrawBtn);
        } else {
          if (squad.myApplication && squad.myApplication.status === "rejected") {
            const rejBadge = document.createElement("span");
            rejBadge.className = "pill pill-outline";
            rejBadge.textContent = "上次申请未通过";
            actRow.append(rejBadge);
          }
          const applyBtn = document.createElement("button");
          applyBtn.type = "button";
          applyBtn.className = "btn btn-primary btn-xs";
          applyBtn.dataset.action = "apply-squad";
          if (status !== "open" || squad.remainingSlots === 0) {
            applyBtn.disabled = true;
            applyBtn.textContent = status === "closed" ? "招募已结束" : "队伍已满员";
          } else {
            applyBtn.textContent = "申请加入队伍";
            applyBtn.addEventListener("click", () => openSquadApplyModal(post, squad));
          }
          actRow.append(applyBtn);
        }
        box.append(actRow);
      }

      if (status !== "open") {
        const notice = document.createElement("p");
        notice.className = "squad-status-note";
        notice.textContent =
          status === "full"
            ? "当前队伍已满员，讨论与私聊已保留；如有成员退出将自动恢复招募（手动关闭除外）。"
            : "本次招募已手动关闭，讨论与私聊已保留；队长可随时重新开放。";
        box.append(notice);
      }
      return box;
    }

    const grid = document.createElement("div");
    grid.className = "squad-intel-grid";

    const roleDisplay = parsed.mode && parsed.role
      ? `${parsed.mode} · ${parsed.role}`
      : parsed.role || parsed.mode || "待确认";
    const chips = [
      ["游戏", getGameName(Number(post.gameId))],
      ["时间", parsed.time || "帖内协商"],
      ["队伍需求", parsed.slots || "待确认"],
      ["位置/要求", roleDisplay]
    ];

    for (const [k, v] of chips) {
      const chip = document.createElement("span");
      chip.className = "squad-slot-chip";
      const kSpan = document.createElement("span");
      kSpan.textContent = `${k}：`;
      const vStrong = document.createElement("strong");
      vStrong.textContent = v;
      chip.append(kSpan, vStrong);
      grid.append(chip);
    }

    box.append(head, grid);

    if (status !== "open") {
      const notice = document.createElement("p");
      notice.className = "squad-status-note";
      notice.textContent =
        status === "full"
          ? "当前队伍已满员，帖子讨论和私聊记录已保留；如有人临时变动，楼主可随时重新开放。"
          : "本次招募已结束，帖子讨论和私聊记录已保留；楼主可随时重新开放招募。";
      box.append(notice);
    }

    return box;
  }

  /* ---------- Posts List ---------- */
  function createPostCard(post, sourceView = "forum") {
    const card = document.createElement("article");
    card.className = "post-card";

    const authorName = getUserLabel(post.authorId);
    const avatar = createAvatarEl(post.authorId, authorName);

    const main = document.createElement("div");
    main.className = "post-card-main";

    const top = document.createElement("div");
    top.className = "post-card-top";

    const authorRow = document.createElement("div");
    authorRow.className = "post-card-author-row";
    const authorSpan = document.createElement("span");
    authorSpan.className = "post-author-name";
    authorSpan.textContent = authorName;

    const gamePill = document.createElement("span");
    gamePill.className = "pill pill-game-chip";
    const gameThumb = document.createElement("img");
    gameThumb.className = "pill-game-thumb";
    gameThumb.src = getGameCoverUrl(post.gameId);
    gameThumb.alt = "";
    gameThumb.loading = "lazy";
    const gameText = document.createElement("span");
    gameText.textContent = getGameName(post.gameId);
    gamePill.append(gameThumb, gameText);

    const boardPill = document.createElement("span");
    boardPill.className = "pill pill-outline";
    boardPill.textContent = getBoardName(post.boardId);

    authorRow.append(authorSpan, gamePill, boardPill);

    const stats = document.createElement("div");
    stats.className = "meta-tags";

    const commentPill = document.createElement("span");
    commentPill.className = "post-stat-pill mono";
    const commentText = document.createElement("span");
    commentText.textContent = `${post.commentCount} 条评论`;
    commentPill.append(ICONS.comment(), commentText);
    stats.append(commentPill);

    if (post.following) {
      const fPill = document.createElement("span");
      fPill.className = "pill pill-emerald";
      fPill.textContent = "已关注";
      stats.append(fPill);
    }
    if (post.bookmarked) {
      const bPill = document.createElement("span");
      bPill.className = "pill pill-gold";
      bPill.textContent = "已收藏";
      stats.append(bPill);
    }

    top.append(authorRow, stats);

    const titleBtn = document.createElement("button");
    titleBtn.type = "button";
    titleBtn.className = "post-card-title";
    titleBtn.textContent = post.title;
    titleBtn.addEventListener("click", () => {
      navigateTo("postDetail", { postId: post.id, returnView: sourceView });
    });

    const excerpt = document.createElement("p");
    excerpt.className = "post-card-excerpt";
    excerpt.textContent = post.content;

    const meta = document.createElement("div");
    meta.className = "post-card-meta";

    const leftMeta = document.createElement("div");
    leftMeta.className = "meta-tags";

    if (post.boardId === 4) {
      const status = getRecruitStatus(post) || "open";
      leftMeta.append(createRecruitStatusPill(status));
      if (status !== "open") card.classList.add("is-recruit-inactive");
      if (post.squad) {
        const sq = post.squad;
        const needText = sq.remainingRoleNeeds && sq.remainingRoleNeeds.length
          ? `缺 ${sq.remainingRoleNeeds.map((r) => r.role).join("/")}`
          : (sq.remainingSlots > 0 ? `还缺 ${sq.remainingSlots} 人` : "已满");
        const sqTag = document.createElement("span");
        sqTag.className = "pill pill-outline";
        sqTag.textContent = `${formatSquadTimeWindow(sq)} · ${needText} · ${sq.memberCount}/${sq.capacity}`;
        leftMeta.append(sqTag);
      } else {
        const parsed = parseSquadSummary(post.title, post.content);
        const summary = [parsed.time, parsed.slots].filter(Boolean).join(" · ");
        if (summary) {
          const sqTag = document.createElement("span");
          sqTag.className = "pill pill-outline";
          sqTag.textContent = summary;
          leftMeta.append(sqTag);
        }
      }
    } else if (post.boardId === 3 && post.qaStatus) {
      const qaPill = document.createElement("span");
      qaPill.className = `qa-status-pill ${post.qaStatus === "solved" ? "is-solved" : "is-unsolved"}`;
      qaPill.textContent = post.qaStatus === "solved" ? "✓ 已解决" : "待解答";
      leftMeta.append(qaPill);
    }

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "btn btn-ghost btn-xs";
    openBtn.textContent = "查看详情 →";
    openBtn.addEventListener("click", () => {
      navigateTo("postDetail", { postId: post.id, returnView: sourceView });
    });

    meta.append(leftMeta, openBtn);
    main.append(top, titleBtn);
    if (sourceView === "following" && post.latestComment) {
      const latest = post.latestComment;
      const jump = document.createElement("button");
      jump.type = "button";
      jump.className = "latest-comment";
      const label = document.createElement("strong");
      label.textContent = "最新回复";
      const preview = document.createElement("span");
      preview.textContent = getUserLabel(latest.authorId) + "  ·  " + latest.content;
      jump.append(label, preview, "→");
      jump.addEventListener("click", () => navigateTo("postDetail", {
        postId: post.id, commentId: latest.id, returnView: "following"
      }));
      main.append(jump);
    } else {
      main.append(excerpt);
    }
    main.append(meta);
    card.append(avatar, main);
    return card;
  }

  function buildErrorRetryShell(message, onRetry) {
    const shell = document.createElement("div");
    shell.className = "empty-rich-shell";
    const hero = document.createElement("div");
    hero.className = "empty-hero";
    const mSlot = document.createElement("div");
    mSlot.className = "empty-hero-mascot";
    mSlot.append(createViosMascot("confused"));

    const copy = document.createElement("div");
    copy.className = "empty-hero-copy";
    const h3 = document.createElement("h3");
    h3.textContent = "信号好像断了一下";
    const p = document.createElement("p");
    p.textContent = message;
    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "btn btn-primary btn-sm";
    retryBtn.textContent = "重新加载";
    retryBtn.addEventListener("click", onRetry);

    copy.append(h3, p, retryBtn);
    hero.append(mSlot, copy);
    shell.append(hero);
    return shell;
  }

  function buildRealGamesExploreGrid(maxCount = 4, ctaMode = "forum") {
    const grid = document.createElement("div");
    grid.className = "empty-games-grid";
    const games = getOrderedGamesByPreference().slice(0, maxCount);
    for (const g of games) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "empty-game-tile";

      const img = document.createElement("img");
      img.src = getGameCoverUrl(g.id);
      img.alt = g.name;
      img.loading = "lazy";

      const body = document.createElement("div");
      body.className = "empty-game-tile-body";
      const strong = document.createElement("strong");
      strong.textContent = g.name;
      const span = document.createElement("span");
      span.textContent = `${g.genre} · ${g.tags.join(" / ")}`;
      body.append(strong, span);

      tile.append(img, body);
      tile.addEventListener("click", () => {
        recordRecentItem({ type: "game", id: g.id, gameId: g.id, title: g.name });
        if (ctaMode === "post") {
          openCreatePostModal({ gameId: String(g.id) });
        } else {
          state.forumFilter.gameId = String(g.id);
          state.forumFilter.boardId = "";
          state.forumFilter.q = "";
          state.forumFilter.page = 1;
          navigateTo("forum");
        }
      });
      grid.append(tile);
    }
    return grid;
  }

  /* ---------- Module 5: Safe Text Highlighting & Enhanced Search Renderer ---------- */
  function renderHighlightedText(container, text, ranges) {
    const str = String(text || "");
    const safeRanges = Array.isArray(ranges) ? ranges : [];
    if (safeRanges.length === 0) {
      container.textContent = str;
      return;
    }
    const frag = document.createDocumentFragment();
    let cursor = 0;
    for (const r of safeRanges) {
      if (!Array.isArray(r) || r.length < 2) continue;
      const start = Math.max(cursor, Math.min(str.length, Number(r[0])));
      const end = Math.max(start, Math.min(str.length, Number(r[1])));
      if (start > cursor) {
        frag.append(document.createTextNode(str.slice(cursor, start)));
      }
      if (end > start) {
        const mark = document.createElement("mark");
        mark.className = "search-mark";
        mark.textContent = str.slice(start, end);
        frag.append(mark);
      }
      cursor = end;
    }
    if (cursor < str.length) {
      frag.append(document.createTextNode(str.slice(cursor)));
    }
    container.replaceChildren(frag);
  }

  async function loadEnhancedSearchPosts(reqSeq) {
    const params = new URLSearchParams();
    if (state.forumFilter.q.trim()) params.set("q", state.forumFilter.q);
    if (state.forumFilter.gameId) params.set("gameId", state.forumFilter.gameId);
    if (state.forumFilter.boardId) params.set("boardId", state.forumFilter.boardId);
    if (state.forumFilter.boardId === "4" && state.forumFilter.recruitStatus) {
      params.set("recruitStatus", state.forumFilter.recruitStatus);
    }
    if (state.forumFilter.boardId === "3" && state.forumFilter.qaStatus) {
      params.set("qaStatus", state.forumFilter.qaStatus);
    }
    params.set("includeComments", state.forumFilter.includeComments ? "1" : "0");
    params.set("sort", state.forumFilter.sort || "relevance");
    params.set("page", String(state.forumFilter.page));
    params.set("pageSize", String(PAGE_SIZE));

    const data = await api("GET", `/api/search?${params.toString()}`);
    if (reqSeq !== state.seqs.posts) return;
    if (!data.ok) {
      els.postListSummary.textContent = formatError(data.error, data.message);
      els.postList.replaceChildren(buildErrorRetryShell(formatError(data.error, data.message), loadPosts));
      els.postPagination.hidden = true;
      return;
    }

    const total = data.total;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const userIds = [];
    for (const hit of data.hits || []) {
      userIds.push(hit.post.authorId);
      if (hit.matchedComment) userIds.push(hit.matchedComment.authorId);
    }
    await ensureUsersLoaded(userIds);
    if (reqSeq !== state.seqs.posts) return;

    // Render facet bar
    if (els.searchFacetsBar && data.facets) {
      const fNodes = [];
      const lbl = document.createElement("span");
      lbl.className = "muted";
      lbl.textContent = `增强检索分面（共 ${data.facets.totalBeforeFacet} 条候选）：`;
      fNodes.push(lbl);
      for (const gf of (data.facets.games || []).slice(0, 5)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `facet-pill ${state.forumFilter.gameId === String(gf.id) ? "is-active" : ""}`;
        btn.textContent = `${getGameName(gf.id)} (${gf.count})`;
        btn.addEventListener("click", () => {
          state.forumFilter.gameId = state.forumFilter.gameId === String(gf.id) ? "" : String(gf.id);
          state.forumFilter.page = 1;
          syncForumFilterControls();
          loadPosts();
        });
        fNodes.push(btn);
      }
      for (const bf of (data.facets.boards || [])) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `facet-pill ${state.forumFilter.boardId === String(bf.id) ? "is-active" : ""}`;
        btn.textContent = `${getBoardName(bf.id)} (${bf.count})`;
        btn.addEventListener("click", () => {
          state.forumFilter.boardId = state.forumFilter.boardId === String(bf.id) ? "" : String(bf.id);
          state.forumFilter.page = 1;
          syncForumFilterControls();
          loadPosts();
        });
        fNodes.push(btn);
      }
      els.searchFacetsBar.replaceChildren(...fNodes);
      els.searchFacetsBar.hidden = data.facets.totalBeforeFacet === 0;
    }

    els.postListSummary.textContent = total
      ? `增强搜索命中 ${total} 条结果${data.terms && data.terms.length ? `（关键词：${data.terms.join(" + ")}）` : ""}`
      : "增强搜索未找到匹配结果";

    if (!data.hits || data.hits.length === 0) {
      const box = document.createElement("div");
      box.className = "empty-box";
      const p = document.createElement("p");
      p.textContent = "未找到匹配帖子，可尝试更换关键词、清空筛选或切回普通搜索。";
      const ops = document.createElement("div");
      ops.className = "action-group";
      ops.style.justifyContent = "center";
      ops.style.marginTop = "10px";
      const clr = document.createElement("button");
      clr.type = "button";
      clr.className = "btn btn-outline btn-xs";
      clr.textContent = "清空筛选";
      clr.addEventListener("click", clearForumFilters);
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "btn btn-ghost btn-xs";
      sw.textContent = "切回普通搜索";
      sw.addEventListener("click", () => {
        state.forumFilter.searchMode = "normal";
        state.forumFilter.sort = "latest";
        syncForumFilterControls();
        loadPosts();
      });
      ops.append(clr, sw);
      box.append(p, ops);
      els.postList.replaceChildren(box);
      els.postPagination.hidden = true;
      return;
    }

    const fieldLabelMap = { title: "标题命中", content: "正文命中", comment: "回复命中" };
    const cards = data.hits.map((hit) => {
      const card = createPostCard(hit.post, "forum");
      const titleEl = card.querySelector(".post-card-title");
      if (titleEl && hit.highlights && hit.highlights.titleRanges && hit.highlights.titleRanges.length > 0) {
        renderHighlightedText(titleEl, hit.post.title, hit.highlights.titleRanges);
      }
      const excerptEl = card.querySelector(".post-card-excerpt");
      if (excerptEl && hit.highlights && hit.highlights.contentSnippet) {
        renderHighlightedText(excerptEl, hit.highlights.contentSnippet.text, hit.highlights.contentSnippet.ranges);
      }
      const mainEl = card.querySelector(".post-card-main");
      if (mainEl && hit.matchedFields && hit.matchedFields.length > 0) {
        const fRow = document.createElement("div");
        fRow.className = "search-hit-fields";
        for (const f of hit.matchedFields) {
          const pill = document.createElement("span");
          pill.className = "match-reason-tag";
          pill.textContent = fieldLabelMap[f] || f;
          fRow.append(pill);
        }
        mainEl.append(fRow);
      }
      if (mainEl && hit.matchedComment) {
        const cBtn = document.createElement("button");
        cBtn.type = "button";
        cBtn.className = "search-matched-comment";
        const tag = document.createElement("strong");
        tag.textContent = `💬 定位命中回复 · ${getUserLabel(hit.matchedComment.authorId)}：`;
        const txt = document.createElement("span");
        renderHighlightedText(txt, hit.matchedComment.text, hit.matchedComment.ranges);
        cBtn.append(tag, txt);
        cBtn.addEventListener("click", () => {
          navigateTo("postDetail", { postId: hit.post.id, commentId: hit.matchedComment.id, returnView: "forum" });
        });
        mainEl.append(cBtn);
      }
      return card;
    });

    els.postList.replaceChildren(...cards);
    els.postPagination.hidden = totalPages <= 1;
    els.pageInfo.textContent = `第 ${state.forumFilter.page} / ${totalPages} 页（共 ${total} 条）`;
    els.pagePrevBtn.disabled = state.forumFilter.page <= 1;
    els.pageNextBtn.disabled = state.forumFilter.page >= totalPages;
  }

  async function loadPosts() {
    const reqSeq = ++state.seqs.posts;
    els.postListSummary.textContent = "正在加载帖子…";
    renderSkeletonList(els.postList, 3);

    if (state.forumFilter.boardId === "4" && state.squadMatchMode) {
      await loadMatchedSquads(reqSeq);
      return;
    }
    if (state.forumFilter.searchMode === "enhanced") {
      await loadEnhancedSearchPosts(reqSeq);
      return;
    }

    const params = new URLSearchParams();
    if (state.forumFilter.gameId) params.set("gameId", state.forumFilter.gameId);
    if (state.forumFilter.boardId) params.set("boardId", state.forumFilter.boardId);
    if (state.forumFilter.boardId === "4" && state.forumFilter.recruitStatus) {
      params.set("recruitStatus", state.forumFilter.recruitStatus);
    }
    if (state.forumFilter.boardId === "3" && state.forumFilter.qaStatus) {
      params.set("qaStatus", state.forumFilter.qaStatus);
    }
    if (state.forumFilter.q.trim()) params.set("q", state.forumFilter.q);
    params.set("sort", state.forumFilter.sort);
    params.set("page", String(state.forumFilter.page));
    params.set("pageSize", String(PAGE_SIZE));

    const data = await api("GET", `/api/posts?${params.toString()}`);
    if (reqSeq !== state.seqs.posts) return;

    if (!data.ok) {
      els.postListSummary.textContent = formatError(data.error, data.message);
      els.postList.replaceChildren(buildErrorRetryShell(formatError(data.error, data.message), loadPosts));
      els.postPagination.hidden = true;
      return;
    }

    const total = data.total;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    // UI-03: if current page became empty after deletion while earlier pages exist, return to last valid page
    if (data.posts.length === 0 && total > 0 && state.forumFilter.page > totalPages) {
      state.forumFilter.page = totalPages;
      syncHash("replace");
      await loadPosts();
      return;
    }

    state.cachedPostsForCmd = data.posts.slice(0, 12);
    await ensureUsersLoaded(data.posts.map((p) => p.authorId));
    if (reqSeq !== state.seqs.posts) return;

    els.postListSummary.textContent = total ? `共 ${total} 条帖子` : "";

    if (data.posts.length === 0) {
      const hasFilter = Boolean(
        state.forumFilter.gameId ||
        state.forumFilter.boardId ||
        state.forumFilter.recruitStatus ||
        state.forumFilter.q.trim()
      );
      const shell = document.createElement("div");
      shell.className = "empty-rich-shell";

      const hero = document.createElement("div");
      hero.className = "empty-hero";
      const mSlot = document.createElement("div");
      mSlot.className = "empty-hero-mascot";
      mSlot.append(createViosMascot(hasFilter ? "confused" : "idle"));

      const copy = document.createElement("div");
      copy.className = "empty-hero-copy";
      const h3 = document.createElement("h3");
      h3.textContent = hasFilter ? "没找到匹配的帖子" : "来发社区第一帖吧";
      const p = document.createElement("p");
      p.textContent = hasFilter
        ? "换个关键词，或清空筛选看全部讨论。"
        : "想找队友？在上方写下游戏名、时间和人数。";

      const actions = document.createElement("div");
      actions.className = "action-group";
      actions.style.flexWrap = "wrap";
      const createBtn = document.createElement("button");
      createBtn.type = "button";
      createBtn.className = "btn btn-primary btn-sm";
      createBtn.textContent = hasFilter ? "发布新帖" : "发布第一帖";
      createBtn.addEventListener("click", () => openCreatePostModal());
      actions.append(createBtn);

      if (hasFilter) {
        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "btn btn-outline btn-sm";
        clearBtn.textContent = "清空筛选";
        clearBtn.addEventListener("click", clearForumFilters);
        actions.append(clearBtn);
      }

      copy.append(h3, p, actions);
      hero.append(mSlot, copy);
      shell.append(hero);

      if (!hasFilter) {
        const secHead = document.createElement("div");
        secHead.className = "empty-section-head";
        const h4 = document.createElement("h4");
        h4.textContent = "选游戏发帖";
        const spinBtn = document.createElement("button");
        spinBtn.type = "button";
        spinBtn.className = "btn btn-neon-ghost btn-xs";
        spinBtn.textContent = "🎲 今晚玩什么";
        spinBtn.addEventListener("click", openPickerModal);
        secHead.append(h4, spinBtn);
        shell.append(secHead, buildRealGamesExploreGrid(4, "post"));
      }

      els.postList.replaceChildren(shell);
      els.postPagination.hidden = true;
      return;
    }

    els.postList.replaceChildren(...data.posts.map((post) => createPostCard(post, "forum")));
    els.postPagination.hidden = totalPages <= 1;
    els.pageInfo.textContent = `第 ${state.forumFilter.page} / ${totalPages} 页（共 ${total} 条）`;
    els.pagePrevBtn.disabled = state.forumFilter.page <= 1;
    els.pageNextBtn.disabled = state.forumFilter.page >= totalPages;
  }

  function clearForumFilters() {
    state.forumFilter.gameId = "";
    state.forumFilter.boardId = "";
    state.forumFilter.recruitStatus = "";
    state.forumFilter.qaStatus = "";
    state.squadMatchMode = false;
    state.forumFilter.q = "";
    state.forumFilter.page = 1;
    state.forumFilter.page = 1;
    syncForumFilterControls();
    loadPosts();
  }

  /* ---------- Post Detail, Reading Progress & Comments ---------- */
  function updateReadingProgress() {
    if (!els.readingProgressBar || state.view !== "postDetail") return;
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    els.readingProgressBar.style.width = `${pct.toFixed(1)}%`;
  }

  async function loadPostDetail(postId) {
    const reqSeq = ++state.seqs.detail;
    // UI-01: clear stale post immediately & hide comments panel until loaded
    state.currentPost = null;
    state.currentPostSquad = null;
    state.currentPostQa = null;
    state.currentComments = [];
    if (els.bestAnswerSlot) {
      els.bestAnswerSlot.hidden = true;
      els.bestAnswerSlot.replaceChildren();
    }
    els.commentsPanel.hidden = true;
    els.detailCommentCount.textContent = "";

    renderSkeletonList(els.postDetailCard, 2);
    els.commentList.replaceChildren();

    const data = await api("GET", `/api/posts/${postId}`);
    if (reqSeq !== state.seqs.detail) return;

    if (!data.ok) {
      state.currentPost = null;
      state.currentComments = [];
      els.commentsPanel.hidden = true;
      if (data.error === "NOT_FOUND") {
        removeRecentPost(postId);
        syncPostChangeAcrossUI("delete", postId);
      }

      const shell = document.createElement("div");
      shell.className = "empty-rich-shell";
      const hero = document.createElement("div");
      hero.className = "empty-hero";
      const mSlot = document.createElement("div");
      mSlot.className = "empty-hero-mascot";
      mSlot.append(createViosMascot("confused"));

      const copy = document.createElement("div");
      copy.className = "empty-hero-copy";
      const h3 = document.createElement("h3");
      h3.textContent = data.error === "NOT_FOUND" ? "找不到对应的讨论内容" : "暂时无法加载帖子详情";
      const p = document.createElement("p");
      p.textContent = formatError(data.error, "无法加载帖子详情。");
      const actions = document.createElement("div");
      actions.className = "action-group";
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "btn btn-primary btn-sm";
      backBtn.textContent = "返回论坛列表";
      backBtn.addEventListener("click", () => navigateTo("forum"));
      actions.append(backBtn);
      if (data.error !== "NOT_FOUND") {
        const retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "btn btn-outline btn-sm";
        retryBtn.textContent = "重试";
        retryBtn.addEventListener("click", () => loadPostDetail(postId));
        actions.append(retryBtn);
      }
      copy.append(h3, p, actions);
      hero.append(mSlot, copy);
      shell.append(hero);
      els.postDetailCard.replaceChildren(shell);
      updateHeaderContext();
      return;
    }

    state.currentPost = data.post;
    state.currentPostSquad = data.squad || data.post.squad || null;
    state.currentPostQa = data.qa || null;
    state.currentComments = data.comments;
    syncPostChangeAcrossUI("fresh_post", data.post);
    if (state.replyParentId && !data.comments.some(c => c.id === state.replyParentId)) {
      state.replyParentId = null;
      state.replyParentLabel = "";
      renderReplyBanner();
    }
    recordRecentItem({
      type: "post",
      id: data.post.id,
      gameId: data.post.gameId,
      boardId: data.post.boardId,
      title: data.post.title
    });
    recordBehaviorEvent("view_post", { postId: data.post.id, gameId: data.post.gameId, boardId: data.post.boardId });

    const squadUserIds = [];
    if (state.currentPostSquad) {
      for (const m of state.currentPostSquad.members || []) squadUserIds.push(m.userId);
      for (const a of state.currentPostSquad.applications || []) squadUserIds.push(a.applicantId);
    }
    const userIds = [data.post.authorId, ...data.comments.map((c) => c.authorId), ...squadUserIds];
    await ensureUsersLoaded(userIds);
    if (reqSeq !== state.seqs.detail) return;

    els.commentsPanel.hidden = false;
    loadCommentDraftFor(data.post.id, state.replyParentId);
    updateHeaderContext();
    renderPostDetail();
    renderComments();
    updateReadingProgress();
  }

  function renderPostDetail() {
    const post = state.currentPost;
    if (!post) return;
    const isAuthor = Boolean(state.user && state.user.id === post.authorId);
    const authorName = getUserLabel(post.authorId);

    const gameBanner = document.createElement("div");
    gameBanner.className = "detail-game-banner";
    const bannerLeft = document.createElement("div");
    bannerLeft.className = "detail-game-banner-left";

    const coverImg = document.createElement("img");
    coverImg.src = getGameCoverUrl(post.gameId);
    coverImg.alt = "";

    const gameLink = document.createElement("button");
    gameLink.type = "button";
    gameLink.className = "detail-game-link";
    gameLink.textContent = getGameName(post.gameId);
    gameLink.addEventListener("click", () => {
      browseForum({ gameId: post.gameId });
    });

    const boardPill = document.createElement("span");
    boardPill.className = "pill pill-outline";
    boardPill.textContent = getBoardName(post.boardId);

    bannerLeft.append(coverImg, gameLink, boardPill);
    if (post.boardId === 3 && post.qaStatus) {
      const qaPill = document.createElement("span");
      qaPill.className = `qa-status-pill ${post.qaStatus === "solved" ? "is-solved" : "is-unsolved"}`;
      qaPill.textContent = post.qaStatus === "solved" ? "✓ 已解决" : "待解答";
      bannerLeft.append(qaPill);
    }

    const postIdTag = document.createElement("span");
    postIdTag.className = "muted mono";
    postIdTag.style.fontSize = "12px";
    postIdTag.textContent = `POST #${post.id}`;

    gameBanner.append(bannerLeft, postIdTag);

    const header = document.createElement("div");
    header.className = "detail-header";
    const titleWrap = document.createElement("div");
    const h1 = document.createElement("h1");
    h1.id = "detail-post-title";
    h1.textContent = post.title;

    const authorBar = document.createElement("div");
    authorBar.className = "detail-author-bar";
    const avatar = createAvatarEl(post.authorId, authorName, "avatar-sm");
    const authorInfo = document.createElement("div");
    authorInfo.className = "detail-author-info";
    const authorSpan = document.createElement("strong");
    authorSpan.textContent = authorName;
    const opBadge = document.createElement("span");
    opBadge.className = "pill";
    opBadge.textContent = "楼主";
    authorInfo.append(authorSpan, opBadge);
    authorBar.append(avatar, authorInfo);

    titleWrap.append(h1, authorBar);
    header.append(titleWrap);

    if (!isAuthor) {
      const dmAuthorBtn = document.createElement("button");
      dmAuthorBtn.type = "button";
      dmAuthorBtn.className = "btn btn-accent btn-sm";
      dmAuthorBtn.append(ICONS.message());
      const dmLabel = document.createElement("span");
      dmLabel.textContent = `私聊 ${authorName}`;
      dmAuthorBtn.append(dmLabel);
      dmAuthorBtn.addEventListener("click", () => startDirectChat(post.authorId, post));
      header.append(dmAuthorBtn);
    }

    const squadCard = buildSquadIntelCard(post, {
      showContactBtn: true,
      showStatusControls: true,
      squad: state.currentPostSquad
    });

    const body = document.createElement("div");
    body.className = "detail-body";
    body.textContent = post.content;

    const actions = document.createElement("div");
    actions.className = "detail-actions";

    const leftActions = document.createElement("div");
    leftActions.className = "action-group";

    const followBtn = document.createElement("button");
    followBtn.type = "button";
    followBtn.className = `btn btn-sm ${post.following ? "btn-emerald" : "btn-outline"}`;
    followBtn.setAttribute("aria-pressed", String(Boolean(post.following)));
    followBtn.title = post.following ? "点击取消关注" : "关注后追踪最新回复";
    followBtn.append(ICONS.follow());
    const followTxt = document.createElement("span");
    followTxt.textContent = post.following ? "已关注" : "关注帖子";
    followBtn.append(followTxt);
    followBtn.addEventListener("click", () => togglePostRelation("follow", followBtn));

    const bookmarkBtn = document.createElement("button");
    bookmarkBtn.type = "button";
    bookmarkBtn.className = `btn btn-sm ${post.bookmarked ? "btn-amber" : "btn-outline"}`;
    bookmarkBtn.setAttribute("aria-pressed", String(Boolean(post.bookmarked)));
    bookmarkBtn.title = post.bookmarked ? "点击取消收藏" : "收藏到「我的收藏」";
    bookmarkBtn.append(ICONS.bookmark());
    const bmTxt = document.createElement("span");
    bmTxt.textContent = post.bookmarked ? "已收藏" : "收藏帖子";
    bookmarkBtn.append(bmTxt);
    bookmarkBtn.addEventListener("click", () => togglePostRelation("bookmark", bookmarkBtn));

    leftActions.append(followBtn, bookmarkBtn);
    actions.append(leftActions);

    if (isAuthor) {
      const rightActions = document.createElement("div");
      rightActions.className = "action-group";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary btn-sm";
      editBtn.textContent = "编辑帖子";
      editBtn.addEventListener("click", () => openEditPostModal(post));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger-outline btn-sm";
      delBtn.textContent = "删除帖子";
      delBtn.addEventListener("click", () => {
        openConfirm(
          "确认删除帖子",
          "删除帖子会一并清理其全部评论、关注、收藏和相关论坛通知（不影响私聊记录）。删除后不可恢复，是否继续？",
          () => deleteCurrentPost(post.id)
        );
      });

      rightActions.append(editBtn, delBtn);
      actions.append(rightActions);
    }

    const parts = [gameBanner, header];
    if (squadCard) parts.push(squadCard);
    parts.push(body, actions);
    els.postDetailCard.replaceChildren(...parts);
    els.detailCommentCount.textContent = `共 ${post.commentCount} 条评论`;
    renderBestAnswerCard();
  }

  function renderBestAnswerCard() {
    if (!els.bestAnswerSlot) return;
    const post = state.currentPost;
    const qa = state.currentPostQa;
    if (!post || !qa || !qa.acceptedComment) {
      els.bestAnswerSlot.hidden = true;
      els.bestAnswerSlot.replaceChildren();
      return;
    }
    const acc = qa.acceptedComment;
    const isPostAuthor = Boolean(state.user && state.user.id === post.authorId);
    const likeInfo = (qa.commentLikes && qa.commentLikes[String(acc.id)]) || { count: 0, liked: false };

    const card = document.createElement("div");
    card.className = "best-answer-card";

    const head = document.createElement("div");
    head.className = "best-answer-head";
    const badge = document.createElement("span");
    badge.className = "best-answer-badge";
    badge.textContent = "✓ 楼主采纳的最佳答案";

    const headOps = document.createElement("div");
    headOps.className = "action-group";
    const locateBtn = document.createElement("button");
    locateBtn.type = "button";
    locateBtn.className = "btn btn-outline btn-xs";
    locateBtn.textContent = "定位原回复";
    locateBtn.addEventListener("click", () => {
      state.commentFilter = "all";
      state.highlightCommentId = acc.id;
      renderComments();
    });
    headOps.append(locateBtn);

    if (isPostAuthor) {
      const unacceptBtn = document.createElement("button");
      unacceptBtn.type = "button";
      unacceptBtn.className = "btn btn-ghost btn-xs";
      unacceptBtn.textContent = "取消采纳";
      unacceptBtn.addEventListener("click", () => cancelAcceptedAnswer(post.id, unacceptBtn));
      headOps.append(unacceptBtn);
    }
    head.append(badge, headOps);

    const body = document.createElement("p");
    body.className = "best-answer-body";
    body.textContent = acc.content;

    const foot = document.createElement("div");
    foot.className = "best-answer-foot";
    const authorWrap = document.createElement("div");
    authorWrap.className = "comment-author-wrap";
    const authorLabel = getUserLabel(acc.authorId);
    authorWrap.append(createAvatarEl(acc.authorId, authorLabel, "avatar-xs"));
    const aSpan = document.createElement("span");
    aSpan.textContent = `回答者：${authorLabel}`;
    authorWrap.append(aSpan);
    const likeTag = document.createElement("span");
    likeTag.className = "mono";
    likeTag.textContent = `👍 ${likeInfo.count} 人觉得有帮助`;
    foot.append(authorWrap, likeTag);

    card.append(head, body, foot);
    els.bestAnswerSlot.replaceChildren(card);
    els.bestAnswerSlot.hidden = false;
  }

  async function acceptAnswer(postId, commentId, triggerBtn) {
    if (!requireLogin("请先登录后再采纳最佳答案。", () => acceptAnswer(postId, commentId, triggerBtn))) return;
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api("POST", `/api/posts/${postId}/accepted-answer`, { commentId });
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (!state.currentPost || state.currentPost.id !== postId) return;
    state.currentPost = res.post;
    state.currentPostQa = res.qa;
    renderPostDetail();
    renderComments();
    showToast("已采纳为最佳答案！", "success");
    burstParticles(triggerBtn, ["#1ed760", "#00e5ff"]);
  }

  async function cancelAcceptedAnswer(postId, triggerBtn) {
    if (!requireLogin("请先登录后再操作。", () => cancelAcceptedAnswer(postId, triggerBtn))) return;
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api("DELETE", `/api/posts/${postId}/accepted-answer`, {});
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (!state.currentPost || state.currentPost.id !== postId) return;
    state.currentPost = res.post;
    state.currentPostQa = res.qa;
    renderPostDetail();
    renderComments();
    showToast("已取消最佳答案采纳。", "info");
  }

  async function toggleCommentLike(postId, commentId, currentlyLiked, triggerBtn) {
    if (!requireLogin("请先登录后再点赞回复。", () => toggleCommentLike(postId, commentId, currentlyLiked, triggerBtn))) return;
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api(currentlyLiked ? "DELETE" : "POST", `/api/posts/${postId}/comments/${commentId}/like`, {});
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (!state.currentPost || state.currentPost.id !== postId) return;
    if (!state.currentPostQa) {
      state.currentPostQa = { isQaBoard: state.currentPost.boardId === 3, status: null, acceptedCommentId: null, acceptedComment: null, commentLikes: {}, topHelpfulCommentIds: [] };
    }
    state.currentPostQa.commentLikes[String(commentId)] = { count: res.likeCount, liked: res.liked };
    const ranked = Object.entries(state.currentPostQa.commentLikes)
      .map(([cid, info]) => ({ id: Number(cid), count: info.count || 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => (b.count - a.count) || (a.id - b.id));
    state.currentPostQa.topHelpfulCommentIds = ranked.slice(0, 3).map((x) => x.id);
    renderBestAnswerCard();
    renderComments();
  }

  async function togglePostRelation(type, btn) {
    const post = state.currentPost;
    if (!post) return;
    if (!requireLogin("请先登录后再关注或收藏帖子。", async () => {
      if (state.view !== "postDetail" || state.currentPostId !== post.id) return;
      await loadPostDetail(post.id);
      if (state.currentPost?.id !== post.id || (type === "follow" ? state.currentPost.following : state.currentPost.bookmarked)) return;
      await togglePostRelation(type, btn);
    })) return;

    const targetPostId = post.id;
    const active = type === "follow" ? post.following : post.bookmarked;
    btn.disabled = true;
    const res = await api(active ? "DELETE" : "POST", `/api/posts/${targetPostId}/${type}`, {});
    btn.disabled = false;

    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (!state.currentPost || state.currentPost.id !== targetPostId) return;
    state.currentPost = res.post;
    renderPostDetail();
    if (!active) {
      burstParticles(btn, type === "follow" ? ["#1ed760", "#00e5ff"] : ["#f5b335", "#ff3b6b"]);
    }
    showToast(
      type === "follow" ? (active ? "已取消关注。" : "已关注帖子！") : (active ? "已取消收藏。" : "已收藏帖子！"),
      "success"
    );
    refreshBadges();
  }

  async function deleteCurrentPost(postId) {
    const res = await api("DELETE", `/api/posts/${postId}`, {});
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    removeRecentPost(postId);
    syncPostChangeAcrossUI("delete", postId);
    showToast("帖子已删除。", "success");
    await refreshBadges();
    await navigateTo(state.returnView || "forum");
  }

  function buildThreadedComments(comments) {
    const byId = new Map(comments.map((c) => [c.id, c]));
    const childrenMap = new Map();
    const roots = [];
    for (const c of comments) {
      if (c.parentId !== null && byId.has(c.parentId)) {
        let arr = childrenMap.get(c.parentId);
        if (!arr) {
          arr = [];
          childrenMap.set(c.parentId, arr);
        }
        arr.push(c);
      } else {
        roots.push(c);
      }
    }

    const ordered = [];
    const visit = (node, depth) => {
      ordered.push({ comment: node, depth, parent: node.parentId ? byId.get(node.parentId) : null });
      const kids = childrenMap.get(node.id) || [];
      for (const kid of kids) visit(kid, depth + 1);
    };
    for (const root of roots) visit(root, 0);
    return ordered;
  }

  function renderReplyBanner() {
    if (state.replyParentId) {
      els.replyTargetText.textContent = `正在回复：${state.replyParentLabel}`;
      els.replyBanner.hidden = false;
    } else {
      els.replyBanner.hidden = true;
    }
  }

  function renderComments() {
    const post = state.currentPost;
    const comments = state.currentComments;
    if (!post) return;

    for (const btn of els.commentFilterBtns) {
      btn.classList.toggle("is-active", btn.dataset.commentFilter === state.commentFilter);
    }

    const threadedAll = buildThreadedComments(comments);
    const threaded =
      state.commentFilter === "op"
        ? threadedAll.filter((entry) => entry.comment.authorId === post.authorId)
        : threadedAll;

    if (threaded.length === 0) {
      const box = document.createElement("div");
      box.className = "empty-box";
      const p = document.createElement("p");
      p.textContent =
        state.commentFilter === "op" && comments.length > 0
          ? "楼主暂未在评论区追加回复，切换“全部”可查看其他玩家讨论。"
          : "还没有评论，抢先发表第一条讨论吧。";
      box.append(p);
      els.commentList.replaceChildren(box);
      return;
    }

    let highlightNode = null;
    const qaInfo = state.currentPostQa || { acceptedCommentId: null, commentLikes: {}, topHelpfulCommentIds: [] };
    const isPostAuthor = Boolean(state.user && state.user.id === post.authorId);
    const nodes = threaded.map(({ comment, depth, parent }) => {
      const isAccepted = qaInfo.acceptedCommentId === comment.id;
      const likeState = (qaInfo.commentLikes && qaInfo.commentLikes[String(comment.id)]) || { count: 0, liked: false };
      const isTopHelpful = (post.boardId === 2 || post.boardId === 3) && likeState.count > 0 && (qaInfo.topHelpfulCommentIds || []).includes(comment.id) && !isAccepted;
      const item = document.createElement("div");
      item.className = `comment-item ${depth > 0 ? "is-reply" : ""} ${isAccepted ? "is-accepted" : ""}`.trim();
      item.id = `comment-${comment.id}`;
      item.style.setProperty("--indent", String(Math.min(depth, 4)));
      if (state.highlightCommentId === comment.id) {
        item.classList.add("is-highlight");
        highlightNode = item;
      }

      const head = document.createElement("div");
      head.className = "comment-head";

      const authorName = getUserLabel(comment.authorId);
      const who = document.createElement("div");
      who.className = "comment-author-wrap";
      const av = createAvatarEl(comment.authorId, authorName, "avatar-sm");
      const authorEl = document.createElement("span");
      authorEl.className = "comment-author";
      authorEl.textContent = authorName;
      who.append(av, authorEl);

      if (comment.authorId === post.authorId) {
        const opBadge = document.createElement("span");
        opBadge.className = "pill";
        opBadge.textContent = "楼主";
        who.append(opBadge);
      }
      if (isAccepted) {
        const accBadge = document.createElement("span");
        accBadge.className = "qa-status-pill is-solved";
        accBadge.textContent = "✓ 最佳答案";
        who.append(accBadge);
      } else if (isTopHelpful) {
        const helpBadge = document.createElement("span");
        helpBadge.className = "helpful-badge";
        helpBadge.textContent = "★ 优质回复";
        who.append(helpBadge);
      }
      if (parent) {
        const replyRef = document.createElement("span");
        replyRef.className = "comment-reply-ref";
        replyRef.textContent = `回复 @${getUserLabel(parent.authorId)}`;
        who.append(replyRef);
      }

      const ops = document.createElement("div");
      ops.className = "action-group";

      const likeBtn = document.createElement("button");
      likeBtn.type = "button";
      likeBtn.className = `comment-like-btn ${likeState.liked ? "is-liked" : ""}`.trim();
      likeBtn.setAttribute("aria-pressed", String(Boolean(likeState.liked)));
      likeBtn.title = likeState.liked ? "取消点赞" : "觉得有帮助";
      likeBtn.textContent = `${likeState.liked ? "👍" : "赞"} ${likeState.count}`;
      likeBtn.addEventListener("click", () => toggleCommentLike(post.id, comment.id, Boolean(likeState.liked), likeBtn));
      ops.append(likeBtn);

      if (post.boardId === 3 && isPostAuthor) {
        const accBtn = document.createElement("button");
        accBtn.type = "button";
        accBtn.className = isAccepted ? "btn btn-ghost btn-xs" : "btn btn-emerald btn-xs";
        accBtn.textContent = isAccepted ? "取消采纳" : (qaInfo.acceptedCommentId ? "换为最佳" : "采纳答案");
        accBtn.addEventListener("click", () => {
          if (isAccepted) {
            cancelAcceptedAnswer(post.id, accBtn);
          } else if (qaInfo.acceptedCommentId) {
            openConfirm(
              "更换最佳答案",
              "该问题已采纳其他回复，是否将最佳答案更换为这条回复？",
              () => acceptAnswer(post.id, comment.id, accBtn),
              { confirmLabel: "确认更换", confirmClass: "btn btn-primary" }
            );
          } else {
            acceptAnswer(post.id, comment.id, accBtn);
          }
        });
        ops.append(accBtn);
      }

      const replyBtn = document.createElement("button");
      replyBtn.type = "button";
      replyBtn.className = "btn btn-ghost btn-xs";
      replyBtn.textContent = "回复";
      replyBtn.addEventListener("click", () => {
        const activateReply = () => {
          if (state.view !== "postDetail" || !state.currentPost || state.currentPost.id !== post.id) return;
          saveCurrentCommentDraft();
          state.replyParentId = comment.id;
          state.replyParentLabel = `@${authorName}（#${comment.id}）`;
          renderReplyBanner();
          loadCommentDraftFor(post.id, comment.id);
          els.commentInput.focus();
        };
        if (!requireLogin("请先登录后再回复评论。", async () => {
          await loadPostDetail(post.id);
          activateReply();
        })) return;
        activateReply();
      });
      ops.append(replyBtn);

      const isSelf = Boolean(state.user && state.user.id === comment.authorId);
      if (!isSelf) {
        const dmBtn = document.createElement("button");
        dmBtn.type = "button";
        dmBtn.className = "btn btn-accent btn-xs";
        dmBtn.textContent = "私聊";
        dmBtn.addEventListener("click", () => startDirectChat(comment.authorId, post));
        ops.append(dmBtn);
      }

      const canDelete = Boolean(state.user && (state.user.id === comment.authorId || state.user.id === post.authorId));
      if (canDelete) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-danger-outline btn-xs";
        delBtn.textContent = "删除";
        delBtn.addEventListener("click", () => {
          openConfirm(
            "确认删除评论",
            "删除该评论会一并移除其下所有后代回复以及相关评论/回复通知，是否继续？",
            () => deleteComment(post.id, comment.id)
          );
        });
        ops.append(delBtn);
      }

      head.append(who, ops);

      const content = document.createElement("p");
      content.className = "comment-content";
      content.textContent = comment.content;

      item.append(head, content);
      return item;
    });

    els.commentList.replaceChildren(...nodes);
    if (highlightNode) {
      highlightNode.scrollIntoView({ behavior: isReducedMotion() ? "auto" : "smooth", block: "center" });
    }
  }

  async function deleteComment(postId, commentId) {
    const res = await api("DELETE", `/api/posts/${postId}/comments/${commentId}`, {});
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (state.replyParentId === commentId) {
      state.replyParentId = null;
      state.replyParentLabel = "";
      renderReplyBanner();
    }
    showToast("评论及其子回复已删除。", "success");
    await loadPostDetail(postId);
    refreshBadges();
  }

  /* ---------- My Space 1 & 2: Following & Bookmarks (Rich Empty States + Recommendations) ---------- */
  async function buildRichRelationEmptyState(kind, isGuest) {
    const isFollow = kind === "following";
    const shell = document.createElement("div");
    shell.className = "empty-rich-shell";

    const hero = document.createElement("div");
    hero.className = "empty-hero";
    const mSlot = document.createElement("div");
    mSlot.className = "empty-hero-mascot";
    mSlot.append(createViosMascot("idle"));

    const copy = document.createElement("div");
    copy.className = "empty-hero-copy";
    const h3 = document.createElement("h3");
    h3.textContent = isGuest
      ? (isFollow ? "登录后查看关注的帖子" : "登录后查看收藏")
      : (isFollow ? "还没有关注的帖子" : "收藏第一篇攻略吧");
    const p = document.createElement("p");
    p.textContent = isFollow
      ? "在帖子里点「关注」，下次从这里接着看回复。"
      : "在帖子里点「收藏」，就能按版块找回它。";

    const ctaRow = document.createElement("div");
    ctaRow.className = "action-group";
    ctaRow.style.flexWrap = "wrap";
    if (isGuest) {
      const loginBtn = document.createElement("button");
      loginBtn.type = "button";
      loginBtn.className = "btn btn-primary btn-sm";
      loginBtn.textContent = "立即登录 / 注册";
      loginBtn.addEventListener("click", () => openAuthModal("login"));
      ctaRow.append(loginBtn);
    } else {
      const postBtn = document.createElement("button");
      postBtn.type = "button";
      postBtn.className = "btn btn-primary btn-sm";
      postBtn.textContent = isFollow ? "看热门讨论" : "逛攻略区";
      postBtn.addEventListener("click", () => browseForum({ boardId: isFollow ? "" : 2, sort: "hot" }));
      ctaRow.append(postBtn);
    }

    copy.append(h3, p, ctaRow);
    hero.append(mSlot, copy);
    shell.append(hero);

    // Fetch real community posts to recommend (zero fabricated posts!)
    const queryPath = isFollow ? "/api/posts?sort=hot&pageSize=4" : "/api/posts?boardId=2&sort=hot&pageSize=4";
    let recRes = await api("GET", queryPath);
    if (!isFollow && recRes.ok && recRes.posts.length === 0) {
      recRes = await api("GET", "/api/posts?sort=hot&pageSize=4");
    }

    if (recRes.ok && recRes.posts.length > 0) {
      await ensureUsersLoaded(recRes.posts.map((item) => item.authorId));
      const secHead = document.createElement("div");
      secHead.className = "empty-section-head";
      const h4 = document.createElement("h4");
      h4.textContent = isFollow ? "热门讨论" : "值得收藏的帖子";
      secHead.append(h4);

      const grid = document.createElement("div");
      grid.className = "empty-recs-grid";

      for (const post of recRes.posts) {
        const card = document.createElement("div");
        card.className = "empty-rec-card";

        const topTags = document.createElement("div");
        topTags.className = "meta-tags";
        const gPill = document.createElement("span");
        gPill.className = "pill pill-game-chip";
        const gImg = document.createElement("img");
        gImg.className = "pill-game-thumb";
        gImg.src = getGameCoverUrl(post.gameId);
        gImg.alt = "";
        const gTxt = document.createElement("span");
        gTxt.textContent = getGameName(post.gameId);
        gPill.append(gImg, gTxt);
        const bPill = document.createElement("span");
        bPill.className = "pill pill-outline";
        bPill.textContent = getBoardName(post.boardId);
        topTags.append(gPill, bPill);

        const titleBtn = document.createElement("button");
        titleBtn.type = "button";
        titleBtn.className = "empty-rec-title";
        titleBtn.textContent = post.title;
        titleBtn.addEventListener("click", () => navigateTo("postDetail", { postId: post.id, returnView: kind }));

        const exc = document.createElement("p");
        exc.className = "empty-rec-excerpt";
        exc.textContent = post.content;

        const footer = document.createElement("div");
        footer.className = "empty-rec-footer";
        const meta = document.createElement("span");
        meta.className = "muted";
        meta.style.fontSize = "12px";
        meta.textContent = `${getUserLabel(post.authorId)} · ${post.commentCount} 评论`;

        const actBtn = document.createElement("button");
        actBtn.type = "button";
        const already = isFollow ? post.following : post.bookmarked;
        actBtn.className = `btn btn-xs ${already ? "btn-secondary" : isFollow ? "btn-emerald" : "btn-amber"}`;
        actBtn.textContent = already ? (isFollow ? "已关注" : "已收藏") : isFollow ? "+ 一键关注" : "+ 一键收藏";
        actBtn.disabled = already;
        const addRelation = async () => {
          if (!requireLogin(isFollow ? "登录后继续关注这篇讨论。" : "登录后继续收藏这篇内容。", addRelation)) return;
          actBtn.disabled = true;
          const res = await api("POST", `/api/posts/${post.id}/${isFollow ? "follow" : "bookmark"}`, {});
          if (res.error === "ALREADY_FOLLOWING" || res.error === "ALREADY_BOOKMARKED") {
            showToast(isFollow ? "已经关注过这篇帖子。" : "已经收藏过这篇帖子。", "info");
            await loadRelationList(kind);
            return;
          }
          if (!res.ok) {
            actBtn.disabled = false;
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          burstParticles(actBtn, isFollow ? ["#1ed760", "#00e5ff"] : ["#f5b335", "#ff3b6b"]);
          showToast(isFollow ? "已关注！已加入「我的关注」。" : "已收藏！已加入「我的收藏」。", "success");
          await loadRelationList(kind);
          refreshBadges();
        };
        actBtn.addEventListener("click", addRelation);

        footer.append(meta, actBtn);
        card.append(topTags, titleBtn, exc, footer);
        grid.append(card);
      }

      shell.append(secHead, grid);
      return shell;
    }

    // Offer game entry points when there are no posts to recommend.
    const gameHead = document.createElement("div");
    gameHead.className = "empty-section-head";
    const gh4 = document.createElement("h4");
    gh4.textContent = isFollow ? "从游戏社区开始" : "按版块或游戏浏览";
    gameHead.append(gh4);
    shell.append(gameHead);

    if (!isFollow) {
      const boardBar = document.createElement("div");
      boardBar.className = "teaser-board-pills";
      boardBar.style.marginTop = "0";
      for (const b of state.boards) {
        const bBtn = document.createElement("button");
        bBtn.type = "button";
        bBtn.className = "teaser-board-btn";
        bBtn.textContent = b.name;
        bBtn.addEventListener("click", () => browseForum({ boardId: b.id }));
        boardBar.append(bBtn);
      }
      shell.append(boardBar);
    }

    shell.append(buildRealGamesExploreGrid(4, "forum"));
    return shell;
  }

  function renderBookmarksCategoryBar() {
    if (!els.bookmarksCategoryBar) return;
    if (!state.user || state.bookmarkedPostsCache.length === 0) {
      els.bookmarksCategoryBar.hidden = true;
      els.bookmarksCategoryBar.replaceChildren();
      return;
    }

    const counts = new Map();
    for (const p of state.bookmarkedPostsCache) {
      counts.set(p.boardId, (counts.get(p.boardId) || 0) + 1);
    }

    const btns = [];
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `board-tab ${state.bookmarkCategory === "" ? "is-active" : ""}`;
    allBtn.textContent = `全部收藏 (${state.bookmarkedPostsCache.length})`;
    allBtn.addEventListener("click", () => {
      state.bookmarkCategory = "";
      renderBookmarksListFromCache();
    });
    btns.push(allBtn);

    for (const b of state.boards) {
      const c = counts.get(b.id) || 0;
      if (c === 0) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `board-tab ${state.bookmarkCategory === String(b.id) ? "is-active" : ""}`;
      btn.textContent = `${b.name} (${c})`;
      btn.addEventListener("click", () => {
        state.bookmarkCategory = String(b.id);
        renderBookmarksListFromCache();
      });
      btns.push(btn);
    }
    els.bookmarksCategoryBar.replaceChildren(...btns);
    els.bookmarksCategoryBar.hidden = false;
  }

  /* ---------- Module 6: Personal Guide Knowledge Base UI ---------- */
  function openKbFolderModal(editingFolder = null) {
    if (!requireLogin("请先登录后再管理收藏夹。", () => openKbFolderModal(editingFolder))) return;
    state.kb.editingFolderId = editingFolder ? editingFolder.id : null;
    els.kbFolderTitle.textContent = editingFolder ? "重命名收藏夹" : "新建收藏夹";
    els.kbFolderNameInput.value = editingFolder ? editingFolder.name : "";
    els.kbFolderError.hidden = true;
    openModal(els.kbFolderModal);
    els.kbFolderNameInput.focus();
  }

  function openKbMetaModal(item) {
    if (!requireLogin("请先登录后再整理笔记和分类。", () => openKbMetaModal(item))) return;
    state.kb.editingPostId = item.post.id;
    els.kbMetaPostTitle.textContent = `帖子：《${item.post.title}》`;
    els.kbMetaError.hidden = true;

    const opts = [document.createElement("option")];
    opts[0].value = "";
    opts[0].textContent = "未分类";
    for (const f of state.kb.folders || []) {
      const o = document.createElement("option");
      o.value = String(f.id);
      o.textContent = f.name;
      opts.push(o);
    }
    els.kbMetaFolderSelect.replaceChildren(...opts);
    els.kbMetaFolderSelect.value = item.meta && item.meta.folderId !== null ? String(item.meta.folderId) : "";
    els.kbMetaTagsInput.value = (item.meta && item.meta.tags && item.meta.tags.length) ? item.meta.tags.join(", ") : "";
    els.kbMetaNoteInput.value = (item.meta && item.meta.note) || "";
    updateCharCounter(els.kbMetaNoteInput, els.kbMetaNoteCount, 500);
    openModal(els.kbMetaModal);
    els.kbMetaNoteInput.focus();
  }

  function renderKbFolderBar() {
    if (!els.kbFolderBar || !state.user) return;
    const nodes = [];
    const mkChip = (val, label) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = state.kb.folderId === val;
      btn.className = `kb-folder-chip ${active ? "is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(active));
      btn.textContent = label;
      btn.addEventListener("click", () => {
        if (state.kb.folderId === val) return;
        state.kb.folderId = val;
        loadRelationList("bookmarks");
      });
      return btn;
    };
    nodes.push(mkChip("", `全部收藏 (${state.kb.totalCount})`));
    nodes.push(mkChip("uncategorized", `未分类 (${state.kb.uncategorizedCount})`));
    for (const f of state.kb.folders || []) {
      nodes.push(mkChip(String(f.id), `📁 ${f.name} (${f.count})`));
    }

    const activeFolder = (state.kb.folders || []).find((f) => String(f.id) === state.kb.folderId);
    if (activeFolder) {
      const ops = document.createElement("div");
      ops.className = "kb-folder-ops";
      const renBtn = document.createElement("button");
      renBtn.type = "button";
      renBtn.className = "btn btn-ghost btn-xs";
      renBtn.textContent = "重命名";
      renBtn.addEventListener("click", () => openKbFolderModal(activeFolder));
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger-outline btn-xs";
      delBtn.textContent = "删除夹";
      delBtn.addEventListener("click", () => {
        openConfirm(
          "确认删除收藏夹",
          `删除收藏夹「${activeFolder.name}」仅移除分类，里面的收藏帖和个人笔记都会保留在「未分类」中。是否继续？`,
          async () => {
            const res = await api("DELETE", `/api/me/bookmark-folders/${activeFolder.id}`, {});
            if (!res.ok) {
              showToast(formatError(res.error, res.message), "error");
              return;
            }
            state.kb.folderId = "";
            showToast("收藏夹已删除，原收藏均已保留。", "success");
            await loadRelationList("bookmarks");
          }
        );
      });
      ops.append(renBtn, delBtn);
      nodes.push(ops);
    }

    els.kbFolderBar.replaceChildren(...nodes);
    els.kbFolderBar.hidden = false;
  }

  function renderKbTagSelector() {
    if (!els.kbTagSelect) return;
    const opts = [document.createElement("option")];
    opts[0].value = "";
    opts[0].textContent = "全部标签";
    for (const t of state.kb.tags || []) {
      const o = document.createElement("option");
      o.value = t.tag;
      o.textContent = `#${t.tag} (${t.count})`;
      opts.push(o);
    }
    els.kbTagSelect.replaceChildren(...opts);
    els.kbTagSelect.value = state.kb.tag || "";
  }

  function createKnowledgeCard(item) {
    const card = createPostCard(item.post, "bookmarks");
    const mainEl = card.querySelector(".post-card-main");
    if (!mainEl) return card;

    const meta = item.meta || { folderId: null, note: "", tags: [] };
    const folderObj = (state.kb.folders || []).find((f) => f.id === meta.folderId);

    const kbBox = document.createElement("div");
    kbBox.className = "kb-meta-box";

    const topRow = document.createElement("div");
    topRow.className = "kb-meta-top";
    const folderPill = document.createElement("span");
    folderPill.className = "pill pill-outline";
    folderPill.textContent = folderObj ? `📁 ${folderObj.name}` : "未分类";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-outline btn-xs";
    editBtn.textContent = meta.note || (meta.tags && meta.tags.length) ? "编辑笔记 / 分类" : "+ 添加笔记 / 分类";
    editBtn.addEventListener("click", () => openKbMetaModal(item));
    topRow.append(folderPill, editBtn);
    kbBox.append(topRow);

    if (meta.note) {
      const noteP = document.createElement("p");
      noteP.className = "kb-note-preview";
      noteP.textContent = `笔记：${meta.note}`;
      kbBox.append(noteP);
    }
    if (meta.tags && meta.tags.length > 0) {
      const tagsRow = document.createElement("div");
      tagsRow.className = "kb-tags-row";
      for (const t of meta.tags) {
        const tb = document.createElement("button");
        tb.type = "button";
        tb.className = "kb-tag-btn";
        tb.textContent = `#${t}`;
        tb.addEventListener("click", () => {
          state.kb.tag = state.kb.tag === t ? "" : t;
          loadRelationList("bookmarks");
        });
        tagsRow.append(tb);
      }
      kbBox.append(tagsRow);
    }
    mainEl.append(kbBox);
    return card;
  }

  function renderBookmarksListFromCache() {
    if (!state.bookmarkedPostsCache.some(p => String(p.boardId) === state.bookmarkCategory)) {
      state.bookmarkCategory = "";
    }
    renderBookmarksCategoryBar();
    const items = state.kb.items || [];
    const filtered = state.bookmarkCategory
      ? items.filter((it) => String(it.post.boardId) === state.bookmarkCategory)
      : items;
    if (filtered.length === 0) {
      const box = document.createElement("div");
      box.className = "empty-box";
      const p = document.createElement("p");
      p.textContent = "当前收藏夹或筛选条件下暂无收藏帖子。";
      box.append(p);
      els.bookmarksList.replaceChildren(box);
      return;
    }
    els.bookmarksList.replaceChildren(...filtered.map((item) => createKnowledgeCard(item)));
  }

  async function loadRelationList(kind) {
    const seqKey = kind === "following" ? "following" : "bookmarks";
    const reqSeq = ++state.seqs[seqKey];
    const container = kind === "following" ? els.followingList : els.bookmarksList;

    if (kind === "bookmarks" && els.bookmarksCategoryBar) {
      els.bookmarksCategoryBar.hidden = true;
    }

    if (!state.user || !state.token) {
      if (kind === "bookmarks") {
        if (els.kbFolderBar) els.kbFolderBar.hidden = true;
        if (els.kbFilterBar) els.kbFilterBar.hidden = true;
        if (els.kbNewFolderBtn) els.kbNewFolderBtn.hidden = true;
      }
      renderSkeletonList(container, 2);
      const emptyEl = await buildRichRelationEmptyState(kind, true);
      if (reqSeq !== state.seqs[seqKey]) return;
      container.replaceChildren(emptyEl);
      return;
    }

    renderSkeletonList(container, 3);
    if (kind === "bookmarks") {
      const params = new URLSearchParams();
      if (state.kb.folderId) params.set("folderId", state.kb.folderId);
      if (state.kb.tag) params.set("tag", state.kb.tag);
      if (state.kb.q.trim()) params.set("q", state.kb.q.trim());
      const res = await api("GET", `/api/me/knowledge?${params.toString()}`);
      if (reqSeq !== state.seqs[seqKey]) return;
      if (!res.ok) {
        container.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), () => loadRelationList("bookmarks")));
        return;
      }
      state.kb.folders = res.folders || [];
      state.kb.tags = res.tags || [];
      state.kb.items = res.items || [];
      state.kb.totalCount = res.totalCount || 0;
      state.kb.uncategorizedCount = res.uncategorizedCount || 0;
      state.bookmarkedPostsCache = state.kb.items.map((it) => it.post);
      if (els.kbNewFolderBtn) els.kbNewFolderBtn.hidden = false;
      renderKbFolderBar();
      renderKbTagSelector();
      if (els.kbFilterBar) els.kbFilterBar.hidden = state.kb.totalCount === 0 && !state.kb.q && !state.kb.tag;
      if (els.kbSearchInput) els.kbSearchInput.value = state.kb.q;

      await ensureUsersLoaded(state.kb.items.map((it) => it.post.authorId));
      if (reqSeq !== state.seqs[seqKey]) return;

      if (state.kb.totalCount === 0) {
        const emptyEl = await buildRichRelationEmptyState("bookmarks", false);
        if (reqSeq !== state.seqs[seqKey]) return;
        container.replaceChildren(emptyEl);
        return;
      }
      renderBookmarksListFromCache();
      return;
    }

    const res = await api("GET", "/api/me/following?activity=1");
    if (reqSeq !== state.seqs[seqKey]) return;

    if (!res.ok) {
      container.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), () => loadRelationList(kind)));
      return;
    }

    await ensureUsersLoaded(res.posts.flatMap(p =>
      p.latestComment ? [p.authorId, p.latestComment.authorId] : [p.authorId]
    ));
    if (reqSeq !== state.seqs[seqKey]) return;

    if (res.posts.length === 0) {
      const emptyEl = await buildRichRelationEmptyState(kind, false);
      if (reqSeq !== state.seqs[seqKey]) return;
      container.replaceChildren(emptyEl);
      return;
    }

    container.replaceChildren(...res.posts.map((post) => createPostCard(post, kind)));
  }

  /* ---------- My Space 3: Direct Messages + Vios Bot Assistant + Context Card ---------- */
  async function startDirectChat(peerId, postContext = null, options = {}) {
    if (!requireLogin("请先登录后再发起私聊。", () => startDirectChat(peerId, postContext, options))) return;
    if (state.user.id === peerId) {
      showToast(formatError("SELF_MESSAGE"), "error");
      return;
    }

    let resolvedPost = postContext;
    const isSquadOwnerContact = Boolean(
      postContext &&
      postContext.id &&
      (options.fromSquadContact || (Number(postContext.boardId) === 4 && postContext.authorId === peerId))
    );

    if (isSquadOwnerContact) {
      const expectedStatus = options.expectedStatus || getRecruitStatus(postContext) || "open";
      const freshRes = await api("GET", `/api/posts/${postContext.id}`);
      if (!freshRes.ok) {
        if (freshRes.error === "NOT_FOUND") {
          syncPostChangeAcrossUI("delete", postContext.id);
          if (state.view === "postDetail" && state.currentPostId === postContext.id) {
            loadPostDetail(postContext.id);
          }
          openConfirm(
            "组队帖已不存在",
            "该组队帖已被删除，无法按原组队帖联系。是否仍要发起普通私聊？",
            () => navigateTo("chats", { peerId, postContext: null }),
            { confirmLabel: "发起普通私聊", confirmClass: "btn btn-primary" }
          );
          return;
        }
        showToast(formatError(freshRes.error, freshRes.message), "error");
        return;
      }

      resolvedPost = freshRes.post;
      syncPostChangeAcrossUI("fresh_post", resolvedPost);
      if (state.view === "postDetail" && state.currentPost && state.currentPost.id === resolvedPost.id) {
        state.currentPost = resolvedPost;
        renderPostDetail();
      }

      const freshStatus = getRecruitStatus(resolvedPost) || "open";
      const ctx = {
        postId: resolvedPost.id,
        title: resolvedPost.title,
        gameId: resolvedPost.gameId,
        boardId: resolvedPost.boardId,
        recruitStatus: freshStatus
      };

      if (expectedStatus === "open" && freshStatus !== "open") {
        const statusLabel = (RECRUIT_STATUS_META[freshStatus] || RECRUIT_STATUS_META.closed).label;
        openConfirm(
          "招募状态已更新",
          `该组队帖最新状态已变更为「${statusLabel}」，当前可能已无空位。是否仍要发起普通私聊咨询楼主？`,
          () => navigateTo("chats", { peerId, postContext: ctx }),
          { confirmLabel: "继续普通私聊", confirmClass: "btn btn-primary" }
        );
        return;
      }

      navigateTo("chats", { peerId, postContext: ctx });
      return;
    }

    const ctx = resolvedPost
      ? {
          postId: resolvedPost.id,
          title: resolvedPost.title,
          gameId: resolvedPost.gameId,
          boardId: resolvedPost.boardId,
          recruitStatus: Number(resolvedPost.boardId) === 4 ? (getRecruitStatus(resolvedPost) || "open") : ""
        }
      : null;
    navigateTo("chats", { peerId, postContext: ctx });
  }

  function renderChatBotStage() {
    if (!els.chatThreadEmpty) return;

    const banner = document.createElement("div");
    banner.className = "chat-bot-banner";
    const avSlot = document.createElement("div");
    avSlot.className = "chat-bot-avatar";
    avSlot.append(createViosMascot("bot"));

    const intro = document.createElement("div");
    const badge = document.createElement("span");
    badge.className = "chat-bot-badge";
    const dot = document.createElement("span");
    dot.className = "chat-bot-live-dot";
    const bTxt = document.createElement("span");
    bTxt.textContent = "小核 · 约局向导";
    badge.append(dot, bTxt);

    const h3 = document.createElement("h3");
    h3.style.margin = "0 0 4px";
    h3.style.fontSize = "16px";
    h3.textContent = "想约队友一起玩吗？";
    const p = document.createElement("p");
    p.className = "small-note";
    p.style.margin = "0";
    p.textContent = "在帖子里点「私聊」，直接和对方约时间。";
    intro.append(badge, h3, p);
    banner.append(avSlot, intro);

    const replyBox = document.createElement("div");
    replyBox.className = "chat-bot-reply-box";
    replyBox.hidden = true;

    const grid = document.createElement("div");
    grid.className = "chat-bot-actions-grid";

    const cardsData = [
      {
        title: "🎯 找队友开黑",
        desc: "看看最新招募",
        action: async () => {
          const sq = await api("GET", "/api/posts?boardId=4&pageSize=3");
          if (sq.ok && sq.posts.length > 0) {
            await ensureUsersLoaded(sq.posts.map((x) => x.authorId));
            const frag = document.createDocumentFragment();
            const head = document.createElement("p");
            head.style.margin = "0 0 8px";
            head.style.fontWeight = "600";
            head.style.color = "var(--text-primary)";
            head.textContent = `共 ${sq.total} 条招募，最近发布的有`;
            frag.append(head);
            const list = document.createElement("div");
            list.className = "action-group";
            list.style.flexWrap = "wrap";
            for (const post of sq.posts) {
              const b = document.createElement("button");
              b.type = "button";
              b.className = "btn btn-outline btn-xs";
              b.textContent = `[${getGameName(post.gameId)}] ${post.title}`;
              b.addEventListener("click", () => navigateTo("postDetail", { postId: post.id, returnView: "chats" }));
              list.append(b);
            }
            frag.append(list);
            replyBox.hidden = false;
            replyBox.replaceChildren(frag);
          } else {
            browseForum({ boardId: 4 });
          }
        }
      },
      {
        title: "⚡ 一句话发起组队",
        desc: "用模板写招募帖",
        action: () => openCreatePostModal({ templateKey: "squad" })
      },
      {
        title: "👋 快捷破冰话术",
        desc: "挑一句开场白",
        action: () => {
          const frag = document.createDocumentFragment();
          const head = document.createElement("p");
          head.style.margin = "0 0 8px";
          head.style.fontWeight = "600";
          head.style.color = "var(--text-primary)";
          head.textContent = "点一句复制开场白";
          frag.append(head);
          const wrap = document.createElement("div");
          wrap.className = "action-group";
          wrap.style.flexWrap = "wrap";
          for (const phrase of CHAT_ICEBREAKERS) {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "icebreaker-chip";
            chip.textContent = phrase;
            chip.addEventListener("click", async () => {
              try {
                await navigator.clipboard.writeText(phrase);
                showToast("已复制开场白。", "success");
              } catch {
                showToast("无法自动复制，请手动选择文字。", "error");
              }
            });
            wrap.append(chip);
          }
          frag.append(wrap);
          replyBox.hidden = false;
          replyBox.replaceChildren(frag);
        }
      },
      {
        title: "🎮 逛热门游戏社区",
        desc: "找玩同款游戏的人",
        action: () => navigateTo("lobby")
      }
    ];

    for (const item of cardsData) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bot-action-card";
      const st = document.createElement("strong");
      st.textContent = item.title;
      const sp = document.createElement("span");
      sp.textContent = item.desc;
      btn.append(st, sp);
      btn.addEventListener("click", item.action);
      grid.append(btn);
    }

    els.chatThreadEmpty.replaceChildren(banner, replyBox, grid);
  }

  function renderChatContextAndIcebreakers() {
    if (state.chatPostContext && state.activeChatPeerId) {
      const ctx = state.chatPostContext;
      const info = document.createElement("div");
      info.className = "chat-context-info";
      const strong = document.createElement("strong");
      strong.textContent = `关联帖子：《${ctx.title}》`;
      const sub = document.createElement("span");
      sub.textContent = `${getGameName(ctx.gameId)} · ${getBoardName(ctx.boardId)}`;
      info.append(strong, sub);
      if (Number(ctx.boardId) === 4 && ctx.recruitStatus) {
        info.append(createRecruitStatusPill(ctx.recruitStatus));
      }

      const ops = document.createElement("div");
      ops.className = "action-group";

      const fillBtn = document.createElement("button");
      fillBtn.type = "button";
      fillBtn.className = "btn btn-emerald btn-xs";
      fillBtn.textContent = "填入开场白";
      fillBtn.addEventListener("click", () => {
        const opener = `你好！看到你在《${getGameName(ctx.gameId)}》发的「${ctx.title}」，方便一起交流/组队吗？`;
        els.chatInput.value = opener;
        updateCharCounter(els.chatInput, els.chatCharCount, 1000);
        saveCurrentChatDraft();
        els.chatInput.focus();
      });

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "btn btn-ghost btn-xs";
      viewBtn.textContent = "看原帖";
      viewBtn.addEventListener("click", () => navigateTo("postDetail", { postId: ctx.postId, returnView: "chats" }));

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "btn btn-ghost btn-xs";
      closeBtn.setAttribute("aria-label", "关闭关联帖子上下文");
      closeBtn.textContent = "×";
      closeBtn.addEventListener("click", () => {
        state.chatPostContext = null;
        renderChatContextAndIcebreakers();
      });

      ops.append(fillBtn, viewBtn, closeBtn);
      els.chatContextCard.replaceChildren(info, ops);
      els.chatContextCard.hidden = false;
    } else {
      els.chatContextCard.hidden = true;
      els.chatContextCard.replaceChildren();
    }

    if (state.activeChatPeerId) {
      const chips = CHAT_ICEBREAKERS.slice(0, 3).map((phrase) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "icebreaker-chip";
        btn.textContent = `👋 ${phrase}`;
        btn.addEventListener("click", () => {
          els.chatInput.value = phrase;
          updateCharCounter(els.chatInput, els.chatCharCount, 1000);
          saveCurrentChatDraft();
          els.chatInput.focus();
        });
        return btn;
      });
      els.chatIcebreakers.replaceChildren(...chips);
      els.chatIcebreakers.hidden = false;
    } else {
      els.chatIcebreakers.hidden = true;
    }
  }

  async function loadChatsView() {
    if (!state.user || !state.token) {
      els.chatsWorkspace.hidden = true;
      els.chatsGuestBox.hidden = false;

      const hero = document.createElement("div");
      hero.className = "empty-hero";
      const mSlot = document.createElement("div");
      mSlot.className = "empty-hero-mascot";
      mSlot.append(createViosMascot("bot"));
      const copy = document.createElement("div");
      copy.className = "empty-hero-copy";
      const h3 = document.createElement("h3");
      h3.textContent = "登录后和队友聊聊";
      const p = document.createElement("p");
      p.textContent = "在帖子里点「私聊」，和对方约个时间。";
      const actions = document.createElement("div");
      actions.className = "action-group";
      const loginBtn = document.createElement("button");
      loginBtn.type = "button";
      loginBtn.className = "btn btn-primary btn-sm";
      loginBtn.textContent = "立即登录 / 注册";
      loginBtn.addEventListener("click", () => openAuthModal("login"));
      const squadBtn = document.createElement("button");
      squadBtn.type = "button";
      squadBtn.className = "btn btn-outline btn-sm";
      squadBtn.textContent = "先逛逛组队招募";
      squadBtn.addEventListener("click", () => browseForum({ boardId: 4 }));
      actions.append(loginBtn, squadBtn);
      copy.append(h3, p, actions);
      hero.append(mSlot, copy);
      els.chatsGuestBox.replaceChildren(hero, buildRealGamesExploreGrid(4, "forum"));
      return;
    }

    els.chatsGuestBox.hidden = true;
    els.chatsWorkspace.hidden = false;

    const reqSeq = ++state.seqs.chats;
    const res = await api("GET", "/api/chats");
    if (reqSeq !== state.seqs.chats) return;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }

    state.chats = res.chats;
    state.chatUnreadTotal = res.chats.reduce((sum, ch) => sum + (ch.unreadCount || 0), 0);
    renderHeader();

    const userIds = res.chats.map((c) => c.peerId);
    if (state.activeChatPeerId) userIds.push(state.activeChatPeerId);
    await ensureUsersLoaded(userIds);
    if (reqSeq !== state.seqs.chats) return;

    renderChatSidebar();

    if (state.activeChatPeerId) {
      els.chatsWorkspace.classList.add("is-thread-open");
      await loadChatMessages(state.activeChatPeerId);
    } else {
      state.loadedChatPeerId = null;
      els.chatsWorkspace.classList.remove("is-thread-open");
      els.chatThreadActive.hidden = true;
      els.chatThreadEmpty.hidden = false;
      renderChatBotStage();
    }
  }

  function renderChatSidebar() {
    els.chatsWorkspace.classList.toggle("is-empty", !state.chats.length);
    els.chatTotalUnread.textContent = `未读 ${state.chatUnreadTotal}`;
    if (state.chats.length === 0) {
      const wrap = document.createElement("div");
      wrap.style.padding = "12px 10px";
      const p = document.createElement("p");
      p.className = "muted small-note";
      p.style.margin = "0 0 10px";
      p.textContent = "还没有会话。";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-outline btn-xs btn-block";
      btn.textContent = "去论坛认识新队友";
      btn.addEventListener("click", () => navigateTo("forum"));
      wrap.append(p, btn);
      els.chatList.replaceChildren(wrap);
      return;
    }

    const items = state.chats.map((chat) => {
      const peerLabel = getUserLabel(chat.peerId);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chat-item ${state.activeChatPeerId === chat.peerId ? "is-active" : ""} ${chat.unreadCount > 0 ? "has-unread" : ""}`.trim();

      const av = createAvatarEl(chat.peerId, peerLabel);

      const body = document.createElement("div");
      body.className = "chat-item-body";

      const top = document.createElement("div");
      top.className = "chat-item-top";
      const name = document.createElement("strong");
      name.textContent = peerLabel;
      top.append(name);
      if (chat.unreadCount > 0) {
        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = String(chat.unreadCount);
        top.append(badge);
      }

      const preview = document.createElement("span");
      preview.className = "chat-item-preview";
      preview.textContent = chat.lastMessage ? chat.lastMessage.content : "";

      body.append(top, preview);
      btn.append(av, body);
      btn.addEventListener("click", () => {
        // UI-02: switching peer saves outgoing peer's isolated draft and loads new peer's draft (empty if none)
        if (state.activeChatPeerId !== chat.peerId) {
          saveCurrentChatDraft();
          state.chatPostContext = null;
        }
        state.activeChatPeerId = chat.peerId;
        syncHash("replace");
        els.chatsWorkspace.classList.add("is-thread-open");
        renderChatSidebar();
        loadChatMessages(chat.peerId);
      });
      return btn;
    });
    els.chatList.replaceChildren(...items);
  }

  async function loadChatMessages(peerId) {
    const reqSeq = ++state.seqs.messages;
    if (state.loadedChatPeerId !== peerId) {
      state.activeChatMessages = [];
      els.chatMessages.replaceChildren();
      loadChatDraftFor(peerId);
    }
    state.loadedChatPeerId = peerId;

    const peerLabel = getUserLabel(peerId);
    els.chatThreadEmpty.hidden = true;
    els.chatThreadActive.hidden = false;
    els.chatPeerName.textContent = peerLabel;
    styleExistingAvatar(els.chatPeerAvatar, peerId, peerLabel);
    renderChatContextAndIcebreakers();
    updateHeaderContext();

    const existingChat = state.chats.find((c) => c.peerId === peerId);
    const peerUnread = existingChat ? existingChat.unreadCount : 0;
    els.chatPeerUnread.textContent = `未读 ${peerUnread}`;
    els.chatPeerUnread.hidden = peerUnread <= 0;
    els.chatMarkReadBtn.hidden = peerUnread <= 0;

    const res = await api("GET", `/api/chats/${peerId}/messages`);
    if (reqSeq !== state.seqs.messages) return;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }

    state.activeChatMessages = res.messages;
    renderChatMessages();

    const myId = state.user ? state.user.id : -1;
    const hasUnreadIncoming = res.messages.some(
      (m) => m.fromId === peerId && m.toId === myId && !m.isRead
    );
    if (hasUnreadIncoming || peerUnread > 0) {
      els.chatMarkReadBtn.hidden = false;
      const readRes = await api("POST", `/api/chats/${peerId}/read`, {});
      if (reqSeq !== state.seqs.messages) return;
      if (readRes.ok) {
        for (const msg of state.activeChatMessages) {
          if (msg.fromId === peerId && msg.toId === myId && !msg.isRead) {
            msg.isRead = true;
          }
        }
        const chatEntry = state.chats.find((c) => c.peerId === peerId);
        if (chatEntry) {
          chatEntry.unreadCount = 0;
          if (chatEntry.lastMessage && chatEntry.lastMessage.fromId === peerId && chatEntry.lastMessage.toId === myId) {
            chatEntry.lastMessage.isRead = true;
          }
        }
        state.chatUnreadTotal = state.chats.reduce((sum, ch) => sum + (ch.unreadCount || 0), 0);
        els.chatPeerUnread.hidden = true;
        els.chatMarkReadBtn.hidden = true;
        renderChatMessages();
        renderChatSidebar();
        renderHeader();
        refreshBadges();
      }
    } else {
      els.chatMarkReadBtn.hidden = true;
    }
  }

  function renderChatMessages(options = {}) {
    if (!state.activeChatMessages.length) {
      const p = document.createElement("p");
      p.className = "muted small-note";
      p.style.textAlign = "center";
      p.style.margin = "auto 0";
      p.textContent = "发条消息打个招呼吧。";
      els.chatMessages.replaceChildren(p);
      return;
    }

    const myId = state.user ? state.user.id : -1;
    const nodes = state.activeChatMessages.map((msg) => {
      const mine = msg.fromId === myId;
      const senderLabel = mine ? (state.user ? state.user.nickname : "我") : getUserLabel(msg.fromId);

      const row = document.createElement("div");
      row.className = `msg-row ${mine ? "is-mine" : ""}`.trim();

      const av = createAvatarEl(msg.fromId, senderLabel, "avatar-sm");

      const bubble = document.createElement("div");
      bubble.className = `msg-bubble ${mine ? "is-mine" : ""}`.trim();

      const text = document.createElement("p");
      text.className = "msg-text";
      text.textContent = msg.content;

      const meta = document.createElement("div");
      meta.className = "msg-meta";
      const sender = document.createElement("span");
      sender.textContent = mine ? "我" : senderLabel;
      const readState = document.createElement("span");
      readState.className = `msg-read-tag ${msg.isRead ? "is-read" : ""}`.trim();
      readState.textContent = msg.isRead ? "已读" : "未读";
      meta.append(sender, readState);

      bubble.append(text, meta);
      row.append(av, bubble);
      return row;
    });

    els.chatMessages.replaceChildren(...nodes);
    if (!options.preserveScroll) {
      els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    }
  }

  /* ---------- My Space 4: Notifications (Distinct Empty & All-Read States) ---------- */
  async function loadNotificationsView() {
    const guest = !state.user || !state.token;
    els.notifReadAllBtn.hidden = guest;
    els.notifRefreshBtn.hidden = guest;
    els.views.notifications.querySelector(".notif-filter-bar").hidden = guest;
    if (guest) {
      els.notifSummary.textContent = "";
      els.notifReadAllBtn.disabled = true;

      const shell = document.createElement("div");
      shell.className = "empty-rich-shell";
      const hero = document.createElement("div");
      hero.className = "empty-hero";
      const mSlot = document.createElement("div");
      mSlot.className = "empty-hero-mascot";
      mSlot.append(createViosMascot("idle"));
      const copy = document.createElement("div");
      copy.className = "empty-hero-copy";
      const h3 = document.createElement("h3");
      h3.textContent = "登录后查看通知";
      const p = document.createElement("p");
      p.textContent = "评论、回复、关注和私聊提醒都会出现在这里。";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary btn-sm";
      btn.textContent = "立即登录 / 注册";
      btn.addEventListener("click", () => openAuthModal("login"));
      copy.append(h3, p, btn);
      hero.append(mSlot, copy);
      shell.append(hero, buildRealGamesExploreGrid(4, "forum"));
      els.notifList.replaceChildren(shell);
      return;
    }

    const reqSeq = ++state.seqs.notifications;
    renderSkeletonList(els.notifList, 3);
    const res = await api("GET", "/api/notifications");
    if (reqSeq !== state.seqs.notifications) return;
    if (!res.ok) {
      els.notifList.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), loadNotificationsView));
      return;
    }

    state.notifications = res.notifications;
    state.notifUnreadCount = res.unreadCount;
    renderHeader();

    await ensureUsersLoaded(res.notifications.map((n) => n.actorId));
    if (reqSeq !== state.seqs.notifications) return;

    renderNotifications();
  }

  function describeNotification(n) {
    const actor = getUserLabel(n.actorId);
    if (n.type === "COMMENT") return `${actor} 评论了你的帖子`;
    if (n.type === "REPLY") return `${actor} 回复了你的评论`;
    if (n.type === "FOLLOW") return `${actor} 关注了你的帖子`;
    if (n.type === "MESSAGE") return `${actor} 发来一条私聊消息`;
    return `${actor} 触发了一条通知`;
  }

  function renderNotifications() {
    els.notifSummary.textContent = `未读 ${state.notifUnreadCount} 条 / 共 ${state.notifications.length} 条`;
    els.notifReadAllBtn.disabled = state.notifUnreadCount <= 0;

    for (const btn of els.notifFilterBtns) {
      btn.classList.toggle("is-active", btn.dataset.notifFilter === state.notifFilter);
    }

    const visibleList =
      state.notifFilter === "unread"
        ? state.notifications.filter((n) => !n.isRead)
        : state.notifications;

    if (visibleList.length === 0) {
      const isAllRead = state.notifications.length > 0 && state.notifUnreadCount === 0;
      const shell = document.createElement("div");
      shell.className = "empty-rich-shell";

      const hero = document.createElement("div");
      hero.className = "empty-hero";
      const mSlot = document.createElement("div");
      mSlot.className = "empty-hero-mascot";
      mSlot.append(createViosMascot(isAllRead ? "celebrate" : "watch"));

      const copy = document.createElement("div");
      copy.className = "empty-hero-copy";
      const h3 = document.createElement("h3");
      h3.textContent = isAllRead ? "全部通知均已读完" : "还没有新通知";
      const p = document.createElement("p");
      p.textContent = isAllRead
        ? "可以回到论坛看看新话题了。"
        : "有人回复、关注你的帖子或私聊你时，这里会有提醒。";

      const actions = document.createElement("div");
      actions.className = "action-group";
      actions.style.flexWrap = "wrap";

      if (isAllRead && state.notifFilter === "unread") {
        const showAllBtn = document.createElement("button");
        showAllBtn.type = "button";
        showAllBtn.className = "btn btn-secondary btn-sm";
        showAllBtn.textContent = `查看全部 ${state.notifications.length} 条历史通知`;
        showAllBtn.addEventListener("click", () => {
          state.notifFilter = "all";
          renderNotifications();
        });
        actions.append(showAllBtn);
      }

      const forumBtn = document.createElement("button");
      forumBtn.type = "button";
      forumBtn.className = "btn btn-primary btn-sm";
      forumBtn.textContent = "逛逛论坛";
      forumBtn.addEventListener("click", () => navigateTo("forum"));

      actions.append(forumBtn);
      copy.append(h3, p, actions);
      hero.append(mSlot, copy);
      shell.append(hero);

      if (!isAllRead) {
        shell.append(buildRealGamesExploreGrid(4, "forum"));
      }
      els.notifList.replaceChildren(shell);
      return;
    }

    const nodes = visibleList.map((n) => {
      const row = document.createElement("div");
      row.className = `notif-item ${n.isRead ? "" : "is-unread"}`.trim();

      const main = document.createElement("div");
      main.className = "notif-main";

      const iconWrap = document.createElement("div");
      const iconClass =
        n.type === "REPLY" ? "is-reply" : n.type === "FOLLOW" ? "is-follow" : n.type === "MESSAGE" ? "is-message" : "";
      iconWrap.className = `notif-type-icon ${iconClass}`.trim();
      iconWrap.append(
        n.type === "REPLY"
          ? ICONS.reply()
          : n.type === "FOLLOW"
            ? ICONS.follow()
            : n.type === "MESSAGE"
              ? ICONS.message()
              : ICONS.comment()
      );

      const body = document.createElement("div");
      body.className = "notif-body";
      const line = document.createElement("strong");
      line.textContent = describeNotification(n);

      const metaRow = document.createElement("div");
      metaRow.className = "notif-meta-row";
      if (!n.isRead) {
        const dot = document.createElement("span");
        dot.className = "unread-dot";
        dot.setAttribute("aria-hidden", "true");
        metaRow.append(dot);
      }
      const typeLabel =
        n.type === "COMMENT" ? "评论" : n.type === "REPLY" ? "回复" : n.type === "FOLLOW" ? "关注" : "私聊";
      const sub = document.createElement("span");
      sub.textContent = `${typeLabel} · ${n.isRead ? "已读" : "未读"}`;
      metaRow.append(sub);

      body.append(line, metaRow);
      main.append(iconWrap, body);

      const actions = document.createElement("div");
      actions.className = "notif-actions";

      if (!n.isRead) {
        const readBtn = document.createElement("button");
        readBtn.type = "button";
        readBtn.className = "btn btn-outline btn-xs";
        readBtn.textContent = "标为已读";
        readBtn.addEventListener("click", () => markNotificationsRead([n.id], readBtn));
        actions.append(readBtn);
      }

      const jumpBtn = document.createElement("button");
      jumpBtn.type = "button";
      jumpBtn.className = "btn btn-secondary btn-xs";
      if (n.type === "MESSAGE") {
        jumpBtn.textContent = "查看私聊";
        jumpBtn.addEventListener("click", () => navigateTo("chats", { peerId: n.actorId }));
      } else {
        jumpBtn.textContent = "查看帖子";
        jumpBtn.addEventListener("click", () =>
          navigateTo("postDetail", {
            postId: n.postId,
            commentId: n.commentId,
            returnView: "notifications"
          })
        );
      }
      actions.append(jumpBtn);

      row.append(main, actions);
      return row;
    });

    els.notifList.replaceChildren(...nodes);
  }

  async function markNotificationsRead(ids, triggerBtn) {
    if (!ids.length) return;
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api("POST", "/api/notifications/read", { ids });
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    if (res.unreadCount === 0) {
      burstParticles(triggerBtn, ["#1ed760", "#00e5ff"]);
    }
    showToast("通知已标为已读。", "success");
    await loadNotificationsView();
  }

  /* ---------- Post Composer: Drafts, Templates, Preview & Smart Suggestion ---------- */
  function getPostDraftStorageKey(userId = state.user ? state.user.id : null) {
    return `${STORAGE_DRAFT_PREFIX}${userId ?? "guest"}`;
  }

  function readSavedPostDraft(userId = state.user ? state.user.id : null) {
    if (!userId) return null;
    const saved = readJsonStorage(getPostDraftStorageKey(userId), null);
    if (!saved || typeof saved !== "object") return null;
    const title = typeof saved.title === "string" ? saved.title : "";
    const content = typeof saved.content === "string" ? saved.content : "";
    if (!title.trim() && !content.trim()) return null;
    return {
      draftId: saved.draftId || `legacy_${saved.savedAt || 0}`,
      version: Number.isFinite(saved.version) ? saved.version : 1,
      gameId: saved.gameId ? String(saved.gameId) : "",
      boardId: saved.boardId ? String(saved.boardId) : "",
      title,
      content,
      savedAt: saved.savedAt || Date.now()
    };
  }

  function savePostDraftNow() {
    const session = state.postComposerSession;
    if (!session || session.mode !== "create" || state.editingPostId !== null || !state.user || state.user.id !== session.userId) {
      return;
    }
    if (!session.ownsSavedDraft) {
      els.postAutosaveHint.textContent = "已有未处理旧草稿，当前编辑暂未覆盖旧草稿";
      return;
    }
    const key = getPostDraftStorageKey(session.userId);
    const title = els.postTitleInput.value;
    const content = els.postContentInput.value;
    if (!title.trim() && !content.trim()) {
      const existing = readSavedPostDraft(session.userId);
      if (existing && existing.draftId === session.draftId) {
        try { localStorage.removeItem(key); } catch {}
      }
      session.savedDraftVersion = 0;
      els.postAutosaveHint.textContent = "";
      return;
    }
    const draft = {
      draftId: session.draftId,
      version: session.editVersion,
      gameId: els.postGameSelect.value,
      boardId: els.postBoardSelect.value,
      title,
      content,
      savedAt: Date.now()
    };
    const ok = writeJsonStorage(key, draft);
    if (ok) {
      session.savedDraftVersion = session.editVersion;
      els.postAutosaveHint.textContent = "草稿已自动保存";
    } else {
      els.postAutosaveHint.textContent = "本机无法保存草稿，请先复制内容";
    }
  }

  function onPostEditorChanged() {
    const session = state.postComposerSession;
    if (session) {
      session.editVersion += 1;
    }
    savePostDraftNow();
  }

  function clearSavedPostDraft(userId = state.user ? state.user.id : null) {
    try { localStorage.removeItem(getPostDraftStorageKey(userId)); } catch {}
    els.postDraftBanner.hidden = true;
    els.postAutosaveHint.textContent = "";
  }

  function setEditorMode(mode) {
    state.editorMode = mode;
    for (const btn of els.editorModeBtns) {
      const active = btn.dataset.editorMode === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    }
    els.postWritePane.hidden = mode !== "write";
    els.postPreviewPane.hidden = mode !== "preview";
    if (mode === "preview") renderPostLivePreview();
  }

  function renderPostLivePreview() {
    const gameId = Number(els.postGameSelect.value) || null;
    const boardId = Number(els.postBoardSelect.value) || null;
    const title = trimHalfWidth(els.postTitleInput.value) || "（未填写帖子标题）";
    const content = trimHalfWidth(els.postContentInput.value) || "（尚未输入正文内容，切换到「编辑」写下你的想法…）";

    const meta = document.createElement("div");
    meta.className = "meta-tags";
    if (gameId) {
      const gPill = document.createElement("span");
      gPill.className = "pill pill-game-chip";
      const img = document.createElement("img");
      img.className = "pill-game-thumb";
      img.src = getGameCoverUrl(gameId);
      img.alt = "";
      const txt = document.createElement("span");
      txt.textContent = getGameName(gameId);
      gPill.append(img, txt);
      meta.append(gPill);
    }
    if (boardId) {
      const bPill = document.createElement("span");
      bPill.className = "pill pill-outline";
      bPill.textContent = getBoardName(boardId);
      meta.append(bPill);
    }

    const h3 = document.createElement("h3");
    h3.className = "preview-title";
    h3.textContent = title;

    const parts = [meta, h3];
    if (gameId && boardId) {
      const sq = buildSquadIntelCard({ gameId, boardId, title, content }, { showContactBtn: false });
      if (sq) parts.push(sq);
    }

    const body = document.createElement("p");
    body.className = "preview-body";
    body.textContent = content;
    parts.push(body);

    els.postPreviewPane.replaceChildren(...parts);
  }

  function applyPostTemplate(templateKey) {
    const tpl = POST_TEMPLATES[templateKey];
    if (!tpl) return;
    if (state.editingPostId === null && !els.postBoardSelect.value) {
      const board = state.boards.find((b) => b.name === tpl.boardName);
      if (board) els.postBoardSelect.value = String(board.id);
    }
    const existing = els.postContentInput.value.trim();
    els.postContentInput.value = existing ? `${els.postContentInput.value}\n\n${tpl.body}` : tpl.body;
    updateCharCounter(els.postContentInput, els.postContentCount, 3000);
    onPostEditorChanged();
    updatePostSuggestion();
    if (state.editorMode === "preview") renderPostLivePreview();
    showToast(`已填入「${tpl.boardName}」可编辑模板，可自由删改。`, "info");
    els.postContentInput.focus();
  }

  function syncPostSquadSectionVisibility() {
    if (!els.postSquadSection) return;
    const isSquadBoard = state.editingPostId !== null
      ? (state.currentPost && state.currentPost.id === state.editingPostId && Number(state.currentPost.boardId) === 4)
      : els.postBoardSelect.value === "4";
    els.postSquadSection.hidden = !isSquadBoard;
    if (els.postSquadFields) {
      els.postSquadFields.hidden = !isSquadBoard || !els.postSquadEnable.checked;
    }
  }

  function renderSquadRoleCounters() {
    if (!els.postSquadRoleCounters) return;
    const cap = Number(els.postSquadCapacity.value) || 4;
    const maxTotal = Math.max(0, cap - 1);
    const totalAssigned = Object.values(state.squadBuilderRoles).reduce((s, v) => s + (v || 0), 0);
    const roleList = ["辅助", "输出", "坦克", "打野", "指挥"];
    const nodes = roleList.map((role) => {
      const count = state.squadBuilderRoles[role] || 0;
      const chip = document.createElement("div");
      chip.className = `role-counter-chip ${count > 0 ? "is-active" : ""}`;
      const name = document.createElement("span");
      name.textContent = role;
      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "role-counter-btn";
      minus.textContent = "−";
      minus.disabled = count <= 0;
      minus.addEventListener("click", () => {
        state.squadBuilderRoles[role] = Math.max(0, (state.squadBuilderRoles[role] || 0) - 1);
        renderSquadRoleCounters();
      });
      const val = document.createElement("span");
      val.className = "role-counter-val";
      val.textContent = String(count);
      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "role-counter-btn";
      plus.textContent = "+";
      plus.disabled = totalAssigned >= maxTotal;
      plus.addEventListener("click", () => {
        state.squadBuilderRoles[role] = (state.squadBuilderRoles[role] || 0) + 1;
        renderSquadRoleCounters();
      });
      chip.append(name, minus, val, plus);
      return chip;
    });
    els.postSquadRoleCounters.replaceChildren(...nodes);
  }

  function initPostSquadBuilder(existingSquad = null) {
    if (!els.postSquadEnable) return;
    const defaults = defaultSquadDateTimes();
    state.squadBuilderRoles = {};
    if (existingSquad) {
      els.postSquadEnable.checked = true;
      els.postSquadCapacity.value = String(existingSquad.capacity || 4);
      els.postSquadCaptainRole.value = existingSquad.captainRole || "任意";
      els.postSquadStart.value = existingSquad.startTime || defaults.start;
      els.postSquadEnd.value = existingSquad.endTime || defaults.end;
      for (const nr of existingSquad.neededRoles || []) {
        state.squadBuilderRoles[nr.role] = nr.count;
      }
      els.postSquadStyle.value = existingSquad.requirements?.playStyle || "any";
      els.postSquadReqNote.value = existingSquad.requirements?.note || "";
      els.postSquadMic.checked = Boolean(existingSquad.requirements?.micRequired);
      els.postSquadNewbie.checked = Boolean(existingSquad.requirements?.newbieFriendly);
    } else {
      els.postSquadEnable.checked = false;
      els.postSquadCapacity.value = "4";
      els.postSquadCaptainRole.value = "任意";
      els.postSquadStart.value = defaults.start;
      els.postSquadEnd.value = defaults.end;
      els.postSquadStyle.value = "any";
      els.postSquadReqNote.value = "";
      els.postSquadMic.checked = false;
      els.postSquadNewbie.checked = true;
    }
    renderSquadRoleCounters();
    syncPostSquadSectionVisibility();
  }

  function readSquadBuilderPayload() {
    if (!els.postSquadEnable || els.postSquadSection.hidden || !els.postSquadEnable.checked) return null;
    const capacity = Number(els.postSquadCapacity.value) || 4;
    const neededRoles = Object.entries(state.squadBuilderRoles)
      .filter(([, cnt]) => cnt > 0)
      .map(([role, count]) => ({ role, count }));
    return {
      capacity,
      captainRole: els.postSquadCaptainRole.value || "任意",
      neededRoles,
      startTime: els.postSquadStart.value,
      endTime: els.postSquadEnd.value,
      requirements: {
        micRequired: Boolean(els.postSquadMic.checked),
        newbieFriendly: Boolean(els.postSquadNewbie.checked),
        playStyle: els.postSquadStyle.value || "any",
        note: els.postSquadReqNote.value || ""
      }
    };
  }

  function openSquadApplyModal(post, squad) {
    if (!requireLogin("请先登录后再申请加入队伍。", () => openSquadApplyModal(post, squad))) return;
    state.squadApplyPostId = post.id;
    els.squadApplyError.hidden = true;
    const preferredRole = state.playerProfile && state.playerProfile.roles.length
      ? state.playerProfile.roles[0]
      : (squad.remainingRoleNeeds && squad.remainingRoleNeeds[0] ? squad.remainingRoleNeeds[0].role : "任意");
    els.squadApplyRole.value = SQUAD_ROLE_OPTIONS.includes(preferredRole) ? preferredRole : "任意";
    els.squadApplyNote.value = "";
    openModal(els.squadApplyModal);
    els.squadApplyRole.focus();
  }

  async function openSquadAppsModal(post, squad) {
    if (!requireLogin("请先登录后再管理队伍申请。", () => openSquadAppsModal(post, squad))) return;
    const res = await api("GET", `/api/posts/${post.id}/squad`);
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    const freshSquad = res.squad;
    if (!freshSquad) return;
    state.currentPostSquad = freshSquad;
    if (state.currentPost && state.currentPost.id === post.id) state.currentPost = res.post;

    const apps = freshSquad.applications || [];
    await ensureUsersLoaded(apps.map((a) => a.applicantId));
    els.squadAppsSummary.textContent = `当前成员 ${freshSquad.memberCount}/${freshSquad.capacity}（还缺 ${freshSquad.remainingSlots} 人） · 共 ${apps.length} 条申请记录`;

    if (apps.length === 0) {
      const box = document.createElement("div");
      box.className = "empty-box";
      const p = document.createElement("p");
      p.textContent = "暂时还没有玩家提交入队申请。";
      box.append(p);
      els.squadAppsList.replaceChildren(box);
    } else {
      const statusTextMap = { pending: "待审批", approved: "已通过", rejected: "已拒绝", withdrawn: "已撤回" };
      const rows = apps.map((app) => {
        const row = document.createElement("div");
        row.className = "squad-app-row";
        const info = document.createElement("div");
        info.className = "squad-app-info";
        const head = document.createElement("div");
        head.className = "squad-app-head";
        const who = document.createElement("strong");
        who.textContent = getUserLabel(app.applicantId);
        const rolePill = document.createElement("span");
        rolePill.className = "pill pill-outline";
        rolePill.textContent = `角色：${app.role}`;
        const stPill = document.createElement("span");
        stPill.className = `pill ${app.status === "approved" ? "pill-emerald" : app.status === "pending" ? "pill-gold" : "pill-outline"}`;
        stPill.textContent = statusTextMap[app.status] || app.status;
        head.append(who, rolePill, stPill);
        info.append(head);
        if (app.note) {
          const noteP = document.createElement("p");
          noteP.className = "squad-app-note";
          noteP.textContent = app.note;
          info.append(noteP);
        }

        const ops = document.createElement("div");
        ops.className = "action-group";
        if (app.status === "pending") {
          const okBtn = document.createElement("button");
          okBtn.type = "button";
          okBtn.className = "btn btn-emerald btn-xs";
          okBtn.textContent = "通过";
          okBtn.disabled = freshSquad.remainingSlots <= 0;
          okBtn.addEventListener("click", () => decideSquadApp(post.id, app.id, "approve", okBtn));
          const rejBtn = document.createElement("button");
          rejBtn.type = "button";
          rejBtn.className = "btn btn-danger-outline btn-xs";
          rejBtn.textContent = "拒绝";
          rejBtn.addEventListener("click", () => decideSquadApp(post.id, app.id, "reject", rejBtn));
          ops.append(okBtn, rejBtn);
        }
        row.append(info, ops);
        return row;
      });
      els.squadAppsList.replaceChildren(...rows);
    }
    openModal(els.squadAppsModal);
  }

  async function decideSquadApp(postId, appId, decision, triggerBtn) {
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api("POST", `/api/posts/${postId}/squad/applications/${appId}/decide`, { decision });
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    state.currentPost = res.post;
    state.currentPostSquad = res.squad;
    syncPostChangeAcrossUI("recruit_status", res.post);
    renderPostDetail();
    showToast(decision === "approve" ? "已批准入队申请！" : "已拒绝该入队申请。", "success");
    await openSquadAppsModal(res.post, res.squad);
  }

  async function withdrawSquadApp(postId, appId, triggerBtn) {
    if (triggerBtn) triggerBtn.disabled = true;
    const res = await api("POST", `/api/posts/${postId}/squad/applications/${appId}/withdraw`, {});
    if (triggerBtn) triggerBtn.disabled = false;
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    state.currentPost = res.post;
    state.currentPostSquad = res.squad;
    renderPostDetail();
    showToast("已撤回入队申请。", "info");
  }

  async function leaveSquad(postId) {
    const res = await api("POST", `/api/posts/${postId}/squad/leave`, {});
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    state.currentPost = res.post;
    state.currentPostSquad = res.squad;
    syncPostChangeAcrossUI("recruit_status", res.post);
    renderPostDetail();
    showToast("已退出队伍，名额已释放。", "success");
  }

  async function kickSquadMember(postId, targetUserId) {
    const res = await api("DELETE", `/api/posts/${postId}/squad/members/${targetUserId}`, {});
    if (!res.ok) {
      showToast(formatError(res.error, res.message), "error");
      return;
    }
    state.currentPost = res.post;
    state.currentPostSquad = res.squad;
    syncPostChangeAcrossUI("recruit_status", res.post);
    renderPostDetail();
    showToast("已移出该成员。", "success");
  }

  async function loadMyPlayerProfile() {
    if (!state.token || !state.user) {
      state.playerProfile = null;
      return;
    }
    const res = await api("GET", "/api/me/profile");
    if (res.ok && res.profile) {
      state.playerProfile = res.profile;
      if (res.profile.preferredGameIds && res.profile.preferredGameIds.length > 0 && state.prefGameIds.size === 0) {
        state.prefGameIds = new Set(res.profile.preferredGameIds);
      }
    }
  }

  function renderProfileRoleChips() {
    if (!els.profileRoleChips) return;
    const activeRoles = new Set((state.playerProfile && state.playerProfile.roles) || []);
    const chips = SQUAD_ROLE_OPTIONS.map((role) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isOn = activeRoles.has(role);
      btn.className = `pref-game-chip ${isOn ? "is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(isOn));
      btn.textContent = role;
      btn.addEventListener("click", () => {
        if (!state.playerProfile) {
          state.playerProfile = { roles: [], timeSlots: [], preferredGameIds: Array.from(state.prefGameIds), playStyle: "any", mic: true, note: "" };
        }
        const idx = state.playerProfile.roles.indexOf(role);
        if (idx >= 0) state.playerProfile.roles.splice(idx, 1);
        else state.playerProfile.roles.push(role);
        renderProfileRoleChips();
      });
      return btn;
    });
    els.profileRoleChips.replaceChildren(...chips);
  }

  function openCreatePostModal(prefill = {}) {
    if (!requireLogin("请先登录后再发布帖子。", () => openCreatePostModal(prefill))) return;
    const sessionId = ++state.postComposerSeq;
    const savedSnapshot = readSavedPostDraft(state.user.id);
    const session = {
      id: sessionId,
      mode: "create",
      postId: null,
      userId: state.user.id,
      ownsSavedDraft: !savedSnapshot,
      pendingSavedDraft: savedSnapshot ? { ...savedSnapshot } : null,
      draftId: `draft_${sessionId}_${Date.now()}`,
      editVersion: 0,
      savedDraftVersion: 0,
      submitting: false
    };
    state.postComposerSession = session;
    state.editingPostId = null;
    els.postModalTitle.textContent = "发布新帖";
    els.postSubmitBtn.textContent = "发布帖子";
    els.postSubmitBtn.disabled = false;
    els.postLocationFields.hidden = false;
    els.postFixedMeta.hidden = true;
    els.postFormError.hidden = true;
    els.postAutosaveHint.textContent = "";

    els.postGameSelect.value = prefill.gameId !== undefined ? String(prefill.gameId) : (state.forumFilter.gameId || "");
    els.postBoardSelect.value = prefill.boardId !== undefined ? String(prefill.boardId) : (state.forumFilter.boardId || "");
    els.postTitleInput.value = prefill.title || "";
    els.postContentInput.value = prefill.content || "";

    if (prefill.templateKey && POST_TEMPLATES[prefill.templateKey]) {
      const tpl = POST_TEMPLATES[prefill.templateKey];
      if (prefill.boardId === undefined) {
        const board = state.boards.find((b) => b.name === tpl.boardName);
        if (board) els.postBoardSelect.value = String(board.id);
      }
      if (!els.postContentInput.value) {
        els.postContentInput.value = tpl.body;
      }
    }

    if (savedSnapshot) {
      els.postDraftText.textContent = `检测到未发布的草稿${savedSnapshot.title ? `「${savedSnapshot.title.slice(0, 18)}」` : ""}`;
      els.postDraftBanner.hidden = false;
      els.postAutosaveHint.textContent = "已有未处理旧草稿，当前编辑暂未覆盖旧草稿";
    } else {
      els.postDraftBanner.hidden = true;
    }

    setEditorMode("write");
    initPostSquadBuilder(null);
    updateCharCounter(els.postTitleInput, els.postTitleCount, 80);
    updateCharCounter(els.postContentInput, els.postContentCount, 3000);
    updatePostSuggestion();

    openModal(els.postModal);
    els.postTitleInput.focus();
  }

  function openEditPostModal(post) {
    const sessionId = ++state.postComposerSeq;
    state.postComposerSession = {
      id: sessionId,
      mode: "edit",
      postId: post.id,
      userId: state.user ? state.user.id : null,
      ownsSavedDraft: false,
      pendingSavedDraft: null,
      draftId: null,
      editVersion: 0,
      savedDraftVersion: 0,
      submitting: false
    };
    state.editingPostId = post.id;
    els.postModalTitle.textContent = "编辑帖子";
    els.postSubmitBtn.textContent = "保存修改";
    els.postSubmitBtn.disabled = false;
    els.postLocationFields.hidden = true;
    els.postFixedMeta.hidden = false;
    els.postSuggestionBox.hidden = true;
    els.postDraftBanner.hidden = true;
    els.postFormError.hidden = true;
    els.postAutosaveHint.textContent = "";

    const gPill = document.createElement("span");
    gPill.className = "pill";
    gPill.textContent = `游戏：${getGameName(post.gameId)}`;
    const bPill = document.createElement("span");
    bPill.className = "pill pill-outline";
    bPill.textContent = `版块：${getBoardName(post.boardId)}`;
    els.postFixedMeta.replaceChildren(gPill, bPill);

    els.postTitleInput.value = post.title;
    els.postContentInput.value = post.content;
    setEditorMode("write");
    initPostSquadBuilder(post.squad || (state.currentPost && state.currentPost.id === post.id ? state.currentPostSquad : null));
    updateCharCounter(els.postTitleInput, els.postTitleCount, 80);
    updateCharCounter(els.postContentInput, els.postContentCount, 3000);

    openModal(els.postModal);
    els.postTitleInput.focus();
  }

  function updatePostSuggestion() {
    if (state.editingPostId !== null) {
      els.postSuggestionBox.hidden = true;
      state.currentSuggestion = null;
      return;
    }

    const suggestion = suggestPostPlacement(els.postTitleInput.value, state.games, state.boards);
    state.currentSuggestion = suggestion;

    if (!suggestion.gameId && !suggestion.boardId) {
      els.postSuggestionBox.hidden = true;
      return;
    }

    const selectedGame = els.postGameSelect.value;
    const selectedBoard = els.postBoardSelect.value;

    const parts = [];
    if (suggestion.gameName) parts.push(suggestion.gameName);
    if (suggestion.boardName) parts.push(suggestion.boardName);
    els.postSuggestionTitle.textContent = `建议发布到${parts.join(" · ")}`;
    els.postSuggestionReason.textContent = `根据标题中的${suggestion.reasons.join("和")}推荐`;

    const conflicts = [];
    if (suggestion.gameId && selectedGame && selectedGame !== String(suggestion.gameId)) {
      conflicts.push(`当前已手动选择游戏「${getGameName(Number(selectedGame))}」`);
    }
    if (suggestion.boardId && selectedBoard && selectedBoard !== String(suggestion.boardId)) {
      conflicts.push(`当前已手动选择版块「${getBoardName(Number(selectedBoard))}」`);
    }

    if (conflicts.length > 0) {
      els.postSuggestionConflict.textContent = `提示：${conflicts.join("，")}，采用建议不会覆盖你的已有选择。`;
      els.postSuggestionConflict.hidden = false;
    } else {
      els.postSuggestionConflict.hidden = true;
    }

    const canFillGame = Boolean(suggestion.gameId && !selectedGame);
    const canFillBoard = Boolean(suggestion.boardId && !selectedBoard);
    els.applySuggestionBtn.hidden = !canFillGame && !canFillBoard;
    els.postSuggestionBox.hidden = !canFillGame && !canFillBoard && !conflicts.length;
  }

  function applyPostSuggestion() {
    const s = state.currentSuggestion;
    if (!s) return;
    let filled = false;
    if (s.gameId && !els.postGameSelect.value) {
      els.postGameSelect.value = String(s.gameId);
      filled = true;
    }
    if (s.boardId && !els.postBoardSelect.value) {
      els.postBoardSelect.value = String(s.boardId);
      filled = true;
    }
    if (filled) {
      onPostEditorChanged();
      showToast("已采用发帖位置建议，请核对后发布。", "success");
    }
    updatePostSuggestion();
  }

  function launchQuickSquadFromSentence(rawSentence, fallbackGameId = state.forumFilter.gameId) {
    const sentence = trimHalfWidth(rawSentence);
    const extracted = extractSquadSlots(sentence, state.games, null);
    const suggestion = suggestPostPlacement(sentence, state.games, state.boards);
    const squadBoard = state.boards.find((b) => b.name === "组队招募");
    const resolvedGame =
      extracted.game ||
      (suggestion.gameId ? state.gamesById.get(Number(suggestion.gameId)) : null) ||
      (fallbackGameId ? state.gamesById.get(Number(fallbackGameId)) : null);
    const gameId = resolvedGame ? String(resolvedGame.id) : "";
    const boardId = squadBoard ? String(squadBoard.id) : "4";

    const draftModel = {
      gameId,
      gameName: resolvedGame ? resolvedGame.name : "",
      boardId,
      time: extracted.time,
      slots: extracted.slots,
      mode: extracted.mode,
      role: extracted.role,
      notes: extracted.notes,
      title: ""
    };
    if (extracted.hasAny) {
      draftModel.title = buildSquadDraftTitle(draftModel);
    }
    const postDraft = buildSquadPostDraft(draftModel, { fallbackTitle: sentence });
    openCreatePostModal(postDraft);
  }

  /* Local assistant: rule-based multi-turn dialogue & slot-filling state machine. Zero external APIs. */
  const assistantLog = document.getElementById("vios-log");
  const assistantInput = document.getElementById("vios-question");
  const assistantChips = document.getElementById("vios-suggestions");
  const assistantContextBar = document.getElementById("vios-context-bar");
  const assistantResetBtn = document.getElementById("vios-reset-btn");
  let assistantMemory = createAssistantMemory();

  function renderAssistantContextBar() {
    if (!assistantContextBar) return;
    const tags = [];
    if (assistantMemory.pendingClarify) {
      tags.push("待选择游戏");
    } else if (assistantMemory.game) {
      tags.push(`游戏：${assistantMemory.game.name}`);
    }
    if (assistantMemory.squadDraft) {
      const done = 4 - getMissingSquadSlots(assistantMemory.squadDraft).length;
      tags.push(`组队草稿 ${done}/4`);
    } else if (assistantMemory.boardId && !assistantMemory.pendingClarify) {
      tags.push(`版块：${getBoardName(assistantMemory.boardId)}`);
    }
    if (!tags.length) {
      assistantContextBar.hidden = true;
      assistantContextBar.replaceChildren();
      return;
    }
    const label = document.createElement("span");
    label.className = "vios-ctx-label";
    label.textContent = "当前话题：";
    const pills = tags.map((t) => {
      const s = document.createElement("span");
      s.className = "vios-ctx-pill";
      s.textContent = t;
      return s;
    });
    assistantContextBar.replaceChildren(label, ...pills);
    assistantContextBar.hidden = false;
  }

  function renderAssistantWelcome() {
    const game = assistantGame();
    const welcome = addBubble("想玩点什么？我可以帮你找攻略、凑组队，发帖或修改前都会先请你确认。");
    welcome.classList.add("vios-welcome");
    const samples = [
      (game?.name || "峡谷竞技场") + "有攻略吗？",
      "周末想开黑",
      "峡谷竞技场今晚8点缺1位辅助"
    ];
    for (const sample of samples) {
      welcome.append(assistantButton(sample, () => askAssistant(sample)));
    }
  }

  function resetAssistant(keepOpen = false) {
    assistantMemory = createAssistantMemory();
    assistantLog.replaceChildren();
    assistantChips.replaceChildren();
    assistantInput.value = "";
    renderAssistantContextBar();
    if (!keepOpen && !els.assistant.hidden) closeModal(els.assistant);
  }

  function assistantButton(label, action, className = "") {
    const btn = document.createElement("button");
    btn.type = "button";
    if (className) btn.className = className;
    btn.textContent = label;
    btn.addEventListener("click", action);
    return btn;
  }

  function addBubble(message, mine = false) {
    const bubble = document.createElement("div");
    bubble.className = mine ? "vios-line is-mine" : "vios-line";
    if (message) {
      const p = document.createElement("p");
      p.className = "vios-msg-text";
      p.textContent = message;
      bubble.append(p);
    }
    assistantLog.append(bubble);
    while (assistantLog.childElementCount > 30) assistantLog.firstElementChild.remove();
    assistantLog.scrollTop = assistantLog.scrollHeight;
    return bubble;
  }

  function assistantGame() {
    if (state.view === "forum") return state.gamesById.get(Number(state.forumFilter.gameId));
    if (state.view === "postDetail") return state.gamesById.get(state.currentPost?.gameId);
    return null;
  }

  function openDraftFromAssistant(draft) {
    const squadBoard = state.boards.find((b) => b.name === "组队招募");
    const boardId = squadBoard ? String(squadBoard.id) : "4";
    const postDraft = buildSquadPostDraft({
      ...draft,
      boardId
    });
    openCreatePostModal(postDraft);
  }

  function applyKnownUpdatesToAssistantLog() {
    if (!assistantLog || !state.knownPostUpdates.size) return;
    const items = assistantLog.querySelectorAll(".vios-result-item[data-post-id]");
    for (const item of items) {
      const postId = Number(item.dataset.postId);
      const entry = state.knownPostUpdates.get(postId);
      if (!entry) continue;
      const card = item.closest(".vios-card-results");
      const filterRecruitStatus = card ? (card.dataset.filterRecruitStatus || "") : "";
      const titleEl = item.querySelector(".vios-result-title");
      const metaTextEl = item.querySelector(".vios-result-meta-text");
      let stPill = item.querySelector(".vios-mini-status");
      let staleNote = item.querySelector(".vios-stale-note");

      if (entry.deleted) {
        item.classList.add("is-stale", "is-deleted");
        item.disabled = true;
        if (!stPill) {
          stPill = document.createElement("span");
          const metaRow = item.querySelector(".vios-result-meta");
          if (metaRow) metaRow.append(stPill);
        }
        if (stPill) {
          stPill.className = "vios-mini-status is-deleted";
          stPill.textContent = "已删除";
        }
        if (!staleNote) {
          staleNote = document.createElement("span");
          staleNote.className = "vios-stale-note";
          item.append(staleNote);
        }
        staleNote.textContent = "该帖子已被删除";
        continue;
      }

      const post = entry.post;
      if (!post) continue;
      if (titleEl) titleEl.textContent = post.title;
      if (metaTextEl) {
        metaTextEl.textContent = `${getGameName(post.gameId)} · ${getBoardName(post.boardId)} · ${post.commentCount} 评论`;
      }
      if (Number(post.boardId) === 4) {
        const st = getRecruitStatus(post) || "open";
        if (stPill) {
          stPill.className = `vios-mini-status is-${st}`;
          stPill.textContent = RECRUIT_STATUS_META[st].label;
        }
        const mismatchedFilter = Boolean(filterRecruitStatus && st !== filterRecruitStatus);
        item.classList.toggle("is-stale", mismatchedFilter);
        if (mismatchedFilter) {
          if (!staleNote) {
            staleNote = document.createElement("span");
            staleNote.className = "vios-stale-note";
            item.append(staleNote);
          }
          staleNote.textContent = `状态已更新为「${RECRUIT_STATUS_META[st].label}」，不再符合原筛选`;
        } else if (staleNote) {
          staleNote.remove();
        }
      }
    }
  }

  function syncPostChangeAcrossUI(type, postOrId) {
    if (type === "delete") {
      const id = Number(postOrId);
      if (id) state.knownPostUpdates.set(id, { deleted: true });
    } else if (postOrId && postOrId.id) {
      state.knownPostUpdates.set(Number(postOrId.id), { deleted: false, post: { ...postOrId } });
    }
    applyKnownUpdatesToAssistantLog();
  }

  function renderAssistantSuggestions() {
    const game = assistantMemory.game || assistantGame();
    const prompts = [];
    if (state.view === "postDetail" && state.currentPost) {
      prompts.push(state.currentPost.bookmarked ? "我的收藏" : "收藏这篇");
    } else if (["following", "bookmarks"].includes(state.view)) {
      prompts.push("关注和收藏有什么区别");
    } else if (state.view === "chats") {
      prompts.push("怎么私聊");
    } else if (state.user) {
      prompts.push("查看未读");
    }
    prompts.push(game ? `${game.name}攻略` : "热门讨论");
    prompts.push("找队友");
    prompts.push("今晚玩什么");
    // Cap at 4 crisp chips so mobile & desktop stay clean without orphan 5th-chip wrapping
    assistantChips.replaceChildren(...prompts.slice(0, 4).map((q) => assistantButton(q, () => askAssistant(q))));
  }

  function bindAssistant() {
    const launch = document.getElementById("vios-launch");
    launch.append(createViosMascot("bot"));
    document.getElementById("vios-avatar").append(createViosMascot("watch"));
    if (assistantResetBtn) {
      assistantResetBtn.addEventListener("click", () => {
        resetAssistant(true);
        renderAssistantWelcome();
        renderAssistantSuggestions();
        assistantInput.focus();
      });
    }
    launch.addEventListener("click", () => {
      openModal(els.assistant);
      if (!assistantLog.childElementCount) {
        renderAssistantWelcome();
      }
      applyKnownUpdatesToAssistantLog();
      renderAssistantContextBar();
      renderAssistantSuggestions();
      assistantLog.scrollTop = assistantLog.scrollHeight;
      assistantInput.focus();
    });
    document.getElementById("vios-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const question = assistantInput.value.trim();
      if (!question) return;
      assistantInput.value = "";
      askAssistant(question);
      assistantInput.focus();
    });
  }

  async function askAssistant(question, options = {}) {
    assistantLog.querySelector(".vios-welcome")?.remove();
    addBubble(question, true);
    const bubble = addBubble("正在查找…");

    function setBubbleContent(message, nodes = [], actions = []) {
      if (!bubble.isConnected) return;
      const atEnd = bubble === assistantLog.lastElementChild;
      bubble.replaceChildren();
      if (message) {
        const p = document.createElement("p");
        p.className = "vios-msg-text";
        p.textContent = message;
        bubble.append(p);
      }
      for (const n of nodes) {
        if (n) bubble.append(n);
      }
      if (actions.length) {
        const row = document.createElement("div");
        row.className = "vios-action-row";
        for (const item of actions) {
          const [label, run, opts = {}] = item;
          const btn = assistantButton(
            label,
            () => {
              if (!opts.keepOpen) closeModal(els.assistant);
              run();
            },
            `vios-action-btn ${opts.primary ? "is-primary" : ""}`.trim()
          );
          row.append(btn);
        }
        bubble.append(row);
      }
      renderAssistantContextBar();
      renderAssistantSuggestions();
      if (atEnd) assistantLog.scrollTop = assistantLog.scrollHeight;
    }

    function buildConfirmCard(title, detail, actions) {
      const card = document.createElement("div");
      card.className = "vios-struct-card vios-card-confirm";
      const head = document.createElement("div");
      head.className = "vios-card-head";
      const strong = document.createElement("strong");
      strong.textContent = title;
      const tag = document.createElement("span");
      tag.className = "vios-card-tag";
      tag.textContent = "需你确认";
      head.append(strong, tag);
      const body = document.createElement("p");
      body.className = "vios-card-desc";
      body.textContent = detail;
      const row = document.createElement("div");
      row.className = "vios-action-row";
      for (const [label, run, opts = {}] of actions) {
        row.append(
          assistantButton(
            label,
            () => {
              if (!opts.keepOpen) closeModal(els.assistant);
              run();
            },
            `vios-action-btn ${opts.primary ? "is-primary" : ""}`.trim()
          )
        );
      }
      card.append(head, body, row);
      return card;
    }

    function buildSquadDraftCard(draft, missingSlots, nextMissingSlot) {
      const card = document.createElement("div");
      card.className = "vios-struct-card vios-card-draft";
      const filledCount = 4 - missingSlots.length;

      const head = document.createElement("div");
      head.className = "vios-card-head";
      const strong = document.createElement("strong");
      strong.textContent = "🎯 组队招募草稿";
      const badge = document.createElement("span");
      badge.className = `vios-card-tag ${missingSlots.length === 0 ? "is-ready" : ""}`;
      badge.textContent = missingSlots.length === 0 ? "信息齐全 · 待确认" : `已收集 ${filledCount}/4`;
      head.append(strong, badge);

      const grid = document.createElement("div");
      grid.className = "vios-draft-grid";
      const entries = [
        ["游戏", draft.gameName, "待补充"],
        ["时间", draft.time, "待定"],
        ["人数", draft.slots, "待确认"],
        ["位置", draft.role, "待确认"]
      ];
      for (const [label, val, placeholder] of entries) {
        const cell = document.createElement("div");
        cell.className = `vios-draft-cell ${val ? "is-filled" : "is-missing"}`;
        const k = document.createElement("span");
        k.textContent = label;
        const v = document.createElement("strong");
        v.textContent = val || placeholder;
        cell.append(k, v);
        grid.append(cell);
      }

      card.append(head, grid);

      if (nextMissingSlot) {
        const quickOptions = {
          game: state.games.map((g) => g.name),
          time: ["今晚8点", "明晚9点", "周末晚上"],
          slots: ["缺1位", "缺2位", "缺3位"],
          role: ["辅助", "输出", "不限位置"]
        }[nextMissingSlot] || [];
        if (quickOptions.length) {
          const quickWrap = document.createElement("div");
          quickWrap.className = "vios-quick-fill";
          for (const opt of quickOptions) {
            quickWrap.append(
              assistantButton(opt, () => askAssistant(opt), "vios-quick-pill")
            );
          }
          card.append(quickWrap);
        }
      }

      const footer = document.createElement("div");
      footer.className = "vios-action-row";
      footer.append(
        assistantButton(
          "打开组队草稿",
          () => {
            closeModal(els.assistant);
            openDraftFromAssistant(draft);
          },
          "vios-action-btn is-primary"
        ),
        assistantButton(
          "取消草稿",
          () => {
            assistantMemory.squadDraft = null;
            renderAssistantContextBar();
            addBubble("好的，已取消这份组队草稿。");
          },
          "vios-action-btn"
        )
      );
      card.append(footer);
      return card;
    }

    let decision;
    if (options && options.overrideSearchFilter) {
      const f = makeSearchFilter(options.overrideSearchFilter);
      const g = f.gameId ? state.gamesById.get(Number(f.gameId)) || null : null;
      f.gameName = g ? g.name : (options.overrideSearchFilter.gameName || "");
      const nextMem = cloneAssistantMemory(assistantMemory);
      nextMem.game = g;
      nextMem.boardId = f.boardId ? Number(f.boardId) : null;
      nextMem.sort = f.sort;
      nextMem.recruitStatus = f.recruitStatus;
      nextMem.q = f.q;
      nextMem.squadDraft = null;
      nextMem.pendingClarify = null;
      nextMem.lastIntent = "search";
      decision = { kind: "search", filter: f, memory: nextMem };
    } else {
      decision = analyzeAssistantTurn(question, assistantMemory, {
        games: state.games,
        boards: state.boards,
        currentViewGame: assistantGame(),
        currentPost: state.view === "postDetail" ? state.currentPost : null,
        currentUser: state.user
      });
    }
    assistantMemory = decision.memory;
    const activeGameId = assistantMemory.game?.id || assistantGame()?.id || "";

    if (decision.kind === "cancelled") {
      return setBubbleContent(
        decision.hadFlow ? "好的，已清空刚才的草稿。你想查攻略还是逛讨论？" : "当前没有进行中的草稿，你可以直接问我查帖或组队。",
        [],
        [
          ["逛热门讨论", () => browseForum({ sort: "hot" })],
          ["今晚玩什么", openPickerModal]
        ]
      );
    }

    if (decision.kind === "faq_relation") {
      return setBubbleContent(
        "关注方便在「我的关注」直接追踪最新回复，楼主会收到提醒；收藏仅对你可见，并支持按版块分类整理。",
        [],
        [
          ["我的关注", () => navigateTo("following")],
          ["我的收藏", () => navigateTo("bookmarks")]
        ]
      );
    }

    if (decision.kind === "confirm_relation") {
      const { follow, remove, post } = decision;
      const verb = follow ? "关注" : "收藏";
      const already = follow ? post.following : post.bookmarked;
      const goList = () => navigateTo(follow ? "following" : "bookmarks");
      if (!remove && already) {
        return setBubbleContent(`这篇帖子你已经${verb}过了。`, [], [[`查看我的${verb}`, goList]]);
      }
      if (remove && !already) {
        return setBubbleContent(`当前尚未${verb}这篇帖子。`, [], [[`查看我的${verb}`, goList]]);
      }
      const actionLabel = remove ? `确认取消${verb}` : `确认${verb}`;
      const card = buildConfirmCard(
        `${remove ? "取消" : ""}${verb}帖子确认`,
        `目标：《${post.title}》。${follow ? "关注后会追踪新回复并提醒楼主。" : "收藏仅对你可见，可按版块查找。"}`,
        [
          [
            actionLabel,
            () => {
              if (state.view !== "postDetail" || state.currentPost?.id !== post.id) {
                showToast("帖子已切换，请在当前帖子重新操作。", "error");
                return;
              }
              const cur = follow ? state.currentPost.following : state.currentPost.bookmarked;
              if (Boolean(cur) === Boolean(remove)) {
                togglePostRelation(follow ? "follow" : "bookmark", document.getElementById("vios-launch"));
              }
            },
            { primary: true }
          ],
          ["暂不操作", () => addBubble("已取消操作。"), { keepOpen: true }]
        ]
      );
      return setBubbleContent("", [card]);
    }

    if (decision.kind === "guide_relation") {
      const verb = decision.follow ? "关注" : "收藏";
      return setBubbleContent(`打开任意帖子后，点击「${verb}帖子」即可添加或取消。`, [], [
        [`我的${verb}`, () => navigateTo(decision.follow ? "following" : "bookmarks")]
      ]);
    }

    if (decision.kind === "confirm_recruit_status") {
      const { nextStatus, post } = decision;
      const label = (RECRUIT_STATUS_META[nextStatus] || RECRUIT_STATUS_META.open).label;
      if (!state.user || state.user.id !== post.authorId) {
        return setBubbleContent("只有帖子楼主本人可以修改招募状态。", []);
      }
      const card = buildConfirmCard(
        `更新招募状态为「${label}」`,
        `目标：《${post.title}》。修改后会在列表、详情、关注页同步生效，讨论与私聊记录均保留。`,
        [
          [
            `确认设为${label}`,
            () => updatePostRecruitStatus(post.id, nextStatus, document.getElementById("vios-launch")),
            { primary: true }
          ],
          ["暂不修改", () => addBubble("好的，保持当前招募状态不变。"), { keepOpen: true }]
        ]
      );
      return setBubbleContent("", [card]);
    }

    if (decision.kind === "unread") {
      if (!state.user) {
        const card = buildConfirmCard(
          "登录后查看未读动态",
          "登录后即可查看你的未读通知和私聊消息。",
          [
            [
              "立即登录",
              () => {
                requireLogin("请先登录后查看未读通知与私聊。", () => {
                  openModal(els.assistant);
                  askAssistant("查看未读");
                });
              },
              { primary: true }
            ]
          ]
        );
        return setBubbleContent("", [card]);
      }
      const [inbox, chats] = await Promise.all([api("GET", "/api/notifications"), api("GET", "/api/chats")]);
      if (!inbox.ok || !chats.ok) return setBubbleContent("暂时无法查询未读计数，请稍后再试。");
      const unreadChats = chats.chats.filter((c) => c.unreadCount);
      const chatCount = unreadChats.reduce((sum, chat) => sum + chat.unreadCount, 0);
      const card = document.createElement("div");
      card.className = "vios-struct-card vios-card-summary";
      const head = document.createElement("div");
      head.className = "vios-card-head";
      const strong = document.createElement("strong");
      strong.textContent = "📬 未读动态总览";
      head.append(strong);
      const stats = document.createElement("div");
      stats.className = "vios-draft-grid";
      for (const [k, v] of [["未读通知", `${inbox.unreadCount} 条`], ["未读私聊", `${chatCount} 条`]]) {
        const c = document.createElement("div");
        c.className = "vios-draft-cell is-filled";
        const ks = document.createElement("span");
        ks.textContent = k;
        const vs = document.createElement("strong");
        vs.textContent = v;
        c.append(ks, vs);
        stats.append(c);
      }
      const row = document.createElement("div");
      row.className = "vios-action-row";
      row.append(
        assistantButton(
          "查看未读通知",
          () => {
            closeModal(els.assistant);
            state.notifFilter = "unread";
            navigateTo("notifications");
          },
          "vios-action-btn is-primary"
        ),
        assistantButton(
          chatCount ? "打开最近的未读会话" : "打开私聊",
          () => {
            closeModal(els.assistant);
            navigateTo("chats", { peerId: unreadChats[0]?.peerId || null });
          },
          "vios-action-btn"
        )
      );
      card.append(head, stats, row);
      return setBubbleContent("", [card]);
    }

    if (decision.kind === "faq_notifications") {
      return setBubbleContent("在通知页可以单条或全部标为已读；私聊消息需要在对应会话中标为已读。", [], [
        ["查看通知", () => navigateTo("notifications")],
        ["打开私聊", () => navigateTo("chats")]
      ]);
    }

    if (decision.kind === "faq_chats") {
      return setBubbleContent("在帖子详情或评论旁点击「私聊」，即可给对方发送一对一消息。", [], [
        ["打开私聊", () => navigateTo("chats")],
        ["逛组队招募", () => browseForum({ gameId: activeGameId, boardId: 4 })]
      ]);
    }

    if (decision.kind === "picker") {
      return setBubbleContent("可以从游戏库里随机挑一款，登录并设置常玩后也能只抽常玩游戏。", [], [
        ["帮我挑一款", openPickerModal, { primary: true }]
      ]);
    }

    if (decision.kind === "guide_post") {
      return setBubbleContent("选择游戏和版块，填写标题与正文，预览确认后再发布。", [], [
        ["开始写帖", () => openCreatePostModal({ gameId: decision.game?.id || "" }), { primary: true }]
      ]);
    }

    if (decision.kind === "clarify_game") {
      const card = document.createElement("div");
      card.className = "vios-struct-card vios-card-confirm";
      const head = document.createElement("div");
      head.className = "vios-card-head";
      const strong = document.createElement("strong");
      strong.textContent = decision.explicitIndecision ? "请先确定一款游戏" : "检测到多款游戏";
      const tag = document.createElement("span");
      tag.className = "vios-card-tag";
      tag.textContent = "请选择";
      head.append(strong, tag);
      const desc = document.createElement("p");
      desc.className = "vios-card-desc";
      desc.textContent = decision.explicitIndecision
        ? "我不会替你擅自决定游戏。请点选一款想玩的，或者用随机抽卡帮你挑一款："
        : `你提到了 ${decision.candidates.map((g) => `《${g.name}》`).join("、")}，想先针对哪一款继续？`;
      const row = document.createElement("div");
      row.className = "vios-action-row";
      for (const g of decision.candidates) {
        row.append(
          assistantButton(g.name, () => askAssistant(g.name), "vios-action-btn")
        );
      }
      if (decision.explicitIndecision) {
        row.append(
          assistantButton("帮我随机挑一款", () => {
            closeModal(els.assistant);
            openPickerModal();
          }, "vios-action-btn is-primary")
        );
      }
      card.append(head, desc, row);
      return setBubbleContent("", [card]);
    }

    if (decision.kind === "negated_squad") {
      const g = decision.game;
      const gName = g ? `《${g.name}》` : "社区";
      return setBubbleContent(
        `收到，不组队。你想看看${gName}的攻略或热门讨论，还是找一款单人休闲游戏？`,
        [],
        [
          [g ? `看${g.name}攻略` : "看攻略交流", () => browseForum({ gameId: g?.id || "", boardId: 2, sort: "hot" }), { primary: true }],
          ["逛热门讨论", () => browseForum({ gameId: g?.id || "", sort: "hot" })],
          ["随机挑游戏", openPickerModal]
        ]
      );
    }

    if (decision.kind === "squad_draft") {
      const { draft, missingSlots, nextMissingSlot, isModified, ambiguousSlotsParty } = decision;
      const slotNames = { game: "游戏", time: "集合时间", slots: "缺口人数", role: "位置或玩法" };
      const followPrompt = {
        game: "请问你想玩哪款游戏？",
        time: "大概什么时间开黑？（例如：今晚8点、明晚9点、周末）",
        slots: "目前缺几个人？（例如：缺1位、缺2人）",
        role: "对位置或玩法有要求吗？（例如：辅助、输出，或直接回复「不限位置」）"
      };
      let lead = "";
      if (ambiguousSlotsParty && nextMissingSlot === "slots") {
        lead = `「${ambiguousSlotsParty}」只说明队形，还不能确定当前还缺几位。${followPrompt.slots}`;
      } else if (missingSlots.length === 0) {
        lead = isModified
          ? "已帮你更新好草稿！确认没问题就可以去发布了。"
          : "组队信息都齐了！点下方打开草稿核对后再发，也可以直接说「改成明晚9点」微调。";
      } else {
        const missingLabel = missingSlots.map((k) => slotNames[k]).join("、");
        lead = `${isModified ? "已更新，" : ""}还差「${missingLabel}」。${followPrompt[nextMissingSlot]}`;
      }
      const card = buildSquadDraftCard(draft, missingSlots, nextMissingSlot);
      return setBubbleContent(lead, [card]);
    }

    if (decision.kind === "recommend_games") {
      return setBubbleContent(
        "这些游戏符合你的标签偏好，点游戏名直接进入对应社区：",
        [],
        decision.games.map((g) => [`${g.name} · ${g.genre}`, () => visitGame(g)])
      );
    }

    if (decision.kind === "fallback") {
      return setBubbleContent(
        "我可以帮你查攻略、找组队帖、写组队草稿或查看未读。试试问我「峡谷竞技场有攻略吗」或「周末想开黑」。",
        [],
        [["在论坛搜这句话", () => browseForum({ q: decision.question })]]
      );
    }

    // decision.kind === "search"
    const { filter, switchedFromNegation } = decision;
    const cardFilter = makeSearchFilter(filter);
    cardFilter.gameName = filter.gameName || (cardFilter.gameId ? getGameName(Number(cardFilter.gameId)) : "");
    const params = new URLSearchParams({ sort: cardFilter.sort, pageSize: "3" });
    if (cardFilter.gameId) params.set("gameId", cardFilter.gameId);
    if (cardFilter.boardId) params.set("boardId", String(cardFilter.boardId));
    if (cardFilter.recruitStatus) params.set("recruitStatus", cardFilter.recruitStatus);
    if (cardFilter.q) params.set("q", cardFilter.q);

    const result = await api("GET", "/api/posts?" + params);
    if (!result.ok) {
      return setBubbleContent("查找失败，请稍后重试。", [], [["重试", () => askAssistant(question, { overrideSearchFilter: cardFilter }), { keepOpen: true }]]);
    }

    const scopeParts = [
      cardFilter.gameName,
      cardFilter.boardId && getBoardName(Number(cardFilter.boardId)),
      cardFilter.recruitStatus && (RECRUIT_STATUS_META[cardFilter.recruitStatus]?.label || ""),
      cardFilter.q && `「${cardFilter.q}」`
    ].filter(Boolean);
    const scope = scopeParts.join(" · ") || "全站讨论";

    if (result.total > 0) {
      const card = document.createElement("div");
      card.className = "vios-struct-card vios-card-results";
      card.dataset.filterRecruitStatus = cardFilter.recruitStatus || "";

      const head = document.createElement("div");
      head.className = "vios-card-head";
      const strong = document.createElement("strong");
      strong.textContent = scope;
      const tag = document.createElement("span");
      tag.className = "vios-card-tag";
      tag.textContent = `${cardFilter.sort === "hot" ? "热门" : "最新"} · 共 ${result.total} 条`;
      head.append(strong, tag);
      card.append(head);

      const listEl = document.createElement("div");
      listEl.className = "vios-result-list";
      for (const post of result.posts) {
        state.knownPostUpdates.set(Number(post.id), { deleted: false, post: { ...post } });
        const itemBtn = document.createElement("button");
        itemBtn.type = "button";
        itemBtn.className = "vios-result-item";
        itemBtn.dataset.postId = String(post.id);
        itemBtn.dataset.boardId = String(post.boardId);
        const titleEl = document.createElement("span");
        titleEl.className = "vios-result-title";
        titleEl.textContent = post.title;

        const metaRow = document.createElement("span");
        metaRow.className = "vios-result-meta";
        const metaText = document.createElement("span");
        metaText.className = "vios-result-meta-text";
        metaText.textContent = `${getGameName(post.gameId)} · ${getBoardName(post.boardId)} · ${post.commentCount} 评论`;
        metaRow.append(metaText);
        if (post.boardId === 4) {
          const st = getRecruitStatus(post) || "open";
          const stPill = document.createElement("span");
          stPill.className = `vios-mini-status is-${st}`;
          stPill.textContent = RECRUIT_STATUS_META[st].label;
          metaRow.append(stPill);
        }

        itemBtn.append(titleEl, metaRow);
        itemBtn.addEventListener("click", () => {
          closeModal(els.assistant);
          navigateTo("postDetail", {
            postId: post.id,
            returnView: state.view === "postDetail" ? state.returnView : state.view
          });
        });
        listEl.append(itemBtn);
      }
      card.append(listEl);

      const footerActions = [];
      if (result.total > result.posts.length) {
        footerActions.push([`查看全部 ${result.total} 条`, () => browseForum(cardFilter)]);
      }
      if (Number(cardFilter.boardId) === 4 && !cardFilter.recruitStatus && result.posts.some((p) => getRecruitStatus(p) !== "open")) {
        const openFilter = { ...cardFilter, boardId: 4, recruitStatus: "open" };
        footerActions.push([
          "只看招募中",
          () => askAssistant(`${cardFilter.gameName ? cardFilter.gameName + " " : ""}只看招募中`, { overrideSearchFilter: openFilter }),
          { keepOpen: true }
        ]);
      }
      if (footerActions.length) {
        const row = document.createElement("div");
        row.className = "vios-action-row";
        for (const [label, run, opts = {}] of footerActions) {
          row.append(
            assistantButton(
              label,
              () => {
                if (!opts.keepOpen) closeModal(els.assistant);
                run();
              },
              "vios-action-btn"
            )
          );
        }
        card.append(row);
      }

      const lead = switchedFromNegation ? "好的，已为你切换为查找相关攻略：" : "";
      return setBubbleContent(lead, [card]);
    }

    const compose =
      Number(cardFilter.boardId) === 4
        ? () => openCreatePostModal({ gameId: cardFilter.gameId, templateKey: "squad" })
        : () =>
            openCreatePostModal({
              gameId: cardFilter.gameId,
              boardId: Number(cardFilter.boardId) === 2 ? 3 : cardFilter.boardId,
              templateKey: Number(cardFilter.boardId) === 2 ? "help" : ""
            });
    const emptyLead = switchedFromNegation
      ? `好的，已切换为查找攻略，不过「${scope}」暂时没有匹配的帖子。`
      : `${scope} 暂时没有匹配的帖子。`;
    return setBubbleContent(emptyLead, [], [
      [Number(cardFilter.boardId) === 4 ? "发起组队" : Number(cardFilter.boardId) === 2 ? "发帖求助" : "写一篇帖子", compose, { primary: true }],
      ["看全站热门", () => browseForum({ sort: "hot" })]
    ]);
  }

  /* ---------- Innovation 1: Ctrl+K Global Command Palette ---------- */
  function buildCommandItems(query) {
    const q = trimHalfWidth(query).toLowerCase();
    const list = [];

    const actions = [
      { label: "发布新帖", sub: "写一篇新帖子", tag: "指令", run: () => openCreatePostModal() },
      { label: "一句话组队招募", sub: "套用组队模板发起招募", tag: "指令", run: () => openCreatePostModal({ templateKey: "squad" }) },
      { label: "今晚玩什么", sub: "随机挑选今晚要玩的游戏", tag: "互动", run: () => openPickerModal() },
      { label: "游戏大厅", sub: "浏览游戏库", tag: "页面", run: () => navigateTo("lobby") },
      { label: "玩家论坛", sub: "浏览全部讨论", tag: "页面", run: () => navigateTo("forum") },
      { label: "我的关注", sub: "追踪已关注的帖子", tag: "空间", run: () => navigateTo("following") },
      { label: "我的收藏", sub: "翻阅已保存的攻略", tag: "空间", run: () => navigateTo("bookmarks") },
      { label: "私聊消息", sub: "查看私聊与约局", tag: "空间", run: () => navigateTo("chats") },
      { label: "消息通知", sub: "处理评论、回复与关注提醒", tag: "空间", run: () => navigateTo("notifications") }
    ];

    for (const a of actions) {
      if (!q || a.label.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q)) list.push(a);
    }

    for (const g of state.games) {
      const hay = `${g.name} ${g.genre} ${g.tags.join(" ")}`.toLowerCase();
      if (!q || hay.includes(q)) {
        list.push({
          label: `进入《${g.name}》社区`,
          sub: `${g.genre} · ${g.tags.join(" / ")}`,
          tag: "游戏",
          run: () => {
            recordRecentItem({ type: "game", id: g.id, gameId: g.id, title: g.name });
            state.forumFilter.gameId = String(g.id);
            state.forumFilter.boardId = "";
            state.forumFilter.q = "";
            state.forumFilter.page = 1;
            navigateTo("forum");
          }
        });
      }
    }

    for (const b of state.boards) {
      if (!q || b.name.toLowerCase().includes(q)) {
        list.push({
          label: `切换版块：${b.name}`,
          sub: "直达该版块帖子列表",
          tag: "版块",
          run: () => {
            state.forumFilter.boardId = String(b.id);
            state.forumFilter.page = 1;
            navigateTo("forum");
          }
        });
      }
    }

    for (const p of state.cachedPostsForCmd) {
      if (q && (p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q))) {
        list.push({
          label: p.title,
          sub: `${getGameName(p.gameId)} · ${getBoardName(p.boardId)}`,
          tag: "帖子",
          run: () => navigateTo("postDetail", { postId: p.id, returnView: "forum" })
        });
      }
    }

    return list.slice(0, 14);
  }

  function renderCmdResults() {
    state.cmdItems = buildCommandItems(els.cmdSearchInput.value);
    if (state.cmdActiveIdx >= state.cmdItems.length) state.cmdActiveIdx = 0;

    if (state.cmdItems.length === 0) {
      const p = document.createElement("p");
      p.className = "muted small-note";
      p.style.textAlign = "center";
      p.style.padding = "18px 8px";
      p.textContent = "没有找到匹配指令或游戏，换个关键词试试～";
      els.cmdResults.replaceChildren(p);
      return;
    }

    const nodes = state.cmdItems.map((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cmd-item ${idx === state.cmdActiveIdx ? "is-active" : ""}`;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === state.cmdActiveIdx));

      const left = document.createElement("div");
      left.className = "cmd-item-left";
      const wrap = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = item.label;
      const sub = document.createElement("div");
      sub.className = "cmd-item-sub";
      sub.textContent = item.sub;
      wrap.append(strong, sub);
      left.append(wrap);

      const tag = document.createElement("span");
      tag.className = "pill pill-outline";
      tag.textContent = item.tag;

      btn.append(left, tag);
      btn.addEventListener("mouseenter", () => {
        state.cmdActiveIdx = idx;
        for (const [i, child] of Array.from(els.cmdResults.children).entries()) {
          child.classList.toggle("is-active", i === idx);
        }
      });
      btn.addEventListener("click", () => {
        closeModal(els.cmdModal);
        item.run();
      });
      return btn;
    });
    els.cmdResults.replaceChildren(...nodes);
  }

  function openCmdModal() {
    els.cmdSearchInput.value = "";
    state.cmdActiveIdx = 0;
    renderCmdResults();
    openModal(els.cmdModal);
    els.cmdSearchInput.focus();
  }

  /* ---------- Innovation 2: Tonight's Pick VR Roulette ---------- */
  function renderPickerCard(game, isWinner = false) {
    const img = document.createElement("img");
    img.className = "picker-reel-cover";
    img.src = getGameCoverUrl(game.id);
    img.alt = game.name;

    const h3 = document.createElement("h3");
    h3.className = "picker-reel-title";
    h3.textContent = isWinner ? `✨ 今晚锁定：《${game.name}》` : game.name;

    const p = document.createElement("p");
    p.className = "picker-reel-desc";
    p.textContent = `${game.genre} · ${game.tags.join(" / ")} — ${game.description}`;

    els.pickerReel.replaceChildren(img, h3, p);
  }

  function renderPickerActions(game) {
    const goForum = document.createElement("button");
    goForum.type = "button";
    goForum.className = "btn btn-primary btn-sm";
    goForum.textContent = `进入《${game.name}》社区`;
    goForum.addEventListener("click", () => {
      closeModal(els.pickerModal);
      recordRecentItem({ type: "game", id: game.id, gameId: game.id, title: game.name });
      state.forumFilter.gameId = String(game.id);
      state.forumFilter.boardId = "";
      state.forumFilter.page = 1;
      navigateTo("forum");
    });

    const goSquad = document.createElement("button");
    goSquad.type = "button";
    goSquad.className = "btn btn-emerald btn-sm";
    goSquad.textContent = "发起今晚组队";
    goSquad.addEventListener("click", () => {
      closeModal(els.pickerModal);
      openCreatePostModal({
        gameId: String(game.id),
        templateKey: "squad",
        title: `${game.name}今晚开黑，缺一位队友`
      });
    });

    els.pickerResultActions.replaceChildren(goForum, goSquad);
    els.pickerResultActions.hidden = false;
  }

  function openPickerModal() {
    if (!state.games.length) return;
    if (!els.pickerMascotSlot.hasChildNodes()) {
      els.pickerMascotSlot.append(createViosMascot("idle"));
    }
    const rig = els.pickerMascotSlot.querySelector(".vios-rig");
    if (rig) rig.dataset.mood = "idle";
    const canUsePref = Boolean(state.user && state.prefGameIds.size > 0);
    const prefToggleWrap = document.getElementById("picker-pref-toggle");
    const prefLabel = document.getElementById("picker-pref-label");
    if (prefToggleWrap) prefToggleWrap.hidden = !canUsePref;
    if (prefLabel) {
      prefLabel.textContent = `仅从我常玩的 ${state.prefGameIds.size} 款游戏里抽`;
    }
    els.pickerOnlyPref.disabled = !canUsePref;
    if (!canUsePref) els.pickerOnlyPref.checked = false;
    els.pickerSpinBtn.textContent = "开始抽卡";
    const initialGame = state.games[0];
    renderPickerCard(initialGame, false);
    renderPickerActions(initialGame);
    openModal(els.pickerModal);
    els.pickerSpinBtn.focus();
  }

  function runPickerSpin() {
    if (state.pickerSpinning || !state.games.length) return;
    const pool = state.user && els.pickerOnlyPref.checked && state.prefGameIds.size > 0
      ? state.games.filter((g) => state.prefGameIds.has(g.id))
      : state.games;
    if (!pool.length) return;

    state.pickerSpinning = true;
    els.pickerSpinBtn.disabled = true;
    els.pickerResultActions.hidden = true;
    const rig = els.pickerMascotSlot.querySelector(".vios-rig");
    if (rig) rig.dataset.mood = "watch";

    const winner = pool[Math.floor(Math.random() * pool.length)];
    const steps = isReducedMotion() ? 1 : 12;
    let tick = 0;

    const finish = () => {
      state.pickerSpinning = false;
      els.pickerSpinBtn.disabled = false;
      els.pickerSpinBtn.textContent = "再抽一次";
      renderPickerCard(winner, true);
      if (rig) rig.dataset.mood = "celebrate";
      burstParticles(els.pickerSpinBtn, ["#00e5ff", "#1ed760", "#ff3b6b"]);
      renderPickerActions(winner);
    };

    const nextTick = () => {
      tick++;
      if (tick >= steps) {
        finish();
        return;
      }
      renderPickerCard(pool[tick % pool.length], false);
      window.setTimeout(nextTick, 45 + tick * 18);
    };
    nextTick();
  }

  /* ---------- Module 3: Adaptive Near-Realtime Sync Engine ---------- */
  function getSyncIntervalMs() {
    if (state.sync.failCount > 0) {
      return Math.min(30000, 3000 * Math.pow(2, state.sync.failCount - 1));
    }
    if (document.hidden) return 20000;
    if (state.view === "chats") return 2500;
    if (state.view === "postDetail" || state.view === "notifications" || state.view === "following") return 4500;
    return 7000;
  }

  function setSyncBannerState(mode, text) {
    if (!els.syncStatusBanner || !els.syncStatusText) return;
    if (state.sync.recoveredTimer) {
      clearTimeout(state.sync.recoveredTimer);
      state.sync.recoveredTimer = null;
    }
    if (mode === "hidden") {
      els.syncStatusBanner.hidden = true;
      els.syncStatusBanner.classList.remove("is-recovered");
      return;
    }
    els.syncStatusText.textContent = text;
    els.syncStatusBanner.classList.toggle("is-recovered", mode === "recovered");
    if (els.syncRetryBtn) els.syncRetryBtn.hidden = mode === "recovered";
    els.syncStatusBanner.hidden = false;
    if (mode === "recovered") {
      state.sync.recoveredTimer = window.setTimeout(() => {
        els.syncStatusBanner.hidden = true;
        els.syncStatusBanner.classList.remove("is-recovered");
      }, 2200);
    }
  }

  function scheduleNextSync(immediate = false) {
    if (state.sync.timer) {
      clearTimeout(state.sync.timer);
      state.sync.timer = null;
    }
    if (!state.token && state.view !== "postDetail") return;
    const delay = immediate ? 120 : getSyncIntervalMs();
    state.sync.timer = window.setTimeout(() => {
      state.sync.timer = null;
      runSyncTick();
    }, delay);
  }

  async function runSyncTick(forceFull = false) {
    if (state.sync.inFlight) return;
    if (!state.token && state.view !== "postDetail") return;

    state.sync.inFlight = true;
    const reqEpoch = state.sync.epoch;
    const reqToken = state.token;
    const reqView = state.view;
    const reqPostId = state.view === "postDetail" ? state.currentPostId : null;
    const reqPeerId = state.view === "chats" ? state.activeChatPeerId : null;

    const params = new URLSearchParams();
    if (!forceFull && state.sync.version > 0) {
      params.set("sinceVersion", String(state.sync.version));
    }
    if (reqToken) {
      const maxNotifId = state.notifications.reduce((m, n) => Math.max(m, n.id || 0), 0);
      params.set("afterNotifId", String(maxNotifId));
      if (reqPeerId) {
        const maxMsgId = state.activeChatMessages.reduce((m, msg) => Math.max(m, msg.id || 0), 0);
        params.set("chatPeerId", String(reqPeerId));
        params.set("afterMessageId", String(maxMsgId));
      }
    }
    if (reqPostId) {
      const maxCmtId = state.currentComments.reduce((m, c) => Math.max(m, c.id || 0), 0);
      params.set("postId", String(reqPostId));
      params.set("afterCommentId", String(maxCmtId));
    }

    let res;
    try {
      res = await api("GET", `/api/sync?${params.toString()}`, undefined, { ignoreTokenInvalidation: true });
    } finally {
      state.sync.inFlight = false;
    }

    if (reqEpoch !== state.sync.epoch || reqToken !== state.token) {
      scheduleNextSync(false);
      return;
    }

    if (!res.ok) {
      if (res.error === "NETWORK_ERROR") {
        state.sync.failCount = Math.min(state.sync.failCount + 1, 5);
        state.sync.offline = true;
        setSyncBannerState("offline", "连接中断，正在自动重试（已保留当前页面与输入草稿）…");
      } else if (res.error === "INVALID_TOKEN") {
        clearPrivateState();
        openAuthModal("login", "登录状态已失效，请重新登录。");
        return;
      }
      scheduleNextSync(false);
      return;
    }

    const wasOffline = state.sync.offline;
    state.sync.failCount = 0;
    state.sync.offline = false;
    if (wasOffline) {
      setSyncBannerState("recovered", "连接已恢复，正在同步最新状态。");
    }

    state.sync.version = res.version || state.sync.version;
    if (res.unchanged && !wasOffline) {
      scheduleNextSync(false);
      return;
    }

    if (reqToken) {
      const prevNotifUnread = state.notifUnreadCount;
      const prevChatUnread = state.chatUnreadTotal;
      if (typeof res.notifUnreadCount === "number") state.notifUnreadCount = res.notifUnreadCount;
      if (typeof res.chatUnreadTotal === "number") state.chatUnreadTotal = res.chatUnreadTotal;
      if (Array.isArray(res.chats)) {
        state.chats = res.chats;
        if (state.view === "chats") {
          await ensureUsersLoaded(res.chats.map((c) => c.peerId));
          if (reqEpoch !== state.sync.epoch) { scheduleNextSync(false); return; }
          renderChatSidebar();
        }
      }
      if (prevNotifUnread !== state.notifUnreadCount || prevChatUnread !== state.chatUnreadTotal) {
        renderHeader();
      }
      if (state.view === "notifications") {
        const hadChanges =
          (res.newNotifications && res.newNotifications.length > 0) ||
          (typeof res.totalNotificationsCount === "number" && res.totalNotificationsCount !== state.notifications.length) ||
          prevNotifUnread !== state.notifUnreadCount;
        if (hadChanges) {
          const fullNotif = await api("GET", "/api/notifications");
          if (reqEpoch === state.sync.epoch && fullNotif.ok) {
            state.notifications = fullNotif.notifications;
            state.notifUnreadCount = fullNotif.unreadCount;
            await ensureUsersLoaded(fullNotif.notifications.map((n) => n.actorId));
            if (reqEpoch === state.sync.epoch) {
              renderHeader();
              renderNotifications();
            }
          }
        }
      }
      if (state.view === "following" && wasOffline) {
        await loadRelationList("following");
      }

      if (reqView === "chats" && reqPeerId && res.chatDelta && res.chatDelta.peerId === reqPeerId) {
        const existingIds = new Set(state.activeChatMessages.map((m) => m.id));
        const incoming = (res.chatDelta.newMessages || []).filter((m) => !existingIds.has(m.id));
        const readSet = new Set(res.chatDelta.readMessageIds || []);
        let readChanged = false;
        for (const msg of state.activeChatMessages) {
          if (!msg.isRead && readSet.has(msg.id)) {
            msg.isRead = true;
            readChanged = true;
          }
        }
        if (incoming.length > 0 || readChanged) {
          const prevScrollTop = els.chatMessages.scrollTop;
          const distFromBottom = els.chatMessages.scrollHeight - els.chatMessages.scrollTop - els.chatMessages.clientHeight;
          const wasNearBottom = distFromBottom < 80;

          if (incoming.length > 0) {
            state.activeChatMessages = [...state.activeChatMessages, ...incoming].sort((a, b) => a.id - b.id);
          }
          renderChatMessages({ preserveScroll: !wasNearBottom });
          if (!wasNearBottom) {
            els.chatMessages.scrollTop = prevScrollTop;
            if (incoming.length > 0 && els.chatNewMsgPill) {
              state.sync.unreadChatJumpCount += incoming.length;
              els.chatNewMsgPill.textContent = `↓ ${state.sync.unreadChatJumpCount} 条新消息`;
              els.chatNewMsgPill.hidden = false;
            }
          } else {
            state.sync.unreadChatJumpCount = 0;
            if (els.chatNewMsgPill) els.chatNewMsgPill.hidden = true;
            const myId = state.user ? state.user.id : -1;
            const hasIncomingFromPeer = incoming.some((m) => m.fromId === reqPeerId && m.toId === myId && !m.isRead);
            if (!document.hidden && hasIncomingFromPeer) {
              const readRes = await api("POST", `/api/chats/${reqPeerId}/read`, {});
              if (reqEpoch === state.sync.epoch && readRes.ok) {
                for (const m of state.activeChatMessages) {
                  if (m.fromId === reqPeerId && m.toId === myId) m.isRead = true;
                }
                const ch = state.chats.find((c) => c.peerId === reqPeerId);
                if (ch) ch.unreadCount = 0;
                state.chatUnreadTotal = state.chats.reduce((s, c) => s + (c.unreadCount || 0), 0);
                renderChatMessages();
                renderChatSidebar();
                renderHeader();
              }
            }
          }
        }
      }
    }

    if (reqView === "postDetail" && reqPostId && res.postState) {
      if (res.postState.exists === false) {
        await loadPostDetail(reqPostId);
        scheduleNextSync(false);
        return;
      }
      const ps = res.postState;
      const oldPost = state.currentPost;
      const prevIds = new Set(state.currentComments.map((c) => c.id));
      const serverIds = new Set(ps.existingCommentIds || []);
      const newCmts = (ps.newComments || []).filter((c) => !prevIds.has(c.id));
      let removedAny = false;
      for (const id of prevIds) {
        if (!serverIds.has(id)) {
          removedAny = true;
          break;
        }
      }
      const postMetaChanged =
        !oldPost ||
        oldPost.title !== ps.post.title ||
        oldPost.content !== ps.post.content ||
        oldPost.recruitStatus !== ps.post.recruitStatus ||
        oldPost.qaStatus !== ps.post.qaStatus ||
        oldPost.acceptedCommentId !== ps.post.acceptedCommentId ||
        oldPost.commentCount !== ps.post.commentCount ||
        JSON.stringify(state.currentPostSquad) !== JSON.stringify(ps.squad) ||
        JSON.stringify(state.currentPostQa) !== JSON.stringify(ps.qa);

      if (newCmts.length > 0 || removedAny || postMetaChanged) {
        const userIds = [ps.post.authorId, ...newCmts.map((c) => c.authorId)];
        if (ps.squad) {
          for (const m of ps.squad.members || []) userIds.push(m.userId);
          for (const a of ps.squad.applications || []) userIds.push(a.applicantId);
        }
        await ensureUsersLoaded(userIds);
        if (reqEpoch !== state.sync.epoch) { scheduleNextSync(false); return; }

        state.currentPost = ps.post;
        state.currentPostSquad = ps.squad || ps.post.squad || null;
        state.currentPostQa = ps.qa || null;
        if (removedAny || newCmts.length > 0) {
          const kept = state.currentComments.filter((c) => serverIds.has(c.id));
          state.currentComments = [...kept, ...newCmts].sort((a, b) => a.id - b.id);
          if (state.replyParentId && !serverIds.has(state.replyParentId)) {
            state.replyParentId = null;
            state.replyParentLabel = "";
            renderReplyBanner();
            showToast("你正在回复的原评论已被删除，输入内容已保留为顶层评论。", "info");
          }
          const othersNew = newCmts.filter((c) => !state.user || c.authorId !== state.user.id);
          if (othersNew.length > 0 && els.detailNewCommentsPill && els.detailNewCommentsBtn) {
            state.sync.pendingDetailNewComments += othersNew.length;
            els.detailNewCommentsBtn.textContent = `有 ${state.sync.pendingDetailNewComments} 条新评论 · 点击定位`;
            els.detailNewCommentsPill.hidden = false;
          }
        }
        syncPostChangeAcrossUI("fresh_post", ps.post);
        renderPostDetail();
        renderComments();
      }
    }

    scheduleNextSync(false);
  }

  function renderProfilePrefChips() {
    if (!els.profilePrefGames) return;
    const nodes = state.games.map((g) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const sel = state.prefGameIds.has(g.id);
      btn.className = `pref-chip ${sel ? "is-selected" : ""}`;
      btn.textContent = `${sel ? "♥ " : "+ "}${g.name}`;
      btn.addEventListener("click", () => togglePreferredGame(g.id, btn));
      return btn;
    });
    els.profilePrefGames.replaceChildren(...nodes);
  }

  /* ---------- Event Listeners ---------- */
  function bindEvents() {
    const goHome = (e) => {
      e.preventDefault();
      navigateTo("lobby");
    };
    els.brandHome.addEventListener("click", goHome);
    if (els.brandHomeMobile) els.brandHomeMobile.addEventListener("click", goHome);

    for (const btn of els.navBtns) {
      btn.addEventListener("click", () => navigateTo(btn.dataset.view));
    }
    for (const btn of els.mobileTabBtns) {
      btn.addEventListener("click", () => navigateTo(btn.dataset.view));
    }

    if (els.railNewPostBtn) els.railNewPostBtn.addEventListener("click", () => openCreatePostModal());
    if (els.railPickerBtn) els.railPickerBtn.addEventListener("click", openPickerModal);
    if (els.lobbyPickerBtn) els.lobbyPickerBtn.addEventListener("click", openPickerModal);
    if (els.openCmdBtn) els.openCmdBtn.addEventListener("click", openCmdModal);

    els.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      searchGames(els.gameQuery.value);
    });

    els.gameQuery.addEventListener("search", () => {
      if (els.gameQuery.value === "" && state.lobbySearchQuery !== "") {
        searchGames("");
      }
    });

    bindSpotlight();
    bindAssistant();

    if (els.teaserQuickSquadBtn) {
      els.teaserQuickSquadBtn.addEventListener("click", () => openCreatePostModal({ templateKey: "squad" }));
    }
    els.forumEntry.addEventListener("click", () => navigateTo("forum"));

    if (els.quickSquadForm) {
      els.quickSquadForm.addEventListener("submit", (e) => {
        e.preventDefault();
        launchQuickSquadFromSentence(els.quickSquadInput.value);
        els.quickSquadInput.value = "";
      });
    }

    els.forumGameFilter.addEventListener("change", () => {
      state.forumFilter.gameId = els.forumGameFilter.value;
      state.forumFilter.page = 1;
      syncForumFilterControls();
      loadPosts();
    });

    els.postSearchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      state.forumFilter.q = els.postQuery.value;
      state.forumFilter.page = 1;
      if (state.forumFilter.q.trim()) {
        recordBehaviorEvent("search", { query: state.forumFilter.q.trim() });
      }
      syncForumFilterControls();
      loadPosts();
    });

    for (const btn of els.searchModeBtns || []) {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.searchMode === "enhanced" ? "enhanced" : "normal";
        if (state.forumFilter.searchMode === nextMode) return;
        state.forumFilter.searchMode = nextMode;
        state.squadMatchMode = false;
        if (nextMode === "enhanced" && state.forumFilter.q.trim()) {
          state.forumFilter.sort = "relevance";
        } else if (nextMode === "normal" && state.forumFilter.sort === "relevance") {
          state.forumFilter.sort = "latest";
        }
        state.forumFilter.page = 1;
        syncForumFilterControls();
        loadPosts();
      });
    }

    if (els.searchIncludeComments) {
      els.searchIncludeComments.addEventListener("change", () => {
        state.forumFilter.includeComments = Boolean(els.searchIncludeComments.checked);
        state.forumFilter.page = 1;
        syncForumFilterControls();
        if (state.forumFilter.searchMode === "enhanced") loadPosts();
      });
    }

    for (const btn of els.sortBtns) {
      btn.addEventListener("click", () => {
        if (state.forumFilter.sort === btn.dataset.sort) return;
        state.forumFilter.sort = btn.dataset.sort;
        state.forumFilter.page = 1;
        syncForumFilterControls();
        loadPosts();
      });
    }

    els.clearFiltersBtn.addEventListener("click", clearForumFilters);
    els.forumRefreshBtn.addEventListener("click", () => {
      loadPosts();
      refreshBadges();
    });
    els.newPostBtn.addEventListener("click", () => openCreatePostModal());

    els.pagePrevBtn.addEventListener("click", () => {
      if (state.forumFilter.page <= 1) return;
      state.forumFilter.page -= 1;
      syncHash("replace");
      loadPosts();
    });
    els.pageNextBtn.addEventListener("click", () => {
      state.forumFilter.page += 1;
      syncHash("replace");
      loadPosts();
    });

    els.detailBackBtn.addEventListener("click", () => navigateTo(state.returnView || "forum"));
    if (els.detailJumpCommentsBtn) {
      els.detailJumpCommentsBtn.addEventListener("click", () => {
        if (!els.commentsPanel.hidden) {
          els.commentsPanel.scrollIntoView({ behavior: isReducedMotion() ? "auto" : "smooth", block: "start" });
          els.commentInput.focus();
        }
      });
    }
    els.detailRefreshBtn.addEventListener("click", () => {
      if (state.currentPostId) loadPostDetail(state.currentPostId);
      refreshBadges();
    });

    for (const btn of els.commentFilterBtns) {
      btn.addEventListener("click", () => {
        state.commentFilter = btn.dataset.commentFilter;
        renderComments();
      });
    }

    els.cancelReplyBtn.addEventListener("click", () => {
      saveCurrentCommentDraft();
      state.replyParentId = null;
      state.replyParentLabel = "";
      renderReplyBanner();
      if (state.currentPost) loadCommentDraftFor(state.currentPost.id, null);
    });

    els.commentInput.addEventListener("input", () => {
      updateCharCounter(els.commentInput, els.commentCharCount, 1000);
      saveCurrentCommentDraft();
    });
    els.commentInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        els.commentForm.requestSubmit();
      }
    });
    els.commentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      // UI-01 strict guard: ensure loaded post matches current route ID
      if (els.commentSubmitBtn.disabled || !state.currentPost || state.currentPost.id !== state.currentPostId) return;
      const pendingPostId = state.currentPost.id;
      const pendingParentId = state.replyParentId;
      const pendingParentLabel = state.replyParentLabel;
      const pendingDraftText = els.commentInput.value;
      if (!requireLogin("请先登录后再发表评论。", async () => {
        if (state.view !== "postDetail" || state.currentPostId !== pendingPostId) return;
        await loadPostDetail(pendingPostId);
        if (pendingParentId && state.currentComments.some((c) => c.id === pendingParentId)) {
          state.replyParentId = pendingParentId;
          state.replyParentLabel = pendingParentLabel;
          renderReplyBanner();
        }
        if (pendingDraftText) {
          els.commentInput.value = pendingDraftText;
          updateCharCounter(els.commentInput, els.commentCharCount, 1000);
          saveCurrentCommentDraft();
          showToast("已登录，已为你保留评论内容，确认后即可发表。", "info");
        }
        els.commentInput.focus();
      })) return;

      const targetPostId = state.currentPost.id;
      const targetParentId = state.replyParentId;
      const submittedDraftKey = commentDraftKey(targetPostId, targetParentId);
      const sentContent = els.commentInput.value;

      els.commentSubmitBtn.disabled = true;
      const res = await api("POST", `/api/posts/${targetPostId}/comments`, {
        parentId: targetParentId,
        content: sentContent
      });
      els.commentSubmitBtn.disabled = false;

      if (!res.ok) {
        showToast(formatError(res.error, res.message), "error");
        return;
      }
      if (state.commentDrafts.get(submittedDraftKey) === sentContent) state.commentDrafts.delete(submittedDraftKey);
      if (state.view !== "postDetail" || state.currentPostId !== targetPostId ||
          submittedDraftKey !== commentDraftKey(state.currentPostId, state.replyParentId) ||
          els.commentInput.value !== sentContent) {
        showToast("评论发表成功。", "success");
        if (state.view === "postDetail" && state.currentPostId === targetPostId) await loadPostDetail(targetPostId);
        return;
      }

      els.commentInput.value = "";
      updateCharCounter(els.commentInput, els.commentCharCount, 1000);
      state.replyParentId = null;
      state.replyParentLabel = "";
      state.highlightCommentId = res.comment.id;
      renderReplyBanner();
      showToast("评论发表成功。", "success");
      await loadPostDetail(targetPostId);
      refreshBadges();
    });

    els.followingRefreshBtn.addEventListener("click", () => loadRelationList("following"));
    els.bookmarksRefreshBtn.addEventListener("click", () => loadRelationList("bookmarks"));

    els.chatsRefreshBtn.addEventListener("click", () => {
      loadChatsView();
      refreshBadges();
    });
    els.chatMobileBack.addEventListener("click", () => {
      saveCurrentChatDraft();
      clearChatDraftInput();
      state.activeChatPeerId = null;
      state.loadedChatPeerId = null;
      state.chatPostContext = null;
      els.chatsWorkspace.classList.remove("is-thread-open");
      syncHash("replace");
      renderChatSidebar();
      renderChatBotStage();
      updateHeaderContext();
    });
    els.chatReloadBtn.addEventListener("click", () => {
      if (state.activeChatPeerId) loadChatsView();
    });
    els.chatMarkReadBtn.addEventListener("click", async () => {
      if (!state.activeChatPeerId) return;
      els.chatMarkReadBtn.disabled = true;
      const res = await api("POST", `/api/chats/${state.activeChatPeerId}/read`, {});
      els.chatMarkReadBtn.disabled = false;
      if (!res.ok) {
        showToast(formatError(res.error, res.message), "error");
        return;
      }
      showToast("已将该会话收到的消息标为已读。", "success");
      await Promise.all([loadChatsView(), refreshBadges()]);
    });

    els.chatInput.addEventListener("input", () => {
      updateCharCounter(els.chatInput, els.chatCharCount, 1000);
      saveCurrentChatDraft();
    });
    els.chatInput.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        els.chatSendForm.requestSubmit();
      }
    });
    els.chatSendForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (els.chatSendBtn.disabled || !state.activeChatPeerId || state.loadedChatPeerId !== state.activeChatPeerId) return;
      if (!requireLogin("请先登录后再发送私聊。")) return;

      const targetPeerId = state.activeChatPeerId;
      const submittedKey = chatDraftKey(targetPeerId);
      const sentContent = els.chatInput.value;

      els.chatSendBtn.disabled = true;
      const res = await api("POST", `/api/chats/${targetPeerId}/messages`, {
        content: sentContent
      });
      els.chatSendBtn.disabled = false;

      if (!res.ok) {
        showToast(formatError(res.error, res.message), "error");
        return;
      }
      // Only clear that peer's draft if unchanged; never overwrite another peer's input if user switched mid-flight
      if (submittedKey && state.chatDrafts.get(submittedKey) === sentContent) {
        state.chatDrafts.delete(submittedKey);
      }
      if (state.activeChatPeerId === targetPeerId && submittedKey === chatDraftKey(targetPeerId)) {
        if (els.chatInput.value === sentContent) clearChatDraftInput();
        state.chatPostContext = null;
        renderChatContextAndIcebreakers();
        await loadChatsView();
      }
      refreshBadges();
    });

    els.notifRefreshBtn.addEventListener("click", () => {
      loadNotificationsView();
      refreshBadges();
    });
    els.notifReadAllBtn.addEventListener("click", () => {
      const unreadIds = state.notifications.filter((n) => !n.isRead).map((n) => n.id);
      markNotificationsRead(unreadIds, els.notifReadAllBtn);
    });
    for (const btn of els.notifFilterBtns) {
      btn.addEventListener("click", () => {
        state.notifFilter = btn.dataset.notifFilter;
        renderNotifications();
      });
    }

    /* ---------- Auth Mascot Interactions & Password Toggles ---------- */
    const watchInputs = [els.loginUsername, els.regUsername, els.regNickname];
    for (const inp of watchInputs) {
      inp.addEventListener("focus", () => {
        setAuthMascotMood("watch", inp === els.regNickname ? "取个好听的昵称，方便队友认识你。" : "欢迎来到影核Game Center");
        setAuthMascotGaze(inp);
      });
      inp.addEventListener("input", () => {
        setAuthMascotGaze(inp);
        if (inp === els.regUsername || inp === els.regNickname) {
          updateRegisterLiveChecklist();
        }
      });
      inp.addEventListener("blur", () => resetAuthMascotGaze());
    }

    const pwdInputs = [els.loginPassword, els.regPassword];
    for (const inp of pwdInputs) {
      inp.addEventListener("focus", () => {
        const revealed = inp.type === "text";
        setAuthMascotMood(
          revealed ? "peek" : "cover",
          revealed ? "密码已显示，留意周围哦。" : "我捂好眼睛了。"
        );
      });
      inp.addEventListener("input", () => {
        if (inp === els.regPassword) updateRegisterLiveChecklist();
      });
    }

    document.querySelectorAll(".pwd-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.pwdTarget);
        if (!target) return;
        const willShow = target.type === "password";
        target.type = willShow ? "text" : "password";
        btn.textContent = willShow ? "隐藏" : "显示";
        btn.setAttribute("aria-label", willShow ? "隐藏密码" : "显示密码");
        btn.setAttribute("aria-pressed", String(willShow));
        if (target === els.loginPassword || target === els.regPassword) {
          setAuthMascotMood(
            willShow ? "peek" : "cover",
            willShow ? "密码已显示，留意周围哦。" : "好，我继续捂好眼睛。"
          );
        }
      });
    });

    /* Auth & Profile */
    els.openAuthBtn.addEventListener("click", () => {
      state.pendingAction = null;
      openAuthModal("login");
    });

    for (const btn of els.authTabBtns) {
      btn.addEventListener("click", () => switchAuthTab(btn.dataset.authTab));
    }

    els.regNickname.addEventListener("input", () => updateCharCounter(els.regNickname, els.regNicknameCount, 30));
    els.profileNickname.addEventListener("input", () => updateCharCounter(els.profileNickname, els.profileNicknameCount, 30));

    els.loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      els.authError.hidden = true;
      els.loginSubmitBtn.disabled = true;
      const res = await api("POST", "/api/auth/login", {
        username: els.loginUsername.value,
        password: els.loginPassword.value
      }, { useToken: false });
      els.loginSubmitBtn.disabled = false;

      if (!res.ok) {
        els.authError.textContent = formatError(res.error, res.message);
        els.authError.hidden = false;
        setAuthMascotMood("confused", "请核对用户名和密码。");
        return;
      }
      setAuthMascotMood("celebrate", `欢迎回来，${res.user.nickname}！`);
      burstParticles(els.loginSubmitBtn, ["#00e5ff", "#1ed760", "#ff3b6b"]);
      clearPrivateState();
      setSession(res.user, res.token);
      els.loginPassword.value = "";
      closeModal(els.authModal);
      showToast(`欢迎回来，${res.user.nickname}！`, "success");
      await onAuthChanged();
    });

    els.registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      els.authError.hidden = true;
      els.registerSubmitBtn.disabled = true;
      const res = await api("POST", "/api/auth/register", {
        username: els.regUsername.value,
        nickname: els.regNickname.value,
        password: els.regPassword.value
      }, { useToken: false });
      els.registerSubmitBtn.disabled = false;

      if (!res.ok) {
        els.authError.textContent = formatError(res.error, res.message);
        els.authError.hidden = false;
        setAuthMascotMood("confused", "请检查下方提示。");
        updateRegisterLiveChecklist();
        return;
      }
      setAuthMascotMood("celebrate", `注册成功！欢迎加入影核社区，${res.user.nickname}！`);
      burstParticles(els.registerSubmitBtn, ["#00e5ff", "#1ed760", "#ff3b6b"]);
      clearPrivateState();
      setSession(res.user, res.token);
      els.regPassword.value = "";
      closeModal(els.authModal);
      showToast(`注册成功，已自动登录为 ${res.user.nickname}。`, "success");
      await onAuthChanged();
    });

    els.logoutBtn.addEventListener("click", async () => {
      els.logoutBtn.disabled = true;
      await api("POST", "/api/auth/logout", {}, { ignoreTokenInvalidation: true });
      els.logoutBtn.disabled = false;
      clearPrivateState();
      showToast("已退出登录。", "success");
      await reloadActiveView();
    });

    els.openProfileBtn.addEventListener("click", async () => {
      if (!state.user) return;
      els.profileError.hidden = true;
      const res = await api("GET", "/api/me");
      if (res.ok && res.user) {
        state.user = res.user;
        state.usersCache.set(res.user.id, { user: res.user, fetchedAt: Date.now() });
        renderHeader();
      }
      if (!state.user) return;
      styleExistingAvatar(els.profileAvatar, state.user.id, state.user.nickname);
      els.profileHeroName.textContent = state.user.nickname;
      els.profileMeta.textContent = `@${state.user.username}`;
      els.profileNickname.value = state.user.nickname;
      updateCharCounter(els.profileNickname, els.profileNicknameCount, 30);
      els.oldPassword.value = "";
      els.newPassword.value = "";
      renderProfilePrefChips();
      await loadMyPlayerProfile();
      renderProfileRoleChips();
      if (state.playerProfile) {
        const slot = state.playerProfile.timeSlots && state.playerProfile.timeSlots[0];
        if (els.profileTimeDay) els.profileTimeDay.value = slot ? slot.day : "any";
        if (els.profileTimeStart) els.profileTimeStart.value = slot ? minsToTimeStr(slot.startMin) : "20:00";
        if (els.profileTimeEnd) els.profileTimeEnd.value = slot ? minsToTimeStr(slot.endMin) : "22:30";
        if (els.profilePlayStyle) els.profilePlayStyle.value = state.playerProfile.playStyle || "any";
        if (els.profileMicCheck) els.profileMicCheck.checked = state.playerProfile.mic !== false;
      }
      openModal(els.profileModal);
      els.profileNickname.focus();
    });

    if (els.playerProfileForm) {
      els.playerProfileForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        els.profileError.hidden = true;
        els.playerProfileSubmitBtn.disabled = true;
        const startMin = timeStrToMins(els.profileTimeStart.value);
        const endMin = timeStrToMins(els.profileTimeEnd.value);
        const timeSlots = (startMin !== null && endMin !== null && endMin > startMin)
          ? [{ day: els.profileTimeDay.value || "any", startMin, endMin }]
          : [];
        const res = await api("PATCH", "/api/me/profile", {
          roles: (state.playerProfile && state.playerProfile.roles) || [],
          timeSlots,
          preferredGameIds: Array.from(state.prefGameIds),
          playStyle: els.profilePlayStyle.value || "any",
          mic: Boolean(els.profileMicCheck.checked)
        });
        els.playerProfileSubmitBtn.disabled = false;
        if (!res.ok) {
          els.profileError.textContent = formatError(res.error, res.message);
          els.profileError.hidden = false;
          return;
        }
        state.playerProfile = res.profile;
        showToast("玩家组队画像已保存！", "success");
        if (state.view === "forum" && state.squadMatchMode) {
          renderSquadMatchPanel();
          loadPosts();
        }
      });
    }

    if (els.postSquadEnable) {
      els.postSquadEnable.addEventListener("change", syncPostSquadSectionVisibility);
    }
    if (els.postSquadCapacity) {
      els.postSquadCapacity.addEventListener("change", () => {
        const cap = Number(els.postSquadCapacity.value) || 4;
        const maxNeeded = Math.max(0, cap - 1);
        let sum = 0;
        for (const k of Object.keys(state.squadBuilderRoles)) {
          const allowed = Math.max(0, maxNeeded - sum);
          state.squadBuilderRoles[k] = Math.min(state.squadBuilderRoles[k] || 0, allowed);
          sum += state.squadBuilderRoles[k];
        }
        renderSquadRoleCounters();
      });
    }

    if (els.squadApplyForm) {
      els.squadApplyForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const postId = state.squadApplyPostId;
        if (!postId) return;
        els.squadApplyError.hidden = true;
        els.squadApplySubmitBtn.disabled = true;
        const res = await api("POST", `/api/posts/${postId}/squad/apply`, {
          role: els.squadApplyRole.value || "任意",
          note: els.squadApplyNote.value || ""
        });
        els.squadApplySubmitBtn.disabled = false;
        if (!res.ok) {
          els.squadApplyError.textContent = formatError(res.error, res.message);
          els.squadApplyError.hidden = false;
          return;
        }
        closeModal(els.squadApplyModal);
        if (state.currentPost && state.currentPost.id === postId) {
          state.currentPost = res.post;
          state.currentPostSquad = res.squad;
          renderPostDetail();
        }
        showToast("入队申请已提交，请等待队长审批！", "success");
      });
    }

    els.nicknameForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      els.profileError.hidden = true;
      els.nicknameSubmitBtn.disabled = true;
      const res = await api("PATCH", "/api/me", { nickname: els.profileNickname.value });
      els.nicknameSubmitBtn.disabled = false;
      if (!res.ok) {
        els.profileError.textContent = formatError(res.error, res.message);
        els.profileError.hidden = false;
        return;
      }
      state.user = res.user;
      state.usersCache.set(res.user.id, { user: res.user, fetchedAt: Date.now() });
      styleExistingAvatar(els.profileAvatar, res.user.id, res.user.nickname);
      els.profileHeroName.textContent = res.user.nickname;
      renderHeader();
      showToast("昵称已更新。", "success");
      reloadActiveView();
    });

    els.passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      els.profileError.hidden = true;
      els.passwordSubmitBtn.disabled = true;
      const res = await api("PATCH", "/api/me/password", {
        oldPassword: els.oldPassword.value,
        newPassword: els.newPassword.value
      });
      els.passwordSubmitBtn.disabled = false;
      if (!res.ok) {
        els.profileError.textContent = formatError(res.error, res.message);
        els.profileError.hidden = false;
        return;
      }
      els.oldPassword.value = "";
      els.newPassword.value = "";
      closeModal(els.profileModal);
      clearPrivateState();
      openAuthModal("login", "密码已修改，旧登录已全部失效，请使用新密码重新登录。");
      reloadActiveView();
    });

    /* Post Modal */
    els.postTitleInput.addEventListener("input", () => {
      updateCharCounter(els.postTitleInput, els.postTitleCount, 80);
      updatePostSuggestion();
      onPostEditorChanged();
      if (state.editorMode === "preview") renderPostLivePreview();
    });
    els.postContentInput.addEventListener("input", () => {
      updateCharCounter(els.postContentInput, els.postContentCount, 3000);
      onPostEditorChanged();
      if (state.editorMode === "preview") renderPostLivePreview();
    });
    els.postGameSelect.addEventListener("change", () => {
      updatePostSuggestion();
      onPostEditorChanged();
      if (state.editorMode === "preview") renderPostLivePreview();
    });
    els.postBoardSelect.addEventListener("change", () => {
      updatePostSuggestion();
      syncPostSquadSectionVisibility();
      onPostEditorChanged();
      if (state.editorMode === "preview") renderPostLivePreview();
    });
    els.applySuggestionBtn.addEventListener("click", applyPostSuggestion);

    for (const btn of els.templateBtns) {
      btn.addEventListener("click", () => applyPostTemplate(btn.dataset.template));
    }
    for (const btn of els.editorModeBtns) {
      btn.addEventListener("click", () => setEditorMode(btn.dataset.editorMode));
    }

    els.restoreDraftBtn.addEventListener("click", () => {
      const session = state.postComposerSession;
      const snapshot = session && session.pendingSavedDraft ? { ...session.pendingSavedDraft } : null;
      if (!snapshot) {
        els.postDraftBanner.hidden = true;
        return;
      }
      const applySnapshot = () => {
        if (!state.postComposerSession || state.postComposerSession.id !== session.id) return;
        els.postGameSelect.value = snapshot.gameId || "";
        els.postBoardSelect.value = snapshot.boardId || "";
        els.postTitleInput.value = snapshot.title || "";
        els.postContentInput.value = snapshot.content || "";
        session.ownsSavedDraft = true;
        session.pendingSavedDraft = null;
        session.draftId = snapshot.draftId;
        session.editVersion += 1;
        els.postDraftBanner.hidden = true;
        updateCharCounter(els.postTitleInput, els.postTitleCount, 80);
        updateCharCounter(els.postContentInput, els.postContentCount, 3000);
        updatePostSuggestion();
        savePostDraftNow();
        if (state.editorMode === "preview") renderPostLivePreview();
        showToast("已恢复上次未发布的草稿。", "success");
      };

      const hasCurrentInput = Boolean(els.postTitleInput.value.trim() || els.postContentInput.value.trim());
      if (hasCurrentInput) {
        openConfirm(
          "覆盖当前内容并恢复草稿？",
          `当前编辑器已有内容，恢复旧草稿${snapshot.title ? `「${snapshot.title.slice(0, 24)}」` : ""}将会覆盖当前输入。是否继续？`,
          applySnapshot,
          { confirmLabel: "确认覆盖并恢复", confirmClass: "btn btn-primary" }
        );
      } else {
        applySnapshot();
      }
    });
    els.discardDraftBtn.addEventListener("click", () => {
      const session = state.postComposerSession;
      if (session && session.mode === "create") {
        try { localStorage.removeItem(getPostDraftStorageKey(session.userId)); } catch {}
        session.pendingSavedDraft = null;
        session.ownsSavedDraft = true;
        els.postDraftBanner.hidden = true;
        if (els.postTitleInput.value.trim() || els.postContentInput.value.trim()) {
          session.editVersion += 1;
          savePostDraftNow();
        } else {
          els.postAutosaveHint.textContent = "";
        }
      } else {
        clearSavedPostDraft();
      }
      showToast("已清理保存的草稿。", "info");
    });

    els.postForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const session = state.postComposerSession;
      if (!session || session.submitting) return;
      session.submitting = true;
      els.postFormError.hidden = true;
      els.postSubmitBtn.disabled = true;

      const submitSessionId = session.id;
      const submitMode = session.mode;
      const submitPostId = session.postId;
      const submitUserId = session.userId;
      const submitEditVersion = session.editVersion;
      const submitOwnsDraft = session.ownsSavedDraft;
      const submitDraftId = session.draftId;
      const submitSavedDraftVersion = session.savedDraftVersion;
      const submittedTitle = els.postTitleInput.value;
      const submittedContent = els.postContentInput.value;
      const submittedGameId = Number(els.postGameSelect.value);
      const submittedBoardId = Number(els.postBoardSelect.value);
      const submittedSquad = readSquadBuilderPayload();

      let res;
      if (submitMode === "edit" && submitPostId !== null) {
        const patchBody = {
          title: submittedTitle,
          content: submittedContent
        };
        if (submittedSquad) patchBody.squad = submittedSquad;
        res = await api("PATCH", `/api/posts/${submitPostId}`, patchBody);
      } else {
        const createBody = {
          gameId: submittedGameId,
          boardId: submittedBoardId,
          title: submittedTitle,
          content: submittedContent
        };
        if (submittedSquad) createBody.squad = submittedSquad;
        res = await api("POST", "/api/posts", createBody);
      }
      session.submitting = false;

      const activeSession = state.postComposerSession;
      const isSameOpenSession = Boolean(
        !els.postModal.hidden &&
        activeSession &&
        activeSession.id === submitSessionId &&
        state.user &&
        state.user.id === submitUserId
      );
      if (isSameOpenSession) {
        els.postSubmitBtn.disabled = false;
      }

      if (!res.ok) {
        if (isSameOpenSession) {
          els.postFormError.textContent = formatError(res.error, res.message);
          els.postFormError.hidden = false;
        } else {
          showToast(
            `「${submittedTitle.trim().slice(0, 16) || "帖子"}」提交失败：${formatError(res.error, res.message)}`,
            "error"
          );
        }
        return;
      }

      const wasEdit = submitMode === "edit";
      if (wasEdit) {
        syncPostChangeAcrossUI("edit", res.post);
      } else {
        syncPostChangeAcrossUI("fresh_post", res.post);
        // Only clear persisted draft if it is the exact unchanged version we submitted
        if (submitOwnsDraft) {
          const currentStored = readSavedPostDraft(submitUserId);
          if (currentStored && currentStored.draftId === submitDraftId && currentStored.version === submitSavedDraftVersion) {
            try { localStorage.removeItem(getPostDraftStorageKey(submitUserId)); } catch {}
            // If user already opened another create session holding this now-published draft as pending, release that stale banner and save the new session's draft
            if (
              !els.postModal.hidden &&
              activeSession &&
              activeSession.id !== submitSessionId &&
              activeSession.mode === "create" &&
              activeSession.userId === submitUserId &&
              activeSession.pendingSavedDraft &&
              activeSession.pendingSavedDraft.draftId === submitDraftId
            ) {
              activeSession.pendingSavedDraft = null;
              activeSession.ownsSavedDraft = true;
              els.postDraftBanner.hidden = true;
              if (els.postTitleInput.value.trim() || els.postContentInput.value.trim()) {
                activeSession.editVersion += 1;
                savePostDraftNow();
              } else {
                els.postAutosaveHint.textContent = "";
              }
            }
          }
        }
      }

      const unchangedInSameModal = isSameOpenSession && activeSession.editVersion === submitEditVersion;
      if (unchangedInSameModal) {
        burstParticles(els.postSubmitBtn, ["#00e5ff", "#1ed760"]);
        closeModal(els.postModal);
        showToast(wasEdit ? "帖子修改成功。" : "帖子发布成功！", "success");
        await navigateTo("postDetail", { postId: res.post.id, returnView: "forum" });
      } else {
        showToast(
          wasEdit
            ? `帖子「${res.post.title.slice(0, 16)}」修改已保存`
            : `帖子「${res.post.title.slice(0, 16)}」已发布`,
          "success",
          {
            actionLabel: "查看已发布帖子",
            duration: 6000,
            onAction: () => {
              if (!els.postModal.hidden) closeModal(els.postModal);
              navigateTo("postDetail", { postId: res.post.id, returnView: "forum" });
            }
          }
        );
      }
    });

    /* Command Palette & Picker */
    els.cmdSearchInput.addEventListener("input", () => {
      state.cmdActiveIdx = 0;
      renderCmdResults();
    });
    els.cmdSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (state.cmdItems.length) {
          state.cmdActiveIdx = (state.cmdActiveIdx + 1) % state.cmdItems.length;
          renderCmdResults();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (state.cmdItems.length) {
          state.cmdActiveIdx = (state.cmdActiveIdx - 1 + state.cmdItems.length) % state.cmdItems.length;
          renderCmdResults();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const chosen = state.cmdItems[state.cmdActiveIdx];
        if (chosen) {
          closeModal(els.cmdModal);
          chosen.run();
        }
      }
    });

    els.pickerSpinBtn.addEventListener("click", runPickerSpin);

    /* Reset Workbench */
    els.resetButton.addEventListener("click", () => {
      openConfirm(
        "确认重置工作台",
        "将清空所有用户、帖子、评论、关注、收藏、私聊和通知，恢复为初始状态（游戏与版块保留）。确定继续吗？",
        async () => {
          const res = await api("POST", "/api/reset", {}, { useToken: false });
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          state.usersCache.clear();
          state.cachedPostsForCmd = [];
          state.knownPostUpdates.clear();
          state.recentItems = state.recentItems.filter((x) => x.type !== "post");
          writeJsonStorage(STORAGE_RECENT_KEY, state.recentItems);
          clearSavedPostDraft();
          // Reset reuses user IDs. Clear every local post draft, pref, and recent list for this workspace.
          try {
            for (const key of Object.keys(localStorage)) {
              if (
                key.startsWith(STORAGE_DRAFT_PREFIX) ||
                key.startsWith(STORAGE_PREFS_KEY) ||
                key.startsWith(STORAGE_RECENT_KEY)
              ) {
                localStorage.removeItem(key);
              }
            }
          } catch {}
          clearPrivateState();
          state.activeGenreFilter = "";
          state.notifFilter = "all";
          state.forumFilter = { gameId: "", boardId: "", recruitStatus: "", qaStatus: "", q: "", sort: "latest", page: 1, searchMode: "normal", includeComments: true };
          els.gameQuery.value = "";
          renderGenreFilterBar();
          renderRetentionShelf();
          await searchGames("");
          await navigateTo("lobby");
          showToast("社区数据已重置。", "success");
        }
      );
    });

    /* Modal close, Focus Trap, Esc & Ctrl+K */
    if (els.kbNewFolderBtn) {
      els.kbNewFolderBtn.addEventListener("click", () => openKbFolderModal(null));
    }
    if (els.kbFilterBar) {
      els.kbFilterBar.addEventListener("submit", (e) => {
        e.preventDefault();
        state.kb.q = els.kbSearchInput.value || "";
        state.kb.tag = els.kbTagSelect.value || "";
        loadRelationList("bookmarks");
      });
    }
    if (els.kbTagSelect) {
      els.kbTagSelect.addEventListener("change", () => {
        state.kb.tag = els.kbTagSelect.value || "";
        loadRelationList("bookmarks");
      });
    }
    if (els.kbClearBtn) {
      els.kbClearBtn.addEventListener("click", () => {
        state.kb.folderId = "";
        state.kb.tag = "";
        state.kb.q = "";
        state.bookmarkCategory = "";
        if (els.kbSearchInput) els.kbSearchInput.value = "";
        if (els.kbTagSelect) els.kbTagSelect.value = "";
        loadRelationList("bookmarks");
      });
    }
    if (els.kbFolderForm) {
      els.kbFolderForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        els.kbFolderError.hidden = true;
        els.kbFolderSubmitBtn.disabled = true;
        const editingId = state.kb.editingFolderId;
        const res = editingId
          ? await api("PATCH", `/api/me/bookmark-folders/${editingId}`, { name: els.kbFolderNameInput.value })
          : await api("POST", "/api/me/bookmark-folders", { name: els.kbFolderNameInput.value });
        els.kbFolderSubmitBtn.disabled = false;
        if (!res.ok) {
          els.kbFolderError.textContent = formatError(res.error, res.message);
          els.kbFolderError.hidden = false;
          return;
        }
        closeModal(els.kbFolderModal);
        showToast(editingId ? "收藏夹名称已更新。" : "收藏夹已创建！", "success");
        await loadRelationList("bookmarks");
      });
    }
    if (els.kbMetaNoteInput) {
      els.kbMetaNoteInput.addEventListener("input", () => {
        updateCharCounter(els.kbMetaNoteInput, els.kbMetaNoteCount, 500);
      });
    }
    if (els.kbMetaForm) {
      els.kbMetaForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const postId = state.kb.editingPostId;
        if (!postId) return;
        els.kbMetaError.hidden = true;
        els.kbMetaSubmitBtn.disabled = true;
        const rawTags = String(els.kbMetaTagsInput.value || "")
          .split(/[\s,，、;；]+/)
          .map((t) => t.replace(/^#+/, "").trim())
          .filter(Boolean);
        const folderVal = els.kbMetaFolderSelect.value;
        const res = await api("PATCH", `/api/me/bookmarks/${postId}/meta`, {
          folderId: folderVal ? Number(folderVal) : null,
          tags: rawTags,
          note: els.kbMetaNoteInput.value || ""
        });
        els.kbMetaSubmitBtn.disabled = false;
        if (!res.ok) {
          els.kbMetaError.textContent = formatError(res.error, res.message);
          els.kbMetaError.hidden = false;
          return;
        }
        closeModal(els.kbMetaModal);
        showToast("收藏笔记与分类已保存！", "success");
        await loadRelationList("bookmarks");
      });
    }

    const allModals = [els.confirmModal, els.squadApplyModal, els.squadAppsModal, els.kbFolderModal, els.kbMetaModal, els.assistant, els.cmdModal, els.pickerModal, els.postModal, els.profileModal, els.authModal, document.getElementById("nv-ext-vr-modal"), document.getElementById("nv-ext-hub-modal"), document.getElementById("nv-ext-schedule-modal"), document.getElementById("nv-ext-safety-modal"), document.getElementById("nv-ext-feed-modal")].filter(Boolean);

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.dataset.closeModal);
        if (modal) closeModal(modal);
      });
    });

    allModals.forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    els.confirmOkBtn.addEventListener("click", async () => {
      const fn = state.confirmCallback;
      closeModal(els.confirmModal);
      if (fn) await fn();
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (allModals.some(m => !m.hidden && m !== els.cmdModal)) return;
        if (els.cmdModal.hidden) openCmdModal();
        else closeModal(els.cmdModal);
        return;
      }

      const activeModal = allModals.find((m) => !m.hidden);
      if (!activeModal) return;

      if (e.key === "Escape") {
        closeModal(activeModal);
        return;
      }

      if (e.key === "Tab") {
        const focusables = getFocusableElements(activeModal);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    window.addEventListener("scroll", updateReadingProgress, { passive: true });
    // History entries differ by hash. Listening to both popstate and hashchange double-loaded views.
    window.addEventListener("hashchange", () => {
      if (!els.assistant.hidden) closeModal(els.assistant);
      applyHashRoute();
    });

    window.addEventListener("focus", () => {
      if (state.user && state.token) {
        runSyncTick(true);
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && (state.token || state.view === "postDetail")) {
        runSyncTick(false);
      } else {
        scheduleNextSync(false);
      }
    });

    window.addEventListener("online", () => {
      if (state.token || state.view === "postDetail") {
        runSyncTick(true);
      }
    });

    window.addEventListener("offline", () => {
      state.sync.offline = true;
      setSyncBannerState("offline", "网络已断开，已保留当前页面与输入草稿，恢复后将自动同步。");
    });

    if (els.syncRetryBtn) {
      els.syncRetryBtn.addEventListener("click", () => runSyncTick(true));
    }

    if (els.chatNewMsgPill) {
      els.chatNewMsgPill.addEventListener("click", () => {
        els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
        state.sync.unreadChatJumpCount = 0;
        els.chatNewMsgPill.hidden = true;
      });
    }

    if (els.detailNewCommentsBtn) {
      els.detailNewCommentsBtn.addEventListener("click", () => {
        state.sync.pendingDetailNewComments = 0;
        if (els.detailNewCommentsPill) els.detailNewCommentsPill.hidden = true;
        const last = state.currentComments[state.currentComments.length - 1];
        if (last) {
          state.highlightCommentId = last.id;
          renderComments();
        }
      });
    }
  }

  async function onAuthChanged() {
    await Promise.all([refreshBadges(), loadMyPlayerProfile()]);
    scheduleNextSync(false);
    const pending = state.pendingAction;
    state.pendingAction = null;
    if (pending) {
      if (["following", "bookmarks", "notifications", "chats"].includes(state.view)) await reloadActiveView();
      await pending();
    } else {
      await reloadActiveView();
    }
  }

  async function reloadActiveView() {
    if (state.view === "forum") await loadPosts();
    else if (state.view === "postDetail" && state.currentPostId) await loadPostDetail(state.currentPostId);
    else if (state.view === "following") await loadRelationList("following");
    else if (state.view === "bookmarks") await loadRelationList("bookmarks");
    else if (state.view === "chats") await loadChatsView();
    else if (state.view === "notifications") await loadNotificationsView();
  }

  async function init() {
    bindEvents();

    const [gamesRes, boardsRes] = await Promise.all([
      api("GET", "/api/games", undefined, { useToken: false }),
      api("GET", "/api/boards", undefined, { useToken: false })
    ]);
    if (gamesRes.ok) {
      state.games = gamesRes.games;
      state.gamesById = new Map(gamesRes.games.map((g) => [g.id, g]));
    }
    if (boardsRes.ok) {
      state.boards = boardsRes.boards;
      state.boardsById = new Map(boardsRes.boards.map((b) => [b.id, b]));
    }
    populateStaticSelectors();
    await searchGames("");

    if (state.token) {
      const meRes = await api("GET", "/api/me", undefined, { ignoreTokenInvalidation: true });
      if (meRes.ok && meRes.user) {
        setSession(meRes.user, state.token);
        await Promise.all([refreshBadges(), loadMyPlayerProfile()]);
      } else {
        clearPrivateState();
      }
    } else {
      renderHeader();
    }

    await applyHashRoute();
    scheduleNextSync(false);
  }

  /* ==========================================================================
     Round 2 Incremental Extensions (nv-ext) — Strictly Isolated Module State
     ========================================================================== */
  const EXT_VR_CONN_LABELS = {
    "": "未设置",
    standalone: "一体机独立运行",
    pcvr_wireless: "无线 PCVR 串流",
    pcvr_wired: "有线 PCVR",
    console_vr: "主机 VR",
    other: "其他方式"
  };
  const EXT_VR_POSTURE_LABELS = {
    "": "未设置",
    standing: "站立游玩",
    seated: "坐姿游玩",
    both: "站立 / 坐姿皆可",
    roomscale: "房间级大空间"
  };
  const EXT_VR_LOCO_LABELS = {
    "": "未设置",
    teleport: "瞬移优先",
    smooth: "平滑摇杆移动",
    hybrid: "混合移动",
    no_preference: "无特定偏好"
  };
  const EXT_VR_SPACE_LABELS = {
    "": "未设置",
    compact: "紧凑空间（约 1.5m×1.5m）",
    medium: "标准空间（约 2m×2m）",
    spacious: "宽敞空间（2.5m 以上）",
    unspecified: "暂不说明"
  };
  const EXT_VR_COMFORT_OPTIONS = ["防晕渐晕", "分段转向", "低晃动优先", "坐姿友好", "单手辅助", "语音清晰"];

  const extState = {
    seqs: { vrDevice: 0, vrReports: 0, hub: 0, schedule: 0, safety: 0, feed: 0 },
    vrDevice: null,
    vrComfortDraft: new Set(),
    vrScope: "mine",
    vrEditingReportId: null,
    vrReports: [],
    vrFacets: { headsets: [], tags: [] },
    vrFilter: { gameId: "", headset: "", tag: "" },
    vrSpoilerRevealed: new Set(),
    hubGameId: null,
    hubTab: "overview",
    hubData: null,
    hubReportHeadset: "",
    hubReportTag: "",
    scheduleData: null,
    scheduleWeekStart: "",
    scheduleSelectedDay: "",
    scheduleStatusFilter: "all",
    scheduleReschedulingPostId: null,
    safetyTab: "prefs",
    safetyPrefs: null,
    safetyReports: [],
    feedTab: "stream",
    feedCategory: "all",
    feedItems: [],
    feedUnreadCount: 0,
    feedLatestId: 0,
    subscribedGameIds: new Set()
  };

  function extEl(id) {
    return document.getElementById(id);
  }

  function resetExtPrivateState() {
    extState.seqs.vrDevice += 1;
    extState.seqs.vrReports += 1;
    extState.seqs.hub += 1;
    extState.seqs.schedule += 1;
    extState.seqs.safety += 1;
    extState.seqs.feed += 1;
    extState.vrDevice = null;
    extState.vrComfortDraft.clear();
    extState.vrEditingReportId = null;
    extState.vrReports = [];
    extState.vrSpoilerRevealed.clear();
    extState.hubData = null;
    extState.scheduleData = null;
    extState.scheduleSelectedDay = "";
    extState.scheduleReschedulingPostId = null;
    extState.safetyPrefs = null;
    extState.safetyReports = [];
    extState.feedItems = [];
    extState.feedUnreadCount = 0;
    extState.feedLatestId = 0;
    extState.subscribedGameIds.clear();
    for (const id of ["nv-ext-vr-modal", "nv-ext-hub-modal", "nv-ext-schedule-modal", "nv-ext-safety-modal", "nv-ext-feed-modal"]) {
      const m = extEl(id);
      if (m && !m.hidden) closeModal(m);
    }
    for (const id of ["nv-ext-vr-reports-list", "nv-ext-vr-profile-summary", "nv-ext-schedule-list", "nv-ext-safety-reports-list", "nv-ext-blocked-users-list", "nv-ext-hidden-posts-list", "nv-ext-feed-list", "nv-ext-subs-list"]) {
      const el = extEl(id);
      if (el) el.replaceChildren();
    }
  }

  function formatExtTime(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function populateExtGameSelect(selectEl, includeAll) {
    if (!selectEl) return;
    const prev = selectEl.value;
    const opts = [];
    if (includeAll) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = "全部游戏";
      opts.push(o);
    }
    for (const g of state.games) {
      const o = document.createElement("option");
      o.value = String(g.id);
      o.textContent = g.name;
      opts.push(o);
    }
    selectEl.replaceChildren(...opts);
    if (prev && Array.from(selectEl.options).some((o) => o.value === prev)) {
      selectEl.value = prev;
    }
  }

  function renderVrComfortChips() {
    const wrap = extEl("nv-ext-vr-comfort-chips");
    if (!wrap) return;
    const nodes = EXT_VR_COMFORT_OPTIONS.map((label) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nv-ext-chip" + (extState.vrComfortDraft.has(label) ? " is-active" : "");
      btn.textContent = label;
      btn.setAttribute("aria-pressed", String(extState.vrComfortDraft.has(label)));
      btn.addEventListener("click", () => {
        if (extState.vrComfortDraft.has(label)) {
          extState.vrComfortDraft.delete(label);
        } else if (extState.vrComfortDraft.size < 6) {
          extState.vrComfortDraft.add(label);
        } else {
          showToast("最多选择 6 项舒适体验偏好。", "info");
          return;
        }
        renderVrComfortChips();
      });
      return btn;
    });
    wrap.replaceChildren(...nodes);
  }

  function renderVrDeviceSummary() {
    const container = extEl("nv-ext-vr-profile-summary");
    if (!container) return;
    const d = extState.vrDevice;
    if (!d) {
      const empty = document.createElement("div");
      empty.className = "nv-ext-empty";
      empty.textContent = "加载设备档案中…";
      container.replaceChildren(empty);
      return;
    }
    const rows = [
      ["设备型号", d.headsetModel || "未填写"],
      ["连接方式", EXT_VR_CONN_LABELS[d.connectionMode] || "未设置"],
      ["游玩姿势", EXT_VR_POSTURE_LABELS[d.playPosture] || "未设置"],
      ["移动偏好", EXT_VR_LOCO_LABELS[d.locomotionPref] || "未设置"],
      ["空间范围", EXT_VR_SPACE_LABELS[d.playSpace] || "未设置"],
      ["舒适偏好", d.comfortPrefs && d.comfortPrefs.length ? d.comfortPrefs.join(" · ") : "未设置"],
      ["公开范围", d.visibility === "public" ? "公开展示" : "仅自己可见"]
    ];
    if (d.note) rows.push(["个人备注", d.note]);
    const nodes = rows.map(([k, v]) => {
      const row = document.createElement("div");
      row.className = "nv-ext-kv-row";
      const keyEl = document.createElement("span");
      keyEl.className = "nv-ext-kv-key";
      keyEl.textContent = k;
      const valEl = document.createElement("span");
      valEl.className = "nv-ext-kv-val";
      valEl.textContent = v;
      row.append(keyEl, valEl);
      return row;
    });
    container.replaceChildren(...nodes);
  }

  function fillVrProfileForm(d) {
    const src = d || { headsetModel: "", connectionMode: "", playPosture: "", locomotionPref: "", playSpace: "", comfortPrefs: [], note: "", visibility: "private" };
    extEl("nv-ext-vr-headset").value = src.headsetModel || "";
    extEl("nv-ext-vr-conn").value = src.connectionMode || "";
    extEl("nv-ext-vr-posture").value = src.playPosture || "";
    extEl("nv-ext-vr-locomotion").value = src.locomotionPref || "";
    extEl("nv-ext-vr-space").value = src.playSpace || "";
    extEl("nv-ext-vr-visibility").value = src.visibility || "private";
    extEl("nv-ext-vr-note").value = src.note || "";
    extState.vrComfortDraft = new Set(src.comfortPrefs || []);
    renderVrComfortChips();
  }

  async function loadMyVrDevice() {
    const seq = ++extState.seqs.vrDevice;
    if (!state.user || !state.token) return;
    const res = await api("GET", "/api/me/vr-device");
    if (seq !== extState.seqs.vrDevice) return;
    if (!res.ok) {
      const summary = extEl("nv-ext-vr-profile-summary");
      if (summary) summary.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), loadMyVrDevice));
      return;
    }
    extState.vrDevice = res.device;
    renderVrDeviceSummary();
    fillVrProfileForm(res.device);
  }

  function renderVrTagFilterOptions() {
    const sel = extEl("nv-ext-vr-filter-tag");
    if (!sel) return;
    const cur = extState.vrFilter.tag;
    const opts = [Object.assign(document.createElement("option"), { value: "", textContent: "全部标签" })];
    for (const tag of extState.vrFacets.tags || []) {
      const o = document.createElement("option");
      o.value = tag;
      o.textContent = tag;
      opts.push(o);
    }
    sel.replaceChildren(...opts);
    sel.value = Array.from(sel.options).some((o) => o.value === cur) ? cur : "";
  }

  function createVrReportCard(report, options = {}) {
    const item = document.createElement("article");
    item.className = "nv-ext-item";

    const top = document.createElement("div");
    top.className = "nv-ext-item-top";

    const titleWrap = document.createElement("div");
    const titleEl = document.createElement("div");
    titleEl.className = "nv-ext-item-title";
    titleEl.textContent = `${getGameName(report.gameId)} · ${report.headsetModel}`;
    const meta = document.createElement("div");
    meta.className = "nv-ext-item-meta";
    const metaParts = [
      getUserLabel(report.authorId),
      EXT_VR_CONN_LABELS[report.connectionMode] || report.connectionMode,
      EXT_VR_POSTURE_LABELS[report.playPosture] || report.playPosture,
      formatExtTime(report.updatedAt || report.createdAt)
    ].filter(Boolean);
    meta.textContent = metaParts.join(" · ");
    titleWrap.append(titleEl, meta);

    top.append(titleWrap);
    if (report.hasSpoiler) {
      const sp = document.createElement("span");
      sp.className = "nv-ext-badge nv-ext-badge-warn";
      sp.textContent = "含剧透";
      top.append(sp);
    }
    item.append(top);

    const shouldMaskSpoiler = Boolean(report.hasSpoiler && !extState.vrSpoilerRevealed.has(report.id) && options.spoilerMode !== "show");
    if (shouldMaskSpoiler) {
      const box = document.createElement("div");
      box.className = "nv-ext-spoiler-box";
      const txt = document.createElement("span");
      txt.textContent = "该体验报告包含剧透内容，默认已折叠。";
      const revealBtn = document.createElement("button");
      revealBtn.type = "button";
      revealBtn.className = "btn btn-outline btn-xs";
      revealBtn.textContent = "展开查看";
      revealBtn.addEventListener("click", () => {
        extState.vrSpoilerRevealed.add(report.id);
        if (options.onRefresh) options.onRefresh();
        else renderVrReportsList();
      });
      box.append(txt, revealBtn);
      item.append(box);
    } else {
      const body = document.createElement("p");
      body.className = "nv-ext-item-body";
      body.textContent = report.summary;
      item.append(body);
    }

    if (report.tags && report.tags.length > 0) {
      const tagsRow = document.createElement("div");
      tagsRow.className = "nv-ext-chip-group";
      for (const t of report.tags) {
        const tagBtn = document.createElement("button");
        tagBtn.type = "button";
        tagBtn.className = "nv-ext-tag nv-ext-tag-btn";
        tagBtn.textContent = `#${t}`;
        tagBtn.addEventListener("click", () => {
          if (options.onTagClick) {
            options.onTagClick(t);
          } else {
            extState.vrFilter.tag = extState.vrFilter.tag === t ? "" : t;
            loadVrReports();
          }
        });
        tagsRow.append(tagBtn);
      }
      item.append(tagsRow);
    }

    const actions = document.createElement("div");
    actions.className = "nv-ext-item-actions";
    if (report.sourcePostValid && report.postId) {
      const linkBtn = document.createElement("button");
      linkBtn.type = "button";
      linkBtn.className = "nv-ext-link-btn";
      linkBtn.textContent = `查看关联原帖 #${report.postId} ›`;
      linkBtn.addEventListener("click", () => {
        const vrModal = extEl("nv-ext-vr-modal");
        if (vrModal && !vrModal.hidden) closeModal(vrModal);
        if (options.onBeforeNavigate) options.onBeforeNavigate();
        navigateTo("postDetail", { postId: report.postId, returnView: state.view });
      });
      actions.append(linkBtn);
    } else if (report.sourcePostDeleted) {
      const delTag = document.createElement("span");
      delTag.className = "nv-ext-badge nv-ext-badge-neutral";
      delTag.textContent = "关联原帖已删除";
      actions.append(delTag);
    }

    if (state.user && report.authorId === state.user.id && !options.readOnly) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "nv-ext-link-btn";
      editBtn.textContent = "编辑";
      editBtn.addEventListener("click", () => openVrReportEditor(report));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "nv-ext-link-btn";
      delBtn.style.color = "var(--accent-danger)";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", () => {
        openConfirm("删除体验报告", "确认删除这条玩家体验报告吗？删除后无法恢复。", async () => {
          const res = await api("DELETE", `/api/vr-reports/${report.id}`, {});
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          showToast("体验报告已删除。", "success");
          await loadVrReports();
        });
      });
      actions.append(editBtn, delBtn);
    }

    if (actions.childNodes.length > 0) item.append(actions);
    return item;
  }

  function renderVrReportsList() {
    const list = extEl("nv-ext-vr-reports-list");
    if (!list) return;
    if (extState.vrReports.length === 0) {
      const empty = document.createElement("div");
      empty.className = "nv-ext-empty";
      empty.textContent = extState.vrScope === "mine"
        ? "还没有填写体验报告，点击右上角「新增报告」记录真实设备体验。"
        : "当前筛选条件下暂无玩家体验报告。";
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...extState.vrReports.map((r) => createVrReportCard(r, {
      spoilerMode: extState.safetyPrefs ? extState.safetyPrefs.spoilerMode : "hide"
    })));
  }

  async function loadVrReports() {
    const seq = ++extState.seqs.vrReports;
    const list = extEl("nv-ext-vr-reports-list");
    if (list) renderSkeletonList(list, 2);

    const params = new URLSearchParams();
    if (extState.vrScope === "mine") params.set("mine", "1");
    if (extState.vrFilter.gameId) params.set("gameId", extState.vrFilter.gameId);
    if (extState.vrFilter.headset.trim()) params.set("headset", extState.vrFilter.headset.trim());
    if (extState.vrFilter.tag) params.set("tag", extState.vrFilter.tag);

    const res = await api("GET", `/api/vr-reports?${params.toString()}`);
    if (seq !== extState.seqs.vrReports) return;
    if (!res.ok) {
      if (list) list.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), loadVrReports));
      return;
    }
    extState.vrReports = res.reports || [];
    extState.vrFacets = res.facets || { headsets: [], tags: [] };
    await ensureUsersLoaded(extState.vrReports.map((r) => r.authorId));
    if (seq !== extState.seqs.vrReports) return;
    renderVrTagFilterOptions();
    renderVrReportsList();
  }

  function openVrReportEditor(report, presetGameId) {
    const form = extEl("nv-ext-vr-report-form");
    const err = extEl("nv-ext-vr-report-error");
    if (!form) return;
    err.hidden = true;
    populateExtGameSelect(extEl("nv-ext-rep-game"), false);
    if (report) {
      extState.vrEditingReportId = report.id;
      extEl("nv-ext-vr-report-form-title").textContent = `编辑体验报告 #${report.id}`;
      extEl("nv-ext-rep-submit-btn").textContent = "保存修改";
      extEl("nv-ext-rep-game").value = String(report.gameId);
      extEl("nv-ext-rep-game").disabled = true;
      extEl("nv-ext-rep-headset").value = report.headsetModel;
      extEl("nv-ext-rep-conn").value = report.connectionMode;
      extEl("nv-ext-rep-posture").value = report.playPosture;
      extEl("nv-ext-rep-tags").value = (report.tags || []).join(", ");
      extEl("nv-ext-rep-post-id").value = report.postId ? String(report.postId) : "";
      extEl("nv-ext-rep-summary").value = report.summary;
      extEl("nv-ext-rep-spoiler").checked = Boolean(report.hasSpoiler);
    } else {
      extState.vrEditingReportId = null;
      extEl("nv-ext-vr-report-form-title").textContent = "新增玩家体验报告";
      extEl("nv-ext-rep-submit-btn").textContent = "发布体验报告";
      extEl("nv-ext-rep-game").disabled = false;
      if (presetGameId) extEl("nv-ext-rep-game").value = String(presetGameId);
      else if (extState.vrFilter.gameId) extEl("nv-ext-rep-game").value = extState.vrFilter.gameId;
      extEl("nv-ext-rep-headset").value = (extState.vrDevice && extState.vrDevice.headsetModel) || "";
      extEl("nv-ext-rep-conn").value = (extState.vrDevice && extState.vrDevice.connectionMode) || "standalone";
      extEl("nv-ext-rep-posture").value = (extState.vrDevice && extState.vrDevice.playPosture) || "standing";
      extEl("nv-ext-rep-tags").value = "";
      extEl("nv-ext-rep-post-id").value = "";
      extEl("nv-ext-rep-summary").value = "";
      extEl("nv-ext-rep-spoiler").checked = false;
    }
    updateCharCounter(extEl("nv-ext-rep-summary"), extEl("nv-ext-rep-summary-count"), 1000);
    form.hidden = false;
    extEl("nv-ext-rep-headset").focus();
  }

  async function openVrModal(options = {}) {
    if (!requireLogin("请先登录后管理 VR 设备档案与体验报告。", () => openVrModal(options))) return;
    if (!els.profileModal.hidden) closeModal(els.profileModal);
    const modal = extEl("nv-ext-vr-modal");
    if (!modal) return;
    populateExtGameSelect(extEl("nv-ext-vr-filter-game"), true);
    populateExtGameSelect(extEl("nv-ext-rep-game"), false);
    if (options.gameId) {
      extState.vrFilter.gameId = String(options.gameId);
      extEl("nv-ext-vr-filter-game").value = extState.vrFilter.gameId;
    }
    extEl("nv-ext-vr-profile-form").hidden = true;
    extEl("nv-ext-vr-profile-error").hidden = true;
    extEl("nv-ext-vr-report-form").hidden = true;
    extEl("nv-ext-vr-report-error").hidden = true;
    openModal(modal);
    await Promise.all([loadMyVrDevice(), loadVrReports()]);
    if (options.openComposer) {
      openVrReportEditor(null, options.gameId);
    }
  }

  /* --- Module 2: Game Community Hub UI --- */
  function jumpFromHubToForum(gameId, boardId) {
    const hubModal = extEl("nv-ext-hub-modal");
    if (hubModal && !hubModal.hidden) closeModal(hubModal);
    state.forumFilter.gameId = String(gameId);
    state.forumFilter.boardId = boardId ? String(boardId) : "";
    state.forumFilter.recruitStatus = "";
    state.forumFilter.qaStatus = "";
    state.forumFilter.q = "";
    state.forumFilter.page = 1;
    navigateTo("forum");
  }

  function jumpFromHubToPost(postId) {
    const hubModal = extEl("nv-ext-hub-modal");
    if (hubModal && !hubModal.hidden) closeModal(hubModal);
    navigateTo("postDetail", { postId, returnView: state.view });
  }

  function buildHubPostRow(post, extraMeta) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nv-ext-hub-row-btn";
    const main = document.createElement("span");
    main.className = "nv-ext-hub-row-main";
    const title = document.createElement("span");
    title.className = "nv-ext-hub-row-title";
    title.textContent = post.title;
    const sub = document.createElement("span");
    sub.className = "nv-ext-hub-row-sub";
    const parts = [getUserLabel(post.authorId), `${post.commentCount} 回复`];
    if (extraMeta) parts.push(extraMeta);
    sub.textContent = parts.join(" · ");
    main.append(title, sub);
    const chev = document.createElement("span");
    chev.className = "nv-ext-chevron";
    chev.setAttribute("aria-hidden", "true");
    chev.textContent = "›";
    btn.append(main, chev);
    btn.addEventListener("click", () => jumpFromHubToPost(post.id));
    return btn;
  }

  function renderGameHubTabs() {
    const tabBar = extEl("nv-ext-hub-tabs");
    if (!tabBar || !extState.hubData) return;
    const c = extState.hubData.counts;
    const defs = [
      ["overview", "概览"],
      ["discussions", `讨论 (${c.discussionCount})`],
      ["guides", `攻略 (${c.guideCount})`],
      ["squads", `组队 (${c.squadCount})`],
      ["qa", `问答 (${c.qaCount})`],
      ["reports", `体验 (${c.vrReportCount})`]
    ];
    const btns = defs.map(([key, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nv-ext-tab" + (extState.hubTab === key ? " is-active" : "");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(extState.hubTab === key));
      b.textContent = label;
      b.addEventListener("click", () => {
        extState.hubTab = key;
        renderGameHubTabs();
        renderGameHubBody();
      });
      return b;
    });
    tabBar.replaceChildren(...btns);
  }

  function renderGameHubHeaderActions() {
    const wrap = extEl("nv-ext-hub-head-actions");
    if (!wrap || !extState.hubData) return;
    const nodes = [];
    if (typeof buildHubSubscribeButton === "function") {
      nodes.push(buildHubSubscribeButton(extState.hubData));
    }
    const writeRep = document.createElement("button");
    writeRep.type = "button";
    writeRep.className = "btn btn-outline btn-xs";
    writeRep.textContent = "写体验";
    writeRep.addEventListener("click", () => {
      const gid = extState.hubGameId;
      const hubModal = extEl("nv-ext-hub-modal");
      if (hubModal && !hubModal.hidden) closeModal(hubModal);
      openVrModal({ gameId: gid, openComposer: true });
    });
    nodes.push(writeRep);
    wrap.replaceChildren(...nodes);
  }

  function renderGameHubBody() {
    const body = extEl("nv-ext-hub-body");
    if (!body || !extState.hubData) return;
    const data = extState.hubData;
    const gid = data.game.id;
    const nodes = [];

    if (data.counts.filteredBySafetyCount > 0) {
      const notice = document.createElement("div");
      notice.className = "nv-ext-hub-notice";
      notice.textContent = `已按你的个人屏蔽偏好隐藏 ${data.counts.filteredBySafetyCount} 条内容（仅作用于社区中心等新增视图）。`;
      nodes.push(notice);
    }

    if (extState.hubTab === "overview") {
      const ov = data.overview;
      const hasAny = data.counts.totalPosts > 0 || data.counts.vrReportCount > 0;
      if (!hasAny) {
        const empty = document.createElement("div");
        empty.className = "nv-ext-empty";
        empty.textContent = `《${data.game.name}》社区目前还没有帖子或体验报告，你可以先去论坛发帖或撰写首条设备体验。`;
        nodes.push(empty);
      } else {
        const makeBlock = (title, items, boardId, renderRow, emptyText) => {
          const sec = document.createElement("section");
          sec.className = "nv-ext-hub-section";
          const head = document.createElement("div");
          head.className = "nv-ext-block-head";
          const h3 = document.createElement("h3");
          h3.className = "nv-ext-block-title";
          h3.textContent = title;
          const allLink = document.createElement("button");
          allLink.type = "button";
          allLink.className = "nv-ext-link-btn";
          allLink.textContent = "查看全部 ›";
          allLink.addEventListener("click", () => {
            if (boardId === "reports") {
              extState.hubTab = "reports";
              renderGameHubTabs();
              renderGameHubBody();
            } else {
              jumpFromHubToForum(gid, boardId);
            }
          });
          head.append(h3, allLink);
          sec.append(head);
          if (items.length === 0) {
            const e = document.createElement("div");
            e.className = "nv-ext-empty";
            e.textContent = emptyText;
            sec.append(e);
          } else {
            const list = document.createElement("div");
            list.className = "nv-ext-list";
            list.append(...items.map(renderRow));
            sec.append(list);
          }
          return sec;
        };

        nodes.push(
          makeBlock(
            "正在招募",
            ov.activeSquads,
            4,
            (p) => buildHubPostRow(p, p.squad ? `剩余 ${p.squad.remainingSlots} 名额 · ${p.squad.startTime.replace("T", " ")}` : "招募中"),
            "当前没有进行中的队伍招募。"
          ),
          makeBlock(
            "热门攻略",
            ov.hotGuides,
            2,
            (p) => buildHubPostRow(p, "攻略交流"),
            "还没有《" + data.game.name + "》的攻略帖子。"
          ),
          makeBlock(
            "最新体验报告",
            ov.recentReports,
            "reports",
            (r) => createVrReportCard(r, {
              readOnly: true,
              spoilerMode: data.viewer && data.viewer.spoilerMode,
              onRefresh: renderGameHubBody,
              onBeforeNavigate: () => {
                const m = extEl("nv-ext-hub-modal");
                if (m && !m.hidden) closeModal(m);
              }
            }),
            "还没有玩家分享该游戏的设备体验报告。"
          )
        );
      }
    } else if (extState.hubTab === "reports") {
      const head = document.createElement("div");
      head.className = "nv-ext-block-head";
      const h3 = document.createElement("h3");
      h3.className = "nv-ext-block-title";
      h3.textContent = "玩家体验报告";
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-primary btn-xs";
      addBtn.textContent = "新增体验报告";
      addBtn.addEventListener("click", () => {
        const m = extEl("nv-ext-hub-modal");
        if (m && !m.hidden) closeModal(m);
        openVrModal({ gameId: gid, openComposer: true });
      });
      head.append(h3, addBtn);
      nodes.push(head);

      const facets = data.sections.reportFacets || { headsets: [], tags: [] };
      const filterRow = document.createElement("div");
      filterRow.className = "nv-ext-filter-row";
      const hSel = document.createElement("select");
      hSel.setAttribute("aria-label", "按头显筛选");
      hSel.append(Object.assign(document.createElement("option"), { value: "", textContent: "全部设备" }));
      for (const h of facets.headsets) hSel.append(Object.assign(document.createElement("option"), { value: h, textContent: h }));
      hSel.value = extState.hubReportHeadset;
      hSel.addEventListener("change", () => { extState.hubReportHeadset = hSel.value; renderGameHubBody(); });

      const tSel = document.createElement("select");
      tSel.setAttribute("aria-label", "按标签筛选");
      tSel.append(Object.assign(document.createElement("option"), { value: "", textContent: "全部标签" }));
      for (const t of facets.tags) tSel.append(Object.assign(document.createElement("option"), { value: t, textContent: t }));
      tSel.value = extState.hubReportTag;
      tSel.addEventListener("change", () => { extState.hubReportTag = tSel.value; renderGameHubBody(); });
      filterRow.append(hSel, tSel);
      nodes.push(filterRow);

      const filtered = (data.sections.reports || []).filter((r) => {
        if (extState.hubReportHeadset && r.headsetModel !== extState.hubReportHeadset) return false;
        if (extState.hubReportTag && !(r.tags || []).includes(extState.hubReportTag)) return false;
        return true;
      });
      if (filtered.length === 0) {
        const e = document.createElement("div");
        e.className = "nv-ext-empty";
        e.textContent = "当前条件下暂无玩家体验报告。";
        nodes.push(e);
      } else {
        const list = document.createElement("div");
        list.className = "nv-ext-list";
        list.append(...filtered.map((r) => createVrReportCard(r, {
          readOnly: true,
          spoilerMode: data.viewer && data.viewer.spoilerMode,
          onRefresh: renderGameHubBody,
          onTagClick: (t) => { extState.hubReportTag = extState.hubReportTag === t ? "" : t; renderGameHubBody(); },
          onBeforeNavigate: () => {
            const m = extEl("nv-ext-hub-modal");
            if (m && !m.hidden) closeModal(m);
          }
        })));
        nodes.push(list);
      }
    } else {
      const boardMap = { discussions: 1, guides: 2, qa: 3, squads: 4 };
      const labelMap = { discussions: "综合讨论", guides: "攻略交流", qa: "问题求助", squads: "组队招募" };
      const items = data.sections[extState.hubTab] || [];
      const head = document.createElement("div");
      head.className = "nv-ext-block-head";
      const h3 = document.createElement("h3");
      h3.className = "nv-ext-block-title";
      h3.textContent = labelMap[extState.hubTab] || "内容列表";
      const forumLink = document.createElement("button");
      forumLink.type = "button";
      forumLink.className = "nv-ext-link-btn";
      forumLink.textContent = "前往原论坛版块 ›";
      forumLink.addEventListener("click", () => jumpFromHubToForum(gid, boardMap[extState.hubTab]));
      head.append(h3, forumLink);
      nodes.push(head);

      if (items.length === 0) {
        const e = document.createElement("div");
        e.className = "nv-ext-empty";
        e.textContent = `《${data.game.name}》在「${labelMap[extState.hubTab]}」下暂无帖子。`;
        nodes.push(e);
      } else {
        const list = document.createElement("div");
        list.className = "nv-ext-list";
        list.append(...items.map((p) => {
          let extra = "";
          if (extState.hubTab === "qa") extra = p.qaSolved ? "已解决" : "待解答";
          if (extState.hubTab === "squads") {
            extra = p.squad
              ? (p.squad.cancelled ? "活动已取消" : `剩余 ${p.squad.remainingSlots}/${p.squad.capacity} · ${p.squad.startTime.replace("T", " ")}`)
              : (p.recruitStatus === "open" ? "招募中" : p.recruitStatus === "full" ? "已满员" : "已结束");
          }
          const wrap = document.createElement("div");
          wrap.className = "nv-ext-hub-row-wrap";
          wrap.append(buildHubPostRow(p, extra));
          if (extState.hubTab === "squads" && p.squad && !p.squad.cancelled && p.squad.remainingSlots === 0 && p.recruitStatus !== "closed") {
            const wlBtn = document.createElement("button");
            wlBtn.type = "button";
            wlBtn.className = "nv-ext-link-btn";
            wlBtn.style.marginLeft = "4px";
            wlBtn.textContent = `满员候补${p.squad.waitlistCount ? `（${p.squad.waitlistCount}）` : ""}`;
            wlBtn.addEventListener("click", async () => {
              if (!requireLogin("请先登录后加入候补名单。", () => openGameHubModal(gid))) return;
              const res = await api("POST", `/api/schedule/events/${p.id}/waitlist`, { role: "任意", note: "" });
              if (!res.ok) {
                showToast(formatError(res.error, res.message), "error");
                return;
              }
              showToast("已加入该活动候补名单，可在「我的日程」查看。", "success");
              await loadGameHubData(gid);
            });
            wrap.append(wlBtn);
          }
          if (typeof appendHubContextualReportBtn === "function") {
            appendHubContextualReportBtn(wrap, "post", p.id, p.title);
          }
          return wrap;
        }));
        nodes.push(list);
      }
    }

    body.replaceChildren(...nodes);
  }

  async function openGameHubModal(gameId) {
    const gid = Number(gameId);
    if (!Number.isInteger(gid)) return;
    const modal = extEl("nv-ext-hub-modal");
    if (!modal) return;
    extState.hubGameId = gid;
    extState.hubTab = "overview";
    extState.hubReportHeadset = "";
    extState.hubReportTag = "";
    const game = state.gamesById.get(gid);
    if (game) {
      extEl("nv-ext-hub-cover").src = getGameCoverUrl(game.id);
      extEl("nv-ext-hub-cover").alt = `${game.name} 封面`;
      extEl("nv-ext-hub-title").textContent = `${game.name} · 社区中心`;
      extEl("nv-ext-hub-meta").textContent = `${game.genre} · ${(game.tags || []).join(" / ")}`;
      extEl("nv-ext-hub-desc").textContent = game.description || "";
    }
    const body = extEl("nv-ext-hub-body");
    renderSkeletonList(body, 3);
    openModal(modal);
    await loadGameHubData(gid);
  }

  async function loadGameHubData(gid) {
    const seq = ++extState.seqs.hub;
    const body = extEl("nv-ext-hub-body");
    const res = await api("GET", `/api/games/${gid}/hub`);
    if (seq !== extState.seqs.hub) return;
    if (!res.ok) {
      if (body) body.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), () => loadGameHubData(gid)));
      return;
    }
    extState.hubData = res;
    const userIds = [
      ...(res.sections.discussions || []).map((p) => p.authorId),
      ...(res.sections.guides || []).map((p) => p.authorId),
      ...(res.sections.squads || []).map((p) => p.authorId),
      ...(res.sections.qa || []).map((p) => p.authorId),
      ...(res.sections.reports || []).map((r) => r.authorId)
    ];
    await ensureUsersLoaded(userIds);
    if (seq !== extState.seqs.hub) return;
    renderGameHubHeaderActions();
    renderGameHubTabs();
    renderGameHubBody();
  }

  /* --- Module 3: Game Activity & Squad Schedule UI --- */
  function shiftDateStr(dateStr, days) {
    const base = Date.parse(`${dateStr}T12:00:00+08:00`);
    const next = new Date(base + days * 86400 * 1000 + 8 * 3600 * 1000);
    const p = (n) => String(n).padStart(2, "0");
    return `${next.getUTCFullYear()}-${p(next.getUTCMonth() + 1)}-${p(next.getUTCDate())}`;
  }

  function renderScheduleView() {
    const data = extState.scheduleData;
    const strip = extEl("nv-ext-sch-day-strip");
    const list = extEl("nv-ext-schedule-list");
    const labelEl = extEl("nv-ext-sch-week-label");
    const clearDayBtn = extEl("nv-ext-sch-clear-day");
    if (!data || !strip || !list) return;

    const firstDay = data.weekDays[0]?.date || "";
    const lastDay = data.weekDays[6]?.date || "";
    if (labelEl) {
      labelEl.textContent = `${firstDay} ~ ${lastDay}${data.conflictCount ? ` · ${data.conflictCount} 项时间冲突` : ""}`;
    }
    if (clearDayBtn) {
      clearDayBtn.hidden = !extState.scheduleSelectedDay;
    }

    const dayBtns = data.weekDays.map((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nv-ext-sch-day-btn" + (extState.scheduleSelectedDay === d.date ? " is-selected" : "");
      btn.setAttribute("aria-pressed", String(extState.scheduleSelectedDay === d.date));
      const l = document.createElement("span");
      l.className = "nv-ext-sch-day-label";
      l.textContent = d.label;
      const n = document.createElement("span");
      n.className = "nv-ext-sch-day-num";
      n.textContent = String(d.dayNum);
      const dot = document.createElement("span");
      dot.className = "nv-ext-sch-dot" + (d.count === 0 ? " is-empty" : d.hasConflict ? " is-conflict" : "");
      dot.setAttribute("aria-hidden", "true");
      btn.append(l, n, dot);
      btn.addEventListener("click", () => {
        extState.scheduleSelectedDay = extState.scheduleSelectedDay === d.date ? "" : d.date;
        renderScheduleView();
      });
      return btn;
    });
    strip.replaceChildren(...dayBtns);

    const statusLabels = {
      confirmed: ["已确认", "nv-ext-badge-ok"],
      pending: ["待审批", "nv-ext-badge-warn"],
      waitlisted: ["候补中", "nv-ext-badge-neutral"],
      cancelled: ["已取消", "nv-ext-badge-danger"],
      ended: ["已结束", "nv-ext-badge-neutral"]
    };

    const filtered = (data.events || []).filter((ev) => {
      if (extState.scheduleSelectedDay && !(ev.coverDays || []).includes(extState.scheduleSelectedDay)) return false;
      if (extState.scheduleStatusFilter !== "all" && ev.status !== extState.scheduleStatusFilter) return false;
      return true;
    });

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "nv-ext-empty";
      empty.textContent = extState.scheduleSelectedDay
        ? `${extState.scheduleSelectedDay} 暂无匹配的组队日程。`
        : "当前暂无日程。发起或申请带起止时间的结构化组队招募后，将自动出现在这里。";
      list.replaceChildren(empty);
      return;
    }

    const cards = filtered.map((ev) => {
      const item = document.createElement("article");
      item.className = "nv-ext-item";
      const row = document.createElement("div");
      row.className = "nv-ext-sch-row";

      const timeCol = document.createElement("div");
      const startHM = ev.startTime.slice(11, 16);
      const endHM = ev.endTime.slice(11, 16);
      const mainTime = document.createElement("div");
      mainTime.className = "nv-ext-sch-time";
      mainTime.textContent = `${startHM}–${ev.spansMidnight ? "次日 " : ""}${endHM}`;
      const subTime = document.createElement("div");
      subTime.className = "nv-ext-sch-time-sub";
      subTime.textContent = ev.day;
      timeCol.append(mainTime, subTime);

      const contentCol = document.createElement("div");
      contentCol.style.display = "flex";
      contentCol.style.flexDirection = "column";
      contentCol.style.gap = "6px";
      contentCol.style.minWidth = "0";

      const top = document.createElement("div");
      top.className = "nv-ext-item-top";
      const titleEl = document.createElement("div");
      titleEl.className = "nv-ext-item-title";
      titleEl.textContent = `${ev.gameName} · ${ev.title}`;
      const [stText, stCls] = statusLabels[ev.status] || [ev.status, "nv-ext-badge-neutral"];
      const badge = document.createElement("span");
      badge.className = `nv-ext-badge ${stCls}`;
      badge.textContent = stText;
      top.append(titleEl, badge);

      const meta = document.createElement("div");
      meta.className = "nv-ext-item-meta";
      meta.textContent = `${ev.isCaptain ? "队长" : "位置"}：${ev.myRole} · 成员 ${ev.memberCount}/${ev.capacity}${ev.cancelReason ? ` · 取消原因：${ev.cancelReason}` : ""}`;
      contentCol.append(top, meta);

      if (ev.conflicts && ev.conflicts.length > 0) {
        const warn = document.createElement("div");
        warn.className = "nv-ext-sch-conflict";
        warn.textContent = `时间重叠提醒：与「${ev.conflicts.map((c) => c.title).join("」「")}」存在时间交集`;
        contentCol.append(warn);
      }

      const actions = document.createElement("div");
      actions.className = "nv-ext-item-actions";
      const jumpBtn = document.createElement("button");
      jumpBtn.type = "button";
      jumpBtn.className = "nv-ext-link-btn";
      jumpBtn.textContent = "查看原招募 ›";
      jumpBtn.addEventListener("click", () => {
        closeModal(extEl("nv-ext-schedule-modal"));
        navigateTo("postDetail", { postId: ev.postId, returnView: state.view });
      });
      actions.append(jumpBtn);

      if (ev.isCaptain && ev.status !== "cancelled") {
        const reschedBtn = document.createElement("button");
        reschedBtn.type = "button";
        reschedBtn.className = "nv-ext-link-btn";
        reschedBtn.textContent = "调整时间";
        reschedBtn.addEventListener("click", () => {
          extState.scheduleReschedulingPostId = ev.postId;
          extEl("nv-ext-sch-reschedule-title").textContent = `调整「${ev.title}」活动时间`;
          extEl("nv-ext-sch-start-input").value = ev.startTime;
          extEl("nv-ext-sch-end-input").value = ev.endTime;
          extEl("nv-ext-sch-error").hidden = true;
          extEl("nv-ext-sch-reschedule-form").hidden = false;
          extEl("nv-ext-sch-start-input").focus();
        });

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "nv-ext-link-btn";
        cancelBtn.style.color = "var(--accent-danger)";
        cancelBtn.textContent = "取消活动";
        cancelBtn.addEventListener("click", () => {
          openConfirm("取消本次活动", `确认将「${ev.title}」标记为已取消吗？取消后将不再触发时间冲突提醒。`, async () => {
            const res = await api("POST", `/api/schedule/events/${ev.postId}/cancel`, { reason: "队长取消活动" });
            if (!res.ok) {
              showToast(formatError(res.error, res.message), "error");
              return;
            }
            showToast("活动已取消。", "success");
            await loadMySchedule();
          });
        });
        actions.append(reschedBtn, cancelBtn);
      }

      if (ev.relation === "waitlisted") {
        const leaveWlBtn = document.createElement("button");
        leaveWlBtn.type = "button";
        leaveWlBtn.className = "nv-ext-link-btn";
        leaveWlBtn.style.color = "var(--accent-danger)";
        leaveWlBtn.textContent = "退出候补";
        leaveWlBtn.addEventListener("click", async () => {
          const res = await api("DELETE", `/api/schedule/events/${ev.postId}/waitlist`, {});
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          showToast("已退出候补名单。", "info");
          await loadMySchedule();
        });
        actions.append(leaveWlBtn);
      }

      if (ev.isCaptain && ev.waitlist && ev.waitlist.length > 0 && ev.status !== "cancelled") {
        for (const wl of ev.waitlist) {
          const promBtn = document.createElement("button");
          promBtn.type = "button";
          promBtn.className = "btn btn-outline btn-xs";
          promBtn.disabled = ev.remainingSlots <= 0;
          promBtn.textContent = ev.remainingSlots > 0
            ? `转正候补 ${getUserLabel(wl.userId)} (${wl.role})`
            : `候补中：${getUserLabel(wl.userId)}（满员待空位）`;
          promBtn.addEventListener("click", async () => {
            const res = await api("POST", `/api/schedule/events/${ev.postId}/waitlist/${wl.id}/promote`, {});
            if (!res.ok) {
              showToast(formatError(res.error, res.message), "error");
              return;
            }
            showToast(`已将 ${getUserLabel(wl.userId)} 转正加入队伍。`, "success");
            await loadMySchedule();
          });
          actions.append(promBtn);
        }
      }

      contentCol.append(actions);
      row.append(timeCol, contentCol);
      item.append(row);
      return item;
    });
    list.replaceChildren(...cards);
  }

  async function loadMySchedule() {
    const seq = ++extState.seqs.schedule;
    const list = extEl("nv-ext-schedule-list");
    if (list) renderSkeletonList(list, 2);
    const qs = extState.scheduleWeekStart ? `?weekStart=${encodeURIComponent(extState.scheduleWeekStart)}` : "";
    const res = await api("GET", `/api/me/schedule${qs}`);
    if (seq !== extState.seqs.schedule) return;
    if (!res.ok) {
      if (list) list.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), loadMySchedule));
      return;
    }
    extState.scheduleData = res;
    extState.scheduleWeekStart = res.weekStart;
    const userIds = [];
    for (const ev of res.events || []) {
      userIds.push(ev.captainId);
      for (const w of ev.waitlist || []) userIds.push(w.userId);
    }
    await ensureUsersLoaded(userIds);
    if (seq !== extState.seqs.schedule) return;
    renderScheduleView();
  }

  async function openScheduleModal() {
    if (!requireLogin("请先登录后查看个人组队日程。", openScheduleModal)) return;
    if (!els.profileModal.hidden) closeModal(els.profileModal);
    const modal = extEl("nv-ext-schedule-modal");
    if (!modal) return;
    extEl("nv-ext-sch-error").hidden = true;
    extEl("nv-ext-sch-reschedule-form").hidden = true;
    extState.scheduleSelectedDay = "";
    openModal(modal);
    await loadMySchedule();
  }

  /* --- Module 4: Community Trust & Content Governance UI --- */
  const EXT_SAFETY_REASON_LABELS = {
    spam: "垃圾广告 / 刷屏",
    harassment: "人身攻击 / 不友善",
    spoiler: "未标注剧情剧透",
    misinformation: "虚假或误导信息",
    off_topic: "偏离主题",
    other: "其他问题"
  };
  const EXT_SAFETY_TARGET_LABELS = {
    post: "帖子",
    comment: "评论",
    vr_report: "体验报告"
  };

  function parseTargetIdInput(raw) {
    const s = String(raw || "").trim();
    const postLink = /#?post\/(\d+)/i.exec(s);
    if (postLink) return Number(postLink[1]);
    if (/^\d+$/.test(s)) return Number(s);
    return NaN;
  }

  function appendHubContextualReportBtn(wrap, targetType, targetId, labelTitle) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nv-ext-ctx-btn";
    btn.setAttribute("aria-label", `举报 ${labelTitle || targetId}`);
    btn.textContent = "举报";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const hubModal = extEl("nv-ext-hub-modal");
      if (hubModal && !hubModal.hidden) closeModal(hubModal);
      openSafetyModal({ tab: "new-report", targetType, targetId });
    });
    wrap.append(btn);
  }

  function switchSafetyTab(tab) {
    extState.safetyTab = tab;
    document.querySelectorAll("[data-safety-tab]").forEach((t) => {
      const active = t.dataset.safetyTab === tab;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
    });
    for (const k of ["prefs", "reports", "new-report", "privacy"]) {
      const pane = extEl(`nv-ext-safety-pane-${k}`);
      if (pane) pane.hidden = k !== tab;
    }
    extEl("nv-ext-safety-error").hidden = true;
  }

  function renderSafetyPrefs() {
    const prefs = extState.safetyPrefs;
    const blockedList = extEl("nv-ext-blocked-users-list");
    const hiddenList = extEl("nv-ext-hidden-posts-list");
    if (!prefs || !blockedList || !hiddenList) return;
    extEl("nv-ext-spoiler-mode").value = prefs.spoilerMode || "hide";

    if (prefs.blockedUserIds.length === 0) {
      const e = document.createElement("div");
      e.className = "nv-ext-empty";
      e.textContent = "当前没有屏蔽的玩家。";
      blockedList.replaceChildren(e);
    } else {
      blockedList.replaceChildren(...prefs.blockedUserIds.map((uid) => {
        const row = document.createElement("div");
        row.className = "nv-ext-kv-row";
        const name = document.createElement("span");
        name.className = "nv-ext-item-title";
        name.textContent = `${getUserLabel(uid)} (ID #${uid})`;
        const unBtn = document.createElement("button");
        unBtn.type = "button";
        unBtn.className = "btn btn-outline btn-xs";
        unBtn.textContent = "取消屏蔽";
        unBtn.addEventListener("click", async () => {
          const res = await api("DELETE", `/api/me/safety/blocks/${uid}`, {});
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          extState.safetyPrefs = res.preferences;
          renderSafetyPrefs();
          showToast("已取消屏蔽。", "info");
        });
        row.append(name, unBtn);
        return row;
      }));
    }

    if (prefs.hiddenPostIds.length === 0) {
      const e = document.createElement("div");
      e.className = "nv-ext-empty";
      e.textContent = "当前没有隐藏的帖子。";
      hiddenList.replaceChildren(e);
    } else {
      hiddenList.replaceChildren(...prefs.hiddenPostIds.map((pid) => {
        const row = document.createElement("div");
        row.className = "nv-ext-kv-row";
        const name = document.createElement("span");
        name.className = "nv-ext-item-title";
        name.textContent = `帖子 #${pid}`;
        const unBtn = document.createElement("button");
        unBtn.type = "button";
        unBtn.className = "btn btn-outline btn-xs";
        unBtn.textContent = "恢复显示";
        unBtn.addEventListener("click", async () => {
          const res = await api("DELETE", `/api/me/safety/hidden-posts/${pid}`, {});
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          extState.safetyPrefs = res.preferences;
          renderSafetyPrefs();
          showToast("已恢复帖子显示。", "info");
        });
        row.append(name, unBtn);
        return row;
      }));
    }
  }

  function renderSafetyReports() {
    const list = extEl("nv-ext-safety-reports-list");
    if (!list) return;
    if (extState.safetyReports.length === 0) {
      const e = document.createElement("div");
      e.className = "nv-ext-empty";
      e.textContent = "你还没有提交过举报记录。";
      list.replaceChildren(e);
      return;
    }
    list.replaceChildren(...extState.safetyReports.map((r) => {
      const item = document.createElement("article");
      item.className = "nv-ext-item";
      const top = document.createElement("div");
      top.className = "nv-ext-item-top";
      const title = document.createElement("div");
      title.className = "nv-ext-item-title";
      title.textContent = `举报 #${r.id} · ${EXT_SAFETY_TARGET_LABELS[r.targetType] || r.targetType} #${r.targetId}`;
      const badge = document.createElement("span");
      badge.className = "nv-ext-badge " + (r.targetAvailable ? "nv-ext-badge-warn" : "nv-ext-badge-neutral");
      badge.textContent = r.targetAvailable ? "已提交 · 待处理" : "目标内容已删除";
      top.append(title, badge);

      const meta = document.createElement("div");
      meta.className = "nv-ext-item-meta";
      meta.textContent = `原因：${EXT_SAFETY_REASON_LABELS[r.reason] || r.reason} · ${formatExtTime(r.createdAt)}`;
      item.append(top, meta);

      if (r.targetPreview) {
        const prev = document.createElement("p");
        prev.className = "nv-ext-meta";
        prev.textContent = `对象摘要：${r.targetPreview}`;
        item.append(prev);
      }
      if (r.detail) {
        const body = document.createElement("p");
        body.className = "nv-ext-item-body";
        body.textContent = r.detail;
        item.append(body);
      }
      return item;
    }));
  }

  async function loadSafetyData() {
    const seq = ++extState.seqs.safety;
    const [prefsRes, repsRes] = await Promise.all([
      api("GET", "/api/me/safety/preferences"),
      api("GET", "/api/me/safety/reports")
    ]);
    if (seq !== extState.seqs.safety) return;
    if (prefsRes.ok) {
      extState.safetyPrefs = prefsRes.preferences;
      await ensureUsersLoaded(prefsRes.preferences.blockedUserIds || []);
      if (seq !== extState.seqs.safety) return;
      renderSafetyPrefs();
    }
    if (repsRes.ok) {
      extState.safetyReports = repsRes.reports || [];
      renderSafetyReports();
    }
  }

  async function openSafetyModal(options = {}) {
    if (!requireLogin("请先登录后管理安全与隐私设置。", () => openSafetyModal(options))) return;
    if (!els.profileModal.hidden) closeModal(els.profileModal);
    const modal = extEl("nv-ext-safety-modal");
    if (!modal) return;
    switchSafetyTab(options.tab || "prefs");
    if (options.targetType) extEl("nv-ext-rep-target-type").value = options.targetType;
    if (options.targetId) extEl("nv-ext-rep-target-id").value = String(options.targetId);
    openModal(modal);
    await loadSafetyData();
  }

  /* --- Module 5: Game Subscriptions & Personal Feed UI --- */
  const EXT_FEED_TYPE_LABELS = {
    POST_CREATED: "新讨论",
    SQUAD_CREATED: "新组队招募",
    COMMENT_CREATED: "讨论新回复",
    ANSWER_ACCEPTED: "最佳答案已采纳",
    RECRUIT_STATUS_CHANGED: "招募状态变更",
    SCHEDULE_UPDATED: "活动时间调整",
    SCHEDULE_CANCELLED: "活动已取消",
    VR_REPORT_CREATED: "新体验报告"
  };

  function buildHubSubscribeButton(hubData) {
    const gid = hubData.game.id;
    const isSub = Boolean(hubData.viewer && hubData.viewer.subscribed);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-xs nv-ext-sub-btn " + (isSub ? "btn-primary" : "btn-outline");
    btn.setAttribute("aria-pressed", String(isSub));
    btn.setAttribute("aria-label", isSub ? `取消订阅 ${hubData.game.name}` : `订阅 ${hubData.game.name}`);
    btn.textContent = isSub ? "★ 已订阅" : "☆ 订阅游戏";
    btn.addEventListener("click", async () => {
      if (!requireLogin("请先登录后订阅游戏动态。", () => openGameHubModal(gid))) return;
      btn.disabled = true;
      const res = isSub
        ? await api("DELETE", `/api/me/game-subscriptions/${gid}`, {})
        : await api("POST", "/api/me/game-subscriptions", { gameId: gid });
      btn.disabled = false;
      if (!res.ok) {
        showToast(formatError(res.error, res.message), "error");
        return;
      }
      extState.subscribedGameIds = new Set(res.gameIds || []);
      showToast(isSub ? `已取消订阅《${hubData.game.name}》。` : `已订阅《${hubData.game.name}》动态！`, isSub ? "info" : "success");
      await loadGameHubData(gid);
    });
    return btn;
  }

  function switchFeedTab(tab) {
    extState.feedTab = tab;
    document.querySelectorAll("[data-feed-tab]").forEach((t) => {
      const active = t.dataset.feedTab === tab;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
    });
    const streamPane = extEl("nv-ext-feed-pane-stream");
    const subsPane = extEl("nv-ext-feed-pane-subs");
    if (streamPane) streamPane.hidden = tab !== "stream";
    if (subsPane) subsPane.hidden = tab !== "subs";
  }

  function renderSubsList() {
    const list = extEl("nv-ext-subs-list");
    if (!list) return;
    const rows = state.games.map((g) => {
      const row = document.createElement("div");
      row.className = "nv-ext-sub-row";
      const left = document.createElement("div");
      left.className = "nv-ext-sub-left";
      const img = document.createElement("img");
      img.className = "nv-ext-sub-thumb";
      img.src = getGameCoverUrl(g.id);
      img.alt = "";
      const info = document.createElement("div");
      info.className = "nv-ext-row-main";
      const name = document.createElement("span");
      name.className = "nv-ext-row-label";
      name.textContent = g.name;
      const desc = document.createElement("span");
      desc.className = "nv-ext-row-desc";
      desc.textContent = `${g.genre} · ${(g.tags || []).join(" / ")}`;
      info.append(name, desc);
      left.append(img, info);

      const right = document.createElement("div");
      right.className = "nv-ext-head-actions";
      const hubLink = document.createElement("button");
      hubLink.type = "button";
      hubLink.className = "nv-ext-link-btn";
      hubLink.textContent = "社区中心";
      hubLink.addEventListener("click", () => {
        closeModal(extEl("nv-ext-feed-modal"));
        openGameHubModal(g.id);
      });

      const isSub = extState.subscribedGameIds.has(g.id);
      const subBtn = document.createElement("button");
      subBtn.type = "button";
      subBtn.className = "btn btn-xs " + (isSub ? "btn-primary" : "btn-outline");
      subBtn.setAttribute("aria-pressed", String(isSub));
      subBtn.textContent = isSub ? "已订阅" : "订阅";
      subBtn.addEventListener("click", async () => {
        subBtn.disabled = true;
        const res = isSub
          ? await api("DELETE", `/api/me/game-subscriptions/${g.id}`, {})
          : await api("POST", "/api/me/game-subscriptions", { gameId: g.id });
        subBtn.disabled = false;
        if (!res.ok) {
          showToast(formatError(res.error, res.message), "error");
          return;
        }
        extState.subscribedGameIds = new Set(res.gameIds || []);
        renderSubsList();
        await loadPersonalFeed(false);
        showToast(isSub ? `已取消订阅《${g.name}》。` : `已订阅《${g.name}》。`, isSub ? "info" : "success");
      });

      right.append(hubLink, subBtn);
      row.append(left, right);
      return row;
    });
    list.replaceChildren(...rows);
  }

  function renderFeedList() {
    const list = extEl("nv-ext-feed-list");
    const unreadLabel = extEl("nv-ext-feed-unread-label");
    if (unreadLabel) {
      unreadLabel.textContent = extState.feedUnreadCount > 0 ? `${extState.feedUnreadCount} 条未读动态` : "全部动态已读";
    }
    if (!list) return;
    if (extState.feedItems.length === 0) {
      const empty = document.createElement("div");
      empty.className = "nv-ext-empty";
      empty.textContent = extState.subscribedGameIds.size === 0
        ? "暂无动态。切换到「我的游戏订阅」订阅你常玩的游戏，或关注感兴趣的帖子。"
        : "当前分类下暂无新的真实社区动态。";
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...extState.feedItems.map((it) => {
      const item = document.createElement("article");
      item.className = "nv-ext-item";
      const top = document.createElement("div");
      top.className = "nv-ext-item-top";
      const title = document.createElement("div");
      title.className = "nv-ext-item-title";
      if (!it.isRead) {
        const dot = document.createElement("span");
        dot.className = "nv-ext-feed-unread-dot";
        dot.setAttribute("aria-label", "未读");
        title.append(dot);
      }
      title.append(document.createTextNode(`${it.gameName} · ${it.title}`));
      const badge = document.createElement("span");
      badge.className = "nv-ext-badge " + (it.hasSpoiler ? "nv-ext-badge-warn" : "nv-ext-badge-neutral");
      badge.textContent = it.hasSpoiler ? "含剧透 · 体验报告" : (EXT_FEED_TYPE_LABELS[it.type] || it.type);
      top.append(title, badge);

      const meta = document.createElement("div");
      meta.className = "nv-ext-item-meta";
      meta.textContent = `${getUserLabel(it.actorId)} · ${formatExtTime(it.createdAt)}`;

      const body = document.createElement("p");
      body.className = "nv-ext-item-body";
      body.textContent = it.summary;

      const actions = document.createElement("div");
      actions.className = "nv-ext-item-actions";
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "nv-ext-link-btn";
      openBtn.textContent = it.postId ? "查看原文 ›" : "前往游戏社区 ›";
      openBtn.addEventListener("click", async () => {
        if (!it.isRead) {
          await api("POST", "/api/me/feed/read", { ids: [it.id] }, { ignoreTokenInvalidation: true });
          it.isRead = true;
          extState.feedUnreadCount = Math.max(0, extState.feedUnreadCount - 1);
        }
        closeModal(extEl("nv-ext-feed-modal"));
        if (it.postId) {
          navigateTo("postDetail", { postId: it.postId, commentId: it.commentId || null, returnView: state.view });
        } else {
          openGameHubModal(it.gameId);
        }
      });
      actions.append(openBtn);

      if (!it.isRead) {
        const rdBtn = document.createElement("button");
        rdBtn.type = "button";
        rdBtn.className = "nv-ext-link-btn";
        rdBtn.textContent = "标为已读";
        rdBtn.addEventListener("click", async () => {
          const res = await api("POST", "/api/me/feed/read", { ids: [it.id] });
          if (!res.ok) return;
          it.isRead = true;
          extState.feedUnreadCount = res.unreadCount;
          renderFeedList();
        });
        actions.append(rdBtn);
      }

      item.append(top, meta, body, actions);
      return item;
    }));
  }

  async function loadPersonalFeed(incremental = false) {
    const seq = ++extState.seqs.feed;
    const list = extEl("nv-ext-feed-list");
    if (!incremental && list) renderSkeletonList(list, 2);

    const params = new URLSearchParams();
    if (extState.feedCategory !== "all") params.set("category", extState.feedCategory);
    if (incremental && extState.feedLatestId > 0) params.set("afterId", String(extState.feedLatestId));

    const res = await api("GET", `/api/me/feed?${params.toString()}`);
    if (seq !== extState.seqs.feed) return;
    if (!res.ok) {
      if (!incremental && list) list.replaceChildren(buildErrorRetryShell(formatError(res.error, res.message), () => loadPersonalFeed(false)));
      return;
    }

    extState.subscribedGameIds = new Set(res.subscribedGameIds || []);
    extState.feedUnreadCount = res.unreadCount || 0;
    extState.feedLatestId = Math.max(extState.feedLatestId, res.latestEventId || 0);

    if (incremental) {
      const existingIds = new Set(extState.feedItems.map((x) => x.id));
      const fresh = (res.items || []).filter((x) => !existingIds.has(x.id));
      extState.feedItems = [...fresh, ...extState.feedItems];
      if (fresh.length > 0) showToast(`已拉取 ${fresh.length} 条新动态。`, "success");
      else showToast("已是最新动态。", "info");
    } else {
      extState.feedItems = res.items || [];
    }

    await ensureUsersLoaded(extState.feedItems.map((x) => x.actorId));
    if (seq !== extState.seqs.feed) return;
    renderSubsList();
    renderFeedList();
  }

  async function openFeedModal() {
    if (!requireLogin("请先登录后查看游戏订阅与个人动态。", openFeedModal)) return;
    const modal = extEl("nv-ext-feed-modal");
    if (!modal) return;
    switchFeedTab("stream");
    extState.feedLatestId = 0;
    openModal(modal);
    await loadPersonalFeed(false);
  }

  function bindExtEvents() {
    const openFeedBtn = extEl("nv-ext-open-feed-btn");
    if (openFeedBtn) {
      openFeedBtn.addEventListener("click", () => openFeedModal());
    }
    document.querySelectorAll("[data-feed-tab]").forEach((tab) => {
      tab.addEventListener("click", () => switchFeedTab(tab.dataset.feedTab));
    });
    document.querySelectorAll("[data-feed-cat]").forEach((tab) => {
      tab.addEventListener("click", () => {
        extState.feedCategory = tab.dataset.feedCat;
        document.querySelectorAll("[data-feed-cat]").forEach((t) => {
          const active = t.dataset.feedCat === extState.feedCategory;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        extState.feedLatestId = 0;
        loadPersonalFeed(false);
      });
    });
    const feedRefreshBtn = extEl("nv-ext-feed-refresh");
    if (feedRefreshBtn) {
      feedRefreshBtn.addEventListener("click", () => loadPersonalFeed(extState.feedLatestId > 0));
    }
    const feedReadAllBtn = extEl("nv-ext-feed-read-all");
    if (feedReadAllBtn) {
      feedReadAllBtn.addEventListener("click", async () => {
        const res = await api("POST", "/api/me/feed/read", { all: true });
        if (!res.ok) {
          showToast(formatError(res.error, res.message), "error");
          return;
        }
        extState.feedUnreadCount = res.unreadCount;
        extState.feedItems.forEach((it) => { it.isRead = true; });
        renderFeedList();
        showToast("所有动态已标为已读（不影响原通知未读数）。", "success");
      });
    }

    const openSafetyBtn = extEl("nv-ext-open-safety-btn");
    if (openSafetyBtn) {
      openSafetyBtn.addEventListener("click", () => openSafetyModal({ tab: "prefs" }));
    }
    document.querySelectorAll("[data-safety-tab]").forEach((tab) => {
      tab.addEventListener("click", () => switchSafetyTab(tab.dataset.safetyTab));
    });
    const saveSpoilerBtn = extEl("nv-ext-save-spoiler-btn");
    if (saveSpoilerBtn) {
      saveSpoilerBtn.addEventListener("click", async () => {
        const res = await api("PATCH", "/api/me/safety/preferences", {
          spoilerMode: extEl("nv-ext-spoiler-mode").value
        });
        if (!res.ok) {
          showToast(formatError(res.error, res.message), "error");
          return;
        }
        extState.safetyPrefs = res.preferences;
        showToast("剧透偏好已保存（作用于新增体验报告与社区中心）。", "success");
      });
    }
    const blockForm = extEl("nv-ext-block-user-form");
    if (blockForm) {
      blockForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = extEl("nv-ext-safety-error");
        err.hidden = true;
        const uid = Number(extEl("nv-ext-block-user-input").value.trim());
        const res = await api("POST", "/api/me/safety/blocks", { userId: uid });
        if (!res.ok) {
          err.textContent = formatError(res.error, res.message);
          err.hidden = false;
          return;
        }
        extEl("nv-ext-block-user-input").value = "";
        extState.safetyPrefs = res.preferences;
        await ensureUsersLoaded(res.preferences.blockedUserIds || []);
        renderSafetyPrefs();
        showToast("已加入屏蔽列表（仅作用于新增视图）。", "success");
      });
    }
    const hidePostForm = extEl("nv-ext-hide-post-form");
    if (hidePostForm) {
      hidePostForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = extEl("nv-ext-safety-error");
        err.hidden = true;
        const pid = parseTargetIdInput(extEl("nv-ext-hide-post-input").value);
        const res = await api("POST", "/api/me/safety/hidden-posts", { postId: pid });
        if (!res.ok) {
          err.textContent = formatError(res.error, res.message);
          err.hidden = false;
          return;
        }
        extEl("nv-ext-hide-post-input").value = "";
        extState.safetyPrefs = res.preferences;
        renderSafetyPrefs();
        showToast("已隐藏该帖子（仅作用于新增视图）。", "success");
      });
    }
    const safetyRefRep = extEl("nv-ext-safety-refresh-reports");
    if (safetyRefRep) {
      safetyRefRep.addEventListener("click", loadSafetyData);
    }
    const safetyRepForm = extEl("nv-ext-safety-report-form");
    if (safetyRepForm) {
      safetyRepForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = extEl("nv-ext-safety-error");
        const btn = extEl("nv-ext-safety-submit-report");
        err.hidden = true;
        const targetId = parseTargetIdInput(extEl("nv-ext-rep-target-id").value);
        if (!Number.isInteger(targetId) || targetId < 1) {
          err.textContent = "请输入有效的正整数对象 ID 或帖子链接（如 #post/1）。";
          err.hidden = false;
          return;
        }
        btn.disabled = true;
        const res = await api("POST", "/api/me/safety/reports", {
          targetType: extEl("nv-ext-rep-target-type").value,
          targetId,
          reason: extEl("nv-ext-rep-reason").value,
          detail: extEl("nv-ext-rep-detail").value
        });
        btn.disabled = false;
        if (!res.ok) {
          err.textContent = formatError(res.error, res.message);
          err.hidden = false;
          return;
        }
        extEl("nv-ext-rep-target-id").value = "";
        extEl("nv-ext-rep-detail").value = "";
        showToast("举报已提交（当前状态：已提交 · 待处理）。", "success");
        await loadSafetyData();
        switchSafetyTab("reports");
      });
    }
    const clearPrivForm = extEl("nv-ext-clear-private-form");
    if (clearPrivForm) {
      clearPrivForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const err = extEl("nv-ext-safety-error");
        err.hidden = true;
        const scopes = Array.from(clearPrivForm.querySelectorAll('input[name="nv-ext-clear-scope"]:checked')).map((c) => c.value);
        if (scopes.length === 0) {
          err.textContent = "请至少选择一项要清理的新增私有数据。";
          err.hidden = false;
          return;
        }
        openConfirm("清理新增私有数据", "仅清理你勾选的本轮新增私有数据，不会影响原有浏览记录、关注、收藏、草稿与私聊。确定继续吗？", async () => {
          const res = await api("POST", "/api/me/safety/clear-private-data", { scopes });
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          clearPrivForm.querySelectorAll('input[name="nv-ext-clear-scope"]').forEach((c) => { c.checked = false; });
          if (scopes.includes("vr_device")) extState.vrDevice = null;
          await loadSafetyData();
          showToast("所选新增私有数据已清理。", "success");
        });
      });
    }

    const openScheduleBtn = extEl("nv-ext-open-schedule-btn");
    if (openScheduleBtn) {
      openScheduleBtn.addEventListener("click", () => openScheduleModal());
    }
    const schPrev = extEl("nv-ext-sch-prev-week");
    if (schPrev) {
      schPrev.addEventListener("click", () => {
        if (!extState.scheduleWeekStart) return;
        extState.scheduleWeekStart = shiftDateStr(extState.scheduleWeekStart, -7);
        extState.scheduleSelectedDay = "";
        loadMySchedule();
      });
    }
    const schThis = extEl("nv-ext-sch-this-week");
    if (schThis) {
      schThis.addEventListener("click", () => {
        extState.scheduleWeekStart = "";
        extState.scheduleSelectedDay = "";
        loadMySchedule();
      });
    }
    const schNext = extEl("nv-ext-sch-next-week");
    if (schNext) {
      schNext.addEventListener("click", () => {
        if (!extState.scheduleWeekStart) return;
        extState.scheduleWeekStart = shiftDateStr(extState.scheduleWeekStart, 7);
        extState.scheduleSelectedDay = "";
        loadMySchedule();
      });
    }
    const schClearDay = extEl("nv-ext-sch-clear-day");
    if (schClearDay) {
      schClearDay.addEventListener("click", () => {
        extState.scheduleSelectedDay = "";
        renderScheduleView();
      });
    }
    document.querySelectorAll("[data-sch-status]").forEach((tab) => {
      tab.addEventListener("click", () => {
        extState.scheduleStatusFilter = tab.dataset.schStatus;
        document.querySelectorAll("[data-sch-status]").forEach((t) => {
          const active = t.dataset.schStatus === extState.scheduleStatusFilter;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        renderScheduleView();
      });
    });
    const schReschedCancel = extEl("nv-ext-sch-reschedule-cancel");
    if (schReschedCancel) {
      schReschedCancel.addEventListener("click", () => {
        extEl("nv-ext-sch-reschedule-form").hidden = true;
        extEl("nv-ext-sch-error").hidden = true;
        extState.scheduleReschedulingPostId = null;
      });
    }
    const schReschedForm = extEl("nv-ext-sch-reschedule-form");
    if (schReschedForm) {
      schReschedForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const postId = extState.scheduleReschedulingPostId;
        if (!postId) return;
        const err = extEl("nv-ext-sch-error");
        const btn = extEl("nv-ext-sch-reschedule-submit");
        err.hidden = true;
        btn.disabled = true;
        const res = await api("PATCH", `/api/schedule/events/${postId}/time`, {
          startTime: extEl("nv-ext-sch-start-input").value,
          endTime: extEl("nv-ext-sch-end-input").value
        });
        btn.disabled = false;
        if (!res.ok) {
          err.textContent = formatError(res.error, res.message);
          err.hidden = false;
          return;
        }
        schReschedForm.hidden = true;
        extState.scheduleReschedulingPostId = null;
        showToast("活动时间已更新。", "success");
        await loadMySchedule();
      });
    }
    const schIcsBtn = extEl("nv-ext-sch-export-ics");
    if (schIcsBtn) {
      schIcsBtn.addEventListener("click", async () => {
        const res = await api("GET", "/api/me/schedule/ics");
        if (!res.ok) {
          showToast(formatError(res.error, res.message), "error");
          return;
        }
        if (res.eventCount === 0) {
          showToast("暂无已确认的活动可导出。", "info");
          return;
        }
        const blob = new Blob([res.ics], { type: "text/calendar;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.filename || "netvios-schedule.ics";
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`已导出 ${res.eventCount} 条日程到日历文件。`, "success");
      });
    }

    const openVrBtn = extEl("nv-ext-open-vr-btn");
    if (openVrBtn) {
      openVrBtn.addEventListener("click", () => openVrModal());
    }
    const forumHubBtn = extEl("nv-ext-forum-hub-btn");
    if (forumHubBtn) {
      forumHubBtn.addEventListener("click", () => {
        if (state.forumFilter.gameId) openGameHubModal(Number(state.forumFilter.gameId));
      });
    }

    const editToggle = extEl("nv-ext-vr-edit-toggle");
    if (editToggle) {
      editToggle.addEventListener("click", () => {
        const form = extEl("nv-ext-vr-profile-form");
        const nextHidden = !form.hidden;
        form.hidden = nextHidden;
        extEl("nv-ext-vr-profile-error").hidden = true;
        if (!nextHidden) {
          fillVrProfileForm(extState.vrDevice);
          extEl("nv-ext-vr-headset").focus();
        }
      });
    }

    const cancelEdit = extEl("nv-ext-vr-cancel-edit");
    if (cancelEdit) {
      cancelEdit.addEventListener("click", () => {
        extEl("nv-ext-vr-profile-form").hidden = true;
        extEl("nv-ext-vr-profile-error").hidden = true;
      });
    }

    const clearBtn = extEl("nv-ext-vr-clear-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        openConfirm("清空设备档案", "确认清空当前 VR 设备档案并恢复默认私有状态吗？", async () => {
          const res = await api("DELETE", "/api/me/vr-device", {});
          if (!res.ok) {
            showToast(formatError(res.error, res.message), "error");
            return;
          }
          extState.vrDevice = res.device;
          renderVrDeviceSummary();
          fillVrProfileForm(res.device);
          extEl("nv-ext-vr-profile-form").hidden = true;
          showToast("设备档案已清空。", "success");
        });
      });
    }

    const profileForm = extEl("nv-ext-vr-profile-form");
    if (profileForm) {
      profileForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = extEl("nv-ext-vr-profile-error");
        const btn = extEl("nv-ext-vr-save-btn");
        err.hidden = true;
        btn.disabled = true;
        const res = await api("PATCH", "/api/me/vr-device", {
          headsetModel: extEl("nv-ext-vr-headset").value,
          connectionMode: extEl("nv-ext-vr-conn").value,
          playPosture: extEl("nv-ext-vr-posture").value,
          locomotionPref: extEl("nv-ext-vr-locomotion").value,
          playSpace: extEl("nv-ext-vr-space").value,
          comfortPrefs: Array.from(extState.vrComfortDraft),
          note: extEl("nv-ext-vr-note").value,
          visibility: extEl("nv-ext-vr-visibility").value
        });
        btn.disabled = false;
        if (!res.ok) {
          err.textContent = formatError(res.error, res.message);
          err.hidden = false;
          return;
        }
        extState.vrDevice = res.device;
        renderVrDeviceSummary();
        profileForm.hidden = true;
        showToast("VR 设备档案已保存。", "success");
      });
    }

    document.querySelectorAll("[data-vr-scope]").forEach((tab) => {
      tab.addEventListener("click", () => {
        extState.vrScope = tab.dataset.vrScope;
        document.querySelectorAll("[data-vr-scope]").forEach((t) => {
          const active = t.dataset.vrScope === extState.vrScope;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        loadVrReports();
      });
    });

    const newRepBtn = extEl("nv-ext-vr-new-report-btn");
    if (newRepBtn) {
      newRepBtn.addEventListener("click", () => openVrReportEditor(null));
    }
    const cancelRepBtn = extEl("nv-ext-vr-report-cancel");
    if (cancelRepBtn) {
      cancelRepBtn.addEventListener("click", () => {
        extEl("nv-ext-vr-report-form").hidden = true;
        extEl("nv-ext-vr-report-error").hidden = true;
        extState.vrEditingReportId = null;
      });
    }
    const repSummary = extEl("nv-ext-rep-summary");
    if (repSummary) {
      repSummary.addEventListener("input", () => {
        updateCharCounter(repSummary, extEl("nv-ext-rep-summary-count"), 1000);
      });
    }
    const repForm = extEl("nv-ext-vr-report-form");
    if (repForm) {
      repForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const err = extEl("nv-ext-vr-report-error");
        const btn = extEl("nv-ext-rep-submit-btn");
        err.hidden = true;
        btn.disabled = true;
        const tags = String(extEl("nv-ext-rep-tags").value || "")
          .split(/[\s,，、;；]+/)
          .map((t) => t.replace(/^#+/, "").trim())
          .filter(Boolean);
        const rawPid = extEl("nv-ext-rep-post-id").value.trim();
        const payload = {
          gameId: Number(extEl("nv-ext-rep-game").value),
          headsetModel: extEl("nv-ext-rep-headset").value,
          connectionMode: extEl("nv-ext-rep-conn").value,
          playPosture: extEl("nv-ext-rep-posture").value,
          tags,
          postId: rawPid ? Number(rawPid) : null,
          summary: extEl("nv-ext-rep-summary").value,
          hasSpoiler: Boolean(extEl("nv-ext-rep-spoiler").checked)
        };
        const editingId = extState.vrEditingReportId;
        const res = editingId
          ? await api("PATCH", `/api/vr-reports/${editingId}`, payload)
          : await api("POST", "/api/vr-reports", payload);
        btn.disabled = false;
        if (!res.ok) {
          err.textContent = formatError(res.error, res.message);
          err.hidden = false;
          return;
        }
        repForm.hidden = true;
        extState.vrEditingReportId = null;
        showToast(editingId ? "体验报告已更新。" : "体验报告已发布。", "success");
        await loadVrReports();
      });
    }

    const filterGame = extEl("nv-ext-vr-filter-game");
    if (filterGame) {
      filterGame.addEventListener("change", () => {
        extState.vrFilter.gameId = filterGame.value;
        loadVrReports();
      });
    }
    const filterHeadset = extEl("nv-ext-vr-filter-headset");
    if (filterHeadset) {
      let timer = null;
      filterHeadset.addEventListener("input", () => {
        extState.vrFilter.headset = filterHeadset.value;
        clearTimeout(timer);
        timer = setTimeout(loadVrReports, 180);
      });
    }
    const filterTag = extEl("nv-ext-vr-filter-tag");
    if (filterTag) {
      filterTag.addEventListener("change", () => {
        extState.vrFilter.tag = filterTag.value;
        loadVrReports();
      });
    }
    const filterReset = extEl("nv-ext-vr-filter-reset");
    if (filterReset) {
      filterReset.addEventListener("click", () => {
        extState.vrFilter = { gameId: "", headset: "", tag: "" };
        if (filterGame) filterGame.value = "";
        if (filterHeadset) filterHeadset.value = "";
        if (filterTag) filterTag.value = "";
        loadVrReports();
      });
    }
  }

  bindExtEvents();
  init();
})();
