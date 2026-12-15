"use strict";

const crypto = require("node:crypto");

const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const SCRYPT_OPTIONS = { N: 1024, r: 8, p: 1 };
const SQUAD_BOARD_ID = 4;
const QA_BOARD_ID = 3;
const RECRUIT_STATUSES = new Set(["open", "full", "closed"]);
const PLAY_STYLES = new Set(["casual", "ranked", "raid", "any"]);
const ROLE_CANONICAL_MAP = new Map([
  ["输出", "输出"], ["dps", "输出"], ["射手", "输出"], ["adc", "输出"], ["c位", "输出"], ["法师", "输出"],
  ["坦克", "坦克"], ["t", "坦克"], ["前排", "坦克"], ["上单", "坦克"], ["盾", "坦克"],
  ["辅助", "辅助"], ["奶妈", "辅助"], ["治疗", "辅助"], ["奶", "辅助"], ["support", "辅助"],
  ["打野", "打野"], ["游走", "打野"], ["jungle", "打野"],
  ["指挥", "指挥"], ["队长", "指挥"], ["igl", "指挥"],
  ["任意", "任意"], ["不限", "任意"], ["全能", "任意"], ["补位", "任意"], ["any", "任意"]
]);

function createStore() {
  return {
    syncVersion: 1,
    nextIds: {
      user: 1,
      post: 1,
      comment: 1,
      message: 1,
      notification: 1,
      squadApp: 1,
      bookmarkFolder: 1,
      vrReport: 1,
      scheduleWaitlist: 1,
      report: 1,
      feedEvent: 1
    },
    usersById: new Map(),
    userIdByUsername: new Map(),
    tokens: new Map(),
    postsById: new Map(),
    commentsById: new Map(),
    followsByPost: new Map(),
    bookmarksByPost: new Map(),
    messages: [],
    notifications: [],
    userProfilesById: new Map(),
    squadConfigsByPost: new Map(),
    squadAppsById: new Map(),
    acceptedAnswerByPost: new Map(),
    commentLikesByComment: new Map(),
    userEventsByUser: new Map(),
    userRecPrefsByUser: new Map(),
    bookmarkFoldersByUser: new Map(),
    bookmarkMetaByUser: new Map(),
    vrDevicesByUser: new Map(),
    vrReportsById: new Map(),
    squadScheduleOverridesByPost: new Map(),
    squadWaitlistByPost: new Map(),
    safetyReportsById: new Map(),
    safetyPrefsByUser: new Map(),
    gameSubsByUser: new Map(),
    feedEvents: [],
    feedReadCursorByUser: new Map()
  };
}

function bumpSync(store) {
  store.syncVersion = (store.syncVersion || 1) + 1;
  return store.syncVersion;
}

function ok(payload) {
  return Object.assign({ ok: true }, payload);
}

function fail(error) {
  return { ok: false, error };
}

function trimHalfWidthSpaces(value) {
  if (typeof value !== "string") return null;
  return value.replace(/^ +| +$/g, "");
}

function asciiLower(value) {
  return value.replace(/[A-Z]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 32));
}

function isValidPassword(value) {
  return typeof value === "string" && value.length >= 8 && value.length <= 64;
}

function hashPassword(password, salt) {
  const usedSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, usedSalt, 32, SCRYPT_OPTIONS);
  return { salt: usedSalt, hash: derived.toString("hex") };
}

function verifyPassword(password, salt, expectedHashHex) {
  if (typeof password !== "string") return false;
  const derived = crypto.scryptSync(password, salt, 32, SCRYPT_OPTIONS);
  const expected = Buffer.from(expectedHashHex, "hex");
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function issueToken(store, userId) {
  const token = crypto.randomBytes(24).toString("hex");
  store.tokens.set(token, userId);
  return token;
}

function revokeAllUserTokens(store, userId) {
  for (const [token, uid] of store.tokens.entries()) {
    if (uid === userId) {
      store.tokens.delete(token);
    }
  }
}

function resolveAuth(store, context, required) {
  const token = context ? context.token : null;
  if (token === null || token === undefined) {
    return required ? { error: "AUTH_REQUIRED" } : { user: null };
  }
  if (typeof token !== "string" || token.length === 0) {
    return { error: "INVALID_TOKEN" };
  }
  const userId = store.tokens.get(token);
  if (!userId || !store.usersById.has(userId)) {
    return { error: "INVALID_TOKEN" };
  }
  return { user: store.usersById.get(userId), token };
}

function toPublicUser(user) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname
  };
}

function countPostComments(store, postId) {
  let count = 0;
  for (const comment of store.commentsById.values()) {
    if (comment.postId === postId) count += 1;
  }
  return count;
}

function normalizeRecruitStatus(post) {
  if (!post || post.boardId !== SQUAD_BOARD_ID) return null;
  return RECRUIT_STATUSES.has(post.recruitStatus) ? post.recruitStatus : "open";
}

function normalizeRoleLabel(raw) {
  const trimmed = trimHalfWidthSpaces(typeof raw === "string" ? raw : "");
  if (!trimmed) return "任意";
  return trimmed.slice(0, 16);
}

function canonicalRole(role) {
  const norm = normalizeRoleLabel(role);
  const key = asciiLower(norm);
  return ROLE_CANONICAL_MAP.get(key) || norm;
}

function rolesCompatible(playerRole, neededRole) {
  const p = canonicalRole(playerRole);
  const n = canonicalRole(neededRole);
  if (p === "任意" || n === "任意") return true;
  return p === n;
}

function parseSquadDateTime(raw) {
  if (typeof raw !== "string") return null;
  const s = trimHalfWidthSpaces(raw);
  if (!s) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:Z|[+-]\d{2}:\d{2})?$/.exec(s);
  if (!m) return null;
  const dateStr = m[1];
  const hh = Number(m[2]);
  const mm = Number(m[3]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  const isoWithTz = /(?:Z|[+-]\d{2}:\d{2})$/.test(s) ? s.replace(" ", "T") : `${dateStr}T${m[2]}:${m[3]}:00+08:00`;
  const ts = Date.parse(isoWithTz);
  if (!Number.isFinite(ts)) return null;
  const dateObj = new Date(`${dateStr}T12:00:00+08:00`);
  if (Number.isNaN(dateObj.getTime())) return null;
  const dow = dateObj.getUTCDay();
  const dayType = (dow === 0 || dow === 6) ? "weekend" : "weekday";
  return {
    canonical: `${dateStr}T${m[2]}:${m[3]}`,
    day: dateStr,
    dayType,
    minutes: hh * 60 + mm,
    ts
  };
}

function validateSquadConfigInput(raw, existingMembersCount) {
  if (!raw || typeof raw !== "object") return { error: "INVALID_SQUAD" };
  const cap = Number(raw.capacity);
  if (!Number.isInteger(cap) || cap < 2 || cap > 10 || cap < existingMembersCount) {
    return { error: "INVALID_SQUAD" };
  }
  const start = parseSquadDateTime(raw.startTime);
  const end = parseSquadDateTime(raw.endTime);
  if (!start || !end || end.ts <= start.ts || (end.ts - start.ts) > 12 * 3600 * 1000) {
    return { error: "INVALID_SQUAD" };
  }
  const captainRole = normalizeRoleLabel(raw.captainRole || "任意");
  const rawNeeded = Array.isArray(raw.neededRoles) ? raw.neededRoles : [];
  const neededMap = new Map();
  let totalNeeded = 0;
  for (const item of rawNeeded) {
    if (!item || typeof item !== "object") return { error: "INVALID_SQUAD" };
    const role = normalizeRoleLabel(item.role);
    const count = Number(item.count);
    if (!Number.isInteger(count) || count < 1 || count > 9) return { error: "INVALID_SQUAD" };
    totalNeeded += count;
    neededMap.set(role, (neededMap.get(role) || 0) + count);
  }
  if (totalNeeded > cap - 1) return { error: "INVALID_SQUAD" };
  const neededRoles = Array.from(neededMap.entries()).map(([role, count]) => ({ role, count }));

  const reqObj = raw.requirements && typeof raw.requirements === "object" ? raw.requirements : {};
  const playStyle = typeof reqObj.playStyle === "string" && PLAY_STYLES.has(reqObj.playStyle)
    ? reqObj.playStyle
    : "any";
  const noteRaw = reqObj.note !== undefined ? trimHalfWidthSpaces(String(reqObj.note)) : "";
  if (noteRaw === null || noteRaw.length > 120) return { error: "INVALID_SQUAD" };

  let endMin = end.minutes;
  if (end.day !== start.day) {
    endMin = start.minutes + Math.round((end.ts - start.ts) / 60000);
  }
  return {
    config: {
      capacity: cap,
      captainRole,
      neededRoles,
      startTime: start.canonical,
      endTime: end.canonical,
      day: start.day,
      dayType: start.dayType,
      startMin: start.minutes,
      endMin,
      timezone: "Asia/Shanghai",
      requirements: {
        micRequired: Boolean(reqObj.micRequired),
        newbieFriendly: Boolean(reqObj.newbieFriendly),
        playStyle,
        note: noteRaw
      }
    }
  };
}

function getSquadApplicationsForPost(store, postId) {
  const apps = [];
  for (const app of store.squadAppsById.values()) {
    if (app.postId === postId) apps.push(app);
  }
  apps.sort((a, b) => a.id - b.id);
  return apps;
}

function computeSquadSlots(squad) {
  const members = squad.members;
  const nonCaptains = members.filter((m) => !m.isCaptain);
  const captain = members.find((m) => m.isCaptain) || { userId: squad.captainId, role: squad.captainRole, isCaptain: true };

  // Build role demand pool
  const rolePool = [];
  for (const nr of squad.neededRoles) {
    for (let i = 0; i < nr.count; i += 1) {
      rolePool.push(nr.role);
    }
  }
  while (rolePool.length < squad.capacity - 1) {
    rolePool.push("任意");
  }

  // Assign current non-captain members to best matching slots
  const assigned = new Array(rolePool.length).fill(null);
  const leftoverMembers = [];
  for (const m of nonCaptains) {
    let idx = rolePool.findIndex((r, i) => !assigned[i] && r !== "任意" && rolesCompatible(m.role, r));
    if (idx === -1) {
      idx = rolePool.findIndex((r, i) => !assigned[i] && r === "任意");
    }
    if (idx === -1) {
      idx = assigned.findIndex((a) => !a);
    }
    if (idx !== -1) assigned[idx] = m;
    else leftoverMembers.push(m);
  }

  const slots = [
    { slotIndex: 0, filled: true, isCaptain: true, userId: captain.userId, role: captain.role, requiredRole: captain.role }
  ];
  const remainingNeedCounts = new Map();
  let flexOpenSlots = 0;
  for (let i = 0; i < rolePool.length; i += 1) {
    const member = assigned[i];
    if (member) {
      slots.push({
        slotIndex: i + 1,
        filled: true,
        isCaptain: false,
        userId: member.userId,
        role: member.role,
        requiredRole: rolePool[i]
      });
    } else {
      slots.push({
        slotIndex: i + 1,
        filled: false,
        isCaptain: false,
        userId: null,
        role: rolePool[i],
        requiredRole: rolePool[i]
      });
      if (canonicalRole(rolePool[i]) === "任意") {
        flexOpenSlots += 1;
      } else {
        remainingNeedCounts.set(rolePool[i], (remainingNeedCounts.get(rolePool[i]) || 0) + 1);
      }
    }
  }

  const remainingRoleNeeds = Array.from(remainingNeedCounts.entries()).map(([role, count]) => ({ role, count }));
  return { slots, remainingRoleNeeds, flexOpenSlots };
}

function toPublicSquadApp(app) {
  return {
    id: app.id,
    postId: app.postId,
    applicantId: app.applicantId,
    role: app.role,
    note: app.note,
    status: app.status,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt
  };
}

function toPublicSquad(store, post, viewerId, includeDetails = false) {
  const squad = store.squadConfigsByPost.get(post.id);
  if (!squad) return null;
  const { slots, remainingRoleNeeds, flexOpenSlots } = computeSquadSlots(squad);
  const apps = getSquadApplicationsForPost(store, post.id);
  const pendingCount = apps.filter((a) => a.status === "pending").length;
  const myMembership = viewerId ? squad.members.some((m) => m.userId === viewerId) : false;
  let myApplication = null;
  if (viewerId) {
    for (let i = apps.length - 1; i >= 0; i -= 1) {
      if (apps[i].applicantId === viewerId) {
        myApplication = toPublicSquadApp(apps[i]);
        break;
      }
    }
  }
  const out = {
    capacity: squad.capacity,
    memberCount: squad.members.length,
    remainingSlots: Math.max(0, squad.capacity - squad.members.length),
    captainRole: squad.captainRole,
    neededRoles: squad.neededRoles.map((r) => ({ role: r.role, count: r.count })),
    remainingRoleNeeds,
    flexOpenSlots,
    startTime: squad.startTime,
    endTime: squad.endTime,
    day: squad.day,
    dayType: squad.dayType,
    startMin: squad.startMin,
    endMin: squad.endMin,
    timezone: squad.timezone,
    requirements: Object.assign({}, squad.requirements),
    members: squad.members.map((m) => ({
      userId: m.userId,
      role: m.role,
      isCaptain: m.isCaptain,
      joinedAt: m.joinedAt
    })),
    slots,
    pendingCount,
    myMembership,
    myApplication
  };
  if (includeDetails && viewerId && viewerId === post.authorId) {
    out.applications = apps.map(toPublicSquadApp);
  }
  return out;
}

function getOrCreateUserProfile(store, userId) {
  let profile = store.userProfilesById.get(userId);
  if (!profile) {
    profile = {
      roles: [],
      timeSlots: [],
      preferredGameIds: [],
      playStyle: "any",
      mic: true,
      note: "",
      updatedAt: null
    };
    store.userProfilesById.set(userId, profile);
  }
  return profile;
}

function toPublicProfile(profile) {
  return {
    roles: [...profile.roles],
    timeSlots: profile.timeSlots.map((t) => ({ day: t.day, startMin: t.startMin, endMin: t.endMin })),
    preferredGameIds: [...profile.preferredGameIds],
    playStyle: profile.playStyle,
    mic: Boolean(profile.mic),
    note: profile.note,
    updatedAt: profile.updatedAt
  };
}

function toPublicPost(store, post, viewerId, precomputedCount) {
  const followingSet = store.followsByPost.get(post.id);
  const bookmarkSet = store.bookmarksByPost.get(post.id);
  const publicPost = {
    id: post.id,
    boardId: post.boardId,
    gameId: post.gameId,
    authorId: post.authorId,
    title: post.title,
    content: post.content,
    commentCount: precomputedCount !== undefined ? precomputedCount : countPostComments(store, post.id),
    following: viewerId !== null && viewerId !== undefined ? Boolean(followingSet && followingSet.has(viewerId)) : false,
    bookmarked: viewerId !== null && viewerId !== undefined ? Boolean(bookmarkSet && bookmarkSet.has(viewerId)) : false
  };
  const recruitStatus = normalizeRecruitStatus(post);
  if (recruitStatus !== null) {
    publicPost.recruitStatus = recruitStatus;
    if (store.squadConfigsByPost.has(post.id)) {
      publicPost.squad = toPublicSquad(store, post, viewerId, false);
    }
  }
  if (post.boardId === QA_BOARD_ID) {
    const acceptedId = store.acceptedAnswerByPost.get(post.id) || null;
    publicPost.qaStatus = acceptedId !== null ? "solved" : "unsolved";
    publicPost.acceptedCommentId = acceptedId;
  }
  return publicPost;
}

function buildPostQaInfo(store, post, comments, viewerId) {
  const isQaBoard = post.boardId === QA_BOARD_ID;
  const acceptedId = isQaBoard ? (store.acceptedAnswerByPost.get(post.id) || null) : null;
  const acceptedComment = acceptedId !== null ? (store.commentsById.get(acceptedId) || null) : null;
  const commentLikes = {};
  const ranked = [];
  for (const c of comments) {
    const set = store.commentLikesByComment.get(c.id);
    const count = set ? set.size : 0;
    const liked = Boolean(viewerId && set && set.has(viewerId));
    commentLikes[String(c.id)] = { count, liked };
    if (count > 0) ranked.push({ id: c.id, count });
  }
  ranked.sort((a, b) => (b.count - a.count) || (a.id - b.id));
  const topHelpfulCommentIds = ranked.slice(0, 3).map((x) => x.id);
  return {
    isQaBoard,
    status: isQaBoard ? (acceptedId !== null ? "solved" : "unsolved") : null,
    acceptedCommentId: acceptedId,
    acceptedComment: acceptedComment ? toPublicComment(acceptedComment) : null,
    commentLikes,
    topHelpfulCommentIds
  };
}

function toPublicComment(comment) {
  return {
    id: comment.id,
    postId: comment.postId,
    parentId: comment.parentId,
    authorId: comment.authorId,
    content: comment.content
  };
}

function toPublicMessage(message) {
  return {
    id: message.id,
    fromId: message.fromId,
    toId: message.toId,
    content: message.content,
    isRead: message.isRead
  };
}

function toPublicNotification(notification) {
  return {
    id: notification.id,
    type: notification.type,
    actorId: notification.actorId,
    postId: notification.postId,
    commentId: notification.commentId,
    messageId: notification.messageId,
    isRead: notification.isRead
  };
}

function pushNotification(store, userId, type, actorId, targets) {
  const id = store.nextIds.notification++;
  const notification = {
    id,
    userId,
    type,
    actorId,
    postId: targets.postId !== undefined ? targets.postId : null,
    commentId: targets.commentId !== undefined ? targets.commentId : null,
    messageId: targets.messageId !== undefined ? targets.messageId : null,
    isRead: false
  };
  store.notifications.push(notification);
  return notification;
}

function countUnreadNotifications(store, userId) {
  let count = 0;
  for (const n of store.notifications) {
    if (n.userId === userId && !n.isRead) count += 1;
  }
  return count;
}

function collectCommentSubtreeIds(store, postId, rootCommentId) {
  const childrenByParent = new Map();
  for (const c of store.commentsById.values()) {
    if (c.postId !== postId || c.parentId === null) continue;
    let list = childrenByParent.get(c.parentId);
    if (!list) {
      list = [];
      childrenByParent.set(c.parentId, list);
    }
    list.push(c.id);
  }
  const visited = new Set();
  const stack = [rootCommentId];
  while (stack.length > 0) {
    const current = stack.pop();
    if (visited.has(current)) continue;
    visited.add(current);
    const children = childrenByParent.get(current);
    if (children) {
      for (const childId of children) {
        stack.push(childId);
      }
    }
  }
  return visited;
}

function handleRegister(store, body) {
  const rawUsername = body ? body.username : undefined;
  const rawPassword = body ? body.password : undefined;
  const rawNickname = body ? body.nickname : undefined;

  if (typeof rawUsername !== "string" || !USERNAME_RE.test(rawUsername)) {
    return fail("INVALID_USERNAME");
  }
  const normalizedUsername = asciiLower(rawUsername);
  if (store.userIdByUsername.has(normalizedUsername)) {
    return fail("USERNAME_TAKEN");
  }
  if (!isValidPassword(rawPassword)) {
    return fail("INVALID_PASSWORD");
  }
  const nickname = trimHalfWidthSpaces(rawNickname);
  if (nickname === null || nickname.length < 1 || nickname.length > 30) {
    return fail("INVALID_NICKNAME");
  }

  const id = store.nextIds.user++;
  const { salt, hash } = hashPassword(rawPassword);
  const user = {
    id,
    username: normalizedUsername,
    nickname,
    passwordSalt: salt,
    passwordHash: hash
  };
  store.usersById.set(id, user);
  store.userIdByUsername.set(normalizedUsername, id);
  const token = issueToken(store, id);
  return ok({ user: toPublicUser(user), token });
}

function handleLogin(store, body) {
  const rawUsername = body ? body.username : undefined;
  const rawPassword = body ? body.password : undefined;
  if (typeof rawUsername !== "string" || typeof rawPassword !== "string") {
    return fail("INVALID_CREDENTIALS");
  }
  const userId = store.userIdByUsername.get(asciiLower(rawUsername));
  if (!userId) {
    return fail("INVALID_CREDENTIALS");
  }
  const user = store.usersById.get(userId);
  if (!user || !verifyPassword(rawPassword, user.passwordSalt, user.passwordHash)) {
    return fail("INVALID_CREDENTIALS");
  }
  const token = issueToken(store, user.id);
  return ok({ user: toPublicUser(user), token });
}

function handleLogout(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  store.tokens.delete(auth.token);
  return ok();
}

function handleGetMe(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  return ok({ user: toPublicUser(auth.user) });
}

function handlePatchMe(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const nickname = trimHalfWidthSpaces(body ? body.nickname : undefined);
  if (nickname === null || nickname.length < 1 || nickname.length > 30) {
    return fail("INVALID_NICKNAME");
  }
  auth.user.nickname = nickname;
  return ok({ user: toPublicUser(auth.user) });
}

function handlePatchPassword(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const oldPassword = body ? body.oldPassword : undefined;
  const newPassword = body ? body.newPassword : undefined;
  if (!verifyPassword(oldPassword, auth.user.passwordSalt, auth.user.passwordHash)) {
    return fail("OLD_PASSWORD_MISMATCH");
  }
  if (!isValidPassword(newPassword)) {
    return fail("INVALID_PASSWORD");
  }
  const { salt, hash } = hashPassword(newPassword);
  auth.user.passwordSalt = salt;
  auth.user.passwordHash = hash;
  revokeAllUserTokens(store, auth.user.id);
  return ok();
}

