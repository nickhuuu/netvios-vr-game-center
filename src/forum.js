"use strict";

const crypto = require("node:crypto");

const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const SCRYPT_OPTIONS = { N: 1024, r: 8, p: 1 };
const SQUAD_BOARD_ID = 4;
const RECRUIT_STATUSES = new Set(["open", "full", "closed"]);

function createStore() {
  return {
    nextIds: {
      user: 1,
      post: 1,
      comment: 1,
      message: 1,
      notification: 1
    },
    usersById: new Map(),
    userIdByUsername: new Map(),
    tokens: new Map(),
    postsById: new Map(),
    commentsById: new Map(),
    followsByPost: new Map(),
    bookmarksByPost: new Map(),
    messages: [],
    notifications: []
  };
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
  }
  return publicPost;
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

  return ok({
    post: toPublicPost(store, post, viewerId, comments.length),
    comments: comments.map(toPublicComment)
  });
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
  post.recruitStatus = status;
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

  post.title = title;
  post.content = content;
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
    }
  }
  store.followsByPost.delete(postId);
  store.bookmarksByPost.delete(postId);
  store.notifications = store.notifications.filter((n) => n.postId !== postId);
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
  }
  store.notifications = store.notifications.filter(
    (n) => n.commentId === null || !removedIds.has(n.commentId)
  );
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
  }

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
    for (const n of store.notifications) {
      if (n.userId === myId && idSet.has(n.id)) {
        n.isRead = true;
      }
    }
  }
  return ok({ unreadCount: countUnreadNotifications(store, myId) });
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

  return fail("NOT_FOUND");
}

module.exports = { createStore, handle };