function handleGetUser(store, userId, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const user = store.usersById.get(userId);
  if (!user) return fail("NOT_FOUND");
  return ok({ user: toPublicUser(user) });
}

function handleListPosts(store, searchParams, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;

  const rawQ = searchParams.get("q");
  const trimmedQ = rawQ !== null ? trimHalfWidthSpaces(rawQ) : "";
  const needle = trimmedQ ? asciiLower(trimmedQ) : "";

  const rawBoardId = searchParams.get("boardId");
  const filterBoardId = rawBoardId !== null && rawBoardId !== "" ? Number(rawBoardId) : null;

  const rawGameId = searchParams.get("gameId");
  const filterGameId = rawGameId !== null && rawGameId !== "" ? Number(rawGameId) : null;

  const rawRecruitStatus = searchParams.get("recruitStatus");
  const filterRecruitStatus = rawRecruitStatus && RECRUIT_STATUSES.has(rawRecruitStatus) ? rawRecruitStatus : null;

  const rawQaStatus = searchParams.get("qaStatus");
  const filterQaStatus = rawQaStatus === "solved" || rawQaStatus === "unsolved" ? rawQaStatus : null;

  const sort = searchParams.get("sort") === "hot" ? "hot" : "latest";
  const pageRaw = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const pageSizeRaw = Number.parseInt(searchParams.get("pageSize") || "10", 10);
  const pageSize = Math.min(50, Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1 ? pageSizeRaw : 10);

  const commentCounts = new Map();
  for (const c of store.commentsById.values()) {
    commentCounts.set(c.postId, (commentCounts.get(c.postId) || 0) + 1);
  }

  const matched = [];
  for (const post of store.postsById.values()) {
    if (filterBoardId !== null && post.boardId !== filterBoardId) continue;
    if (filterGameId !== null && post.gameId !== filterGameId) continue;
    if (filterRecruitStatus !== null && normalizeRecruitStatus(post) !== filterRecruitStatus) continue;
    if (filterQaStatus !== null) {
      if (post.boardId !== QA_BOARD_ID) continue;
      const isSolved = store.acceptedAnswerByPost.has(post.id);
      if (filterQaStatus === "solved" && !isSolved) continue;
      if (filterQaStatus === "unsolved" && isSolved) continue;
    }
    if (needle) {
      const titleHit = asciiLower(post.title).includes(needle);
      const contentHit = asciiLower(post.content).includes(needle);
      if (!titleHit && !contentHit) continue;
    }
    matched.push({ post, commentCount: commentCounts.get(post.id) || 0 });
  }

  if (sort === "hot") {
    matched.sort((a, b) => (b.commentCount - a.commentCount) || (b.post.id - a.post.id));
  } else {
    matched.sort((a, b) => b.post.id - a.post.id);
  }

  const total = matched.length;
  const start = (page - 1) * pageSize;
  const slice = matched.slice(start, start + pageSize);
  const posts = slice.map((item) => toPublicPost(store, item.post, viewerId, item.commentCount));
  return ok({ posts, total });
}

function handleGetPost(store, postId, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const viewerId = auth.user ? auth.user.id : null;

  const comments = [];
  for (const c of store.commentsById.values()) {
    if (c.postId === postId) comments.push(c);
  }
  comments.sort((a, b) => a.id - b.id);

  const detail = {
    post: toPublicPost(store, post, viewerId, comments.length),
    comments: comments.map(toPublicComment),
    qa: buildPostQaInfo(store, post, comments, viewerId)
  };
  if (store.squadConfigsByPost.has(post.id)) {
    detail.squad = toPublicSquad(store, post, viewerId, true);
  }
  return ok(detail);
}

function handleCreatePost(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);

  const boardId = body ? body.boardId : undefined;
  const gameId = body ? body.gameId : undefined;
  const boards = (context && context.boards) || [];
  const games = (context && context.games) || [];

  if (!boards.some((b) => b.id === boardId)) {
    return fail("INVALID_BOARD");
  }
  if (!games.some((g) => g.id === gameId)) {
    return fail("INVALID_GAME");
  }

  const title = trimHalfWidthSpaces(body ? body.title : undefined);
  if (title === null || title.length < 1 || title.length > 80) {
    return fail("INVALID_TITLE");
  }
  const content = trimHalfWidthSpaces(body ? body.content : undefined);
  if (content === null || content.length < 1 || content.length > 3000) {
    return fail("INVALID_CONTENT");
  }

  let validatedSquad = null;
  if (body && body.squad !== undefined && body.squad !== null) {
    if (boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
    const check = validateSquadConfigInput(body.squad, 1);
    if (check.error) return fail(check.error);
    validatedSquad = check.config;
  }

  const id = store.nextIds.post++;
  const post = {
    id,
    boardId,
    gameId,
    authorId: auth.user.id,
    title,
    content
  };
  if (boardId === SQUAD_BOARD_ID) {
    post.recruitStatus = "open";
  }
  store.postsById.set(id, post);
  if (validatedSquad) {
    store.squadConfigsByPost.set(id, Object.assign({}, validatedSquad, {
      postId: id,
      captainId: auth.user.id,
      manualClosed: false,
      members: [{
        userId: auth.user.id,
        role: validatedSquad.captainRole,
        isCaptain: true,
        joinedAt: Date.now()
      }]
    }));
  }
  recordFeedEvent(store, {
    type: boardId === SQUAD_BOARD_ID ? "SQUAD_CREATED" : "POST_CREATED",
    category: boardId === SQUAD_BOARD_ID ? "activities" : "games",
    gameId,
    postId: id,
    commentId: null,
    reportId: null,
    actorId: auth.user.id,
    title: post.title,
    summary: boardId === SQUAD_BOARD_ID ? "发布了新的组队招募" : "发布了新讨论帖"
  });
  bumpSync(store);
  return ok({ post: toPublicPost(store, post, auth.user.id, 0) });
}

function handlePatchRecruitStatus(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");

  const status = body && typeof body.status === "string" ? body.status : "";
  if (!RECRUIT_STATUSES.has(status)) {
    return fail("INVALID_STATUS");
  }
  const squad = store.squadConfigsByPost.get(postId);
  if (squad) {
    if (status === "open" && squad.members.length >= squad.capacity) {
      return fail("SQUAD_FULL");
    }
    squad.manualClosed = status === "closed";
  }
  post.recruitStatus = status;
  recordFeedEvent(store, {
    type: "RECRUIT_STATUS_CHANGED",
    category: "activities",
    gameId: post.gameId,
    postId: post.id,
    commentId: null,
    reportId: null,
    actorId: auth.user.id,
    title: post.title,
    summary: status === "open" ? "重新开放了招募" : status === "full" ? "队伍已满员" : "结束了本次招募"
  });
  bumpSync(store);
  return ok({ post: toPublicPost(store, post, auth.user.id) });
}

function handlePatchPost(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");

  const title = trimHalfWidthSpaces(body ? body.title : undefined);
  if (title === null || title.length < 1 || title.length > 80) {
    return fail("INVALID_TITLE");
  }
  const content = trimHalfWidthSpaces(body ? body.content : undefined);
  if (content === null || content.length < 1 || content.length > 3000) {
    return fail("INVALID_CONTENT");
  }

  let nextSquadConfig = null;
  if (body && body.squad !== undefined && body.squad !== null) {
    if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
    const existing = store.squadConfigsByPost.get(postId);
    const minMembers = existing ? existing.members.length : 1;
    const check = validateSquadConfigInput(body.squad, minMembers);
    if (check.error) return fail(check.error);
    nextSquadConfig = check.config;
  }

  post.title = title;
  post.content = content;
  if (nextSquadConfig) {
    const existing = store.squadConfigsByPost.get(postId);
    if (existing) {
      Object.assign(existing, nextSquadConfig);
      const capMember = existing.members.find((m) => m.isCaptain);
      if (capMember) capMember.role = nextSquadConfig.captainRole;
      if (!existing.manualClosed) {
        if (existing.members.length >= existing.capacity) post.recruitStatus = "full";
        else if (post.recruitStatus === "full") post.recruitStatus = "open";
      }
    } else {
      store.squadConfigsByPost.set(postId, Object.assign({}, nextSquadConfig, {
        postId,
        captainId: auth.user.id,
        manualClosed: post.recruitStatus === "closed",
        members: [{
          userId: auth.user.id,
          role: nextSquadConfig.captainRole,
          isCaptain: true,
          joinedAt: Date.now()
        }]
      }));
    }
  }
  bumpSync(store);
  return ok({ post: toPublicPost(store, post, auth.user.id) });
}

function handleDeletePost(store, postId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");

  store.postsById.delete(postId);
  for (const [cid, c] of store.commentsById.entries()) {
    if (c.postId === postId) {
      store.commentsById.delete(cid);
      store.commentLikesByComment.delete(cid);
    }
  }
  store.followsByPost.delete(postId);
  store.bookmarksByPost.delete(postId);
  store.acceptedAnswerByPost.delete(postId);
  store.squadConfigsByPost.delete(postId);
  for (const [appId, app] of store.squadAppsById.entries()) {
    if (app.postId === postId) store.squadAppsById.delete(appId);
  }
  for (const prefs of store.userRecPrefsByUser.values()) {
    prefs.dismissedPostIds.delete(postId);
  }
  for (const metaMap of store.bookmarkMetaByUser.values()) {
    metaMap.delete(postId);
  }
  store.notifications = store.notifications.filter((n) => n.postId !== postId);
  cleanupIncrementalOnPostDelete(store, postId);
  bumpSync(store);
  return ok({ post: null });
}

function handleCreateComment(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");

  const parentId = body ? body.parentId : null;
  let parentComment = null;
  if (parentId !== null && parentId !== undefined) {
    parentComment = store.commentsById.get(parentId) || null;
    if (!parentComment || parentComment.postId !== postId) {
      return fail("INVALID_PARENT");
    }
  }

  const content = trimHalfWidthSpaces(body ? body.content : undefined);
  if (content === null || content.length < 1 || content.length > 1000) {
    return fail("INVALID_CONTENT");
  }

  const id = store.nextIds.comment++;
  const comment = {
    id,
    postId,
    parentId: parentComment ? parentComment.id : null,
    authorId: auth.user.id,
    content
  };
  store.commentsById.set(id, comment);

  if (parentComment === null) {
    if (post.authorId !== auth.user.id) {
      pushNotification(store, post.authorId, "COMMENT", auth.user.id, {
        postId,
        commentId: id,
        messageId: null
      });
    }
  } else {
    if (parentComment.authorId !== auth.user.id) {
      pushNotification(store, parentComment.authorId, "REPLY", auth.user.id, {
        postId,
        commentId: id,
        messageId: null
      });
    }
    if (post.authorId !== auth.user.id && post.authorId !== parentComment.authorId) {
      pushNotification(store, post.authorId, "COMMENT", auth.user.id, {
        postId,
        commentId: id,
        messageId: null
      });
    }
  }

  recordFeedEvent(store, {
    type: "COMMENT_CREATED",
    category: "discussions",
    gameId: post.gameId,
    postId,
    commentId: id,
    reportId: null,
    actorId: auth.user.id,
    title: post.title,
    summary: content.slice(0, 80)
  });
  bumpSync(store);
  return ok({
    comment: toPublicComment(comment),
    post: toPublicPost(store, post, auth.user.id)
  });
}

function handleDeleteComment(store, postId, commentId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const comment = store.commentsById.get(commentId);
  if (!comment || comment.postId !== postId) return fail("NOT_FOUND");
  if (comment.authorId !== auth.user.id && post.authorId !== auth.user.id) {
    return fail("FORBIDDEN");
  }

  const removedIds = collectCommentSubtreeIds(store, postId, commentId);
  for (const cid of removedIds) {
    store.commentsById.delete(cid);
    store.commentLikesByComment.delete(cid);
  }
  const acceptedId = store.acceptedAnswerByPost.get(postId);
  if (acceptedId !== undefined && removedIds.has(acceptedId)) {
    store.acceptedAnswerByPost.delete(postId);
  }
  store.notifications = store.notifications.filter(
    (n) => n.commentId === null || !removedIds.has(n.commentId)
  );
  cleanupIncrementalOnCommentDelete(store, postId, removedIds);
  bumpSync(store);
  return ok({ post: toPublicPost(store, post, auth.user.id) });
}

function handlePostRelation(store, postId, relationMap, add, alreadyErr, notErr, notifyFollow, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");

  let set = relationMap.get(postId);
  if (add) {
    if (set && set.has(auth.user.id)) return fail(alreadyErr);
    if (!set) {
      set = new Set();
      relationMap.set(postId, set);
    }
    set.add(auth.user.id);
    if (notifyFollow && post.authorId !== auth.user.id) {
      pushNotification(store, post.authorId, "FOLLOW", auth.user.id, {
        postId,
        commentId: null,
        messageId: null
      });
    }
  } else {
    if (!set || !set.has(auth.user.id)) return fail(notErr);
    set.delete(auth.user.id);
    if (set.size === 0) relationMap.delete(postId);
    if (relationMap === store.bookmarksByPost) {
      const userMeta = store.bookmarkMetaByUser.get(auth.user.id);
      if (userMeta) userMeta.delete(postId);
    }
  }

  bumpSync(store);
  return ok({ post: toPublicPost(store, post, auth.user.id) });
}

function handleListUserRelationPosts(store, relationMap, context, includeActivity = false) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const posts = [];
  for (const [postId, set] of relationMap.entries()) {
    if (!set.has(auth.user.id)) continue;
    const post = store.postsById.get(postId);
    if (post) posts.push(post);
  }
  posts.sort((a, b) => b.id - a.id);
  // Compute both values from live comments so cascading deletes cannot leave stale previews.
  const counts = new Map();
  const latest = new Map();
  for (const c of store.commentsById.values()) {
    counts.set(c.postId, (counts.get(c.postId) || 0) + 1);
    if (includeActivity && c.id > (latest.get(c.postId)?.id || 0)) latest.set(c.postId, c);
  }
  return ok({ posts: posts.map(post => {
    const item = toPublicPost(store, post, auth.user.id, counts.get(post.id) || 0);
    if (includeActivity) {
      const comment = latest.get(post.id);
      item.latestComment = comment ? toPublicComment(comment) : null;
    }
    return item;
  }) });
}

function handleListChats(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const myId = auth.user.id;

  const byPeer = new Map();
  for (const msg of store.messages) {
    if (msg.fromId !== myId && msg.toId !== myId) continue;
    const peerId = msg.fromId === myId ? msg.toId : msg.fromId;
    let entry = byPeer.get(peerId);
    if (!entry) {
      entry = { peerId, lastMessage: msg, unreadCount: 0 };
      byPeer.set(peerId, entry);
    } else {
      entry.lastMessage = msg;
    }
    if (msg.fromId === peerId && msg.toId === myId && !msg.isRead) {
      entry.unreadCount += 1;
    }
  }

  const chats = Array.from(byPeer.values())
    .sort((a, b) => b.lastMessage.id - a.lastMessage.id)
    .map((entry) => ({
      peerId: entry.peerId,
      lastMessage: toPublicMessage(entry.lastMessage),
      unreadCount: entry.unreadCount
    }));
  return ok({ chats });
}

function handleGetChatMessages(store, peerId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!store.usersById.has(peerId)) return fail("NOT_FOUND");
  const myId = auth.user.id;

  const messages = [];
  for (const msg of store.messages) {
    if (
      (msg.fromId === myId && msg.toId === peerId) ||
      (msg.fromId === peerId && msg.toId === myId)
    ) {
      messages.push(toPublicMessage(msg));
    }
  }
  return ok({ messages });
}

function handleSendChatMessage(store, peerId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!store.usersById.has(peerId)) return fail("NOT_FOUND");
  if (peerId === auth.user.id) return fail("SELF_MESSAGE");

  const content = trimHalfWidthSpaces(body ? body.content : undefined);
  if (content === null || content.length < 1 || content.length > 1000) {
    return fail("INVALID_CONTENT");
  }

  const id = store.nextIds.message++;
  const message = {
    id,
    fromId: auth.user.id,
    toId: peerId,
    content,
    isRead: false
  };
  store.messages.push(message);
  pushNotification(store, peerId, "MESSAGE", auth.user.id, {
    postId: null,
    commentId: null,
    messageId: id
  });

  bumpSync(store);
  return ok({ message: toPublicMessage(message) });
}

function handleReadChat(store, peerId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!store.usersById.has(peerId)) return fail("NOT_FOUND");
  const myId = auth.user.id;

  const markedMessageIds = new Set();
  for (const msg of store.messages) {
    if (msg.fromId === peerId && msg.toId === myId && !msg.isRead) {
      msg.isRead = true;
      markedMessageIds.add(msg.id);
    }
  }
  if (markedMessageIds.size > 0) {
    for (const n of store.notifications) {
      if (
        n.userId === myId &&
        n.type === "MESSAGE" &&
        !n.isRead &&
        n.messageId !== null &&
        markedMessageIds.has(n.messageId)
      ) {
        n.isRead = true;
      }
    }
  }
  if (markedMessageIds.size > 0) bumpSync(store);
  return ok({ unreadCount: 0 });
}

function handleListNotifications(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const myId = auth.user.id;

  const list = [];
  let unreadCount = 0;
  for (let i = store.notifications.length - 1; i >= 0; i -= 1) {
    const n = store.notifications[i];
    if (n.userId !== myId) continue;
    if (!n.isRead) unreadCount += 1;
    list.push(toPublicNotification(n));
  }
  return ok({ notifications: list, unreadCount });
}

function handleReadNotifications(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const myId = auth.user.id;
  const rawIds = body && Array.isArray(body.ids) ? body.ids : [];
  const idSet = new Set(rawIds);

  if (idSet.size > 0) {
    let changed = false;
    for (const n of store.notifications) {
      if (n.userId === myId && idSet.has(n.id) && !n.isRead) {
        n.isRead = true;
        changed = true;
      }
    }
    if (changed) bumpSync(store);
  }
  return ok({ unreadCount: countUnreadNotifications(store, myId) });
}

/* ---------- Module 2: Q&A Best Answer & Comment Likes ---------- */
function getPostCommentsSorted(store, postId) {
  const comments = [];
  for (const c of store.commentsById.values()) {
    if (c.postId === postId) comments.push(c);
  }
  comments.sort((a, b) => a.id - b.id);
  return comments;
}

function handleAcceptAnswer(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== QA_BOARD_ID) return fail("INVALID_BOARD");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");

  const commentId = body ? Number(body.commentId) : NaN;
  const comment = Number.isInteger(commentId) ? store.commentsById.get(commentId) : null;
  if (!comment || comment.postId !== postId) return fail("INVALID_COMMENT");

  store.acceptedAnswerByPost.set(postId, commentId);
  recordFeedEvent(store, {
    type: "ANSWER_ACCEPTED",
    category: "discussions",
    gameId: post.gameId,
    postId,
    commentId,
    reportId: null,
    actorId: auth.user.id,
    title: post.title,
    summary: "采纳了最佳答案"
  });
  bumpSync(store);
  const comments = getPostCommentsSorted(store, postId);
  return ok({
    post: toPublicPost(store, post, auth.user.id, comments.length),
    qa: buildPostQaInfo(store, post, comments, auth.user.id)
  });
}

function handleCancelAcceptedAnswer(store, postId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== QA_BOARD_ID) return fail("INVALID_BOARD");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");
  if (!store.acceptedAnswerByPost.has(postId)) return fail("NOT_ACCEPTED");

  store.acceptedAnswerByPost.delete(postId);
  bumpSync(store);
  const comments = getPostCommentsSorted(store, postId);
  return ok({
    post: toPublicPost(store, post, auth.user.id, comments.length),
    qa: buildPostQaInfo(store, post, comments, auth.user.id)
  });
}

function handleCommentLike(store, postId, commentId, add, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const comment = store.commentsById.get(commentId);
  if (!comment || comment.postId !== postId) return fail("NOT_FOUND");

  let set = store.commentLikesByComment.get(commentId);
  if (add) {
    if (set && set.has(auth.user.id)) return fail("ALREADY_LIKED");
    if (!set) {
      set = new Set();
      store.commentLikesByComment.set(commentId, set);
    }
    set.add(auth.user.id);
  } else {
    if (!set || !set.has(auth.user.id)) return fail("NOT_LIKED");
    set.delete(auth.user.id);
    if (set.size === 0) store.commentLikesByComment.delete(commentId);
  }
  bumpSync(store);
  const count = set ? set.size : 0;
  return ok({ commentId, likeCount: count, liked: add });
}

/* ---------- Module 3: Near-Realtime Community Sync (Read-Only Incremental) ---------- */
function handleSync(store, searchParams, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;
  const version = store.syncVersion || 1;

  const rawSince = searchParams.get("sinceVersion");
  const sinceVersion = rawSince !== null && rawSince !== "" ? Number.parseInt(rawSince, 10) : null;
  if (Number.isFinite(sinceVersion) && sinceVersion === version) {
    return ok({ version, unchanged: true, serverTime: Date.now() });
  }

  const payload = {
    version,
    unchanged: false,
    serverTime: Date.now()
  };

  if (viewerId !== null) {
    // 1. Notifications summary & incremental new items (strictly read-only)
    const rawAfterNotif = Number.parseInt(searchParams.get("afterNotifId") || "0", 10);
    const afterNotifId = Number.isFinite(rawAfterNotif) && rawAfterNotif >= 0 ? rawAfterNotif : 0;
    let notifUnreadCount = 0;
    let totalNotificationsCount = 0;
    const newNotifications = [];
    for (let i = store.notifications.length - 1; i >= 0; i -= 1) {
      const n = store.notifications[i];
      if (n.userId !== viewerId) continue;
      totalNotificationsCount += 1;
      if (!n.isRead) notifUnreadCount += 1;
      if (n.id > afterNotifId) newNotifications.push(toPublicNotification(n));
    }
    payload.notifUnreadCount = notifUnreadCount;
    payload.totalNotificationsCount = totalNotificationsCount;
    payload.newNotifications = newNotifications;

    // 2. Chats summary & total unread
    const byPeer = new Map();
    for (const msg of store.messages) {
      if (msg.fromId !== viewerId && msg.toId !== viewerId) continue;
      const pid = msg.fromId === viewerId ? msg.toId : msg.fromId;
      let entry = byPeer.get(pid);
      if (!entry) {
        entry = { peerId: pid, lastMessage: msg, unreadCount: 0 };
        byPeer.set(pid, entry);
      } else {
        entry.lastMessage = msg;
      }
      if (msg.fromId === pid && msg.toId === viewerId && !msg.isRead) {
        entry.unreadCount += 1;
      }
    }
    const chats = Array.from(byPeer.values())
      .sort((a, b) => b.lastMessage.id - a.lastMessage.id)
      .map((entry) => ({
        peerId: entry.peerId,
        lastMessage: toPublicMessage(entry.lastMessage),
        unreadCount: entry.unreadCount
      }));
    payload.chats = chats;
    payload.chatUnreadTotal = chats.reduce((sum, ch) => sum + ch.unreadCount, 0);

    // 3. Optional active chat incremental delta (new messages + read receipts)
    const rawPeerId = searchParams.get("chatPeerId");
    const chatPeerId = rawPeerId !== null && rawPeerId !== "" ? Number.parseInt(rawPeerId, 10) : null;
    if (Number.isFinite(chatPeerId) && chatPeerId > 0 && store.usersById.has(chatPeerId)) {
      const rawAfterMsg = Number.parseInt(searchParams.get("afterMessageId") || "0", 10);
      const afterMessageId = Number.isFinite(rawAfterMsg) && rawAfterMsg >= 0 ? rawAfterMsg : 0;
      const newMessages = [];
      const readMessageIds = [];
      let totalCount = 0;
      for (const msg of store.messages) {
        const inConv =
          (msg.fromId === viewerId && msg.toId === chatPeerId) ||
          (msg.fromId === chatPeerId && msg.toId === viewerId);
        if (!inConv) continue;
        totalCount += 1;
        if (msg.id > afterMessageId) {
          newMessages.push(toPublicMessage(msg));
        }
        if (msg.isRead) {
          readMessageIds.push(msg.id);
        }
      }
      payload.chatDelta = {
        peerId: chatPeerId,
        newMessages,
        readMessageIds,
        totalCount
      };
    }

    // 4. Captain pending squad applications count across own posts
    let squadPendingCount = 0;
    for (const app of store.squadAppsById.values()) {
      if (app.status !== "pending") continue;
      const p = store.postsById.get(app.postId);
      if (p && p.authorId === viewerId) squadPendingCount += 1;
    }
    payload.squadPendingCount = squadPendingCount;
  }

  // 5. Optional active post detail delta (supports anonymous & authenticated)
  const rawPostId = searchParams.get("postId");
  const postId = rawPostId !== null && rawPostId !== "" ? Number.parseInt(rawPostId, 10) : null;
  if (Number.isFinite(postId) && postId > 0) {
    const post = store.postsById.get(postId);
    if (!post) {
      payload.postState = { exists: false, postId };
    } else {
      const rawAfterCmt = Number.parseInt(searchParams.get("afterCommentId") || "0", 10);
      const afterCommentId = Number.isFinite(rawAfterCmt) && rawAfterCmt >= 0 ? rawAfterCmt : 0;
      const comments = getPostCommentsSorted(store, postId);
      const existingCommentIds = comments.map((c) => c.id);
      const newComments = comments.filter((c) => c.id > afterCommentId).map(toPublicComment);
      payload.postState = {
        exists: true,
        post: toPublicPost(store, post, viewerId, comments.length),
        commentCount: comments.length,
        latestCommentId: comments.length > 0 ? comments[comments.length - 1].id : 0,
        existingCommentIds,
        newComments,
        qa: buildPostQaInfo(store, post, comments, viewerId),
        squad: store.squadConfigsByPost.has(postId) ? toPublicSquad(store, post, viewerId, true) : null
      };
    }
  }

  return ok(payload);
}

/* ---------- Module 4: Personalized Content Recommendations ---------- */
const REC_EVENT_TYPES = new Set(["view_game", "view_post", "search"]);
const REC_MAX_EVENTS_PER_USER = 120;

function getOrCreateRecPrefs(store, userId) {
  let prefs = store.userRecPrefsByUser.get(userId);
  if (!prefs) {
    prefs = {
      mutedGameIds: new Set(),
      mutedBoardIds: new Set(),
      dismissedPostIds: new Set()
    };
    store.userRecPrefsByUser.set(userId, prefs);
  }
  return prefs;
}

function recTimeDecay(ts, now) {
  const ageHours = Math.max(0, (now - (ts || now)) / 3600000);
  return 1 / (1 + ageHours / 24);
}

function addInterestScore(map, key, delta) {
  map.set(key, (map.get(key) || 0) + delta);
}

function handleRecordRecEvent(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const type = body && typeof body.type === "string" ? body.type : "";
  if (!REC_EVENT_TYPES.has(type)) return fail("INVALID_EVENT");

  const games = (context && context.games) || [];
  const boards = (context && context.boards) || [];
  let gameId = body.gameId !== undefined && body.gameId !== null && body.gameId !== "" ? Number(body.gameId) : null;
  let boardId = body.boardId !== undefined && body.boardId !== null && body.boardId !== "" ? Number(body.boardId) : null;
  let postId = body.postId !== undefined && body.postId !== null && body.postId !== "" ? Number(body.postId) : null;
  const query = typeof body.query === "string" ? trimHalfWidthSpaces(body.query).slice(0, 60) : "";

  if (gameId !== null && !games.some((g) => g.id === gameId)) return fail("INVALID_GAME");
  if (boardId !== null && !boards.some((b) => b.id === boardId)) return fail("INVALID_BOARD");
  if (postId !== null) {
    const post = store.postsById.get(postId);
    if (post) {
      if (gameId === null) gameId = post.gameId;
      if (boardId === null) boardId = post.boardId;
    } else {
      postId = null;
    }
  }

  let list = store.userEventsByUser.get(auth.user.id);
  if (!list) {
    list = [];
    store.userEventsByUser.set(auth.user.id, list);
  }
  const now = Date.now();
  // Deduplicate rapid repeated events within 15s
  const recentDup = list.length > 0 && (() => {
    const last = list[list.length - 1];
    return (
      last.type === type &&
      last.gameId === gameId &&
      last.postId === postId &&
      last.query === query &&
      now - last.ts < 15000
    );
  })();
  if (!recentDup) {
    list.push({ type, gameId, boardId, postId, query, ts: now });
    if (list.length > REC_MAX_EVENTS_PER_USER) {
      list.splice(0, list.length - REC_MAX_EVENTS_PER_USER);
    }
  }
  return ok({ recorded: true, eventCount: list.length });
}

function handleRecFeedback(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const action = body && typeof body.action === "string" ? body.action : "";
  const prefs = getOrCreateRecPrefs(store, auth.user.id);

  if (action === "dismiss_post") {
    const pid = Number(body.postId);
    if (!Number.isInteger(pid) || pid <= 0) return fail("NOT_FOUND");
    prefs.dismissedPostIds.add(pid);
  } else if (action === "mute_game") {
    const gid = Number(body.gameId);
    if (!Number.isInteger(gid)) return fail("INVALID_GAME");
    prefs.mutedGameIds.add(gid);
  } else if (action === "unmute_game") {
    prefs.mutedGameIds.delete(Number(body.gameId));
  } else if (action === "mute_board") {
    const bid = Number(body.boardId);
    if (!Number.isInteger(bid)) return fail("INVALID_BOARD");
    prefs.mutedBoardIds.add(bid);
  } else if (action === "unmute_board") {
    prefs.mutedBoardIds.delete(Number(body.boardId));
  } else if (action === "reset_prefs") {
    prefs.mutedGameIds.clear();
    prefs.mutedBoardIds.clear();
    prefs.dismissedPostIds.clear();
  } else {
    return fail("INVALID_ACTION");
  }
  return ok({
    mutedGameIds: Array.from(prefs.mutedGameIds),
    mutedBoardIds: Array.from(prefs.mutedBoardIds),
    dismissedCount: prefs.dismissedPostIds.size
  });
}

function buildUserInterestProfile(store, userId, games, gamesById, boards, now) {
  const gameScores = new Map();
  const gameReasons = new Map();
  const genreScores = new Map();
  const tagScores = new Map();
  const boardScores = new Map();
  const searchTerms = [];
  let signalCount = 0;

  const noteGameReason = (gid, weight, reason) => {
    addInterestScore(gameScores, gid, weight);
    let arr = gameReasons.get(gid);
    if (!arr) {
      arr = [];
      gameReasons.set(gid, arr);
    }
    if (!arr.some((x) => x.reason === reason)) {
      arr.push({ weight, reason });
    }
    const g = gamesById.get(gid);
    if (g) {
      addInterestScore(genreScores, g.genre, weight * 0.55);
      for (const t of g.tags || []) addInterestScore(tagScores, t, weight * 0.4);
    }
  };

  if (!userId) {
    return { gameScores, gameReasons, genreScores, tagScores, boardScores, searchTerms, signalCount };
  }

  // 1) Explicit profile preferred games
  const profile = store.userProfilesById.get(userId);
  if (profile && profile.preferredGameIds.length > 0) {
    for (const gid of profile.preferredGameIds) {
      const g = gamesById.get(gid);
      signalCount += 1;
      noteGameReason(gid, 4.0, `你常玩《${g ? g.name : gid}》`);
    }
  }

  // 2) Live bookmarks (high intent)
  for (const [postId, set] of store.bookmarksByPost.entries()) {
    if (!set.has(userId)) continue;
    const post = store.postsById.get(postId);
    if (!post) continue;
    signalCount += 1;
    const g = gamesById.get(post.gameId);
    noteGameReason(post.gameId, 3.5, `你收藏了《${g ? g.name : post.gameId}》的帖子`);
    addInterestScore(boardScores, post.boardId, 2.2);
  }

  // 3) Live follows
  for (const [postId, set] of store.followsByPost.entries()) {
    if (!set.has(userId)) continue;
    const post = store.postsById.get(postId);
    if (!post) continue;
    signalCount += 1;
    const g = gamesById.get(post.gameId);
    noteGameReason(post.gameId, 3.0, `你关注了《${g ? g.name : post.gameId}》的讨论`);
    addInterestScore(boardScores, post.boardId, 1.8);
  }

  // 4) Live comments authored by user (capped per game to avoid spam inflation)
  const commentedGames = new Map();
  for (const c of store.commentsById.values()) {
    if (c.authorId !== userId) continue;
    const post = store.postsById.get(c.postId);
    if (!post) continue;
    const prev = commentedGames.get(post.gameId) || 0;
    if (prev >= 3) continue;
    commentedGames.set(post.gameId, prev + 1);
    signalCount += 1;
    const g = gamesById.get(post.gameId);
    noteGameReason(post.gameId, 2.2, `你近期参与了《${g ? g.name : post.gameId}》的讨论`);
    addInterestScore(boardScores, post.boardId, 1.4);
  }

  // 5) Live squad applications
  for (const app of store.squadAppsById.values()) {
    if (app.applicantId !== userId || app.status === "withdrawn") continue;
    const post = store.postsById.get(app.postId);
    if (!post) continue;
    signalCount += 1;
    const g = gamesById.get(post.gameId);
    noteGameReason(post.gameId, 2.4, `你申请过《${g ? g.name : post.gameId}》的组队`);
    addInterestScore(boardScores, SQUAD_BOARD_ID, 2.0);
  }

  // 6) Behavioral events with time decay
  const events = store.userEventsByUser.get(userId) || [];
  const eventCountByKey = new Map();
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const ev = events[i];
    const key = `${ev.type}:${ev.gameId || 0}:${ev.query || ""}`;
    const seenCnt = eventCountByKey.get(key) || 0;
    if (seenCnt >= 3) continue;
    eventCountByKey.set(key, seenCnt + 1);
    const decay = recTimeDecay(ev.ts, now);
    if (ev.type === "view_game" && ev.gameId) {
      signalCount += 1;
      const g = gamesById.get(ev.gameId);
      noteGameReason(ev.gameId, 1.4 * decay, `近期浏览了《${g ? g.name : ev.gameId}》`);
    } else if (ev.type === "view_post" && ev.gameId) {
      signalCount += 1;
      const g = gamesById.get(ev.gameId);
      noteGameReason(ev.gameId, 1.6 * decay, `近期阅读了《${g ? g.name : ev.gameId}》帖子`);
      if (ev.boardId) addInterestScore(boardScores, ev.boardId, 1.0 * decay);
    } else if (ev.type === "search" && ev.query) {
      signalCount += 1;
      const qLow = asciiLower(ev.query);
      searchTerms.push({ q: qLow, raw: ev.query, decay });
      for (const g of games) {
        const shortName = g.name.slice(0, 2);
        if (qLow.includes(asciiLower(g.name)) || qLow.includes(asciiLower(shortName)) || g.tags.some((t) => qLow.includes(asciiLower(t)))) {
          noteGameReason(g.id, 1.8 * decay, `你搜索过「${ev.query}」`);
        }
      }
      if (ev.query.includes("攻略") || ev.query.includes("配装")) addInterestScore(boardScores, 2, 1.4 * decay);
      if (ev.query.includes("组队") || ev.query.includes("辅助") || ev.query.includes("开黑")) addInterestScore(boardScores, 4, 1.4 * decay);
      if (ev.query.includes("求助") || ev.query.includes("怎么过")) addInterestScore(boardScores, 3, 1.4 * decay);
    }
  }

  return { gameScores, gameReasons, genreScores, tagScores, boardScores, searchTerms, signalCount };
}

function handleGetRecommendations(store, searchParams, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;
  const games = (context && context.games) || [];
  const boards = (context && context.boards) || [];
  const gamesById = new Map(games.map((g) => [g.id, g]));
  const boardsById = new Map(boards.map((b) => [b.id, b]));
  const now = Date.now();

  const limitRaw = Number.parseInt(searchParams.get("limit") || "4", 10);
  const limit = Math.min(12, Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 4));
  const ctxGameId = searchParams.get("gameId") ? Number(searchParams.get("gameId")) : null;
  const ctxBoardId = searchParams.get("boardId") ? Number(searchParams.get("boardId")) : null;

  const prefs = viewerId ? store.userRecPrefsByUser.get(viewerId) : null;
  const mutedGameIds = prefs ? prefs.mutedGameIds : new Set();
  const mutedBoardIds = prefs ? prefs.mutedBoardIds : new Set();
  const dismissedPostIds = prefs ? prefs.dismissedPostIds : new Set();

  const interest = buildUserInterestProfile(store, viewerId, games, gamesById, boards, now);
  const isPersonalized = interest.signalCount > 0;

  // Live community stats
  const commentCountsByPost = new Map();
  const likeSumByPost = new Map();
  const postCountByGame = new Map();
  const commentCountByGame = new Map();
  for (const p of store.postsById.values()) {
    postCountByGame.set(p.gameId, (postCountByGame.get(p.gameId) || 0) + 1);
  }
  for (const c of store.commentsById.values()) {
    commentCountsByPost.set(c.postId, (commentCountsByPost.get(c.postId) || 0) + 1);
    const p = store.postsById.get(c.postId);
    if (p) commentCountByGame.set(p.gameId, (commentCountByGame.get(p.gameId) || 0) + 1);
    const likeSet = store.commentLikesByComment.get(c.id);
    if (likeSet && likeSet.size > 0) {
      likeSumByPost.set(c.postId, (likeSumByPost.get(c.postId) || 0) + likeSet.size);
    }
  }

  // 1) Score & rank games
  const gameCandidates = [];
  for (const g of games) {
    if (mutedGameIds.has(g.id)) continue;
    const direct = interest.gameScores.get(g.id) || 0;
    const genreSim = interest.genreScores.get(g.genre) || 0;
    const tagSim = (g.tags || []).reduce((sum, t) => sum + (interest.tagScores.get(t) || 0), 0);
    const activity = Math.log2(1 + (postCountByGame.get(g.id) || 0) * 2 + (commentCountByGame.get(g.id) || 0));
    const reasons = [];
    const directReasons = (interest.gameReasons.get(g.id) || []).slice().sort((a, b) => b.weight - a.weight);
    if (directReasons.length > 0) {
      reasons.push(directReasons[0].reason);
    } else if (genreSim > 0 || tagSim > 0) {
      reasons.push(`与你关注的游戏同属「${g.genre}」类型`);
    } else if ((postCountByGame.get(g.id) || 0) > 0) {
      reasons.push(`社区活跃（${postCountByGame.get(g.id)} 篇讨论）`);
    } else {
      reasons.push(`探索 ${g.genre} · ${(g.tags || []).join(" / ")}`);
    }

    const score = isPersonalized
      ? direct * 3.0 + genreSim * 1.4 + tagSim * 1.1 + activity * 0.8
      : activity * 2.5 + (1 / (1 + g.id * 0.001));
    gameCandidates.push({ game: g, score: Number(score.toFixed(3)), reasons });
  }
  gameCandidates.sort((a, b) => (b.score - a.score) || (a.game.id - b.game.id));

  // 2) Score & rank posts
  const allPosts = Array.from(store.postsById.values());
  const maxPostId = allPosts.reduce((m, p) => Math.max(m, p.id), 1);
  const rawPostScores = [];
  let maxInterest = 0.001;
  let maxPop = 0.001;

  for (const post of allPosts) {
    if (dismissedPostIds.has(post.id)) continue;
    if (mutedGameIds.has(post.gameId)) continue;
    if (mutedBoardIds.has(post.boardId)) continue;
    if (post.boardId === SQUAD_BOARD_ID && normalizeRecruitStatus(post) !== "open") continue;

    const cCount = commentCountsByPost.get(post.id) || 0;
    const fCount = (store.followsByPost.get(post.id) && store.followsByPost.get(post.id).size) || 0;
    const bCount = (store.bookmarksByPost.get(post.id) && store.bookmarksByPost.get(post.id).size) || 0;
    const lCount = likeSumByPost.get(post.id) || 0;
    const pop = Math.log2(1 + cCount * 2.2 + fCount * 1.5 + bCount * 1.5 + lCount * 1.2);
    const recency = 1 / (1 + (maxPostId - post.id) * 0.15);

    const gObj = gamesById.get(post.gameId);
    let interestScore = 0;
    const reasons = [];

    if (isPersonalized) {
      const gDirect = interest.gameScores.get(post.gameId) || 0;
      const gGenre = gObj ? (interest.genreScores.get(gObj.genre) || 0) : 0;
      const gTags = gObj ? (gObj.tags || []).reduce((s, t) => s + (interest.tagScores.get(t) || 0), 0) : 0;
      const bScore = interest.boardScores.get(post.boardId) || 0;

      interestScore += gDirect * 2.4 + gGenre * 0.7 + gTags * 0.5 + bScore * 0.8;

      const directReasons = (interest.gameReasons.get(post.gameId) || []).slice().sort((a, b) => b.weight - a.weight);
      if (directReasons.length > 0) {
        reasons.push(directReasons[0].reason);
      } else if (gObj && (gGenre > 0 || gTags > 0)) {
        reasons.push(`与你关注的游戏同属「${gObj.genre}」类型`);
      }
      if (bScore > 0) {
        const bObj = boardsById.get(post.boardId);
        if (bObj && reasons.length < 2) reasons.push(`符合你常看的「${bObj.name}」版块`);
      }

      // Search keyword match
      const titleLow = asciiLower(post.title);
      for (const st of interest.searchTerms) {
        if (st.q.length >= 2 && titleLow.includes(st.q)) {
          interestScore += 2.0 * st.decay;
          if (!reasons.some((r) => r.includes(st.raw))) reasons.push(`匹配你搜索过的「${st.raw}」`);
          break;
        }
      }
    }

    // Contextual boost (when browsing a specific game or board in forum aside)
    if (ctxGameId && post.gameId === ctxGameId) {
      interestScore += 1.5;
      if (reasons.length === 0 && gObj) reasons.push(`当前浏览《${gObj.name}》相关内容`);
    }
    if (ctxBoardId && post.boardId === ctxBoardId) {
      interestScore += 0.6;
    }

    if (post.boardId === SQUAD_BOARD_ID) {
      const sq = store.squadConfigsByPost.get(post.id);
      if (sq && sq.members.length < sq.capacity) {
        reasons.push(`当前开放招募，还缺 ${sq.capacity - sq.members.length} 人`);
      } else if (reasons.length === 0) {
        reasons.push("当前开放组队招募");
      }
    }
    if (post.boardId === QA_BOARD_ID && store.acceptedAnswerByPost.has(post.id)) {
      reasons.push("已沉淀最佳答案");
    }
    if (reasons.length === 0) {
      reasons.push(cCount > 0 ? `社区热门讨论（${cCount} 条评论）` : "社区最新讨论");
    }

    if (interestScore > maxInterest) maxInterest = interestScore;
    if (pop > maxPop) maxPop = pop;
    rawPostScores.push({ post, cCount, interestScore, pop, recency, reasons });
  }

  for (const item of rawPostScores) {
    const normInt = item.interestScore / maxInterest;
    const normPop = item.pop / maxPop;
    item.finalScore = isPersonalized
      ? (0.68 * normInt + 0.22 * normPop + 0.10 * item.recency)
      : (0.75 * normPop + 0.25 * item.recency);
  }
  rawPostScores.sort((a, b) => (b.finalScore - a.finalScore) || (b.cCount - a.cCount) || (b.post.id - a.post.id));

  // Diversity-aware top-N selection (cap max 2 posts per game when other games available)
  const selectedPosts = [];
  const deferred = [];
  const gameCapCount = new Map();
  for (const item of rawPostScores) {
    if (selectedPosts.length >= limit) break;
    const cur = gameCapCount.get(item.post.gameId) || 0;
    if (cur >= 2) {
      deferred.push(item);
      continue;
    }
    gameCapCount.set(item.post.gameId, cur + 1);
    selectedPosts.push(item);
  }
  for (const item of deferred) {
    if (selectedPosts.length >= limit) break;
    selectedPosts.push(item);
  }

  return ok({
    mode: isPersonalized ? "personalized" : "cold_start",
    signalCount: interest.signalCount,
    mutedGameIds: Array.from(mutedGameIds),
    mutedBoardIds: Array.from(mutedBoardIds),
    games: gameCandidates.slice(0, Math.min(4, limit)).map((x) => ({
      game: x.game,
      score: x.score,
      reasons: x.reasons
    })),
    posts: selectedPosts.map((x) => ({
      post: toPublicPost(store, x.post, viewerId, x.cCount),
      score: Number(x.finalScore.toFixed(4)),
      reasons: x.reasons.slice(0, 2)
    }))
  });
}

/* ---------- Module 5: Enhanced Community Search Engine (BM25 + N-gram + Fuzzy) ---------- */
const CJK_RE = /[\u4e00-\u9fff]/;

function parseSearchTerms(rawQuery) {
  const cleaned = trimHalfWidthSpaces(String(rawQuery || ""));
  if (!cleaned) return [];
  const rawParts = cleaned.split(/[\s,，。！？!?;；、/|]+/).filter(Boolean);
  const terms = [];
  const seen = new Set();
  for (const part of rawParts) {
    const low = asciiLower(part);
    if (seen.has(low)) continue;
    seen.add(low);
    const hasCjk = CJK_RE.test(part);
    const bigrams = [];
    if (hasCjk && part.length >= 2) {
      for (let i = 0; i < part.length - 1; i += 1) {
        const bg = part.slice(i, i + 2);
        if (CJK_RE.test(bg) && !bigrams.includes(bg)) bigrams.push(bg);
      }
    }
    terms.push({
      raw: part,
      low,
      isAscii: /^[a-z0-9_]+$/.test(low),
      hasCjk,
      bigrams
    });
    if (terms.length >= 8) break;
  }
  return terms;
}

function damerauDistanceAtMost1(a, b) {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    let diff1 = -1;
    let diff2 = -1;
    for (let i = 0; i < la; i += 1) {
      if (a[i] !== b[i]) {
        if (diff1 === -1) diff1 = i;
        else if (diff2 === -1) diff2 = i;
        else return false;
      }
    }
    if (diff2 === -1) return true; // single substitution
    return diff2 === diff1 + 1 && a[diff1] === b[diff2] && a[diff2] === b[diff1]; // adjacent transposition
  }
  const shorter = la < lb ? a : b;
  const longer = la < lb ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else {
      if (skipped) return false;
      skipped = true;
      j += 1;
    }
  }
  return true;
}

function mergeHighlightRanges(ranges) {
  if (!ranges || ranges.length === 0) return [];
  const sorted = ranges.slice().sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  const merged = [sorted[0].slice()];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const cur = sorted[i];
    if (cur[0] <= prev[1]) {
      if (cur[1] > prev[1]) prev[1] = cur[1];
    } else {
      merged.push(cur.slice());
    }
  }
  return merged;
}

function matchTermInText(text, textLow, term) {
  const ranges = [];
  let tf = 0;
  let matchKind = null;

  // 1) Exact substring matches (case-insensitive for ASCII)
  let pos = textLow.indexOf(term.low);
  while (pos !== -1) {
    ranges.push([pos, pos + term.low.length]);
    tf += 1;
    pos = textLow.indexOf(term.low, pos + Math.max(1, term.low.length));
  }
  if (tf > 0) {
    return { tf, quality: 1.0, kind: "exact", ranges: mergeHighlightRanges(ranges) };
  }

  // 2) CJK bigram fuzzy matching (e.g., "星轨攻略" matches "星轨远征配装通关攻略")
  if (term.hasCjk && term.bigrams.length >= 2) {
    let hitBigrams = 0;
    for (const bg of term.bigrams) {
      const idx = textLow.indexOf(bg);
      if (idx !== -1) {
        hitBigrams += 1;
        ranges.push([idx, idx + bg.length]);
      }
    }
    const minNeeded = term.bigrams.length === 2 ? 2 : Math.max(2, Math.ceil(term.bigrams.length * 0.5));
    if (hitBigrams >= minNeeded) {
      return {
        tf: hitBigrams / term.bigrams.length,
        quality: 0.72,
        kind: "cjk_bigram",
        ranges: mergeHighlightRanges(ranges)
      };
    }
  }

  // 3) ASCII bounded typo tolerance (Damerau-Levenshtein <= 1 for len >= 4)
  if (term.isAscii && term.low.length >= 4) {
    const wordRe = /[a-z0-9_]{3,}/g;
    let m;
    while ((m = wordRe.exec(textLow)) !== null) {
      if (damerauDistanceAtMost1(term.low, m[0])) {
        ranges.push([m.index, m.index + m[0].length]);
        tf += 1;
        matchKind = "fuzzy";
      }
    }
    if (tf > 0) {
      return { tf, quality: 0.55, kind: matchKind, ranges: mergeHighlightRanges(ranges) };
    }
  }

  return { tf: 0, quality: 0, kind: null, ranges: [] };
}

function buildSnippetWithRanges(text, rawRanges, maxLen = 130) {
  const ranges = mergeHighlightRanges(rawRanges);
  if (text.length <= maxLen) {
    return { text, ranges };
  }
  const anchor = ranges.length > 0 ? ranges[0][0] : 0;
  let start = Math.max(0, anchor - 32);
  let end = Math.min(text.length, start + maxLen);
  if (end - start < maxLen && start > 0) {
    start = Math.max(0, end - maxLen);
  }
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  const slice = prefix + text.slice(start, end) + suffix;
  const shift = prefix.length - start;
  const shifted = [];
  for (const [rs, re] of ranges) {
    const ns = Math.max(start, rs);
    const ne = Math.min(end, re);
    if (ne > ns) shifted.push([ns + shift, ne + shift]);
  }
  return { text: slice, ranges: shifted };
}

function handleEnhancedSearch(store, searchParams, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;

  const rawQ = searchParams.get("q") || "";
  const terms = parseSearchTerms(rawQ);
  const includeComments = searchParams.get("includeComments") !== "0";

  const rawGameId = searchParams.get("gameId");
  const filterGameId = rawGameId !== null && rawGameId !== "" ? Number(rawGameId) : null;
  const rawBoardId = searchParams.get("boardId");
  const filterBoardId = rawBoardId !== null && rawBoardId !== "" ? Number(rawBoardId) : null;
  const rawRecruitStatus = searchParams.get("recruitStatus");
  const filterRecruitStatus = rawRecruitStatus && RECRUIT_STATUSES.has(rawRecruitStatus) ? rawRecruitStatus : null;
  const rawQaStatus = searchParams.get("qaStatus");
  const filterQaStatus = rawQaStatus === "solved" || rawQaStatus === "unsolved" ? rawQaStatus : null;

  const sortParam = searchParams.get("sort");
  const sort = sortParam === "latest" || sortParam === "hot" ? sortParam : "relevance";
  const pageRaw = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const pageSizeRaw = Number.parseInt(searchParams.get("pageSize") || "10", 10);
  const pageSize = Math.min(50, Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1 ? pageSizeRaw : 10);

  const allPosts = Array.from(store.postsById.values());
  const commentsByPost = new Map();
  for (const c of store.commentsById.values()) {
    let arr = commentsByPost.get(c.postId);
    if (!arr) {
      arr = [];
      commentsByPost.set(c.postId, arr);
    }
    arr.push(c);
  }
  for (const arr of commentsByPost.values()) arr.sort((a, b) => a.id - b.id);

  const docCount = Math.max(1, allPosts.length);
  const avgTitleLen = allPosts.reduce((s, p) => s + p.title.length, 0) / docCount || 15;
  const avgBodyLen = allPosts.reduce((s, p) => s + p.content.length, 0) / docCount || 80;

  // Precompute document frequency per term across live posts
  const dfByTerm = terms.map((term) => {
    let df = 0;
    for (const post of allPosts) {
      const tLow = asciiLower(post.title);
      const bLow = asciiLower(post.content);
      let hit = matchTermInText(post.title, tLow, term).tf > 0 || matchTermInText(post.content, bLow, term).tf > 0;
      if (!hit && includeComments) {
        const cmts = commentsByPost.get(post.id) || [];
        hit = cmts.some((c) => matchTermInText(c.content, asciiLower(c.content), term).tf > 0);
      }
      if (hit) df += 1;
    }
    return df;
  });

  const k1 = 1.2;
  const b = 0.75;
  const bm25Term = (tf, dl, avgDl, idf) => {
    if (tf <= 0) return 0;
    const denom = tf + k1 * (1 - b + b * (dl / Math.max(1, avgDl)));
    return idf * ((tf * (k1 + 1)) / Math.max(0.001, denom));
  };

  // Evaluate query match across all live posts
  const queryMatched = [];
  for (const post of allPosts) {
    const cmts = commentsByPost.get(post.id) || [];
    if (terms.length === 0) {
      queryMatched.push({
        post,
        commentCount: cmts.length,
        score: 0,
        matchedFields: [],
        titleRanges: [],
        contentRanges: [],
        matchedComment: null
      });
      continue;
    }

    const titleLow = asciiLower(post.title);
    const bodyLow = asciiLower(post.content);
    let score = 0;
    let matchedTermCount = 0;
    const titleRanges = [];
    const contentRanges = [];
    const matchedFieldsSet = new Set();

    let bestComment = null;
    let bestCommentScore = 0;
    let bestCommentRanges = [];

    for (let ti = 0; ti < terms.length; ti += 1) {
      const term = terms[ti];
      const df = dfByTerm[ti];
      const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
      let termHitAny = false;

      const tMatch = matchTermInText(post.title, titleLow, term);
      if (tMatch.tf > 0) {
        score += 3.2 * tMatch.quality * bm25Term(tMatch.tf, post.title.length, avgTitleLen, idf);
        titleRanges.push(...tMatch.ranges);
        matchedFieldsSet.add("title");
        termHitAny = true;
      }

      const bMatch = matchTermInText(post.content, bodyLow, term);
      if (bMatch.tf > 0) {
        score += 1.5 * bMatch.quality * bm25Term(bMatch.tf, post.content.length, avgBodyLen, idf);
        contentRanges.push(...bMatch.ranges);
        matchedFieldsSet.add("content");
        termHitAny = true;
      }

      if (includeComments && cmts.length > 0) {
        let termCmtBest = 0;
        for (const c of cmts) {
          const cMatch = matchTermInText(c.content, asciiLower(c.content), term);
          if (cMatch.tf > 0) {
            const cScore = 1.1 * cMatch.quality * bm25Term(cMatch.tf, c.content.length, 40, idf);
            if (cScore > termCmtBest) termCmtBest = cScore;
            if (cScore > bestCommentScore) {
              bestCommentScore = cScore;
              bestComment = c;
              bestCommentRanges = cMatch.ranges;
            }
          }
        }
        if (termCmtBest > 0) {
          score += termCmtBest;
          matchedFieldsSet.add("comment");
          termHitAny = true;
        }
      }

      if (termHitAny) matchedTermCount += 1;
    }

    if (matchedTermCount === 0) continue;

    // Multi-keyword coverage bonus
    const coverage = matchedTermCount / terms.length;
    score *= (0.65 + 0.35 * coverage);

    let matchedCommentObj = null;
    if (bestComment) {
      const cSnippet = buildSnippetWithRanges(bestComment.content, bestCommentRanges, 110);
      matchedCommentObj = {
        id: bestComment.id,
        authorId: bestComment.authorId,
        text: cSnippet.text,
        ranges: cSnippet.ranges
      };
    }

    queryMatched.push({
      post,
      commentCount: cmts.length,
      score: Number(score.toFixed(4)),
      matchedFields: Array.from(matchedFieldsSet),
      titleRanges: mergeHighlightRanges(titleRanges),
      contentRanges: mergeHighlightRanges(contentRanges),
      matchedComment: matchedCommentObj
    });
  }

  // Compute facets before narrow facet filters
  const gameFacetMap = new Map();
  const boardFacetMap = new Map();
  const recruitFacet = { open: 0, full: 0, closed: 0 };
  const qaFacet = { solved: 0, unsolved: 0 };
  for (const item of queryMatched) {
    const p = item.post;
    gameFacetMap.set(p.gameId, (gameFacetMap.get(p.gameId) || 0) + 1);
    boardFacetMap.set(p.boardId, (boardFacetMap.get(p.boardId) || 0) + 1);
    if (p.boardId === SQUAD_BOARD_ID) {
      const rs = normalizeRecruitStatus(p);
      if (rs) recruitFacet[rs] += 1;
    }
    if (p.boardId === QA_BOARD_ID) {
      if (store.acceptedAnswerByPost.has(p.id)) qaFacet.solved += 1;
      else qaFacet.unsolved += 1;
    }
  }

  // Apply facet filters
  const filtered = queryMatched.filter((item) => {
    const p = item.post;
    if (filterGameId !== null && p.gameId !== filterGameId) return false;
    if (filterBoardId !== null && p.boardId !== filterBoardId) return false;
    if (filterRecruitStatus !== null && normalizeRecruitStatus(p) !== filterRecruitStatus) return false;
    if (filterQaStatus !== null) {
      if (p.boardId !== QA_BOARD_ID) return false;
      const isSolved = store.acceptedAnswerByPost.has(p.id);
      if (filterQaStatus === "solved" && !isSolved) return false;
      if (filterQaStatus === "unsolved" && isSolved) return false;
    }
    return true;
  });

  // Sort deterministically
  if (sort === "hot") {
    filtered.sort((a, b) => (b.commentCount - a.commentCount) || (b.score - a.score) || (b.post.id - a.post.id));
  } else if (sort === "latest") {
    filtered.sort((a, b) => b.post.id - a.post.id);
  } else {
    filtered.sort((a, b) => (b.score - a.score) || (b.commentCount - a.commentCount) || (b.post.id - a.post.id));
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const slice = filtered.slice(start, start + pageSize);

  const hits = slice.map((item) => {
    const contentSnippet = buildSnippetWithRanges(item.post.content, item.contentRanges, 140);
    return {
      post: toPublicPost(store, item.post, viewerId, item.commentCount),
      score: item.score,
      matchedFields: item.matchedFields,
      highlights: {
        titleRanges: item.titleRanges,
        contentSnippet
      },
      matchedComment: item.matchedComment
    };
  });

  return ok({
    query: trimHalfWidthSpaces(String(rawQ || "")),
    terms: terms.map((t) => t.raw),
    includeComments,
    sort,
    total,
    hits,
    facets: {
      totalBeforeFacet: queryMatched.length,
      games: Array.from(gameFacetMap.entries()).map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id - b.id),
      boards: Array.from(boardFacetMap.entries()).map(([id, count]) => ({ id, count })).sort((a, b) => a.id - b.id),
      recruitStatuses: recruitFacet,
      qaStatuses: qaFacet
    }
  });
}

/* ---------- Module 6: Personal Guide Knowledge Base ---------- */
function getUserFoldersMap(store, userId) {
  let map = store.bookmarkFoldersByUser.get(userId);
  if (!map) {
    map = new Map();
    store.bookmarkFoldersByUser.set(userId, map);
  }
  return map;
}

function getUserBookmarkMetaMap(store, userId) {
  let map = store.bookmarkMetaByUser.get(userId);
  if (!map) {
    map = new Map();
    store.bookmarkMetaByUser.set(userId, map);
  }
  return map;
}

function defaultBookmarkMeta() {
  return { folderId: null, note: "", tags: [], updatedAt: null };
}

function toPublicBookmarkMeta(meta) {
  if (!meta) return defaultBookmarkMeta();
  return {
    folderId: meta.folderId !== undefined ? meta.folderId : null,
    note: meta.note || "",
    tags: Array.isArray(meta.tags) ? [...meta.tags] : [],
    updatedAt: meta.updatedAt || null
  };
}

function handleCreateBookmarkFolder(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const name = trimHalfWidthSpaces(body ? body.name : undefined);
  if (name === null || name.length < 1 || name.length > 24) return fail("INVALID_FOLDER_NAME");

  const folders = getUserFoldersMap(store, auth.user.id);
  const lowerName = asciiLower(name);
  for (const f of folders.values()) {
    if (asciiLower(f.name) === lowerName) return fail("FOLDER_NAME_TAKEN");
  }
  const id = store.nextIds.bookmarkFolder++;
  const now = Date.now();
  const folder = { id, name, createdAt: now, updatedAt: now };
  folders.set(id, folder);
  bumpSync(store);
  return ok({ folder: Object.assign({}, folder, { count: 0 }) });
}

function handleRenameBookmarkFolder(store, folderId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const folders = store.bookmarkFoldersByUser.get(auth.user.id);
  const folder = folders ? folders.get(folderId) : null;
  if (!folder) return fail("NOT_FOUND");

  const name = trimHalfWidthSpaces(body ? body.name : undefined);
  if (name === null || name.length < 1 || name.length > 24) return fail("INVALID_FOLDER_NAME");
  const lowerName = asciiLower(name);
  for (const f of folders.values()) {
    if (f.id !== folderId && asciiLower(f.name) === lowerName) return fail("FOLDER_NAME_TAKEN");
  }
  folder.name = name;
  folder.updatedAt = Date.now();
  bumpSync(store);
  return ok({ folder: Object.assign({}, folder) });
}

function handleDeleteBookmarkFolder(store, folderId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const folders = store.bookmarkFoldersByUser.get(auth.user.id);
  if (!folders || !folders.has(folderId)) return fail("NOT_FOUND");

  folders.delete(folderId);
  const metaMap = store.bookmarkMetaByUser.get(auth.user.id);
  if (metaMap) {
    for (const meta of metaMap.values()) {
      if (meta.folderId === folderId) {
        meta.folderId = null;
        meta.updatedAt = Date.now();
      }
    }
  }
  bumpSync(store);
  return ok({ deletedFolderId: folderId });
}

function handlePatchBookmarkMeta(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const bmSet = store.bookmarksByPost.get(postId);
  if (!bmSet || !bmSet.has(auth.user.id)) return fail("NOT_BOOKMARKED");
  if (!body || typeof body !== "object") return fail("INVALID_CONTENT");

  const metaMap = getUserBookmarkMetaMap(store, auth.user.id);
  const current = metaMap.get(postId) || defaultBookmarkMeta();

  let nextFolderId = current.folderId;
  if (body.folderId !== undefined) {
    if (body.folderId === null || body.folderId === "") {
      nextFolderId = null;
    } else {
      const fid = Number(body.folderId);
      const folders = store.bookmarkFoldersByUser.get(auth.user.id);
      if (!Number.isInteger(fid) || !folders || !folders.has(fid)) return fail("INVALID_FOLDER");
      nextFolderId = fid;
    }
  }

  let nextNote = current.note;
  if (body.note !== undefined) {
    if (typeof body.note !== "string") return fail("INVALID_NOTE");
    const trimmed = trimHalfWidthSpaces(body.note);
    if (trimmed === null || trimmed.length > 500) return fail("INVALID_NOTE");
    nextNote = trimmed;
  }

  let nextTags = current.tags;
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) return fail("INVALID_TAG");
    const dedup = [];
    const seen = new Set();
    for (const rawTag of body.tags) {
      if (typeof rawTag !== "string") return fail("INVALID_TAG");
      const t = trimHalfWidthSpaces(rawTag.replace(/^#+/, ""));
      if (!t) continue;
      if (t.length > 20) return fail("INVALID_TAG");
      const key = asciiLower(t);
      if (!seen.has(key)) {
        seen.add(key);
        dedup.push(t);
      }
      if (dedup.length > 10) return fail("INVALID_TAG");
    }
    nextTags = dedup;
  }

  const saved = {
    folderId: nextFolderId,
    note: nextNote,
    tags: nextTags,
    updatedAt: Date.now()
  };
  metaMap.set(postId, saved);
  bumpSync(store);
  return ok({
    post: toPublicPost(store, post, auth.user.id),
    meta: toPublicBookmarkMeta(saved)
  });
}

function handleGetKnowledgeBase(store, searchParams, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const myId = auth.user.id;

  const rawFolder = searchParams.get("folderId");
  const rawTag = searchParams.get("tag");
  const filterTagLow = rawTag && trimHalfWidthSpaces(rawTag) ? asciiLower(trimHalfWidthSpaces(rawTag)) : "";
  const rawBoard = searchParams.get("boardId");
  const filterBoardId = rawBoard !== null && rawBoard !== "" ? Number(rawBoard) : null;
  const rawQ = searchParams.get("q");
  const needle = rawQ && trimHalfWidthSpaces(rawQ) ? asciiLower(trimHalfWidthSpaces(rawQ)) : "";

  const foldersMap = store.bookmarkFoldersByUser.get(myId) || new Map();
  const metaMap = store.bookmarkMetaByUser.get(myId) || new Map();

  // Gather all currently bookmarked posts ordered by post.id DESC (preserving original bookmark order)
  const bookmarkedPosts = [];
  for (const [postId, set] of store.bookmarksByPost.entries()) {
    if (!set.has(myId)) continue;
    const post = store.postsById.get(postId);
    if (post) bookmarkedPosts.push(post);
  }
  bookmarkedPosts.sort((a, b) => b.id - a.id);

  const commentCounts = new Map();
  for (const c of store.commentsById.values()) {
    commentCounts.set(c.postId, (commentCounts.get(c.postId) || 0) + 1);
  }

  const folderCounts = new Map();
  const tagCounts = new Map();
  const tagDisplay = new Map();
  let uncategorizedCount = 0;

  const enriched = bookmarkedPosts.map((post) => {
    const rawMeta = metaMap.get(post.id);
    const meta = toPublicBookmarkMeta(rawMeta);
    if (meta.folderId !== null && !foldersMap.has(meta.folderId)) {
      meta.folderId = null;
    }
    if (meta.folderId === null) {
      uncategorizedCount += 1;
    } else {
      folderCounts.set(meta.folderId, (folderCounts.get(meta.folderId) || 0) + 1);
    }
    for (const t of meta.tags) {
      const k = asciiLower(t);
      tagCounts.set(k, (tagCounts.get(k) || 0) + 1);
      if (!tagDisplay.has(k)) tagDisplay.set(k, t);
    }
    return {
      post: toPublicPost(store, post, myId, commentCounts.get(post.id) || 0),
      meta
    };
  });

  const filtered = enriched.filter(({ post, meta }) => {
    if (rawFolder === "uncategorized") {
      if (meta.folderId !== null) return false;
    } else if (rawFolder !== null && rawFolder !== "") {
      if (meta.folderId !== Number(rawFolder)) return false;
    }
    if (filterBoardId !== null && post.boardId !== filterBoardId) return false;
    if (filterTagLow && !meta.tags.some((t) => asciiLower(t) === filterTagLow)) return false;
    if (needle) {
      const hay = [
        asciiLower(post.title),
        asciiLower(post.content),
        asciiLower(meta.note),
        ...meta.tags.map((t) => asciiLower(t))
      ];
      if (!hay.some((s) => s.includes(needle))) return false;
    }
    return true;
  });

  const folders = Array.from(foldersMap.values())
    .sort((a, b) => a.id - b.id)
    .map((f) => ({ id: f.id, name: f.name, count: folderCounts.get(f.id) || 0 }));

  const tags = Array.from(tagCounts.entries())
    .map(([k, count]) => ({ tag: tagDisplay.get(k), count }))
    .sort((a, b) => (b.count - a.count) || a.tag.localeCompare(b.tag));

  return ok({
    totalCount: enriched.length,
    uncategorizedCount,
    folders,
    tags,
    items: filtered
  });
}

/* ---------- Module 1: Player Profile, Structured Squad & Explainable Matching ---------- */
function handleGetMyProfile(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  return ok({ profile: toPublicProfile(getOrCreateUserProfile(store, auth.user.id)) });
}

function handlePatchMyProfile(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!body || typeof body !== "object") return fail("INVALID_PROFILE");
  const games = (context && context.games) || [];
  const validGameIds = new Set(games.map((g) => g.id));
  const current = getOrCreateUserProfile(store, auth.user.id);

  let nextRoles = current.roles;
  if (body.roles !== undefined) {
    if (!Array.isArray(body.roles) || body.roles.length > 6) return fail("INVALID_PROFILE");
    const dedup = [];
    const seen = new Set();
    for (const r of body.roles) {
      if (typeof r !== "string") return fail("INVALID_PROFILE");
      const trimmed = trimHalfWidthSpaces(r);
      if (!trimmed || trimmed.length > 16) return fail("INVALID_PROFILE");
      const key = asciiLower(trimmed);
      if (!seen.has(key)) {
        seen.add(key);
        dedup.push(trimmed);
      }
    }
    nextRoles = dedup;
  }

  let nextTimeSlots = current.timeSlots;
  if (body.timeSlots !== undefined) {
    if (!Array.isArray(body.timeSlots) || body.timeSlots.length > 6) return fail("INVALID_PROFILE");
    const cleaned = [];
    for (const slot of body.timeSlots) {
      if (!slot || typeof slot !== "object") return fail("INVALID_PROFILE");
      const day = typeof slot.day === "string" ? trimHalfWidthSpaces(slot.day) : "any";
      const startMin = Number(slot.startMin);
      const endMin = Number(slot.endMin);
      if (
        !day ||
        day.length > 16 ||
        !Number.isInteger(startMin) ||
        !Number.isInteger(endMin) ||
        startMin < 0 || startMin > 1439 ||
        endMin <= startMin || endMin > 1440
      ) {
        return fail("INVALID_PROFILE");
      }
      cleaned.push({ day, startMin, endMin });
    }
    nextTimeSlots = cleaned;
  }

  let nextPreferredGameIds = current.preferredGameIds;
  if (body.preferredGameIds !== undefined) {
    if (!Array.isArray(body.preferredGameIds) || body.preferredGameIds.length > 8) return fail("INVALID_PROFILE");
    const dedup = [];
    for (const gid of body.preferredGameIds) {
      const idNum = Number(gid);
      if (!validGameIds.has(idNum)) return fail("INVALID_GAME");
      if (!dedup.includes(idNum)) dedup.push(idNum);
    }
    nextPreferredGameIds = dedup;
  }

  let nextPlayStyle = current.playStyle;
  if (body.playStyle !== undefined) {
    if (typeof body.playStyle !== "string" || !PLAY_STYLES.has(body.playStyle)) return fail("INVALID_PROFILE");
    nextPlayStyle = body.playStyle;
  }

  let nextMic = current.mic;
  if (body.mic !== undefined) {
    nextMic = Boolean(body.mic);
  }

  let nextNote = current.note;
  if (body.note !== undefined) {
    if (typeof body.note !== "string") return fail("INVALID_PROFILE");
    const trimmed = trimHalfWidthSpaces(body.note);
    if (trimmed === null || trimmed.length > 120) return fail("INVALID_PROFILE");
    nextNote = trimmed;
  }

  current.roles = nextRoles;
  current.timeSlots = nextTimeSlots;
  current.preferredGameIds = nextPreferredGameIds;
  current.playStyle = nextPlayStyle;
  current.mic = nextMic;
  current.note = nextNote;
  current.updatedAt = Date.now();
  bumpSync(store);
  return ok({ profile: toPublicProfile(current) });
}

function handleGetPostSquad(store, postId, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
  const viewerId = auth.user ? auth.user.id : null;
  const squad = toPublicSquad(store, post, viewerId, true);
  return ok({ post: toPublicPost(store, post, viewerId), squad });
}

function handleApplySquad(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");

  const uid = auth.user.id;
  if (post.authorId === uid) return fail("CANNOT_APPLY_OWN_SQUAD");
  if (squad.members.some((m) => m.userId === uid)) return fail("ALREADY_MEMBER");

  const status = normalizeRecruitStatus(post);
  if (status === "closed") return fail("SQUAD_CLOSED");
  if (status === "full" || squad.members.length >= squad.capacity) return fail("SQUAD_FULL");

  for (const existing of store.squadAppsById.values()) {
    if (existing.postId === postId && existing.applicantId === uid && existing.status === "pending") {
      return fail("ALREADY_APPLIED");
    }
  }

  const role = normalizeRoleLabel(body && typeof body.role === "string" ? body.role : "任意");
  const noteRaw = body && body.note !== undefined ? trimHalfWidthSpaces(String(body.note)) : "";
  if (noteRaw === null || noteRaw.length > 160) return fail("INVALID_CONTENT");

  const id = store.nextIds.squadApp++;
  const now = Date.now();
  const app = {
    id,
    postId,
    applicantId: uid,
    role,
    note: noteRaw,
    status: "pending",
    createdAt: now,
    updatedAt: now,
    decidedBy: null
  };
  store.squadAppsById.set(id, app);
  bumpSync(store);
  return ok({
    application: toPublicSquadApp(app),
    post: toPublicPost(store, post, uid),
    squad: toPublicSquad(store, post, uid, true)
  });
}

function handleWithdrawSquadApp(store, postId, appId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const app = store.squadAppsById.get(appId);
  if (!app || app.postId !== postId) return fail("NOT_FOUND");
  if (app.applicantId !== auth.user.id) return fail("FORBIDDEN");
  if (app.status !== "pending") return fail("INVALID_STATE");

  app.status = "withdrawn";
  app.updatedAt = Date.now();
  bumpSync(store);
  return ok({
    application: toPublicSquadApp(app),
    post: toPublicPost(store, post, auth.user.id),
    squad: toPublicSquad(store, post, auth.user.id, true)
  });
}

function handleDecideSquadApp(store, postId, appId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");
  const app = store.squadAppsById.get(appId);
  if (!app || app.postId !== postId) return fail("NOT_FOUND");
  if (app.status !== "pending") return fail("INVALID_STATE");

  const decision = body && typeof body.decision === "string" ? body.decision : "";
  if (decision !== "approve" && decision !== "reject") return fail("INVALID_STATUS");

  if (decision === "approve") {
    if (normalizeRecruitStatus(post) === "closed") return fail("SQUAD_CLOSED");
    if (squad.members.length >= squad.capacity) return fail("SQUAD_FULL");
    if (squad.members.some((m) => m.userId === app.applicantId)) return fail("ALREADY_MEMBER");
    app.status = "approved";
    app.decidedBy = auth.user.id;
    app.updatedAt = Date.now();
    squad.members.push({
      userId: app.applicantId,
      role: app.role,
      isCaptain: false,
      joinedAt: Date.now()
    });
    if (squad.members.length >= squad.capacity) {
      post.recruitStatus = "full";
    }
  } else {
    app.status = "rejected";
    app.decidedBy = auth.user.id;
    app.updatedAt = Date.now();
  }
  bumpSync(store);
  return ok({
    application: toPublicSquadApp(app),
    post: toPublicPost(store, post, auth.user.id),
    squad: toPublicSquad(store, post, auth.user.id, true)
  });
}

function removeMemberFromSquad(store, post, squad, targetUserId) {
  const idx = squad.members.findIndex((m) => m.userId === targetUserId && !m.isCaptain);
  if (idx === -1) return false;
  squad.members.splice(idx, 1);
  for (const app of store.squadAppsById.values()) {
    if (app.postId === post.id && app.applicantId === targetUserId && app.status === "approved") {
      app.status = "withdrawn";
      app.updatedAt = Date.now();
    }
  }
  if (!squad.manualClosed && post.recruitStatus === "full" && squad.members.length < squad.capacity) {
    post.recruitStatus = "open";
  }
  bumpSync(store);
  return true;
}

function handleLeaveSquad(store, postId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");
  if (post.authorId === auth.user.id) return fail("FORBIDDEN");
  if (!removeMemberFromSquad(store, post, squad, auth.user.id)) return fail("NOT_MEMBER");

  return ok({
    post: toPublicPost(store, post, auth.user.id),
    squad: toPublicSquad(store, post, auth.user.id, true)
  });
}

function handleKickSquadMember(store, postId, targetUserId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");
  if (targetUserId === post.authorId) return fail("FORBIDDEN");
  if (!removeMemberFromSquad(store, post, squad, targetUserId)) return fail("NOT_MEMBER");

  return ok({
    post: toPublicPost(store, post, auth.user.id),
    squad: toPublicSquad(store, post, auth.user.id, true)
  });
}

function computeSlotOverlapMinutes(playerSlot, squad) {
  const pDay = playerSlot.day || "any";
  const dayCompatible =
    pDay === "any" ||
    pDay === squad.day ||
    pDay === squad.dayType;
  if (!dayCompatible) return 0;
  const sEnd = Math.min(1440, squad.endMin);
  return Math.max(0, Math.min(playerSlot.endMin, sEnd) - Math.max(playerSlot.startMin, squad.startMin));
}

function handleMatchSquads(store, searchParams, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;
  const games = (context && context.games) || [];
  const gamesById = new Map(games.map((g) => [g.id, g]));

  const useProfile = searchParams.get("useProfile") !== "0" && viewerId !== null;
  const profile = useProfile ? store.userProfilesById.get(viewerId) : null;

  const rawGameId = searchParams.get("gameId");
  const filterGameId = rawGameId !== null && rawGameId !== "" ? Number(rawGameId) : null;
  const rawRole = searchParams.get("role");
  const explicitRoles = rawRole && trimHalfWidthSpaces(rawRole)
    ? trimHalfWidthSpaces(rawRole).split(",").map((s) => normalizeRoleLabel(s)).filter(Boolean)
    : [];
  const playerRoles = explicitRoles.length > 0 ? explicitRoles : (profile ? profile.roles : []);

  const rawStartMin = searchParams.get("startMin");
  const rawEndMin = searchParams.get("endMin");
  const rawDay = searchParams.get("day") || "any";
  let playerTimeSlots = [];
  if (rawStartMin !== null && rawStartMin !== "" && rawEndMin !== null && rawEndMin !== "") {
    const s = Number.parseInt(rawStartMin, 10);
    const e = Number.parseInt(rawEndMin, 10);
    if (Number.isFinite(s) && Number.isFinite(e) && e > s && s >= 0 && e <= 1440) {
      playerTimeSlots = [{ day: rawDay, startMin: s, endMin: e }];
    }
  } else if (profile && profile.timeSlots.length > 0) {
    playerTimeSlots = profile.timeSlots;
  }

  const rawMic = searchParams.get("mic");
  const playerMic = rawMic === "0" || rawMic === "false"
    ? false
    : rawMic === "1" || rawMic === "true"
      ? true
      : (profile ? profile.mic : null);

  const rawStyle = searchParams.get("playStyle");
  const playerStyle = rawStyle && PLAY_STYLES.has(rawStyle)
    ? rawStyle
    : (profile ? profile.playStyle : "any");

  const preferredGameIds = new Set(profile ? profile.preferredGameIds : []);
  const preferredGenres = new Set();
  for (const gid of preferredGameIds) {
    const g = gamesById.get(gid);
    if (g) preferredGenres.add(g.genre);
  }

  const commentCounts = new Map();
  for (const c of store.commentsById.values()) {
    commentCounts.set(c.postId, (commentCounts.get(c.postId) || 0) + 1);
  }

  const matches = [];
  const needsConfirm = [];
  let totalOpen = 0;
  let excludedByRole = 0;
  let excludedByMic = 0;
  let excludedByGame = 0;

  for (const post of store.postsById.values()) {
    if (post.boardId !== SQUAD_BOARD_ID) continue;
    if (normalizeRecruitStatus(post) !== "open") continue;
    if (viewerId && post.authorId === viewerId) continue;
    totalOpen += 1;

    if (filterGameId !== null && post.gameId !== filterGameId) {
      excludedByGame += 1;
      continue;
    }

    const squad = store.squadConfigsByPost.get(post.id);
    if (!squad) {
      needsConfirm.push({
        post: toPublicPost(store, post, viewerId, commentCounts.get(post.id) || 0),
        score: null,
        scoreType: "unstructured",
        overlapMinutes: null,
        reasons: ["非结构化招募帖，人数与时段需与队长确认"],
        missingInfo: ["人数容量未知", "结构化时段未知"]
      });
      continue;
    }

    if (squad.members.length >= squad.capacity) continue;
    if (viewerId && squad.members.some((m) => m.userId === viewerId)) continue;

    // Hard constraint 1: Mic requirement
    if (squad.requirements.micRequired && playerMic === false) {
      excludedByMic += 1;
      continue;
    }

    const { remainingRoleNeeds, flexOpenSlots } = computeSquadSlots(squad);
    const specificPlayerRoles = playerRoles.filter((r) => canonicalRole(r) !== "任意");
    const matchedNeededRole = specificPlayerRoles.find((pr) =>
      remainingRoleNeeds.some((nr) => rolesCompatible(pr, nr.role))
    );

    // Hard constraint 2: Required roles strictly filled with no flex slots
    if (specificPlayerRoles.length > 0 && !matchedNeededRole && flexOpenSlots === 0 && remainingRoleNeeds.length > 0) {
      excludedByRole += 1;
      continue;
    }

    // Soft scoring (transparent rule-based score 0..100)
    let score = 0;
    const reasons = [];
    const missingInfo = [];

    // 1) Game fit (max 30)
    const gameObj = gamesById.get(post.gameId);
    if (filterGameId !== null || preferredGameIds.has(post.gameId)) {
      score += 30;
      reasons.push(filterGameId !== null ? `目标游戏《${gameObj ? gameObj.name : post.gameId}》` : `你常玩《${gameObj ? gameObj.name : post.gameId}》`);
    } else if (gameObj && preferredGenres.has(gameObj.genre)) {
      score += 14;
      reasons.push(`同属你常玩的${gameObj.genre}类型`);
    } else {
      score += 8;
    }

    // 2) Role fit (max 30)
    if (matchedNeededRole) {
      score += 30;
      reasons.push(`仍缺「${matchedNeededRole}」位`);
    } else if (flexOpenSlots > 0) {
      score += specificPlayerRoles.length > 0 ? 18 : 16;
      reasons.push(`含 ${flexOpenSlots} 个自由补位名额`);
    } else {
      score += 10;
      if (specificPlayerRoles.length === 0) missingInfo.push("你尚未设置擅长角色");
    }

    // 3) Time interval overlap (max 25)
    let bestOverlap = null;
    if (playerTimeSlots.length > 0) {
      bestOverlap = 0;
      let bestRatio = 0;
      const squadDur = Math.max(30, squad.endMin - squad.startMin);
      for (const ps of playerTimeSlots) {
        const ov = computeSlotOverlapMinutes(ps, squad);
        const pDur = Math.max(30, ps.endMin - ps.startMin);
        const ratio = ov / Math.min(pDur, squadDur);
        if (ov > bestOverlap || (ov === bestOverlap && ratio > bestRatio)) {
          bestOverlap = ov;
          bestRatio = ratio;
        }
      }
      if (bestOverlap > 0) {
        score += Math.round(25 * Math.min(1, bestRatio));
        reasons.push(`时间重合 ${bestOverlap} 分钟`);
      } else {
        missingInfo.push("与你的偏好时段暂无重合");
      }
    } else {
      score += 10;
      missingInfo.push("你尚未设置偏好在线时段");
    }

    // 4) Playstyle & requirements (max 15)
    if (squad.requirements.playStyle === "any" || playerStyle === "any" || squad.requirements.playStyle === playerStyle) {
      score += 8;
      if (squad.requirements.playStyle !== "any" && squad.requirements.playStyle === playerStyle) {
        const styleLabels = { ranked: "排位冲分", casual: "休闲娱乐", raid: "副本开荒" };
        reasons.push(`玩法偏好一致（${styleLabels[playerStyle] || playerStyle}）`);
      }
    }
    if (!squad.requirements.micRequired || playerMic === true) {
      score += 4;
      if (squad.requirements.micRequired && playerMic === true) reasons.push("满足开麦要求");
    }
    if (squad.requirements.newbieFriendly) {
      score += 3;
      reasons.push("新手友好");
    }

    const remainingSlots = Math.max(0, squad.capacity - squad.members.length);
    reasons.push(`还缺 ${remainingSlots} 人（${squad.members.length}/${squad.capacity}）`);

    matches.push({
      post: toPublicPost(store, post, viewerId, commentCounts.get(post.id) || 0),
      score: Math.min(100, score),
      scoreType: "rule_score",
      overlapMinutes: bestOverlap,
      remainingSlots,
      reasons,
      missingInfo
    });
  }

  matches.sort((a, b) =>
    (b.score - a.score) ||
    ((b.overlapMinutes || 0) - (a.overlapMinutes || 0)) ||
    (a.remainingSlots - b.remainingSlots) ||
    (b.post.id - a.post.id)
  );
  needsConfirm.sort((a, b) => b.post.id - a.post.id);

  const relaxHints = [];
  if (matches.length === 0) {
    if (excludedByRole > 0) relaxHints.push({ type: "role", message: `有 ${excludedByRole} 支队伍因指定角色不符被过滤，可放宽角色条件` });
    if (excludedByMic > 0) relaxHints.push({ type: "mic", message: `有 ${excludedByMic} 支队伍要求开麦，开启语音后可加入` });
    if (excludedByGame > 0) relaxHints.push({ type: "game", message: `其他游戏还有 ${excludedByGame} 支开放队伍，可切换全部游戏查看` });
  }

  return ok({
    matches,
    needsConfirm,
    filteredSummary: { totalOpen, excludedByRole, excludedByMic, excludedByGame },
    relaxHints
  });
}

/* ---------- Round 2 Incremental Extensions (Independent Modules) ---------- */

const VR_CONNECTION_MODES = new Set(["", "standalone", "pcvr_wired", "pcvr_wireless", "console_vr", "other"]);
const VR_REPORT_CONNECTION_MODES = new Set(["standalone", "pcvr_wired", "pcvr_wireless", "console_vr", "other"]);
const VR_PLAY_POSTURES = new Set(["", "standing", "seated", "both", "roomscale"]);
const VR_REPORT_PLAY_POSTURES = new Set(["standing", "seated", "both", "roomscale"]);
const VR_LOCOMOTION_PREFS = new Set(["", "teleport", "smooth", "hybrid", "no_preference"]);
const VR_PLAY_SPACES = new Set(["", "compact", "medium", "spacious", "unspecified"]);
const VR_VISIBILITIES = new Set(["private", "public"]);

function cleanupIncrementalOnPostDelete(store, postId) {
  if (store.vrReportsById) {
    for (const report of store.vrReportsById.values()) {
      if (report.postId === postId) {
        report.postDeleted = true;
      }
    }
  }
  if (store.squadScheduleOverridesByPost) {
    store.squadScheduleOverridesByPost.delete(postId);
  }
  if (store.squadWaitlistByPost) {
    store.squadWaitlistByPost.delete(postId);
  }
  if (store.safetyPrefsByUser) {
    for (const prefs of store.safetyPrefsByUser.values()) {
      prefs.hiddenPostIds.delete(postId);
    }
  }
  if (store.feedEvents) {
    store.feedEvents = store.feedEvents.filter((ev) => ev.postId !== postId);
  }
}

function cleanupIncrementalOnCommentDelete(store, postId, removedIds) {
  if (store.feedEvents) {
    store.feedEvents = store.feedEvents.filter(
      (ev) => ev.postId !== postId || ev.commentId === null || !removedIds.has(ev.commentId)
    );
  }
}

const FEED_MAX_EVENTS = 500;

function recordFeedEvent(store, payload) {
  if (!store || !Array.isArray(store.feedEvents) || !store.nextIds) return null;
  const ev = {
    id: store.nextIds.feedEvent++,
    type: payload.type,
    category: payload.category,
    gameId: payload.gameId,
    postId: payload.postId !== undefined ? payload.postId : null,
    commentId: payload.commentId !== undefined ? payload.commentId : null,
    reportId: payload.reportId !== undefined ? payload.reportId : null,
    actorId: payload.actorId,
    title: payload.title || "",
    summary: payload.summary || "",
    hasSpoiler: Boolean(payload.hasSpoiler),
    createdAt: Date.now()
  };
  store.feedEvents.push(ev);
  if (store.feedEvents.length > FEED_MAX_EVENTS) {
    store.feedEvents.splice(0, store.feedEvents.length - FEED_MAX_EVENTS);
  }
  return ev;
}

function defaultVrDeviceProfile() {
  return {
    headsetModel: "",
    connectionMode: "",
    playPosture: "",
    locomotionPref: "",
    playSpace: "",
    comfortPrefs: [],
    note: "",
    visibility: "private",
    updatedAt: null
  };
}

function toPublicVrDevice(profile) {
  const src = profile || defaultVrDeviceProfile();
  return {
    headsetModel: src.headsetModel,
    connectionMode: src.connectionMode,
    playPosture: src.playPosture,
    locomotionPref: src.locomotionPref,
    playSpace: src.playSpace,
    comfortPrefs: [...src.comfortPrefs],
    note: src.note,
    visibility: src.visibility,
    updatedAt: src.updatedAt
  };
}

function normalizeTagList(raw, maxCount, maxLen) {
  if (raw === undefined) return { ok: true, value: undefined };
  if (!Array.isArray(raw)) return { ok: false };
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (typeof item !== "string") return { ok: false };
    const clean = trimHalfWidthSpaces(item);
    if (!clean) continue;
    if (clean.length > maxLen) return { ok: false };
    const key = asciiLower(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length > maxCount) return { ok: false };
  }
  return { ok: true, value: out };
}

function handleGetMyVrDevice(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const existing = store.vrDevicesByUser.get(auth.user.id);
  return ok({ device: toPublicVrDevice(existing) });
}

function handlePatchMyVrDevice(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!body || typeof body !== "object") return fail("INVALID_VR_DEVICE");

  const current = store.vrDevicesByUser.get(auth.user.id) || defaultVrDeviceProfile();
  const next = Object.assign({}, current, { comfortPrefs: [...current.comfortPrefs] });

  if (body.headsetModel !== undefined) {
    const v = trimHalfWidthSpaces(body.headsetModel);
    if (v === null || v.length > 60) return fail("INVALID_VR_DEVICE");
    next.headsetModel = v;
  }
  if (body.connectionMode !== undefined) {
    if (typeof body.connectionMode !== "string" || !VR_CONNECTION_MODES.has(body.connectionMode)) {
      return fail("INVALID_VR_DEVICE");
    }
    next.connectionMode = body.connectionMode;
  }
  if (body.playPosture !== undefined) {
    if (typeof body.playPosture !== "string" || !VR_PLAY_POSTURES.has(body.playPosture)) {
      return fail("INVALID_VR_DEVICE");
    }
    next.playPosture = body.playPosture;
  }
  if (body.locomotionPref !== undefined) {
    if (typeof body.locomotionPref !== "string" || !VR_LOCOMOTION_PREFS.has(body.locomotionPref)) {
      return fail("INVALID_VR_DEVICE");
    }
    next.locomotionPref = body.locomotionPref;
  }
  if (body.playSpace !== undefined) {
    if (typeof body.playSpace !== "string" || !VR_PLAY_SPACES.has(body.playSpace)) {
      return fail("INVALID_VR_DEVICE");
    }
    next.playSpace = body.playSpace;
  }
  if (body.comfortPrefs !== undefined) {
    const parsed = normalizeTagList(body.comfortPrefs, 6, 20);
    if (!parsed.ok) return fail("INVALID_VR_DEVICE");
    next.comfortPrefs = parsed.value;
  }
  if (body.note !== undefined) {
    const v = trimHalfWidthSpaces(body.note);
    if (v === null || v.length > 200) return fail("INVALID_VR_DEVICE");
    next.note = v;
  }
  if (body.visibility !== undefined) {
    if (typeof body.visibility !== "string" || !VR_VISIBILITIES.has(body.visibility)) {
      return fail("INVALID_VR_DEVICE");
    }
    next.visibility = body.visibility;
  }

  next.updatedAt = Date.now();
  store.vrDevicesByUser.set(auth.user.id, next);
  bumpSync(store);
  return ok({ device: toPublicVrDevice(next) });
}

function handleDeleteMyVrDevice(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  store.vrDevicesByUser.delete(auth.user.id);
  bumpSync(store);
  return ok({ device: toPublicVrDevice(null) });
}

function handleGetUserVrDevice(store, userId, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const user = store.usersById.get(userId);
  if (!user) return fail("NOT_FOUND");
  const viewerId = auth.user ? auth.user.id : null;
  const profile = store.vrDevicesByUser.get(userId) || defaultVrDeviceProfile();
  if (viewerId === userId || profile.visibility === "public") {
    return ok({ userId, visibility: profile.visibility, device: toPublicVrDevice(profile) });
  }
  return ok({ userId, visibility: "private", device: null });
}

function toPublicVrReport(store, report) {
  const linkedPost = report.postId !== null ? store.postsById.get(report.postId) || null : null;
  const sourcePostValid = Boolean(linkedPost);
  const sourcePostDeleted = Boolean(report.postId !== null && !linkedPost);
  return {
    id: report.id,
    authorId: report.authorId,
    gameId: report.gameId,
    postId: sourcePostValid ? report.postId : null,
    originalPostId: report.postId,
    sourcePostTitle: linkedPost ? linkedPost.title : null,
    sourcePostValid,
    sourcePostDeleted: Boolean(report.postDeleted || sourcePostDeleted),
    headsetModel: report.headsetModel,
    connectionMode: report.connectionMode,
    playPosture: report.playPosture,
    tags: [...report.tags],
    summary: report.summary,
    hasSpoiler: Boolean(report.hasSpoiler),
    createdAt: report.createdAt,
    updatedAt: report.updatedAt
  };
}

function handleListVrReports(store, searchParams, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;

  const mine = searchParams.get("mine") === "1";
  if (mine && viewerId === null) return fail("AUTH_REQUIRED");

  const rawGameId = searchParams.get("gameId");
  const filterGameId = rawGameId !== null && rawGameId !== "" ? Number(rawGameId) : null;
  const rawAuthorId = searchParams.get("authorId");
  const filterAuthorId = mine ? viewerId : (rawAuthorId !== null && rawAuthorId !== "" ? Number(rawAuthorId) : null);
  const rawHeadset = trimHalfWidthSpaces(searchParams.get("headset") || "") || "";
  const headsetNeedle = asciiLower(rawHeadset);
  const rawTag = trimHalfWidthSpaces(searchParams.get("tag") || "") || "";
  const tagNeedle = asciiLower(rawTag);
  const rawConn = searchParams.get("connectionMode") || "";
  const rawQ = trimHalfWidthSpaces(searchParams.get("q") || "") || "";
  const qNeedle = asciiLower(rawQ);

  const scopeReports = [];
  const headsetSet = new Set();
  const tagSet = new Set();
  const safetyPrefs = !mine && viewerId !== null && store.safetyPrefsByUser
    ? store.safetyPrefsByUser.get(viewerId)
    : null;
  const blockedUsers = safetyPrefs ? safetyPrefs.blockedUserIds : null;

  for (const r of store.vrReportsById.values()) {
    if (filterGameId !== null && r.gameId !== filterGameId) continue;
    if (filterAuthorId !== null && r.authorId !== filterAuthorId) continue;
    if (blockedUsers && blockedUsers.has(r.authorId)) continue;
    headsetSet.add(r.headsetModel);
    for (const t of r.tags) tagSet.add(t);
    scopeReports.push(r);
  }

  const matched = scopeReports.filter((r) => {
    if (headsetNeedle && !asciiLower(r.headsetModel).includes(headsetNeedle)) return false;
    if (tagNeedle && !r.tags.some((t) => asciiLower(t) === tagNeedle)) return false;
    if (rawConn && r.connectionMode !== rawConn) return false;
    if (qNeedle) {
      const hit = asciiLower(r.summary).includes(qNeedle)
        || asciiLower(r.headsetModel).includes(qNeedle)
        || r.tags.some((t) => asciiLower(t).includes(qNeedle));
      if (!hit) return false;
    }
    return true;
  });

  matched.sort((a, b) => b.id - a.id);
  return ok({
    reports: matched.map((r) => toPublicVrReport(store, r)),
    total: matched.length,
    facets: {
      headsets: Array.from(headsetSet).sort(),
      tags: Array.from(tagSet).sort()
    }
  });
}

function handleCreateVrReport(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!body || typeof body !== "object") return fail("INVALID_VR_REPORT");

  const games = (context && context.games) || [];
  const gameId = Number(body.gameId);
  if (!Number.isInteger(gameId) || !games.some((g) => g.id === gameId)) {
    return fail("INVALID_GAME");
  }

  let postId = null;
  if (body.postId !== undefined && body.postId !== null && body.postId !== "") {
    const pid = Number(body.postId);
    const post = Number.isInteger(pid) ? store.postsById.get(pid) : null;
    if (!post || post.gameId !== gameId) return fail("INVALID_POST");
    postId = pid;
  }

  const headsetModel = trimHalfWidthSpaces(body.headsetModel);
  if (headsetModel === null || headsetModel.length < 1 || headsetModel.length > 60) {
    return fail("INVALID_VR_REPORT");
  }
  const connectionMode = body.connectionMode !== undefined && body.connectionMode !== ""
    ? body.connectionMode
    : "standalone";
  if (typeof connectionMode !== "string" || !VR_REPORT_CONNECTION_MODES.has(connectionMode)) {
    return fail("INVALID_VR_REPORT");
  }
  const playPosture = body.playPosture !== undefined && body.playPosture !== ""
    ? body.playPosture
    : "standing";
  if (typeof playPosture !== "string" || !VR_REPORT_PLAY_POSTURES.has(playPosture)) {
    return fail("INVALID_VR_REPORT");
  }
  const tagsParsed = body.tags === undefined ? { ok: true, value: [] } : normalizeTagList(body.tags, 6, 20);
  if (!tagsParsed.ok) return fail("INVALID_VR_REPORT");

  const summary = trimHalfWidthSpaces(body.summary);
  if (summary === null || summary.length < 1 || summary.length > 1000) {
    return fail("INVALID_VR_REPORT");
  }

  // Prevent exact duplicate submission by the same user for the same game & headset
  const dupKeyHeadset = asciiLower(headsetModel);
  const dupKeySummary = asciiLower(summary);
  for (const existing of store.vrReportsById.values()) {
    if (
      existing.authorId === auth.user.id &&
      existing.gameId === gameId &&
      asciiLower(existing.headsetModel) === dupKeyHeadset &&
      asciiLower(existing.summary) === dupKeySummary
    ) {
      return fail("DUPLICATE_VR_REPORT");
    }
  }

  const now = Date.now();
  const id = store.nextIds.vrReport++;
  const report = {
    id,
    authorId: auth.user.id,
    gameId,
    postId,
    postDeleted: false,
    headsetModel,
    connectionMode,
    playPosture,
    tags: tagsParsed.value,
    summary,
    hasSpoiler: Boolean(body.hasSpoiler),
    createdAt: now,
    updatedAt: now
  };
  store.vrReportsById.set(id, report);
  recordFeedEvent(store, {
    type: "VR_REPORT_CREATED",
    category: "games",
    gameId,
    postId,
    commentId: null,
    reportId: id,
    actorId: auth.user.id,
    title: `${headsetModel} 体验报告`,
    summary: report.hasSpoiler ? "该体验报告包含剧透内容，点击查看或展开详情" : summary.slice(0, 80),
    hasSpoiler: report.hasSpoiler
  });
  bumpSync(store);
  return ok({ report: toPublicVrReport(store, report) });
}

function handlePatchVrReport(store, reportId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const report = store.vrReportsById.get(reportId);
  if (!report) return fail("NOT_FOUND");
  if (report.authorId !== auth.user.id) return fail("FORBIDDEN");
  if (!body || typeof body !== "object") return fail("INVALID_VR_REPORT");

  let nextHeadset = report.headsetModel;
  let nextConn = report.connectionMode;
  let nextPosture = report.playPosture;
  let nextTags = report.tags;
  let nextSummary = report.summary;
  let nextSpoiler = report.hasSpoiler;
  let nextPostId = report.postId;
  let nextPostDeleted = report.postDeleted;

  if (body.headsetModel !== undefined) {
    const v = trimHalfWidthSpaces(body.headsetModel);
    if (v === null || v.length < 1 || v.length > 60) return fail("INVALID_VR_REPORT");
    nextHeadset = v;
  }
  if (body.connectionMode !== undefined) {
    if (typeof body.connectionMode !== "string" || !VR_REPORT_CONNECTION_MODES.has(body.connectionMode)) {
      return fail("INVALID_VR_REPORT");
    }
    nextConn = body.connectionMode;
  }
  if (body.playPosture !== undefined) {
    if (typeof body.playPosture !== "string" || !VR_REPORT_PLAY_POSTURES.has(body.playPosture)) {
      return fail("INVALID_VR_REPORT");
    }
    nextPosture = body.playPosture;
  }
  if (body.tags !== undefined) {
    const parsed = normalizeTagList(body.tags, 6, 20);
    if (!parsed.ok) return fail("INVALID_VR_REPORT");
    nextTags = parsed.value;
  }
  if (body.summary !== undefined) {
    const v = trimHalfWidthSpaces(body.summary);
    if (v === null || v.length < 1 || v.length > 1000) return fail("INVALID_VR_REPORT");
    nextSummary = v;
  }
  if (body.hasSpoiler !== undefined) {
    nextSpoiler = Boolean(body.hasSpoiler);
  }
  if (body.postId !== undefined) {
    if (body.postId === null || body.postId === "") {
      nextPostId = null;
      nextPostDeleted = false;
    } else {
      const pid = Number(body.postId);
      const post = Number.isInteger(pid) ? store.postsById.get(pid) : null;
      if (!post || post.gameId !== report.gameId) return fail("INVALID_POST");
      nextPostId = pid;
      nextPostDeleted = false;
    }
  }

  report.headsetModel = nextHeadset;
  report.connectionMode = nextConn;
  report.playPosture = nextPosture;
  report.tags = nextTags;
  report.summary = nextSummary;
  report.hasSpoiler = nextSpoiler;
  report.postId = nextPostId;
  report.postDeleted = nextPostDeleted;
  report.updatedAt = Date.now();
  bumpSync(store);
  return ok({ report: toPublicVrReport(store, report) });
}

function handleDeleteVrReport(store, reportId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const report = store.vrReportsById.get(reportId);
  if (!report) return fail("NOT_FOUND");
  if (report.authorId !== auth.user.id) return fail("FORBIDDEN");
  store.vrReportsById.delete(reportId);
  if (store.feedEvents) {
    store.feedEvents = store.feedEvents.filter((ev) => ev.reportId !== reportId);
  }
  bumpSync(store);
  return ok({ reportId });
}

/* --- Module 2: Game Community Hub (Read-Only Dynamic Aggregation) --- */
function toPublicHubSquadSummary(store, post) {
  const squad = store.squadConfigsByPost.get(post.id);
  if (!squad) return null;
  const { remainingRoleNeeds, flexOpenSlots } = computeSquadSlots(squad);
  const override = store.squadScheduleOverridesByPost ? store.squadScheduleOverridesByPost.get(post.id) : null;
  return {
    capacity: squad.capacity,
    memberCount: squad.members.length,
    remainingSlots: Math.max(0, squad.capacity - squad.members.length),
    captainRole: squad.captainRole,
    neededRoles: squad.neededRoles.map((r) => ({ role: r.role, count: r.count })),
    remainingRoleNeeds,
    flexOpenSlots,
    startTime: squad.startTime,
    endTime: squad.endTime,
    day: squad.day,
    timezone: squad.timezone || "Asia/Shanghai",
    cancelled: Boolean(override && override.status === "cancelled"),
    waitlistCount: store.squadWaitlistByPost && store.squadWaitlistByPost.has(post.id)
      ? store.squadWaitlistByPost.get(post.id).length
      : 0
  };
}

function handleGetGameHub(store, gameId, context) {
  const auth = resolveAuth(store, context, false);
  if (auth.error) return fail(auth.error);
  const viewerId = auth.user ? auth.user.id : null;
  const games = (context && context.games) || [];
  const game = games.find((g) => g.id === gameId);
  if (!game) return fail("NOT_FOUND");

  const commentCounts = new Map();
  for (const c of store.commentsById.values()) {
    commentCounts.set(c.postId, (commentCounts.get(c.postId) || 0) + 1);
  }

  const safetyPrefs = viewerId !== null && store.safetyPrefsByUser ? store.safetyPrefsByUser.get(viewerId) : null;
  const blockedUsers = safetyPrefs ? safetyPrefs.blockedUserIds : null;
  const hiddenPosts = safetyPrefs ? safetyPrefs.hiddenPostIds : null;

  const isVisiblePost = (post) => {
    if (blockedUsers && blockedUsers.has(post.authorId)) return false;
    if (hiddenPosts && hiddenPosts.has(post.id)) return false;
    return true;
  };

  const discussions = [];
  const guides = [];
  const qa = [];
  const squads = [];
  const activities = [];
  let hiddenCount = 0;

  for (const post of store.postsById.values()) {
    if (post.gameId !== gameId) continue;
    if (!isVisiblePost(post)) {
      hiddenCount += 1;
      continue;
    }
    const cCount = commentCounts.get(post.id) || 0;
    const pub = toPublicPost(store, post, viewerId, cCount);
    if (post.boardId === 1) {
      discussions.push(pub);
    } else if (post.boardId === 2) {
      guides.push(pub);
    } else if (post.boardId === 3) {
      pub.qaSolved = store.acceptedAnswerByPost.has(post.id);
      qa.push(pub);
    } else if (post.boardId === SQUAD_BOARD_ID) {
      const sqSummary = toPublicHubSquadSummary(store, post);
      const squadPost = Object.assign({}, pub, {
        recruitStatus: normalizeRecruitStatus(post),
        squad: sqSummary
      });
      squads.push(squadPost);
      if (sqSummary && sqSummary.startTime && sqSummary.endTime) {
        activities.push({
          postId: post.id,
          gameId: post.gameId,
          title: post.title,
          authorId: post.authorId,
          recruitStatus: normalizeRecruitStatus(post),
          startTime: sqSummary.startTime,
          endTime: sqSummary.endTime,
          day: sqSummary.day,
          timezone: sqSummary.timezone,
          capacity: sqSummary.capacity,
          memberCount: sqSummary.memberCount,
          remainingSlots: sqSummary.remainingSlots,
          cancelled: sqSummary.cancelled
        });
      }
    }
  }

  discussions.sort((a, b) => b.id - a.id);
  guides.sort((a, b) => (b.commentCount - a.commentCount) || (b.id - a.id));
  qa.sort((a, b) => b.id - a.id);
  squads.sort((a, b) => b.id - a.id);
  activities.sort((a, b) => (a.startTime < b.startTime ? -1 : a.startTime > b.startTime ? 1 : b.postId - a.postId));

  const openSquads = squads.filter((s) => s.recruitStatus === "open" && !(s.squad && s.squad.cancelled));

  const reports = [];
  const headsetSet = new Set();
  const tagSet = new Set();
  for (const r of store.vrReportsById.values()) {
    if (r.gameId !== gameId) continue;
    if (blockedUsers && blockedUsers.has(r.authorId)) {
      hiddenCount += 1;
      continue;
    }
    headsetSet.add(r.headsetModel);
    for (const t of r.tags) tagSet.add(t);
    reports.push(toPublicVrReport(store, r));
  }
  reports.sort((a, b) => b.id - a.id);

  const subSet = viewerId !== null && store.gameSubsByUser ? store.gameSubsByUser.get(viewerId) : null;
  const subscribed = Boolean(subSet && subSet.has(gameId));

  return ok({
    game: Object.assign({}, game),
    counts: {
      totalPosts: discussions.length + guides.length + qa.length + squads.length,
      discussionCount: discussions.length,
      guideCount: guides.length,
      qaCount: qa.length,
      squadCount: squads.length,
      openSquadCount: openSquads.length,
      vrReportCount: reports.length,
      publicActivityCount: activities.filter((a) => !a.cancelled).length,
      filteredBySafetyCount: hiddenCount
    },
    overview: {
      activeSquads: openSquads.slice(0, 3),
      hotGuides: guides.slice(0, 3),
      recentQa: qa.slice(0, 3),
      recentReports: reports.slice(0, 3)
    },
    sections: {
      discussions: discussions.slice(0, 20),
      guides: guides.slice(0, 20),
      squads: squads.slice(0, 20),
      qa: qa.slice(0, 20),
      reports,
      reportFacets: {
        headsets: Array.from(headsetSet).sort(),
        tags: Array.from(tagSet).sort()
      },
      activities
    },
    viewer: {
      authenticated: viewerId !== null,
      subscribed,
      spoilerMode: safetyPrefs ? safetyPrefs.spoilerMode : "hide"
    }
  });
}

/* --- Module 3: Game Activity & Squad Schedule + Waitlist + ICS Export --- */
function formatShanghaiDate(ts) {
  const d = new Date(ts + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatIcsUtc(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

function escapeIcsText(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function getMondayDateStr(rawDateStr) {
  const valid = typeof rawDateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawDateStr);
  const baseTs = valid ? Date.parse(`${rawDateStr}T12:00:00+08:00`) : Date.now();
  const d = new Date((Number.isFinite(baseTs) ? baseTs : Date.now()) + 8 * 3600 * 1000);
  const dow = d.getUTCDay(); // 0=Sun..6=Sat
  const offset = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + offset);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildScheduleItemForUser(store, post, squad, viewerId, gamesById, nowTs) {
  const start = parseSquadDateTime(squad.startTime);
  const end = parseSquadDateTime(squad.endTime);
  if (!start || !end || end.ts <= start.ts) return null;

  const member = squad.members.find((m) => m.userId === viewerId) || null;
  let pendingApp = null;
  if (!member) {
    for (const app of store.squadAppsById.values()) {
      if (app.postId === post.id && app.applicantId === viewerId && app.status === "pending") {
        pendingApp = app;
        break;
      }
    }
  }
  const waitlistArr = store.squadWaitlistByPost.get(post.id) || [];
  let myWaitlist = null;
  if (!member && !pendingApp) {
    myWaitlist = waitlistArr.find((w) => w.userId === viewerId) || null;
  }
  if (!member && !pendingApp && !myWaitlist) return null;

  const override = store.squadScheduleOverridesByPost.get(post.id) || null;
  const isCancelled = Boolean(override && override.status === "cancelled");
  const isEnded = !isCancelled && end.ts <= nowTs;
  const relation = member ? "confirmed" : pendingApp ? "pending" : "waitlisted";
  const status = isCancelled ? "cancelled" : isEnded ? "ended" : relation;

  const startDay = formatShanghaiDate(start.ts);
  const endDay = formatShanghaiDate(end.ts - 1);
  const spansMidnight = endDay !== startDay;
  const coverDays = spansMidnight ? [startDay, endDay] : [startDay];
  const game = gamesById.get(post.gameId);

  const item = {
    postId: post.id,
    gameId: post.gameId,
    gameName: game ? game.name : `游戏 #${post.gameId}`,
    title: post.title,
    captainId: post.authorId,
    isCaptain: post.authorId === viewerId,
    relation,
    status,
    myRole: member ? member.role : pendingApp ? pendingApp.role : myWaitlist.role,
    waitlistEntryId: myWaitlist ? myWaitlist.id : null,
    startTime: start.canonical,
    endTime: end.canonical,
    startTs: start.ts,
    endTs: end.ts,
    day: startDay,
    endDay,
    spansMidnight,
    coverDays,
    timezone: squad.timezone || "Asia/Shanghai",
    capacity: squad.capacity,
    memberCount: squad.members.length,
    remainingSlots: Math.max(0, squad.capacity - squad.members.length),
    recruitStatus: normalizeRecruitStatus(post),
    cancelReason: isCancelled ? (override.cancelReason || "") : "",
    conflicts: []
  };

  if (post.authorId === viewerId) {
    item.waitlist = waitlistArr.map((w) => ({
      id: w.id,
      userId: w.userId,
      role: w.role,
      note: w.note,
      createdAt: w.createdAt
    }));
  }
  return item;
}

function computeScheduleForUser(store, viewerId, games, weekStartRaw) {
  const gamesById = new Map((games || []).map((g) => [g.id, g]));
  const nowTs = Date.now();
  const events = [];

  for (const [postId, squad] of store.squadConfigsByPost.entries()) {
    const post = store.postsById.get(postId);
    if (!post || post.boardId !== SQUAD_BOARD_ID) continue;
    const item = buildScheduleItemForUser(store, post, squad, viewerId, gamesById, nowTs);
    if (item) events.push(item);
  }

  // Exact [startTs, endTs) half-open overlap detection among active (non-cancelled, non-ended) events
  const active = events.filter((e) => e.status !== "cancelled" && e.status !== "ended");
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (a.startTs < b.endTs && b.startTs < a.endTs) {
        a.conflicts.push({
          postId: b.postId,
          title: b.title,
          status: b.status,
          startTime: b.startTime,
          endTime: b.endTime
        });
        b.conflicts.push({
          postId: a.postId,
          title: a.title,
          status: a.status,
          startTime: a.startTime,
          endTime: a.endTime
        });
      }
    }
  }

  events.sort((a, b) => (a.startTs - b.startTs) || (a.postId - b.postId));

  const mondayStr = getMondayDateStr(weekStartRaw);
  const mondayBase = Date.parse(`${mondayStr}T12:00:00+08:00`);
  const dayNames = ["一", "二", "三", "四", "五", "六", "日"];
  const weekDays = [];
  for (let i = 0; i < 7; i += 1) {
    const dStr = formatShanghaiDate(mondayBase + i * 86400 * 1000);
    const dayEvents = events.filter((e) => e.coverDays.includes(dStr));
    const activeCount = dayEvents.filter((e) => e.status !== "cancelled").length;
    const hasConflict = dayEvents.some((e) => e.conflicts.length > 0);
    weekDays.push({
      date: dStr,
      label: dayNames[i],
      dayNum: Number(dStr.slice(8, 10)),
      count: dayEvents.length,
      activeCount,
      hasConflict
    });
  }

  const conflictCount = events.filter((e) => e.conflicts.length > 0).length;
  return {
    timezone: "Asia/Shanghai",
    weekStart: mondayStr,
    weekDays,
    conflictCount,
    events
  };
}

function handleGetMySchedule(store, searchParams, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const weekStart = searchParams.get("weekStart") || "";
  const data = computeScheduleForUser(store, auth.user.id, context && context.games, weekStart);
  return ok(data);
}

function handleExportMyScheduleIcs(store, searchParams, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const includePending = searchParams.get("includePending") === "1";
  const data = computeScheduleForUser(store, auth.user.id, context && context.games, "");
  const exportable = data.events.filter((e) => {
    if (e.status === "cancelled") return false;
    if (e.relation === "confirmed") return true;
    return includePending && e.relation === "pending";
  });

  const stamp = formatIcsUtc(Date.now());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NetVios VR Game Center//Schedule//CN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH"
  ];
  for (const ev of exportable) {
    const statusLabel = ev.relation === "confirmed" ? "CONFIRMED" : "TENTATIVE";
    const summary = `[${ev.gameName}] ${ev.title}`;
    const desc = `角色：${ev.myRole}；状态：${ev.relation === "confirmed" ? "已确认" : "待审批"}；招募帖 #${ev.postId}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:netvios-squad-${ev.postId}-u${auth.user.id}@netvios.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${formatIcsUtc(ev.startTs)}`,
      `DTEND:${formatIcsUtc(ev.endTs)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      `STATUS:${statusLabel}`,
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR", "");
  return ok({
    filename: "netvios-schedule.ics",
    eventCount: exportable.length,
    ics: lines.join("\r\n")
  });
}

function handleUpdateScheduleTime(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");

  const override = store.squadScheduleOverridesByPost.get(postId);
  if (override && override.status === "cancelled") return fail("EVENT_CANCELLED");

  const start = parseSquadDateTime(body ? body.startTime : undefined);
  const end = parseSquadDateTime(body ? body.endTime : undefined);
  if (!start || !end || end.ts <= start.ts || (end.ts - start.ts) > 12 * 3600 * 1000) {
    return fail("INVALID_SCHEDULE_TIME");
  }

  let endMin = end.minutes;
  if (end.day !== start.day) {
    endMin = start.minutes + Math.round((end.ts - start.ts) / 60000);
  }
  squad.startTime = start.canonical;
  squad.endTime = end.canonical;
  squad.day = start.day;
  squad.dayType = start.dayType;
  squad.startMin = start.minutes;
  squad.endMin = endMin;

  store.squadScheduleOverridesByPost.set(postId, {
    status: "active",
    cancelReason: "",
    updatedAt: Date.now(),
    updatedBy: auth.user.id
  });
  recordFeedEvent(store, {
    type: "SCHEDULE_UPDATED",
    category: "activities",
    gameId: post.gameId,
    postId,
    commentId: null,
    reportId: null,
    actorId: auth.user.id,
    title: post.title,
    summary: `活动时间调整为 ${start.canonical.replace("T", " ")}–${end.canonical.slice(11, 16)}`
  });
  bumpSync(store);
  const gamesById = new Map(((context && context.games) || []).map((g) => [g.id, g]));
  const event = buildScheduleItemForUser(store, post, squad, auth.user.id, gamesById, Date.now());
  return ok({ event });
}

function handleCancelScheduleEvent(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");

  const existing = store.squadScheduleOverridesByPost.get(postId);
  if (existing && existing.status === "cancelled") return fail("ALREADY_CANCELLED");

  const reasonRaw = body && body.reason !== undefined ? trimHalfWidthSpaces(String(body.reason)) : "";
  if (reasonRaw === null || reasonRaw.length > 120) return fail("INVALID_CONTENT");

  store.squadScheduleOverridesByPost.set(postId, {
    status: "cancelled",
    cancelReason: reasonRaw,
    cancelledAt: Date.now(),
    cancelledBy: auth.user.id,
    updatedAt: Date.now(),
    updatedBy: auth.user.id
  });
  recordFeedEvent(store, {
    type: "SCHEDULE_CANCELLED",
    category: "activities",
    gameId: post.gameId,
    postId,
    commentId: null,
    reportId: null,
    actorId: auth.user.id,
    title: post.title,
    summary: reasonRaw ? `活动已取消：${reasonRaw}` : "队长已取消本次活动"
  });
  bumpSync(store);
  const gamesById = new Map(((context && context.games) || []).map((g) => [g.id, g]));
  const event = buildScheduleItemForUser(store, post, squad, auth.user.id, gamesById, Date.now());
  return ok({ event });
}

function handleJoinScheduleWaitlist(store, postId, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");

  const override = store.squadScheduleOverridesByPost.get(postId);
  if (override && override.status === "cancelled") return fail("EVENT_CANCELLED");
  if (normalizeRecruitStatus(post) === "closed") return fail("SQUAD_CLOSED");

  const uid = auth.user.id;
  if (post.authorId === uid) return fail("CANNOT_APPLY_OWN_SQUAD");
  if (squad.members.some((m) => m.userId === uid)) return fail("ALREADY_MEMBER");
  if (squad.members.length < squad.capacity) return fail("SQUAD_NOT_FULL");

  let list = store.squadWaitlistByPost.get(postId);
  if (list && list.some((w) => w.userId === uid)) return fail("ALREADY_WAITLISTED");

  const role = normalizeRoleLabel(body && typeof body.role === "string" ? body.role : "任意");
  const noteRaw = body && body.note !== undefined ? trimHalfWidthSpaces(String(body.note)) : "";
  if (noteRaw === null || noteRaw.length > 120) return fail("INVALID_CONTENT");

  if (!list) {
    list = [];
    store.squadWaitlistByPost.set(postId, list);
  }
  const entry = {
    id: store.nextIds.scheduleWaitlist++,
    postId,
    userId: uid,
    role,
    note: noteRaw,
    createdAt: Date.now()
  };
  list.push(entry);
  bumpSync(store);
  return ok({ entry: Object.assign({}, entry) });
}

function handleLeaveScheduleWaitlist(store, postId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  const list = store.squadWaitlistByPost.get(postId);
  if (!list) return fail("NOT_WAITLISTED");
  const idx = list.findIndex((w) => w.userId === auth.user.id);
  if (idx === -1) return fail("NOT_WAITLISTED");
  list.splice(idx, 1);
  if (list.length === 0) store.squadWaitlistByPost.delete(postId);
  bumpSync(store);
  return ok({ postId });
}

function handlePromoteScheduleWaitlist(store, postId, entryId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const post = store.postsById.get(postId);
  if (!post) return fail("NOT_FOUND");
  if (post.boardId !== SQUAD_BOARD_ID) return fail("INVALID_BOARD");
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return fail("SQUAD_NOT_STRUCTURED");
  if (post.authorId !== auth.user.id) return fail("FORBIDDEN");

  const override = store.squadScheduleOverridesByPost.get(postId);
  if (override && override.status === "cancelled") return fail("EVENT_CANCELLED");
  if (normalizeRecruitStatus(post) === "closed") return fail("SQUAD_CLOSED");
  if (squad.members.length >= squad.capacity) return fail("SQUAD_FULL");

  const list = store.squadWaitlistByPost.get(postId);
  const idx = list ? list.findIndex((w) => w.id === entryId) : -1;
  if (idx === -1) return fail("NOT_FOUND");
  const entry = list[idx];
  if (squad.members.some((m) => m.userId === entry.userId)) return fail("ALREADY_MEMBER");

  list.splice(idx, 1);
  if (list.length === 0) store.squadWaitlistByPost.delete(postId);

  squad.members.push({
    userId: entry.userId,
    role: entry.role,
    isCaptain: false,
    joinedAt: Date.now()
  });
  if (squad.members.length >= squad.capacity) {
    post.recruitStatus = "full";
  }
  bumpSync(store);
  return ok({
    promotedUserId: entry.userId,
    post: toPublicPost(store, post, auth.user.id),
    squad: toPublicSquad(store, post, auth.user.id, true)
  });
}

/* --- Module 4: Community Trust & Content Governance --- */
const SAFETY_TARGET_TYPES = new Set(["post", "comment", "vr_report"]);
const SAFETY_REASONS = new Set(["spam", "harassment", "spoiler", "misinformation", "off_topic", "other"]);
const SAFETY_SPOILER_MODES = new Set(["hide", "show"]);
const SAFETY_CLEAR_SCOPES = new Set(["vr_device", "safety_prefs", "safety_reports", "game_subscriptions", "feed_read"]);

function getOrCreateSafetyPrefs(store, userId) {
  let prefs = store.safetyPrefsByUser.get(userId);
  if (!prefs) {
    prefs = {
      blockedUserIds: new Set(),
      hiddenPostIds: new Set(),
      spoilerMode: "hide",
      updatedAt: null
    };
    store.safetyPrefsByUser.set(userId, prefs);
  }
  return prefs;
}

function toPublicSafetyPrefs(store, prefs) {
  const blockedUserIds = Array.from(prefs.blockedUserIds).filter((uid) => store.usersById.has(uid)).sort((a, b) => a - b);
  const hiddenPostIds = Array.from(prefs.hiddenPostIds).filter((pid) => store.postsById.has(pid)).sort((a, b) => a - b);
  return {
    blockedUserIds,
    hiddenPostIds,
    spoilerMode: prefs.spoilerMode,
    scopeNote: "屏蔽与剧透偏好仅作用于本轮新增的游戏社区中心、体验报告与个人动态视图，不改变原论坛、搜索、私聊与通知。",
    updatedAt: prefs.updatedAt
  };
}

function resolveSafetyTarget(store, targetType, targetId) {
  if (targetType === "post") {
    const p = store.postsById.get(targetId);
    if (!p) return null;
    return { authorId: p.authorId, preview: p.title, postId: p.id };
  }
  if (targetType === "comment") {
    const c = store.commentsById.get(targetId);
    if (!c) return null;
    return { authorId: c.authorId, preview: c.content.slice(0, 60), postId: c.postId };
  }
  if (targetType === "vr_report") {
    const r = store.vrReportsById.get(targetId);
    if (!r) return null;
    return { authorId: r.authorId, preview: `${r.headsetModel}: ${r.summary.slice(0, 50)}`, postId: r.postId };
  }
  return null;
}

function toPublicSafetyReport(store, report) {
  const target = resolveSafetyTarget(store, report.targetType, report.targetId);
  const targetAvailable = Boolean(target);
  return {
    id: report.id,
    reporterId: report.reporterId,
    targetType: report.targetType,
    targetId: report.targetId,
    targetPostId: target ? target.postId : report.targetPostId,
    targetPreview: target ? target.preview : report.targetPreview,
    targetAvailable,
    reason: report.reason,
    detail: report.detail,
    status: targetAvailable ? "submitted" : "target_removed",
    createdAt: report.createdAt
  };
}

function handleGetSafetyPrefs(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const prefs = getOrCreateSafetyPrefs(store, auth.user.id);
  return ok({ preferences: toPublicSafetyPrefs(store, prefs) });
}

function handlePatchSafetyPrefs(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!body || typeof body !== "object") return fail("INVALID_SAFETY_PREF");
  const prefs = getOrCreateSafetyPrefs(store, auth.user.id);
  if (body.spoilerMode !== undefined) {
    if (typeof body.spoilerMode !== "string" || !SAFETY_SPOILER_MODES.has(body.spoilerMode)) {
      return fail("INVALID_SAFETY_PREF");
    }
    prefs.spoilerMode = body.spoilerMode;
  }
  prefs.updatedAt = Date.now();
  bumpSync(store);
  return ok({ preferences: toPublicSafetyPrefs(store, prefs) });
}

function handleBlockUser(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const targetUserId = body ? Number(body.userId) : NaN;
  if (!Number.isInteger(targetUserId) || !store.usersById.has(targetUserId)) return fail("NOT_FOUND");
  if (targetUserId === auth.user.id) return fail("CANNOT_BLOCK_SELF");
  const prefs = getOrCreateSafetyPrefs(store, auth.user.id);
  if (prefs.blockedUserIds.has(targetUserId)) return fail("ALREADY_BLOCKED");
  prefs.blockedUserIds.add(targetUserId);
  prefs.updatedAt = Date.now();
  bumpSync(store);
  return ok({ preferences: toPublicSafetyPrefs(store, prefs) });
}

function handleUnblockUser(store, targetUserId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const prefs = getOrCreateSafetyPrefs(store, auth.user.id);
  if (!prefs.blockedUserIds.has(targetUserId)) return fail("NOT_BLOCKED");
  prefs.blockedUserIds.delete(targetUserId);
  prefs.updatedAt = Date.now();
  bumpSync(store);
  return ok({ preferences: toPublicSafetyPrefs(store, prefs) });
}

function handleHidePost(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const postId = body ? Number(body.postId) : NaN;
  if (!Number.isInteger(postId) || !store.postsById.has(postId)) return fail("NOT_FOUND");
  const prefs = getOrCreateSafetyPrefs(store, auth.user.id);
  if (prefs.hiddenPostIds.has(postId)) return fail("ALREADY_HIDDEN");
  prefs.hiddenPostIds.add(postId);
  prefs.updatedAt = Date.now();
  bumpSync(store);
  return ok({ preferences: toPublicSafetyPrefs(store, prefs) });
}

function handleUnhidePost(store, postId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const prefs = getOrCreateSafetyPrefs(store, auth.user.id);
  if (!prefs.hiddenPostIds.has(postId)) return fail("NOT_HIDDEN");
  prefs.hiddenPostIds.delete(postId);
  prefs.updatedAt = Date.now();
  bumpSync(store);
  return ok({ preferences: toPublicSafetyPrefs(store, prefs) });
}

function handleListMySafetyReports(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const items = [];
  for (const r of store.safetyReportsById.values()) {
    if (r.reporterId === auth.user.id) items.push(r);
  }
  items.sort((a, b) => b.id - a.id);
  return ok({ reports: items.map((r) => toPublicSafetyReport(store, r)) });
}

function handleCreateSafetyReport(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  if (!body || typeof body !== "object") return fail("INVALID_REPORT");

  const targetType = typeof body.targetType === "string" ? body.targetType : "";
  const targetId = Number(body.targetId);
  const reason = typeof body.reason === "string" ? body.reason : "";
  if (!SAFETY_TARGET_TYPES.has(targetType) || !Number.isInteger(targetId) || targetId < 1) {
    return fail("INVALID_REPORT");
  }
  if (!SAFETY_REASONS.has(reason)) {
    return fail("INVALID_REPORT");
  }
  const detailRaw = body.detail !== undefined ? trimHalfWidthSpaces(String(body.detail)) : "";
  if (detailRaw === null || detailRaw.length > 300) {
    return fail("INVALID_REPORT");
  }

  const target = resolveSafetyTarget(store, targetType, targetId);
  if (!target) return fail("NOT_FOUND");
  if (target.authorId === auth.user.id) return fail("CANNOT_REPORT_OWN");

  for (const existing of store.safetyReportsById.values()) {
    if (
      existing.reporterId === auth.user.id &&
      existing.targetType === targetType &&
      existing.targetId === targetId
    ) {
      return fail("DUPLICATE_REPORT");
    }
  }

  const id = store.nextIds.report++;
  const report = {
    id,
    reporterId: auth.user.id,
    targetType,
    targetId,
    targetPostId: target.postId,
    targetPreview: target.preview,
    reason,
    detail: detailRaw,
    createdAt: Date.now()
  };
  store.safetyReportsById.set(id, report);
  bumpSync(store);
  return ok({ report: toPublicSafetyReport(store, report) });
}

function handleClearRound2PrivateData(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const scopes = body && Array.isArray(body.scopes) ? body.scopes : [];
  const validScopes = Array.from(new Set(scopes.filter((s) => typeof s === "string" && SAFETY_CLEAR_SCOPES.has(s))));
  if (validScopes.length === 0) return fail("INVALID_SCOPE");

  const uid = auth.user.id;
  for (const sc of validScopes) {
    if (sc === "vr_device") {
      store.vrDevicesByUser.delete(uid);
    } else if (sc === "safety_prefs") {
      store.safetyPrefsByUser.delete(uid);
    } else if (sc === "safety_reports") {
      for (const [rid, rep] of store.safetyReportsById.entries()) {
        if (rep.reporterId === uid) store.safetyReportsById.delete(rid);
      }
    } else if (sc === "game_subscriptions" && store.gameSubsByUser) {
      store.gameSubsByUser.delete(uid);
    } else if (sc === "feed_read" && store.feedReadCursorByUser) {
      store.feedReadCursorByUser.delete(uid);
    }
  }
  bumpSync(store);
  return ok({ clearedScopes: validScopes });
}

/* --- Module 5: Game Subscriptions & Personal Feed --- */
function getOrCreateGameSubs(store, userId) {
  let set = store.gameSubsByUser.get(userId);
  if (!set) {
    set = new Set();
    store.gameSubsByUser.set(userId, set);
  }
  return set;
}

function getOrCreateFeedCursor(store, userId) {
  let cur = store.feedReadCursorByUser.get(userId);
  if (!cur) {
    cur = { lastReadEventId: 0, readEventIds: new Set(), updatedAt: null };
    store.feedReadCursorByUser.set(userId, cur);
  }
  return cur;
}

function isUserParticipantInSquad(store, postId, userId) {
  const squad = store.squadConfigsByPost.get(postId);
  if (!squad) return false;
  if (squad.members.some((m) => m.userId === userId)) return true;
  for (const app of store.squadAppsById.values()) {
    if (app.postId === postId && app.applicantId === userId && app.status === "pending") return true;
  }
  const wl = store.squadWaitlistByPost.get(postId);
  if (wl && wl.some((w) => w.userId === userId)) return true;
  return false;
}

function collectRelevantFeedEvents(store, viewerId) {
  const subs = store.gameSubsByUser.get(viewerId) || new Set();
  const safety = store.safetyPrefsByUser.get(viewerId) || null;
  const blockedUsers = safety ? safety.blockedUserIds : null;
  const hiddenPosts = safety ? safety.hiddenPostIds : null;

  const relevant = [];
  const seenKeys = new Set();

  for (let i = store.feedEvents.length - 1; i >= 0; i -= 1) {
    const ev = store.feedEvents[i];
    if (ev.actorId === viewerId) continue;
    if (blockedUsers && blockedUsers.has(ev.actorId)) continue;
    if (ev.postId !== null && hiddenPosts && hiddenPosts.has(ev.postId)) continue;
    if (ev.postId !== null && !store.postsById.has(ev.postId)) continue;
    if (ev.commentId !== null && !store.commentsById.has(ev.commentId)) continue;
    if (ev.reportId !== null && !store.vrReportsById.has(ev.reportId)) continue;

    const subHit = subs.has(ev.gameId);
    const followSet = ev.postId !== null ? store.followsByPost.get(ev.postId) : null;
    const followHit = Boolean(followSet && followSet.has(viewerId));
    const squadHit = ev.postId !== null && ev.category === "activities" && isUserParticipantInSquad(store, ev.postId, viewerId);

    let matchedReason = null;
    if (ev.category === "discussions") {
      if (followHit) matchedReason = "followed_post";
      else if (subHit && ev.type === "ANSWER_ACCEPTED") matchedReason = "subscribed_game";
    } else if (ev.category === "activities") {
      if (squadHit) matchedReason = "my_squad";
      else if (subHit) matchedReason = "subscribed_game";
      else if (followHit) matchedReason = "followed_post";
    } else {
      if (subHit) matchedReason = "subscribed_game";
    }
    if (!matchedReason) continue;

    const dedupeKey = `${ev.type}:${ev.postId || 0}:${ev.commentId || 0}:${ev.reportId || 0}:${ev.id}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    relevant.push({ ev, matchedReason });
  }
  return relevant;
}

function handleGetGameSubscriptions(store, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const subs = store.gameSubsByUser.get(auth.user.id) || new Set();
  const games = ((context && context.games) || []).filter((g) => subs.has(g.id));
  const gameIds = games.map((g) => g.id).sort((a, b) => a - b);
  return ok({ gameIds, games });
}

function handleSubscribeGame(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const games = (context && context.games) || [];
  const gameId = body ? Number(body.gameId) : NaN;
  if (!Number.isInteger(gameId) || !games.some((g) => g.id === gameId)) {
    return fail("INVALID_GAME");
  }
  const subs = getOrCreateGameSubs(store, auth.user.id);
  if (subs.has(gameId)) return fail("ALREADY_SUBSCRIBED");
  subs.add(gameId);
  bumpSync(store);
  const subGames = games.filter((g) => subs.has(g.id));
  return ok({ gameId, gameIds: subGames.map((g) => g.id).sort((a, b) => a - b), games: subGames });
}

function handleUnsubscribeGame(store, gameId, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const games = (context && context.games) || [];
  if (!games.some((g) => g.id === gameId)) return fail("INVALID_GAME");
  const subs = store.gameSubsByUser.get(auth.user.id);
  if (!subs || !subs.has(gameId)) return fail("NOT_SUBSCRIBED");
  subs.delete(gameId);
  bumpSync(store);
  const subGames = games.filter((g) => subs.has(g.id));
  return ok({ gameId, gameIds: subGames.map((g) => g.id).sort((a, b) => a - b), games: subGames });
}

function handleGetPersonalFeed(store, searchParams, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const uid = auth.user.id;
  const gamesById = new Map(((context && context.games) || []).map((g) => [g.id, g]));
  const category = searchParams.get("category") || "all";
  const rawAfter = searchParams.get("afterId");
  const afterId = rawAfter !== null && rawAfter !== "" ? Number.parseInt(rawAfter, 10) : 0;
  const limitRaw = Number.parseInt(searchParams.get("limit") || "30", 10);
  const limit = Math.min(50, Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 30));

  const cursor = getOrCreateFeedCursor(store, uid);
  const allRelevant = collectRelevantFeedEvents(store, uid);
  let unreadCount = 0;
  let latestEventId = 0;
  for (const { ev } of allRelevant) {
    if (ev.id > latestEventId) latestEventId = ev.id;
    const isRead = ev.id <= cursor.lastReadEventId || cursor.readEventIds.has(ev.id);
    if (!isRead) unreadCount += 1;
  }

  const filtered = allRelevant.filter(({ ev }) => {
    if (Number.isFinite(afterId) && afterId > 0 && ev.id <= afterId) return false;
    if (category !== "all" && ev.category !== category) return false;
    return true;
  });

  const hasMore = filtered.length > limit;
  const items = filtered.slice(0, limit).map(({ ev, matchedReason }) => {
    const game = gamesById.get(ev.gameId);
    const livePost = ev.postId !== null ? store.postsById.get(ev.postId) : null;
    return {
      id: ev.id,
      type: ev.type,
      category: ev.category,
      reason: matchedReason,
      gameId: ev.gameId,
      gameName: game ? game.name : `游戏 #${ev.gameId}`,
      postId: ev.postId,
      commentId: ev.commentId,
      reportId: ev.reportId,
      actorId: ev.actorId,
      title: livePost ? livePost.title : ev.title,
      summary: ev.summary,
      hasSpoiler: Boolean(ev.hasSpoiler),
      createdAt: ev.createdAt,
      isRead: ev.id <= cursor.lastReadEventId || cursor.readEventIds.has(ev.id)
    };
  });

  const subs = store.gameSubsByUser.get(uid) || new Set();
  const safety = store.safetyPrefsByUser ? store.safetyPrefsByUser.get(uid) : null;
  return ok({
    items,
    unreadCount,
    latestEventId,
    subscribedGameIds: Array.from(subs).sort((a, b) => a - b),
    spoilerMode: safety ? safety.spoilerMode : "hide",
    hasMore
  });
}

function handleMarkFeedRead(store, body, context) {
  const auth = resolveAuth(store, context, true);
  if (auth.error) return fail(auth.error);
  const uid = auth.user.id;
  const cursor = getOrCreateFeedCursor(store, uid);
  const allRelevant = collectRelevantFeedEvents(store, uid);

  if (body && body.all === true) {
    let maxId = cursor.lastReadEventId;
    for (const { ev } of allRelevant) {
      if (ev.id > maxId) maxId = ev.id;
    }
    cursor.lastReadEventId = maxId;
  }
  if (body && Number.isInteger(body.upToEventId) && body.upToEventId > cursor.lastReadEventId) {
    cursor.lastReadEventId = body.upToEventId;
  }
  if (body && Array.isArray(body.ids)) {
    const validIds = new Set(allRelevant.map((x) => x.ev.id));
    for (const id of body.ids) {
      if (Number.isInteger(id) && validIds.has(id)) {
        cursor.readEventIds.add(id);
      }
    }
  }
  cursor.updatedAt = Date.now();

  let unreadCount = 0;
  for (const { ev } of allRelevant) {
    if (!(ev.id <= cursor.lastReadEventId || cursor.readEventIds.has(ev.id))) {
      unreadCount += 1;
    }
  }
  return ok({ unreadCount, lastReadEventId: cursor.lastReadEventId });
}

function handle(store, method, rawPath, body, context) {
  const url = new URL(rawPath, "http://localhost");
  const pathname = url.pathname;
  let match;

  if (method === "POST" && pathname === "/api/auth/register") {
    return handleRegister(store, body);
  }
  if (method === "POST" && pathname === "/api/auth/login") {
    return handleLogin(store, body);
  }
  if (method === "POST" && pathname === "/api/auth/logout") {
    return handleLogout(store, context);
  }
  if (method === "GET" && pathname === "/api/me") {
    return handleGetMe(store, context);
  }
  if (method === "PATCH" && pathname === "/api/me") {
    return handlePatchMe(store, body, context);
  }
  if (method === "PATCH" && pathname === "/api/me/password") {
    return handlePatchPassword(store, body, context);
  }
  if (method === "GET" && pathname === "/api/me/following") {
    return handleListUserRelationPosts(store, store.followsByPost, context, url.searchParams.get("activity") === "1");
  }
  if (method === "GET" && pathname === "/api/me/bookmarks") {
    return handleListUserRelationPosts(store, store.bookmarksByPost, context);
  }
  if (method === "GET" && pathname === "/api/me/knowledge") {
    return handleGetKnowledgeBase(store, url.searchParams, context);
  }
  if (method === "POST" && pathname === "/api/me/bookmark-folders") {
    return handleCreateBookmarkFolder(store, body, context);
  }
  if ((match = /^\/api\/me\/bookmark-folders\/(\d+)$/.exec(pathname))) {
    const folderId = Number(match[1]);
    if (method === "PATCH") return handleRenameBookmarkFolder(store, folderId, body, context);
    if (method === "DELETE") return handleDeleteBookmarkFolder(store, folderId, context);
  }
  if (method === "PATCH" && (match = /^\/api\/me\/bookmarks\/(\d+)\/meta$/.exec(pathname))) {
    return handlePatchBookmarkMeta(store, Number(match[1]), body, context);
  }
  if (pathname === "/api/me/profile") {
    if (method === "GET") return handleGetMyProfile(store, context);
    if (method === "PATCH") return handlePatchMyProfile(store, body, context);
  }
  if (method === "GET" && pathname === "/api/squads/match") {
    return handleMatchSquads(store, url.searchParams, context);
  }
  if (method === "GET" && pathname === "/api/sync") {
    return handleSync(store, url.searchParams, context);
  }
  if (method === "GET" && pathname === "/api/recommendations") {
    return handleGetRecommendations(store, url.searchParams, context);
  }
  if (method === "POST" && pathname === "/api/recommendations/events") {
    return handleRecordRecEvent(store, body, context);
  }
  if (method === "POST" && pathname === "/api/recommendations/feedback") {
    return handleRecFeedback(store, body, context);
  }
  if (method === "GET" && pathname === "/api/search") {
    return handleEnhancedSearch(store, url.searchParams, context);
  }
  if (method === "GET" && (match = /^\/api\/users\/(\d+)$/.exec(pathname))) {
    return handleGetUser(store, Number(match[1]), context);
  }

  if (method === "GET" && pathname === "/api/posts") {
    return handleListPosts(store, url.searchParams, context);
  }
  if (method === "POST" && pathname === "/api/posts") {
    return handleCreatePost(store, body, context);
  }
  if ((match = /^\/api\/posts\/(\d+)$/.exec(pathname))) {
    const postId = Number(match[1]);
    if (method === "GET") return handleGetPost(store, postId, context);
    if (method === "PATCH") return handlePatchPost(store, postId, body, context);
    if (method === "DELETE") return handleDeletePost(store, postId, context);
  }
  if (method === "PATCH" && (match = /^\/api\/posts\/(\d+)\/recruit-status$/.exec(pathname))) {
    return handlePatchRecruitStatus(store, Number(match[1]), body, context);
  }
  if (method === "GET" && (match = /^\/api\/posts\/(\d+)\/squad$/.exec(pathname))) {
    return handleGetPostSquad(store, Number(match[1]), context);
  }
  if (method === "POST" && (match = /^\/api\/posts\/(\d+)\/squad\/apply$/.exec(pathname))) {
    return handleApplySquad(store, Number(match[1]), body, context);
  }
  if (method === "POST" && (match = /^\/api\/posts\/(\d+)\/squad\/applications\/(\d+)\/withdraw$/.exec(pathname))) {
    return handleWithdrawSquadApp(store, Number(match[1]), Number(match[2]), context);
  }
  if (method === "POST" && (match = /^\/api\/posts\/(\d+)\/squad\/applications\/(\d+)\/decide$/.exec(pathname))) {
    return handleDecideSquadApp(store, Number(match[1]), Number(match[2]), body, context);
  }
  if (method === "POST" && (match = /^\/api\/posts\/(\d+)\/squad\/leave$/.exec(pathname))) {
    return handleLeaveSquad(store, Number(match[1]), context);
  }
  if (method === "DELETE" && (match = /^\/api\/posts\/(\d+)\/squad\/members\/(\d+)$/.exec(pathname))) {
    return handleKickSquadMember(store, Number(match[1]), Number(match[2]), context);
  }
  if ((match = /^\/api\/posts\/(\d+)\/accepted-answer$/.exec(pathname))) {
    const postId = Number(match[1]);
    if (method === "POST") return handleAcceptAnswer(store, postId, body, context);
    if (method === "DELETE") return handleCancelAcceptedAnswer(store, postId, context);
  }
  if ((match = /^\/api\/posts\/(\d+)\/comments\/(\d+)\/like$/.exec(pathname))) {
    const postId = Number(match[1]);
    const commentId = Number(match[2]);
    if (method === "POST") return handleCommentLike(store, postId, commentId, true, context);
    if (method === "DELETE") return handleCommentLike(store, postId, commentId, false, context);
  }
  if (method === "POST" && (match = /^\/api\/posts\/(\d+)\/comments$/.exec(pathname))) {
    return handleCreateComment(store, Number(match[1]), body, context);
  }
  if (method === "DELETE" && (match = /^\/api\/posts\/(\d+)\/comments\/(\d+)$/.exec(pathname))) {
    return handleDeleteComment(store, Number(match[1]), Number(match[2]), context);
  }
  if ((match = /^\/api\/posts\/(\d+)\/follow$/.exec(pathname))) {
    const postId = Number(match[1]);
    if (method === "POST") {
      return handlePostRelation(store, postId, store.followsByPost, true, "ALREADY_FOLLOWING", "NOT_FOLLOWING", true, context);
    }
    if (method === "DELETE") {
      return handlePostRelation(store, postId, store.followsByPost, false, "ALREADY_FOLLOWING", "NOT_FOLLOWING", false, context);
    }
  }
  if ((match = /^\/api\/posts\/(\d+)\/bookmark$/.exec(pathname))) {
    const postId = Number(match[1]);
    if (method === "POST") {
      return handlePostRelation(store, postId, store.bookmarksByPost, true, "ALREADY_BOOKMARKED", "NOT_BOOKMARKED", false, context);
    }
    if (method === "DELETE") {
      return handlePostRelation(store, postId, store.bookmarksByPost, false, "ALREADY_BOOKMARKED", "NOT_BOOKMARKED", false, context);
    }
  }

  if (method === "GET" && pathname === "/api/chats") {
    return handleListChats(store, context);
  }
  if ((match = /^\/api\/chats\/(\d+)\/messages$/.exec(pathname))) {
    const peerId = Number(match[1]);
    if (method === "GET") return handleGetChatMessages(store, peerId, context);
    if (method === "POST") return handleSendChatMessage(store, peerId, body, context);
  }
  if (method === "POST" && (match = /^\/api\/chats\/(\d+)\/read$/.exec(pathname))) {
    return handleReadChat(store, Number(match[1]), context);
  }

  if (method === "GET" && pathname === "/api/notifications") {
    return handleListNotifications(store, context);
  }
  if (method === "POST" && pathname === "/api/notifications/read") {
    return handleReadNotifications(store, body, context);
  }

  /* Round 2 Incremental Routes */
  if (pathname === "/api/me/vr-device") {
    if (method === "GET") return handleGetMyVrDevice(store, context);
    if (method === "PATCH") return handlePatchMyVrDevice(store, body, context);
    if (method === "DELETE") return handleDeleteMyVrDevice(store, context);
  }
  if (method === "GET" && (match = /^\/api\/users\/(\d+)\/vr-device$/.exec(pathname))) {
    return handleGetUserVrDevice(store, Number(match[1]), context);
  }
  if (pathname === "/api/vr-reports") {
    if (method === "GET") return handleListVrReports(store, url.searchParams, context);
    if (method === "POST") return handleCreateVrReport(store, body, context);
  }
  if ((match = /^\/api\/vr-reports\/(\d+)$/.exec(pathname))) {
    const reportId = Number(match[1]);
    if (method === "PATCH") return handlePatchVrReport(store, reportId, body, context);
    if (method === "DELETE") return handleDeleteVrReport(store, reportId, context);
  }
  if (method === "GET" && (match = /^\/api\/games\/(\d+)\/hub$/.exec(pathname))) {
    return handleGetGameHub(store, Number(match[1]), context);
  }
  if (method === "GET" && pathname === "/api/me/schedule") {
    return handleGetMySchedule(store, url.searchParams, context);
  }
  if (method === "GET" && pathname === "/api/me/schedule/ics") {
    return handleExportMyScheduleIcs(store, url.searchParams, context);
  }
  if (method === "PATCH" && (match = /^\/api\/schedule\/events\/(\d+)\/time$/.exec(pathname))) {
    return handleUpdateScheduleTime(store, Number(match[1]), body, context);
  }
  if (method === "POST" && (match = /^\/api\/schedule\/events\/(\d+)\/cancel$/.exec(pathname))) {
    return handleCancelScheduleEvent(store, Number(match[1]), body, context);
  }
  if ((match = /^\/api\/schedule\/events\/(\d+)\/waitlist$/.exec(pathname))) {
    const postId = Number(match[1]);
    if (method === "POST") return handleJoinScheduleWaitlist(store, postId, body, context);
    if (method === "DELETE") return handleLeaveScheduleWaitlist(store, postId, context);
  }
  if (method === "POST" && (match = /^\/api\/schedule\/events\/(\d+)\/waitlist\/(\d+)\/promote$/.exec(pathname))) {
    return handlePromoteScheduleWaitlist(store, Number(match[1]), Number(match[2]), context);
  }
  if (pathname === "/api/me/safety/preferences") {
    if (method === "GET") return handleGetSafetyPrefs(store, context);
    if (method === "PATCH") return handlePatchSafetyPrefs(store, body, context);
  }
  if (method === "POST" && pathname === "/api/me/safety/blocks") {
    return handleBlockUser(store, body, context);
  }
  if (method === "DELETE" && (match = /^\/api\/me\/safety\/blocks\/(\d+)$/.exec(pathname))) {
    return handleUnblockUser(store, Number(match[1]), context);
  }
  if (method === "POST" && pathname === "/api/me/safety/hidden-posts") {
    return handleHidePost(store, body, context);
  }
  if (method === "DELETE" && (match = /^\/api\/me\/safety\/hidden-posts\/(\d+)$/.exec(pathname))) {
    return handleUnhidePost(store, Number(match[1]), context);
  }
  if (pathname === "/api/me/safety/reports") {
    if (method === "GET") return handleListMySafetyReports(store, context);
    if (method === "POST") return handleCreateSafetyReport(store, body, context);
  }
  if (method === "POST" && pathname === "/api/me/safety/clear-private-data") {
    return handleClearRound2PrivateData(store, body, context);
  }
  if (pathname === "/api/me/game-subscriptions") {
    if (method === "GET") return handleGetGameSubscriptions(store, context);
    if (method === "POST") return handleSubscribeGame(store, body, context);
  }
  if (method === "DELETE" && (match = /^\/api\/me\/game-subscriptions\/(\d+)$/.exec(pathname))) {
    return handleUnsubscribeGame(store, Number(match[1]), context);
  }
  if (method === "GET" && pathname === "/api/me/feed") {
    return handleGetPersonalFeed(store, url.searchParams, context);
  }
  if (method === "POST" && pathname === "/api/me/feed/read") {
    return handleMarkFeedRead(store, body, context);
  }

  return fail("NOT_FOUND");
}

module.exports = { createStore, handle };
