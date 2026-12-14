/* NetVios VR Game Center - Static Browser Runtime for GitHub Pages */
(function () {
  "use strict";

  const STORAGE_STATE_KEY = "netvios_gh_pages_state_v2";
  const STORAGE_TOKEN_KEY = "game_forum_session_token";
  const STORAGE_BOOTED_KEY = "netvios_gh_pages_booted_v2";
  const DEMO_DEFAULT_PASSWORD = "demo123456";

  // --- Lightweight synchronous browser shim for node:crypto & Buffer used by src/forum.js ---
  function bytesToHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 1) {
      out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
  }

  function hexToBytes(hex) {
    const clean = String(hex || "");
    const len = Math.floor(clean.length / 2);
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
    }
    return out;
  }

  function makeBuffer(uint8) {
    uint8.toString = function (enc) {
      if (enc === "hex") return bytesToHex(uint8);
      return new TextDecoder().decode(uint8);
    };
    return uint8;
  }

  const BufferShim = {
    from(input, enc) {
      if (enc === "hex") return makeBuffer(hexToBytes(input));
      return makeBuffer(new TextEncoder().encode(String(input || "")));
    }
  };

  function deriveSync32(password, salt) {
    const raw = new TextEncoder().encode(String(salt) + "::" + String(password) + "::netvios-demo");
    const state = new Uint32Array(8);
    state[0] = 0x6a09e667; state[1] = 0xbb67ae85; state[2] = 0x3c6ef372; state[3] = 0xa54ff53a;
    state[4] = 0x510e527f; state[5] = 0x9b05688c; state[6] = 0x1f83d9ab; state[7] = 0x5be0cd19;
    for (let round = 0; round < 64; round += 1) {
      for (let i = 0; i < raw.length; i += 1) {
        const idx = (i + round) & 7;
        const prev = state[(idx + 7) & 7];
        state[idx] = Math.imul(state[idx] ^ (raw[i] + round * 31 + i), 0x45d9f3b) ^ ((prev >>> 13) | (prev << 19));
      }
    }
    const out = new Uint8Array(32);
    const view = new DataView(out.buffer);
    for (let i = 0; i < 8; i += 1) view.setUint32(i * 4, state[i] >>> 0, false);
    return makeBuffer(out);
  }

  const cryptoShim = {
    randomBytes(size) {
      const buf = new Uint8Array(size);
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(buf);
      } else {
        for (let i = 0; i < size; i += 1) buf[i] = Math.floor(Math.random() * 256);
      }
      return makeBuffer(buf);
    },
    scryptSync(password, salt) {
      return deriveSync32(password, salt);
    },
    timingSafeEqual(a, b) {
      if (!a || !b || a.length !== b.length) return false;
      let diff = 0;
      for (let i = 0; i < a.length; i += 1) diff |= (a[i] ^ b[i]);
      return diff === 0;
    }
  };

  function loadGamesModule() {
    const module = { exports: {} };
    const fn = new Function("module", "exports", "\"use strict\";\n\nfunction searchGames(games, query) {\n  const needle = String(query || \"\").trim().toLocaleLowerCase();\n  if (!needle) return games;\n  return games.filter((game) => [game.name, game.genre, ...game.tags]\n    .some((value) => value.toLocaleLowerCase().includes(needle)));\n}\n\nmodule.exports = { searchGames };\n");
    fn(module, module.exports);
    return module.exports;
  }

  function loadForumModule() {
    const module = { exports: {} };
    const req = function (name) {
      if (name === "node:crypto" || name === "crypto") return cryptoShim;
      throw new Error("Unsupported module in browser runtime: " + name);
    };
    const fn = new Function("require", "module", "exports", "Buffer", "\"use strict\";\n\nconst crypto = require(\"node:crypto\");\n\nconst USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;\nconst SCRYPT_OPTIONS = { N: 1024, r: 8, p: 1 };\nconst SQUAD_BOARD_ID = 4;\nconst RECRUIT_STATUSES = new Set([\"open\", \"full\", \"closed\"]);\n\nfunction createStore() {\n  return {\n    nextIds: {\n      user: 1,\n      post: 1,\n      comment: 1,\n      message: 1,\n      notification: 1\n    },\n    usersById: new Map(),\n    userIdByUsername: new Map(),\n    tokens: new Map(),\n    postsById: new Map(),\n    commentsById: new Map(),\n    followsByPost: new Map(),\n    bookmarksByPost: new Map(),\n    messages: [],\n    notifications: []\n  };\n}\n\nfunction ok(payload) {\n  return Object.assign({ ok: true }, payload);\n}\n\nfunction fail(error) {\n  return { ok: false, error };\n}\n\nfunction trimHalfWidthSpaces(value) {\n  if (typeof value !== \"string\") return null;\n  return value.replace(/^ +| +$/g, \"\");\n}\n\nfunction asciiLower(value) {\n  return value.replace(/[A-Z]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 32));\n}\n\nfunction isValidPassword(value) {\n  return typeof value === \"string\" && value.length >= 8 && value.length <= 64;\n}\n\nfunction hashPassword(password, salt) {\n  const usedSalt = salt || crypto.randomBytes(16).toString(\"hex\");\n  const derived = crypto.scryptSync(password, usedSalt, 32, SCRYPT_OPTIONS);\n  return { salt: usedSalt, hash: derived.toString(\"hex\") };\n}\n\nfunction verifyPassword(password, salt, expectedHashHex) {\n  if (typeof password !== \"string\") return false;\n  const derived = crypto.scryptSync(password, salt, 32, SCRYPT_OPTIONS);\n  const expected = Buffer.from(expectedHashHex, \"hex\");\n  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);\n}\n\nfunction issueToken(store, userId) {\n  const token = crypto.randomBytes(24).toString(\"hex\");\n  store.tokens.set(token, userId);\n  return token;\n}\n\nfunction revokeAllUserTokens(store, userId) {\n  for (const [token, uid] of store.tokens.entries()) {\n    if (uid === userId) {\n      store.tokens.delete(token);\n    }\n  }\n}\n\nfunction resolveAuth(store, context, required) {\n  const token = context ? context.token : null;\n  if (token === null || token === undefined) {\n    return required ? { error: \"AUTH_REQUIRED\" } : { user: null };\n  }\n  if (typeof token !== \"string\" || token.length === 0) {\n    return { error: \"INVALID_TOKEN\" };\n  }\n  const userId = store.tokens.get(token);\n  if (!userId || !store.usersById.has(userId)) {\n    return { error: \"INVALID_TOKEN\" };\n  }\n  return { user: store.usersById.get(userId), token };\n}\n\nfunction toPublicUser(user) {\n  return {\n    id: user.id,\n    username: user.username,\n    nickname: user.nickname\n  };\n}\n\nfunction countPostComments(store, postId) {\n  let count = 0;\n  for (const comment of store.commentsById.values()) {\n    if (comment.postId === postId) count += 1;\n  }\n  return count;\n}\n\nfunction normalizeRecruitStatus(post) {\n  if (!post || post.boardId !== SQUAD_BOARD_ID) return null;\n  return RECRUIT_STATUSES.has(post.recruitStatus) ? post.recruitStatus : \"open\";\n}\n\nfunction toPublicPost(store, post, viewerId, precomputedCount) {\n  const followingSet = store.followsByPost.get(post.id);\n  const bookmarkSet = store.bookmarksByPost.get(post.id);\n  const publicPost = {\n    id: post.id,\n    boardId: post.boardId,\n    gameId: post.gameId,\n    authorId: post.authorId,\n    title: post.title,\n    content: post.content,\n    commentCount: precomputedCount !== undefined ? precomputedCount : countPostComments(store, post.id),\n    following: viewerId !== null && viewerId !== undefined ? Boolean(followingSet && followingSet.has(viewerId)) : false,\n    bookmarked: viewerId !== null && viewerId !== undefined ? Boolean(bookmarkSet && bookmarkSet.has(viewerId)) : false\n  };\n  const recruitStatus = normalizeRecruitStatus(post);\n  if (recruitStatus !== null) {\n    publicPost.recruitStatus = recruitStatus;\n  }\n  return publicPost;\n}\n\nfunction toPublicComment(comment) {\n  return {\n    id: comment.id,\n    postId: comment.postId,\n    parentId: comment.parentId,\n    authorId: comment.authorId,\n    content: comment.content\n  };\n}\n\nfunction toPublicMessage(message) {\n  return {\n    id: message.id,\n    fromId: message.fromId,\n    toId: message.toId,\n    content: message.content,\n    isRead: message.isRead\n  };\n}\n\nfunction toPublicNotification(notification) {\n  return {\n    id: notification.id,\n    type: notification.type,\n    actorId: notification.actorId,\n    postId: notification.postId,\n    commentId: notification.commentId,\n    messageId: notification.messageId,\n    isRead: notification.isRead\n  };\n}\n\nfunction pushNotification(store, userId, type, actorId, targets) {\n  const id = store.nextIds.notification++;\n  const notification = {\n    id,\n    userId,\n    type,\n    actorId,\n    postId: targets.postId !== undefined ? targets.postId : null,\n    commentId: targets.commentId !== undefined ? targets.commentId : null,\n    messageId: targets.messageId !== undefined ? targets.messageId : null,\n    isRead: false\n  };\n  store.notifications.push(notification);\n  return notification;\n}\n\nfunction countUnreadNotifications(store, userId) {\n  let count = 0;\n  for (const n of store.notifications) {\n    if (n.userId === userId && !n.isRead) count += 1;\n  }\n  return count;\n}\n\nfunction collectCommentSubtreeIds(store, postId, rootCommentId) {\n  const childrenByParent = new Map();\n  for (const c of store.commentsById.values()) {\n    if (c.postId !== postId || c.parentId === null) continue;\n    let list = childrenByParent.get(c.parentId);\n    if (!list) {\n      list = [];\n      childrenByParent.set(c.parentId, list);\n    }\n    list.push(c.id);\n  }\n  const visited = new Set();\n  const stack = [rootCommentId];\n  while (stack.length > 0) {\n    const current = stack.pop();\n    if (visited.has(current)) continue;\n    visited.add(current);\n    const children = childrenByParent.get(current);\n    if (children) {\n      for (const childId of children) {\n        stack.push(childId);\n      }\n    }\n  }\n  return visited;\n}\n\nfunction handleRegister(store, body) {\n  const rawUsername = body ? body.username : undefined;\n  const rawPassword = body ? body.password : undefined;\n  const rawNickname = body ? body.nickname : undefined;\n\n  if (typeof rawUsername !== \"string\" || !USERNAME_RE.test(rawUsername)) {\n    return fail(\"INVALID_USERNAME\");\n  }\n  const normalizedUsername = asciiLower(rawUsername);\n  if (store.userIdByUsername.has(normalizedUsername)) {\n    return fail(\"USERNAME_TAKEN\");\n  }\n  if (!isValidPassword(rawPassword)) {\n    return fail(\"INVALID_PASSWORD\");\n  }\n  const nickname = trimHalfWidthSpaces(rawNickname);\n  if (nickname === null || nickname.length < 1 || nickname.length > 30) {\n    return fail(\"INVALID_NICKNAME\");\n  }\n\n  const id = store.nextIds.user++;\n  const { salt, hash } = hashPassword(rawPassword);\n  const user = {\n    id,\n    username: normalizedUsername,\n    nickname,\n    passwordSalt: salt,\n    passwordHash: hash\n  };\n  store.usersById.set(id, user);\n  store.userIdByUsername.set(normalizedUsername, id);\n  const token = issueToken(store, id);\n  return ok({ user: toPublicUser(user), token });\n}\n\nfunction handleLogin(store, body) {\n  const rawUsername = body ? body.username : undefined;\n  const rawPassword = body ? body.password : undefined;\n  if (typeof rawUsername !== \"string\" || typeof rawPassword !== \"string\") {\n    return fail(\"INVALID_CREDENTIALS\");\n  }\n  const userId = store.userIdByUsername.get(asciiLower(rawUsername));\n  if (!userId) {\n    return fail(\"INVALID_CREDENTIALS\");\n  }\n  const user = store.usersById.get(userId);\n  if (!user || !verifyPassword(rawPassword, user.passwordSalt, user.passwordHash)) {\n    return fail(\"INVALID_CREDENTIALS\");\n  }\n  const token = issueToken(store, user.id);\n  return ok({ user: toPublicUser(user), token });\n}\n\nfunction handleLogout(store, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  store.tokens.delete(auth.token);\n  return ok();\n}\n\nfunction handleGetMe(store, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  return ok({ user: toPublicUser(auth.user) });\n}\n\nfunction handlePatchMe(store, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const nickname = trimHalfWidthSpaces(body ? body.nickname : undefined);\n  if (nickname === null || nickname.length < 1 || nickname.length > 30) {\n    return fail(\"INVALID_NICKNAME\");\n  }\n  auth.user.nickname = nickname;\n  return ok({ user: toPublicUser(auth.user) });\n}\n\nfunction handlePatchPassword(store, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const oldPassword = body ? body.oldPassword : undefined;\n  const newPassword = body ? body.newPassword : undefined;\n  if (!verifyPassword(oldPassword, auth.user.passwordSalt, auth.user.passwordHash)) {\n    return fail(\"OLD_PASSWORD_MISMATCH\");\n  }\n  if (!isValidPassword(newPassword)) {\n    return fail(\"INVALID_PASSWORD\");\n  }\n  const { salt, hash } = hashPassword(newPassword);\n  auth.user.passwordSalt = salt;\n  auth.user.passwordHash = hash;\n  revokeAllUserTokens(store, auth.user.id);\n  return ok();\n}\n\nfunction handleGetUser(store, userId, context) {\n  const auth = resolveAuth(store, context, false);\n  if (auth.error) return fail(auth.error);\n  const user = store.usersById.get(userId);\n  if (!user) return fail(\"NOT_FOUND\");\n  return ok({ user: toPublicUser(user) });\n}\n\nfunction handleListPosts(store, searchParams, context) {\n  const auth = resolveAuth(store, context, false);\n  if (auth.error) return fail(auth.error);\n  const viewerId = auth.user ? auth.user.id : null;\n\n  const rawQ = searchParams.get(\"q\");\n  const trimmedQ = rawQ !== null ? trimHalfWidthSpaces(rawQ) : \"\";\n  const needle = trimmedQ ? asciiLower(trimmedQ) : \"\";\n\n  const rawBoardId = searchParams.get(\"boardId\");\n  const filterBoardId = rawBoardId !== null && rawBoardId !== \"\" ? Number(rawBoardId) : null;\n\n  const rawGameId = searchParams.get(\"gameId\");\n  const filterGameId = rawGameId !== null && rawGameId !== \"\" ? Number(rawGameId) : null;\n\n  const rawRecruitStatus = searchParams.get(\"recruitStatus\");\n  const filterRecruitStatus = rawRecruitStatus && RECRUIT_STATUSES.has(rawRecruitStatus) ? rawRecruitStatus : null;\n\n  const sort = searchParams.get(\"sort\") === \"hot\" ? \"hot\" : \"latest\";\n  const pageRaw = Number.parseInt(searchParams.get(\"page\") || \"1\", 10);\n  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;\n  const pageSizeRaw = Number.parseInt(searchParams.get(\"pageSize\") || \"10\", 10);\n  const pageSize = Math.min(50, Number.isFinite(pageSizeRaw) && pageSizeRaw >= 1 ? pageSizeRaw : 10);\n\n  const commentCounts = new Map();\n  for (const c of store.commentsById.values()) {\n    commentCounts.set(c.postId, (commentCounts.get(c.postId) || 0) + 1);\n  }\n\n  const matched = [];\n  for (const post of store.postsById.values()) {\n    if (filterBoardId !== null && post.boardId !== filterBoardId) continue;\n    if (filterGameId !== null && post.gameId !== filterGameId) continue;\n    if (filterRecruitStatus !== null && normalizeRecruitStatus(post) !== filterRecruitStatus) continue;\n    if (needle) {\n      const titleHit = asciiLower(post.title).includes(needle);\n      const contentHit = asciiLower(post.content).includes(needle);\n      if (!titleHit && !contentHit) continue;\n    }\n    matched.push({ post, commentCount: commentCounts.get(post.id) || 0 });\n  }\n\n  if (sort === \"hot\") {\n    matched.sort((a, b) => (b.commentCount - a.commentCount) || (b.post.id - a.post.id));\n  } else {\n    matched.sort((a, b) => b.post.id - a.post.id);\n  }\n\n  const total = matched.length;\n  const start = (page - 1) * pageSize;\n  const slice = matched.slice(start, start + pageSize);\n  const posts = slice.map((item) => toPublicPost(store, item.post, viewerId, item.commentCount));\n  return ok({ posts, total });\n}\n\nfunction handleGetPost(store, postId, context) {\n  const auth = resolveAuth(store, context, false);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n  const viewerId = auth.user ? auth.user.id : null;\n\n  const comments = [];\n  for (const c of store.commentsById.values()) {\n    if (c.postId === postId) comments.push(c);\n  }\n  comments.sort((a, b) => a.id - b.id);\n\n  return ok({\n    post: toPublicPost(store, post, viewerId, comments.length),\n    comments: comments.map(toPublicComment)\n  });\n}\n\nfunction handleCreatePost(store, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n\n  const boardId = body ? body.boardId : undefined;\n  const gameId = body ? body.gameId : undefined;\n  const boards = (context && context.boards) || [];\n  const games = (context && context.games) || [];\n\n  if (!boards.some((b) => b.id === boardId)) {\n    return fail(\"INVALID_BOARD\");\n  }\n  if (!games.some((g) => g.id === gameId)) {\n    return fail(\"INVALID_GAME\");\n  }\n\n  const title = trimHalfWidthSpaces(body ? body.title : undefined);\n  if (title === null || title.length < 1 || title.length > 80) {\n    return fail(\"INVALID_TITLE\");\n  }\n  const content = trimHalfWidthSpaces(body ? body.content : undefined);\n  if (content === null || content.length < 1 || content.length > 3000) {\n    return fail(\"INVALID_CONTENT\");\n  }\n\n  const id = store.nextIds.post++;\n  const post = {\n    id,\n    boardId,\n    gameId,\n    authorId: auth.user.id,\n    title,\n    content\n  };\n  if (boardId === SQUAD_BOARD_ID) {\n    post.recruitStatus = \"open\";\n  }\n  store.postsById.set(id, post);\n  return ok({ post: toPublicPost(store, post, auth.user.id, 0) });\n}\n\nfunction handlePatchRecruitStatus(store, postId, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n  if (post.authorId !== auth.user.id) return fail(\"FORBIDDEN\");\n  if (post.boardId !== SQUAD_BOARD_ID) return fail(\"INVALID_BOARD\");\n\n  const status = body && typeof body.status === \"string\" ? body.status : \"\";\n  if (!RECRUIT_STATUSES.has(status)) {\n    return fail(\"INVALID_STATUS\");\n  }\n  post.recruitStatus = status;\n  return ok({ post: toPublicPost(store, post, auth.user.id) });\n}\n\nfunction handlePatchPost(store, postId, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n  if (post.authorId !== auth.user.id) return fail(\"FORBIDDEN\");\n\n  const title = trimHalfWidthSpaces(body ? body.title : undefined);\n  if (title === null || title.length < 1 || title.length > 80) {\n    return fail(\"INVALID_TITLE\");\n  }\n  const content = trimHalfWidthSpaces(body ? body.content : undefined);\n  if (content === null || content.length < 1 || content.length > 3000) {\n    return fail(\"INVALID_CONTENT\");\n  }\n\n  post.title = title;\n  post.content = content;\n  return ok({ post: toPublicPost(store, post, auth.user.id) });\n}\n\nfunction handleDeletePost(store, postId, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n  if (post.authorId !== auth.user.id) return fail(\"FORBIDDEN\");\n\n  store.postsById.delete(postId);\n  for (const [cid, c] of store.commentsById.entries()) {\n    if (c.postId === postId) {\n      store.commentsById.delete(cid);\n    }\n  }\n  store.followsByPost.delete(postId);\n  store.bookmarksByPost.delete(postId);\n  store.notifications = store.notifications.filter((n) => n.postId !== postId);\n  return ok({ post: null });\n}\n\nfunction handleCreateComment(store, postId, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n\n  const parentId = body ? body.parentId : null;\n  let parentComment = null;\n  if (parentId !== null && parentId !== undefined) {\n    parentComment = store.commentsById.get(parentId) || null;\n    if (!parentComment || parentComment.postId !== postId) {\n      return fail(\"INVALID_PARENT\");\n    }\n  }\n\n  const content = trimHalfWidthSpaces(body ? body.content : undefined);\n  if (content === null || content.length < 1 || content.length > 1000) {\n    return fail(\"INVALID_CONTENT\");\n  }\n\n  const id = store.nextIds.comment++;\n  const comment = {\n    id,\n    postId,\n    parentId: parentComment ? parentComment.id : null,\n    authorId: auth.user.id,\n    content\n  };\n  store.commentsById.set(id, comment);\n\n  if (parentComment === null) {\n    if (post.authorId !== auth.user.id) {\n      pushNotification(store, post.authorId, \"COMMENT\", auth.user.id, {\n        postId,\n        commentId: id,\n        messageId: null\n      });\n    }\n  } else {\n    if (parentComment.authorId !== auth.user.id) {\n      pushNotification(store, parentComment.authorId, \"REPLY\", auth.user.id, {\n        postId,\n        commentId: id,\n        messageId: null\n      });\n    }\n    if (post.authorId !== auth.user.id && post.authorId !== parentComment.authorId) {\n      pushNotification(store, post.authorId, \"COMMENT\", auth.user.id, {\n        postId,\n        commentId: id,\n        messageId: null\n      });\n    }\n  }\n\n  return ok({\n    comment: toPublicComment(comment),\n    post: toPublicPost(store, post, auth.user.id)\n  });\n}\n\nfunction handleDeleteComment(store, postId, commentId, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n  const comment = store.commentsById.get(commentId);\n  if (!comment || comment.postId !== postId) return fail(\"NOT_FOUND\");\n  if (comment.authorId !== auth.user.id && post.authorId !== auth.user.id) {\n    return fail(\"FORBIDDEN\");\n  }\n\n  const removedIds = collectCommentSubtreeIds(store, postId, commentId);\n  for (const cid of removedIds) {\n    store.commentsById.delete(cid);\n  }\n  store.notifications = store.notifications.filter(\n    (n) => n.commentId === null || !removedIds.has(n.commentId)\n  );\n  return ok({ post: toPublicPost(store, post, auth.user.id) });\n}\n\nfunction handlePostRelation(store, postId, relationMap, add, alreadyErr, notErr, notifyFollow, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const post = store.postsById.get(postId);\n  if (!post) return fail(\"NOT_FOUND\");\n\n  let set = relationMap.get(postId);\n  if (add) {\n    if (set && set.has(auth.user.id)) return fail(alreadyErr);\n    if (!set) {\n      set = new Set();\n      relationMap.set(postId, set);\n    }\n    set.add(auth.user.id);\n    if (notifyFollow && post.authorId !== auth.user.id) {\n      pushNotification(store, post.authorId, \"FOLLOW\", auth.user.id, {\n        postId,\n        commentId: null,\n        messageId: null\n      });\n    }\n  } else {\n    if (!set || !set.has(auth.user.id)) return fail(notErr);\n    set.delete(auth.user.id);\n    if (set.size === 0) relationMap.delete(postId);\n  }\n\n  return ok({ post: toPublicPost(store, post, auth.user.id) });\n}\n\nfunction handleListUserRelationPosts(store, relationMap, context, includeActivity = false) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const posts = [];\n  for (const [postId, set] of relationMap.entries()) {\n    if (!set.has(auth.user.id)) continue;\n    const post = store.postsById.get(postId);\n    if (post) posts.push(post);\n  }\n  posts.sort((a, b) => b.id - a.id);\n  // Compute both values from live comments so cascading deletes cannot leave stale previews.\n  const counts = new Map();\n  const latest = new Map();\n  for (const c of store.commentsById.values()) {\n    counts.set(c.postId, (counts.get(c.postId) || 0) + 1);\n    if (includeActivity && c.id > (latest.get(c.postId)?.id || 0)) latest.set(c.postId, c);\n  }\n  return ok({ posts: posts.map(post => {\n    const item = toPublicPost(store, post, auth.user.id, counts.get(post.id) || 0);\n    if (includeActivity) {\n      const comment = latest.get(post.id);\n      item.latestComment = comment ? toPublicComment(comment) : null;\n    }\n    return item;\n  }) });\n}\n\nfunction handleListChats(store, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const myId = auth.user.id;\n\n  const byPeer = new Map();\n  for (const msg of store.messages) {\n    if (msg.fromId !== myId && msg.toId !== myId) continue;\n    const peerId = msg.fromId === myId ? msg.toId : msg.fromId;\n    let entry = byPeer.get(peerId);\n    if (!entry) {\n      entry = { peerId, lastMessage: msg, unreadCount: 0 };\n      byPeer.set(peerId, entry);\n    } else {\n      entry.lastMessage = msg;\n    }\n    if (msg.fromId === peerId && msg.toId === myId && !msg.isRead) {\n      entry.unreadCount += 1;\n    }\n  }\n\n  const chats = Array.from(byPeer.values())\n    .sort((a, b) => b.lastMessage.id - a.lastMessage.id)\n    .map((entry) => ({\n      peerId: entry.peerId,\n      lastMessage: toPublicMessage(entry.lastMessage),\n      unreadCount: entry.unreadCount\n    }));\n  return ok({ chats });\n}\n\nfunction handleGetChatMessages(store, peerId, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  if (!store.usersById.has(peerId)) return fail(\"NOT_FOUND\");\n  const myId = auth.user.id;\n\n  const messages = [];\n  for (const msg of store.messages) {\n    if (\n      (msg.fromId === myId && msg.toId === peerId) ||\n      (msg.fromId === peerId && msg.toId === myId)\n    ) {\n      messages.push(toPublicMessage(msg));\n    }\n  }\n  return ok({ messages });\n}\n\nfunction handleSendChatMessage(store, peerId, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  if (!store.usersById.has(peerId)) return fail(\"NOT_FOUND\");\n  if (peerId === auth.user.id) return fail(\"SELF_MESSAGE\");\n\n  const content = trimHalfWidthSpaces(body ? body.content : undefined);\n  if (content === null || content.length < 1 || content.length > 1000) {\n    return fail(\"INVALID_CONTENT\");\n  }\n\n  const id = store.nextIds.message++;\n  const message = {\n    id,\n    fromId: auth.user.id,\n    toId: peerId,\n    content,\n    isRead: false\n  };\n  store.messages.push(message);\n  pushNotification(store, peerId, \"MESSAGE\", auth.user.id, {\n    postId: null,\n    commentId: null,\n    messageId: id\n  });\n\n  return ok({ message: toPublicMessage(message) });\n}\n\nfunction handleReadChat(store, peerId, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  if (!store.usersById.has(peerId)) return fail(\"NOT_FOUND\");\n  const myId = auth.user.id;\n\n  const markedMessageIds = new Set();\n  for (const msg of store.messages) {\n    if (msg.fromId === peerId && msg.toId === myId && !msg.isRead) {\n      msg.isRead = true;\n      markedMessageIds.add(msg.id);\n    }\n  }\n  if (markedMessageIds.size > 0) {\n    for (const n of store.notifications) {\n      if (\n        n.userId === myId &&\n        n.type === \"MESSAGE\" &&\n        !n.isRead &&\n        n.messageId !== null &&\n        markedMessageIds.has(n.messageId)\n      ) {\n        n.isRead = true;\n      }\n    }\n  }\n  return ok({ unreadCount: 0 });\n}\n\nfunction handleListNotifications(store, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const myId = auth.user.id;\n\n  const list = [];\n  let unreadCount = 0;\n  for (let i = store.notifications.length - 1; i >= 0; i -= 1) {\n    const n = store.notifications[i];\n    if (n.userId !== myId) continue;\n    if (!n.isRead) unreadCount += 1;\n    list.push(toPublicNotification(n));\n  }\n  return ok({ notifications: list, unreadCount });\n}\n\nfunction handleReadNotifications(store, body, context) {\n  const auth = resolveAuth(store, context, true);\n  if (auth.error) return fail(auth.error);\n  const myId = auth.user.id;\n  const rawIds = body && Array.isArray(body.ids) ? body.ids : [];\n  const idSet = new Set(rawIds);\n\n  if (idSet.size > 0) {\n    for (const n of store.notifications) {\n      if (n.userId === myId && idSet.has(n.id)) {\n        n.isRead = true;\n      }\n    }\n  }\n  return ok({ unreadCount: countUnreadNotifications(store, myId) });\n}\n\nfunction handle(store, method, rawPath, body, context) {\n  const url = new URL(rawPath, \"http://localhost\");\n  const pathname = url.pathname;\n  let match;\n\n  if (method === \"POST\" && pathname === \"/api/auth/register\") {\n    return handleRegister(store, body);\n  }\n  if (method === \"POST\" && pathname === \"/api/auth/login\") {\n    return handleLogin(store, body);\n  }\n  if (method === \"POST\" && pathname === \"/api/auth/logout\") {\n    return handleLogout(store, context);\n  }\n  if (method === \"GET\" && pathname === \"/api/me\") {\n    return handleGetMe(store, context);\n  }\n  if (method === \"PATCH\" && pathname === \"/api/me\") {\n    return handlePatchMe(store, body, context);\n  }\n  if (method === \"PATCH\" && pathname === \"/api/me/password\") {\n    return handlePatchPassword(store, body, context);\n  }\n  if (method === \"GET\" && pathname === \"/api/me/following\") {\n    return handleListUserRelationPosts(store, store.followsByPost, context, url.searchParams.get(\"activity\") === \"1\");\n  }\n  if (method === \"GET\" && pathname === \"/api/me/bookmarks\") {\n    return handleListUserRelationPosts(store, store.bookmarksByPost, context);\n  }\n  if (method === \"GET\" && (match = /^\\/api\\/users\\/(\\d+)$/.exec(pathname))) {\n    return handleGetUser(store, Number(match[1]), context);\n  }\n\n  if (method === \"GET\" && pathname === \"/api/posts\") {\n    return handleListPosts(store, url.searchParams, context);\n  }\n  if (method === \"POST\" && pathname === \"/api/posts\") {\n    return handleCreatePost(store, body, context);\n  }\n  if ((match = /^\\/api\\/posts\\/(\\d+)$/.exec(pathname))) {\n    const postId = Number(match[1]);\n    if (method === \"GET\") return handleGetPost(store, postId, context);\n    if (method === \"PATCH\") return handlePatchPost(store, postId, body, context);\n    if (method === \"DELETE\") return handleDeletePost(store, postId, context);\n  }\n  if (method === \"PATCH\" && (match = /^\\/api\\/posts\\/(\\d+)\\/recruit-status$/.exec(pathname))) {\n    return handlePatchRecruitStatus(store, Number(match[1]), body, context);\n  }\n  if (method === \"POST\" && (match = /^\\/api\\/posts\\/(\\d+)\\/comments$/.exec(pathname))) {\n    return handleCreateComment(store, Number(match[1]), body, context);\n  }\n  if (method === \"DELETE\" && (match = /^\\/api\\/posts\\/(\\d+)\\/comments\\/(\\d+)$/.exec(pathname))) {\n    return handleDeleteComment(store, Number(match[1]), Number(match[2]), context);\n  }\n  if ((match = /^\\/api\\/posts\\/(\\d+)\\/follow$/.exec(pathname))) {\n    const postId = Number(match[1]);\n    if (method === \"POST\") {\n      return handlePostRelation(store, postId, store.followsByPost, true, \"ALREADY_FOLLOWING\", \"NOT_FOLLOWING\", true, context);\n    }\n    if (method === \"DELETE\") {\n      return handlePostRelation(store, postId, store.followsByPost, false, \"ALREADY_FOLLOWING\", \"NOT_FOLLOWING\", false, context);\n    }\n  }\n  if ((match = /^\\/api\\/posts\\/(\\d+)\\/bookmark$/.exec(pathname))) {\n    const postId = Number(match[1]);\n    if (method === \"POST\") {\n      return handlePostRelation(store, postId, store.bookmarksByPost, true, \"ALREADY_BOOKMARKED\", \"NOT_BOOKMARKED\", false, context);\n    }\n    if (method === \"DELETE\") {\n      return handlePostRelation(store, postId, store.bookmarksByPost, false, \"ALREADY_BOOKMARKED\", \"NOT_BOOKMARKED\", false, context);\n    }\n  }\n\n  if (method === \"GET\" && pathname === \"/api/chats\") {\n    return handleListChats(store, context);\n  }\n  if ((match = /^\\/api\\/chats\\/(\\d+)\\/messages$/.exec(pathname))) {\n    const peerId = Number(match[1]);\n    if (method === \"GET\") return handleGetChatMessages(store, peerId, context);\n    if (method === \"POST\") return handleSendChatMessage(store, peerId, body, context);\n  }\n  if (method === \"POST\" && (match = /^\\/api\\/chats\\/(\\d+)\\/read$/.exec(pathname))) {\n    return handleReadChat(store, Number(match[1]), context);\n  }\n\n  if (method === \"GET\" && pathname === \"/api/notifications\") {\n    return handleListNotifications(store, context);\n  }\n  if (method === \"POST\" && pathname === \"/api/notifications/read\") {\n    return handleReadNotifications(store, body, context);\n  }\n\n  return fail(\"NOT_FOUND\");\n}\n\nmodule.exports = { createStore, handle };\n");
    fn(req, module, module.exports, BufferShim);
    return module.exports;
  }

  const { searchGames } = loadGamesModule();
  const forum = loadForumModule();
  const GAMES = [
  { "id": 101, "name": "星轨远征", "genre": "角色扮演", "tags": ["科幻", "剧情"], "description": "探索星系、组建队伍并推进主线故事。" },
  { "id": 102, "name": "像素农场", "genre": "模拟经营", "tags": ["休闲", "建造"], "description": "经营农场，种植作物并与邻居交换物品。" },
  { "id": 103, "name": "峡谷竞技场", "genre": "多人竞技", "tags": ["团队", "策略"], "description": "五人组队，在对抗中争夺目标。" },
  { "id": 104, "name": "迷雾档案", "genre": "解谜冒险", "tags": ["悬疑", "探索"], "description": "收集线索，解开城镇的未解之谜。" },
  { "id": 105, "name": "深海建造者", "genre": "模拟经营", "tags": ["海洋", "建造"], "description": "在海底建立基地并管理资源。" },
  { "id": 106, "name": "疾风竞速", "genre": "竞速", "tags": ["赛车", "多人"], "description": "驾驶不同车型挑战赛道纪录。" },
  { "id": 107, "name": "王国棋局", "genre": "策略", "tags": ["回合制", "战术"], "description": "指挥棋子与英雄完成战术对决。" },
  { "id": 108, "name": "月光旅店", "genre": "模拟经营", "tags": ["治愈", "剧情"], "description": "经营旅店并聆听旅客的故事。" }
];
  const BOARDS = [
  { "id": 1, "name": "综合讨论" },
  { "id": 2, "name": "攻略交流" },
  { "id": 3, "name": "问题求助" },
  { "id": 4, "name": "组队招募" }
];
  const COMMUNITY = {
  "users": [
    {"username":"momo","nickname":"小满","role":"player","note":"推荐优先体验：峡谷组队楼主，含关注最新回复、多组未读私聊与丰富通知"},
    {"username":"ginkgo","nickname":"银杏","role":"player","note":"小满的开黑队友，适合体验多层楼中楼回复与跨账号私聊"},
    {"username":"lan","nickname":"阿岚","role":"editor","note":"深度攻略作者，拥有社区精选推荐权限"},
    {"username":"orbit","nickname":"远星","role":"admin","note":"社区管理员，可管理社区精选与编辑权限"},
    {"username":"tide","nickname":"潮汐","role":"player","note":"深海与科幻建造达人"},
    {"username":"rook","nickname":"白车","role":"player","note":"回合制策略与棋局复盘爱好者"},
    {"username":"mint","nickname":"薄荷汽水","role":"player","note":"休闲种田与月光旅店装修党"},
    {"username":"apex","nickname":"最后一个弯","role":"player","note":"竞速赛道刷圈与调校玩家"},
    {"username":"nova","nickname":"星尘VR","role":"player","note":"VR 沉浸体感与多人联机开荒玩家"},
    {"username":"kuro","nickname":"黑羽","role":"player","note":"硬核机制研究与高难通关速通玩家"},
    {"username":"yuzu","nickname":"柚子茶","role":"player","note":"剧情考据与解谜细节党"},
    {"username":"newbie","nickname":"初来乍到","role":"player","note":"保留完全空白的个人空间，用于体验冷启动与新手引导"}
  ],
  "posts": [
    {"key":"inn","by":"mint","game":108,"board":1,"title":"你给月光旅店取了什么名字？","text":"我叫它「明天再走」。昨晚有位客人说本来只打算住一天，结果坐在窗边听了三场雨，临走还留了一张手绘明信片。突然觉得名字没取错，大家都给自己的旅店起啥名？","thread":[["momo","我的叫「还有一间」，结果每天傍晚都客满，害我赶紧攒钱扩建二楼。"],["ginkgo","哈哈，你这个名字像是老板在门口喊话。",1],["yuzu","我叫「听雨驿」，专门把最安静的角落留给总带旧书来的那位老先生。"],["mint","老先生好感度满级之后会送唱片机，放雨声背景绝配！",3]]},
    {"key":"relay","by":"apex","game":106,"board":4,"recruitStatus":"open","title":"周六跑山接力，来两位只想练弯道的车手","text":"集合时间：周六 19:30\n队伍人数：2/4，缺两位想稳步练走线的车手\n每人领跑一圈，其他人跟车看刹车点与走线，不比总时间。新手开初始车就行，支持语音或打字。","thread":[["rook","能只跑前半段吗？后面连续发卡弯我还不熟，怕拖后腿。"],["apex","完全可以，我会在第二个补给点等大家，顺便标一下入弯参考点。",1],["kuro","我报一个！正好想把下坡段的尾滑节奏调稳一点。"],["apex","欢迎，周六 19:20 先开房间热身。",3]]},
    {"key":"oxygen","by":"tide","game":105,"board":3,"title":"基地接上温室之后，为什么氧气读数一直在掉？","text":"拆掉连接走廊就立刻恢复正常了。温室本身有独立太阳能供电，两个主舱各放了一台制氧机，但接通后整座基地的供氧率从 100% 掉到 68%，有人遇到过类似情况吗？","thread":[["lan","先看看走廊尽头那道气闸有没有完全闭合，或者转角模块有没有漏装加强壁。"],["tide","找到原因了！转角处有一格只铺了地板忘了封玻璃顶，谢谢排查思路！",1],["nova","VR 视角下抬头看顶部接缝特别明显，上次我也漏了一块顶板。"]]},
    {"key":"chess","by":"rook","game":107,"board":2,"title":"王国棋局｜前五回合少走两步冤枉路（附开局占位原则）","text":"很多中盘崩盘其实埋在前五回合的无效移动里：\n1. 第一回合先把移速最慢的重甲单位挪出出生点，给后排弓手和法师留出通道；\n2. 第三回合观察对手把资源点压在哪一侧，再决定要不要转线，不要两边同时开战；\n3. 复盘时把每一次“原路返回”的行动圈出来，压到每局不超过两次，胜率会肉眼可见地上涨。","thread":[["orbit","把折返行动单独标出来这个复盘习惯太实用了。"],["momo","我经常一上来就想抢两边资源，结果第三回合两边都守不住。"],["kuro","补充一条：对阵快攻流时第二回合可以故意让出边缘矿点，换中路高地视野。"],["rook","没错，中路高地控住以后第三回合反打节奏舒服很多。",3]]},
    {"key":"market","by":"ginkgo","game":102,"board":4,"recruitStatus":"full","title":"周末互换果树苗，我有桃树和梨树（本轮已满）","text":"集合时间：周日 15:00\n人数：4/4（已满员）\n差一棵樱桃就全图鉴齐了！刚起步的新朋友下次开交换摊也可以来领基础种子，农场门口的箱子会留空。","thread":[["mint","我带两株樱桃苗来换一株桃树！"],["ginkgo","给你留着啦，门口有块蓝色木牌很好认。",1],["yuzu","我也带上蜂蜜和柑橘苗过来串门！"],["ginkgo","人数齐了，我先把招募状态切到已满员，周日见！",3]]},
    {"key":"clue","by":"lan","game":104,"board":3,"title":"无剧透求助：钟楼里那张旧照片还要再反复调查吗？","text":"证物板目前只剩最后一条红线没连上。我已经检查过照片的正面和背面文字，但一直触发不了下一段推理，只想要一点点不剧透的方向提示。","thread":[["tide","换一个光源环境再看一次。"],["yuzu","顺便留意一下钟楼窗台边那个可以互动的煤油灯。",1],["lan","明白了！这个提示的分寸刚刚好，立刻去试。",2]]},
    {"key":"crew","by":"orbit","game":101,"board":1,"title":"如果返航舱只能再多带一位船员，你会选谁？","text":"我会选修理舱的老技师。整趟航程里大家都在讨论下一站星系有什么奇观，只有他记得第一站我们在温室里种下的那棵树。先别剧透真结局，聊聊你印象最深的船员片段吧。","thread":[["ginkgo","领航员！每跃迁到一个新星区，她都会偷偷给母星家里写明信片。"],["mint","第一次看到宿舍墙上贴满明信片的时候，我摘下头显愣了好久。",1],["nova","老技师在第三章修完外舱回来递热茶那段，VR 近景演出真的太催泪了。"],["orbit","那段语音细节拉满，连工具箱合上的声音都做了空间定位。",3]]},
    {"key":"vision","by":"momo","game":103,"board":2,"title":"辅助视角复盘｜集合开团前的三次信号怎么打最有效","text":"很多路人局不是输在操作，而是输在“以为队友看到了”。上周我们把连续狂点信号改成了固定三步：\n- 提前 15 秒标自己当前位置；\n- 提前 8 秒标目标集合点；\n- 等至少两位队友回信号再交先手位移。\n改完之后河道走散和葫芦娃救爷爷的次数少了一大半。","thread":[["ginkgo","再补一条：临时转移集合点记得顺手取消旧标记，不然很容易误导。"],["apex","昨天真有队友看着旧标记冲进对面野区了。",1],["momo","哈哈，下次我来专门负责清旧标记！",2],["kuro","高分段还可以补一个“关键大招 CD 倒计时”提示，接团时机更齐。"]]},
    {"key":"tunnel","by":"apex","game":106,"board":3,"title":"出隧道后总是错过第一个急弯，大家参考物选哪里？","text":"高动态光照下出隧道那一瞬间画面很亮，我一直盯着路边距离牌经常看晚半拍，有没有在隧道内就能提前对齐的固定参照物？","thread":[["lan","看隧道顶部最后一道黄色横梁，经过横梁就开始轻点刹车收速度。"],["kuro","也可以听轮胎压过隧道出口减速带的音效，第三下响起立刻切内线。"],["apex","黄色横梁 + 减速带音效双确认太稳了，刚跑了一圈直接快了 0.8 秒！",2]]},
    {"key":"glass","by":"tide","game":105,"board":1,"title":"花了两个晚上，把深海基地改造成一条 120 米观鲸走廊","text":"把原本占视野的储物仓库全部挪到了背光面，把朝向海沟的整排舱壁换成全透明耐压玻璃。每天回主控室要多走二十秒，但看到发光鲸群游过头顶的那一刻，连传送点都不想用了。","thread":[["mint","强烈建议在走廊尽头放一把落地灯和双人沙发！我可以坐一整天。"],["tide","刚好留了一块观景台放双人沙发，还接了留声机。",1],["nova","戴着 VR 头显走这条观鲸走廊一定超级震撼，求发蓝图布局图！"]]},
    {"key":"puzzle","by":"rook","game":107,"board":4,"recruitStatus":"open","title":"王国棋局复盘搭子｜周五晚每人分享一盘输棋","text":"集合时间：周五 20:00\n人数：2/4，缺两位愿意一起看回放的朋友\n轮流讲三分钟，只讨论“哪一步真正改变了局势”，不互相指责失误，非常欢迎第一次做棋局复盘的新同学。","thread":[["orbit","我有一局只差一格就能守住主城，特别想听听大家怎么看那两回合。"],["yuzu","可以旁听顺便记笔记吗？刚打完新手战役想学点中盘思路。"],["rook","当然欢迎！周五晚上先从你的那局入门战报聊起也行。",2]]},
    {"key":"window","by":"mint","game":108,"board":2,"title":"月光旅店布置笔记｜给窗边留一条一格宽的动线","text":"很多玩家摆满家具后发现客人总在楼梯口卡住，推荐一个简单顺序：\n1. 先固定前台和楼梯口两格禁摆区；\n2. 再沿内墙放双人餐桌，窗边刻意空出一格；\n3. 狭窄客房把落地衣柜全部换成壁挂架。\n这样客人既能走到窗前看雨触发隐藏对话，送餐 NPC 也不会撞车。","thread":[["ginkgo","按这个方法挪完餐桌，终于不再堵在楼梯口了！"],["momo","火速收藏，今晚就把二楼阁楼也按这个动线重排一下。"],["yuzu","顺带提醒：窗边留空还能提高雨夜特殊事件触发率。"]]},
    {"key":"map","by":"lan","game":104,"board":2,"title":"迷雾档案｜我用三种颜色记线索，全程零翻攻略通关","text":"分享一套防剧透又极其好用的笔记本推理法：\n- **蓝色**：亲眼见到的客观物证与时间点；\n- **黄色**：NPC 口述证词（可能撒谎或记错）；\n- **灰色**：自己的阶段性猜想。\n每次推理出现矛盾时，把灰色部分全部遮住只比对蓝黄两色，第二章钟楼案和第四章渡口案几乎立刻就能看出破绽。","thread":[["rook","把角色口述和客观物证拆开记录，这个方法也特别适合多人合作解谜。"],["tide","还可以给每条蓝色线索顺手标一下天气和钟表刻度。"],["lan","好主意！尤其是记录跨午夜的线索时，天气变化本身就是隐藏时间戳。",2],["yuzu","我刚用三色笔记过了第三章，比硬翻攻略有成就感太多了！"]]},
    {"key":"garden","by":"ginkgo","game":102,"board":3,"title":"刚过第一个春天，空地先扩建仓库还是先盖鸡舍？","text":"现在每天下矿和采果子都要回农场清两次背包，但又想早点攒鸡蛋做早餐冲村民好感度。手头金币只够二选一，大家第一年夏天都是怎么选的？","thread":[["mint","优先扩仓库！省下来的来回跑图时间全拿去采集，一周就能把鸡舍的钱赚回来。"],["ginkgo","听劝先扩了仓库，终于不用把种子和木材堆在草地上了。",1],["yuzu","顺便记得留两块铁矿给洒水器，夏天浇水会轻松很多。"]]},
    {"key":"drift","by":"apex","game":106,"board":2,"title":"疾风竞速练习表｜先把三圈跑近，再去追个人最快圈","text":"刷圈最容易心态炸裂的误区就是一失误就按重开。我现在的固定热身表：\n- 第 1 圈：用八成速度确认所有刹车点；\n- 第 2 圈：全场只尝试优化一个弯道；\n- 第 3 圈：完整复现第 2 圈的节奏。\n连续三圈的最大时间差压到 0.8 秒以内后，再去冲极限圈速，进步稳得多。","thread":[["momo","终于看到一个不用一直按重开的练习法了，今晚就试试。"],["rook","每次只改一个变量，确实最容易看清到底是哪一步赚到了时间。"],["kuro","这套方法用在雨天湿滑赛道尤其有效，稳定比激进快得多。"]]},
    {"key":"reef","by":"tide","game":105,"board":4,"recruitStatus":"open","title":"深海建造者双人联机，一起搭一座透明海底车站","text":"集合时间：周日下午 14:30\n人数：1/2，缺一位搭档\n我负责铺设海底主通道和供电管网，想找一位喜欢布置灯光、指示牌和观景平台的伙伴。慢慢搭不赶进度，纯享受深海氛围。","thread":[["mint","可以用不同颜色的霓虹灯管区分换乘线路吗？"],["tide","完全可以！我先把蓝线主框架搭好，红线和站厅交给你发挥。",1],["nova","如果后面想扩建成四人海底小镇，记得算我一个！"]]},
    {"key":"boss","by":"orbit","game":101,"board":3,"title":"星轨远征第三章陨石带卡关，最后一份材料升护盾还是引擎？","text":"前两段跃迁都很顺，但最后一段冲向补给站时总是差最后 5 秒被碎片擦爆。手头只剩最后一份稀缺升级核心，求问先升护盾还是先升脉冲引擎？","thread":[["lan","其实可以先走一次左侧短航道，把推进器能量留到最后 10 秒再开。"],["kuro","如果偏稳健就升护盾，因为第四章进电离层也吃护盾上限；想竞速就引擎。"],["orbit","试了左侧短航道居然直接过了，升级核心还能省下来带去第四章！",1]]},
    {"key":"match","by":"momo","game":103,"board":1,"title":"五个人第一次组队开麦时，大家一般怎么破冰？","text":"以前找陌生队友经常打完三局全场鸦雀无声。最近我们改成开局前每人说两句话：一个想练的位置 + 今天预计打到几点。氛围反而一下轻松很多。","thread":[["ginkgo","先约好打几局和结束时间真的很关键，大家都没有心理负担。"],["momo","对！以后我发组队帖都把预计结束时间直接写在第一行。",1],["lan","我还会补一句“随时可以只打字不强求开麦”，社恐朋友友好度拉满。"],["nova","赞同，VR 戴久了有时只想轻松打两把，明确时长特别舒服。"]]},
    {"key":"mystery","by":"lan","game":104,"board":4,"recruitStatus":"full","title":"迷雾档案第二章无剧透推理搭档（已满员）","text":"集合时间：今晚 21:00\n人数：2/2（已满员）\n从旧车站出发，分工记录时间线与人物关系，卡关超过十分钟再互相交换笔记。","thread":[["orbit","我刚好也只打完第一章，完全没看过剧透，可以同步进度！"],["lan","太巧了，那就锁定我们两位，我把招募状态改成已满员。",1]]},
    {"key":"guest","by":"mint","game":108,"board":3,"title":"月光旅店住客手账右下角少了一个印章，怎么解锁？","text":"所有常客都已经来住过两次以上，二楼阁楼和露台也全布置好了，唯独右下角那枚印章一直灰着，请问是和特定天气或季节有关吗？","thread":[["tide","在下雨的傍晚（不是深夜）去一楼前台翻一下留言本。"],["mint","找到了！原来要在雨天傍晚触发，难怪之前每次都是半夜去看的。",1]]},
    {"key":"endgame","by":"rook","game":107,"board":1,"title":"复盘一盘平局，最让我满意的居然是倒数第二回合的主动让路","text":"倒数第二回合我把主力重骑往后退了一格，把中心输出位让给了残血法师。虽然最后打成平局，但那是第一次真正看懂了自己前面十几步的铺垫。大家也有过“没赢却超满足”的对局吗？","thread":[["apex","太有共鸣了，就像第一次全程零擦墙跑完山路，哪怕没破纪录也很爽。"],["kuro","这种局往往是水平上台阶的标志，说明开始看全局而不是只盯单子拼杀了。"]]},
    {"key":"farm","by":"ginkgo","game":102,"board":2,"title":"像素农场第一周开荒｜留两格通道比多种两棵菜更省心","text":"新手第一周最容易把门前空地全种满，结果天天绕远路：\n1. 第 1 天先留出从水井到储物箱的直线通道；\n2. 第 3 天把短周期作物集中在靠近屋檐的一侧；\n3. 下雨天别浪费体力，优先去邻居家换稀有种子和砍硬木。","thread":[["mint","还可以把常用工具箱紧贴水井边放，浇完水顺手换镰刀。"],["ginkgo","这个细节太赞了，实测每天少跑两个来回。",1],["momo","我把通道旁留给了第二个分类箱，现在收菜顺手多了。"],["ginkgo","等第二年升完大仓库，空出来那块还能改造成小花圃。",3]]},
    {"key":"sky","by":"orbit","game":101,"board":4,"recruitStatus":"open","title":"星轨远征｜周末组一支慢速星云观光与拍照小队","text":"集合时间：周六 15:00\n人数：2/4，缺两位喜欢慢节奏探索的船长\n从第一座空间站出发，途经两颗带冰环的行星，每个观景点停留五分钟拍照与清支线，欢迎刚学会停靠的新手！","thread":[["lan","我想去第二颗行星背面的极光观景台打卡！"],["tide","可以带一个刚学会手动停靠空间站的萌新吗？"],["orbit","当然可以，前两段我来领航，带你顺手把停靠成就拿了。",2],["nova","VR 拍照党狂喜，周六下午我带全景视角跟队！"]]},
    {"key":"vr_comfort","by":"nova","game":101,"board":2,"title":"NetVios VR 沉浸游玩防晕眩设置分享（亲测连续两小时不累）","text":"刚入手头显玩星轨远征和深海建造者的朋友如果容易晕，推荐先调这四项：\n1. 转向模式先开 30° 分段转向，适应一周后再换平滑转向；\n2. 跃迁与深潜开启轻微视野暗角（Vignette）；\n3. 刷新率优先锁定 90Hz 稳定帧率，宁降阴影不掉帧；\n4. 每 45 分钟在空间站观景台停一下喝口水。\n亲测按这套调完，昨晚一口气玩了两小时星轨远征完全不晕。","thread":[["momo","30° 分段转向真的救大命！之前平滑转向转两圈就想摘头显。"],["tide","深海建造者里开 90Hz 稳帧以后，抬头看海沟舒服太多了。"],["nova","对，帧率波动比画面移动本身更容易引起晕眩，稳帧永远第一优先级。",2]]},
    {"key":"vr_coop","by":"nova","game":101,"board":4,"recruitStatus":"open","title":"星轨远征 VR 沉浸联机开荒｜周日晚探索未知星门","text":"集合时间：周日 20:00\n人数：2/4，缺两位探索队员\n计划推进第五章未知星门支线，一起做舰桥分工（领航 / 护盾 / 扫描 / 维修），支持桌面与 VR 跨端同玩！","thread":[["kuro","我来负责护盾能量分配和舰炮拦截，周日晚有空！"],["nova","太稳了，还差一位扫描官和维修工程师，欢迎随时报名。",1]]},
    {"key":"arena_kuro","by":"kuro","game":103,"board":2,"title":"峡谷竞技场 2.4 节奏速查｜前 6 分钟资源刷新时间轴与控线口诀","text":"整理了一张给中低分段快速提胜率的时间轴速查：\n- **01:30** 河道首波视野点刷新，辅助提前 10 秒占草；\n- **03:00** 第一条小型能量兽出现，双人路控线不推深方便打野支援；\n- **05:00** 中路一塔护盾衰减，推进阵容可尝试第一波四人抱团。\n记住一句话：资源刷新前 15 秒先清兵线，再往河道靠，永远比对面快半步。","thread":[["momo","这份时间轴太清晰了！收藏下来今晚开黑直接按这个节点报点。"],["ginkgo","01:30 提前 10 秒占草这条我每次都忘，今天重点练一下。"],["kuro","只要辅助和打野把 01:30 和 03:00 两个点控住，前期基本不会崩。",2]]},
    {"key":"arena_rank","by":"kuro","game":103,"board":4,"recruitStatus":"open","title":"峡谷竞技场周末冲分固定队｜缺一名稳健中单或打野","text":"集合时间：周六、周日 20:30–22:30\n人数：3/5，缺中单 / 打野\n目标一起打上钻石，拒绝压力怪，每晚打完顺手花 5 分钟复盘一波关键团战，欢迎心态好的队友私聊或回帖。","thread":[["apex","我可以打野！周末两天晚上时间都很稳定。"],["kuro","收到，我先私聊发你房间暗号，还差一位中单队友。",1]]},
    {"key":"boss_raid_done","by":"orbit","game":101,"board":4,"recruitStatus":"closed","title":"【已结束】星轨远征周三夜航首通队，全员零阵亡收官","text":"集合时间：周三 21:00（本次活动已圆满结束）\n感谢昨晚一起通宵打完第四章母舰突围的四位队友！通关合照和配装方案我整理在评论区了，下次新章节开荒再约。","thread":[["lan","最后 10 秒极限修复引擎那波太刺激了，全队欢呼！"],["nova","已把昨晚的配装思路写进笔记，下周新星门继续一起冲！"],["orbit","招募状态已标为已结束，感谢大家配合，下期再见！",2]]},
    {"key":"drift_cup","by":"apex","game":106,"board":4,"recruitStatus":"full","title":"疾风竞速周五夜赛 4 人友谊接力赛（已满员）","text":"集合时间：周五 21:30\n人数：4/4（已满员）\n四条经典地图各跑三圈，纯娱乐友谊积分制，跑完一起看精彩超车回放。","thread":[["kuro","占个位！我选海岸公路作为我的主场赛道。"],["momo","我也来凑热闹，保证不把大家撞进沙坑哈哈。"],["apex","四人满编！我把状态切到已满员，周五准时发车。",2]]},
    {"key":"chess_cup_done","by":"rook","game":107,"board":4,"recruitStatus":"closed","title":"【已结束】王国棋局上周末四人循环友谊赛战报","text":"集合时间：上周六 16:00（已结束）\n六盘对局全部打完，居然出现了两盘精彩翻盘和一盘教科书级残局逼和！感谢参与的各位棋友，下一届计划下周五再开。","thread":[["orbit","打得很尽兴，尤其是第三盘中路弃车保帅太亮眼了。"],["rook","已把招募状态设为已结束，下届开赛前我会提前两天发帖。",1]]},
    {"key":"hotel_visit","by":"mint","game":108,"board":4,"recruitStatus":"open","title":"月光旅店周末串门打卡队｜互相蹭稀有雨夜限定食谱","text":"集合时间：周日 16:00\n人数：2/4，缺两位旅店老板\n我家旅店刚解锁了「桂花酒酿圆子」和「手冲姜茶」，欢迎带不同季节菜谱的朋友来互相串门试吃、拍打卡照！","thread":[["yuzu","我有「海盐焦糖布丁」食谱！周日下午一定来串门。"],["mint","太好了，给你把窗边最好看的双人座留着！",1]]},
    {"key":"mist_lore","by":"yuzu","game":104,"board":1,"title":"迷雾档案细节考据｜车站广播里的列车时刻表其实藏着结局伏笔","text":"二周目重玩第一章时突然发现，旧车站背景里断断续续播放的列车播报，报出的三个站点名称恰好对应了后三章的案发地点，而且停靠时长就是每章的真实时间跨度！制作组埋得太深了。","thread":[["lan","难怪我觉得第三章站台名字特别耳熟，原来开场五分钟就已经提示过了！"],["orbit","准备二周目开录音把全部广播词抄下来细品。"],["yuzu","建议二周目同时留意公告栏上的旧报纸日期，和广播完全能对上号。",1]]},
    {"key":"deep_power","by":"tide","game":105,"board":2,"title":"深海建造者能源配比指南｜海底热泉 + 生物反应堆双冗余方案","text":"水深超过 600 米后太阳能彻底失效，推荐用「主热泉 + 副生物堆」架构：\n- 日常耗电全部交给两座热泉发电机，零维护；\n- 生物反应堆只在扫描室全功率开启或抽水抢修时自动接管峰值；\n- 在主控室旁放一颗备用储能电池，断电瞬间可撑 90 秒足够手动切阀。","thread":[["nova","之前全靠生物堆每天疯狂喂海藻，换成热泉双冗余后彻底解放双手！"],["tide","热泉只要前期铺线小心一点，后面基本一劳永逸。",1]]},
    {"key":"farm_festival","by":"yuzu","game":102,"board":1,"title":"像素农场秋收祭最划算的摊位小游戏是哪个？","text":"攒了一整年的南瓜和蜂蜜终于等到秋收祭了！大家一般先去套圈还是先去参加作物评选？听说冠军奖品里有一盏能照明整片果园的萤火灯笼。","thread":[["mint","一定要先参加作物评选，拿到金星大南瓜基本稳拿第一，萤火灯笼晚上超美！"],["ginkgo","套圈小游戏有个小技巧：瞄准第二排最右边的罐子，中奖率最高。"],["yuzu","感谢双份攻略，今晚直接冲冠军奖台！",2]]},
    {"key":"arena_help","by":"ginkgo","game":103,"board":3,"title":"峡谷竞技场辅助视野总是被排掉，插眼位怎么选更安全？","text":"每次刚插完河道草丛眼，不到二十秒就被对面辅助扫描排掉了，既亏经济又不敢进野区做深视野，求教安全做视野的路线！","thread":[["kuro","别总插在河道正中央草丛，往自家蓝区出口斜角草丛退两步，敌方很少专门交扫描。"],["momo","还可以跟着打野刷完河蟹那 10 秒顺手插进对面野区路口，安全很多！"],["ginkgo","学到了！今晚八点开黑我就按这个斜角位试试。",2]]},
    {"key":"squad","by":"momo","game":103,"board":4,"recruitStatus":"open","title":"峡谷竞技场今晚八点开黑，还缺一位辅助","text":"集合时间：20:00，预计打到 21:30\n队伍人数：4/5，缺一位辅助（也欢迎替补）\n先打两局匹配热身再看情况排位，新手友好不压力。可以语音也可以纯打字交流，想来直接回帖或私聊我！","thread":[["ginkgo","我来辅助！能提前十分钟进房间先练一下新视野位吗？"],["momo","完全可以，19:50 我先建好房间拉你。",1],["ginkgo","收到！我带上刚练熟的保护型辅助阵容。",2],["lan","我九点下班能上线，下一轮还缺人吗？"],["momo","没问题，如果有人先下线我第一时间私聊叫你。",4],["apex","我也可以当替补打野/辅助，今晚全程在线。"],["nova","刚看完黑羽的时间轴攻略，如果缺人我可以来补位练练配合！"]]}
  ],
  "following":{
    "momo":["farm","sky","map","arena_kuro","vr_comfort"],
    "ginkgo":["squad","vision","arena_help","window"],
    "lan":["squad","crew","mist_lore","vr_coop"],
    "orbit":["chess","map","boss_raid_done","sky"],
    "mint":["garden","farm","hotel_visit","glass"],
    "tide":["sky","clue","reef","deep_power"],
    "rook":["puzzle","relay","chess_cup_done","endgame"],
    "apex":["match","squad","arena_rank","drift_cup"],
    "nova":["squad","vr_coop","glass","deep_power"],
    "kuro":["arena_rank","relay","chess","vr_coop"],
    "yuzu":["mist_lore","map","hotel_visit","inn"]
  },
  "bookmarks":{
    "momo":["farm","drift","window","chess","arena_kuro","vr_comfort"],
    "ginkgo":["vision","window","arena_kuro","farm"],
    "lan":["drift","chess","deep_power","mist_lore"],
    "orbit":["map","farm","vr_comfort"],
    "tide":["map","window","deep_power"],
    "rook":["vision","drift","chess"],
    "mint":["glass","farm","window","farm_festival"],
    "apex":["chess","vision","drift"],
    "nova":["vr_comfort","deep_power","arena_kuro"],
    "kuro":["chess","drift","arena_kuro"],
    "yuzu":["map","window","mist_lore"]
  },
  "messages":[
    ["momo","ginkgo","上周的视野复盘记录你还留着吗？"],
    ["ginkgo","momo","留着呢，今晚开黑前我发你一起看看。"],
    ["orbit","lan","三色线索笔记和防晕眩设置都很扎实，我已经推到社区精选了。"],
    ["tide","mint","透明海底车站的蓝线框架搭好了，灯光和站厅交给你设计啦。"],
    ["mint","tide","收到！我先画一套荧光蓝+暖黄的换乘站牌。"],
    ["apex","rook","周五晚上的王国棋局复盘给我留个位置吧。"],
    ["rook","apex","没问题，记得带上你最想聊的那盘回放。"],
    ["nova","momo","看到你也在玩星轨远征 VR，周末观光队要不要一起去极光观景台？"],
    ["kuro","momo","刚整理完峡谷 2.4 时间轴攻略，今晚你们五排缺战术参考随时喊我。"],
    ["lan","momo","九点要是你们车队还有空位，记得私聊叫我一声。"],
    ["momo","ginkgo","今晚 20:00 的队伍已经齐得差不多啦，咱们 19:50 提前进房。"],
    ["ginkgo","momo","好嘞！19:50 准时上线，第一局你想试哪套下路组合？"],
    ["lan","orbit","谢谢！我会在精选帖评论区继续把大家的实用技巧置顶整理。"],
    ["kuro","apex","周末冲分队的房间暗号是 NV-8820，周六 20:20 提前碰头。"],
    ["apex","kuro","收到暗号！周六准时到，先热身一把打野节奏。"],
    ["yuzu","mint","周日下午串门我带海盐焦糖布丁食谱过去，记得给我留窗边座呀！"],
    ["mint","yuzu","已经给你摆好小台灯和热茶啦，周日 16:00 见！"],
    ["nova","tide","你的热泉双冗余供电方案太稳了，帮我把深海基地救活了！"]
  ],
  "featured":["squad","vr_comfort","arena_kuro","map","glass","mist_lore"]
};

  const copy = (v) => JSON.parse(JSON.stringify(v));
  const MAP_KEYS = ["usersById", "userIdByUsername", "postsById", "commentsById", "tokens"];
  const REL_KEYS = ["followsByPost", "bookmarksByPost"];

  function serializeDemo(bundle) {
    const s = bundle.store;
    const data = Object.assign({}, s);
    for (const k of MAP_KEYS) data[k] = Array.from(s[k].entries());
    for (const k of REL_KEYS) data[k] = Array.from(s[k].entries(), ([id, set]) => [id, Array.from(set)]);
    return JSON.stringify({
      store: data,
      staff: Array.from(bundle.staff.entries()),
      featured: bundle.featured.slice()
    });
  }

  function deserializeDemo(raw) {
    const parsed = JSON.parse(raw);
    const s = parsed.store;
    for (const k of MAP_KEYS) s[k] = new Map(s[k] || []);
    for (const k of REL_KEYS) s[k] = new Map((s[k] || []).map(([id, arr]) => [id, new Set(arr)]));
    return {
      store: s,
      staff: new Map(parsed.staff || []),
      featured: Array.isArray(parsed.featured) ? parsed.featured : []
    };
  }

  function buildSeededBundle() {
    const store = forum.createStore();
    const staff = new Map();
    const featured = [];
    const logins = new Map();
    const keyed = new Map();

    function doReq(user, method, route, body) {
      const token = user ? logins.get(user)?.token : null;
      const res = forum.handle(store, method, "/api/" + route, body || {}, {
        games: copy(GAMES),
        boards: copy(BOARDS),
        token
      });
      if (!res.ok) throw new Error("Seed failed: " + method + " " + route + " -> " + res.error);
      return res;
    }

    for (const u of COMMUNITY.users) {
      const reg = doReq(null, "POST", "auth/register", {
        username: u.username,
        nickname: u.nickname,
        password: DEMO_DEFAULT_PASSWORD
      });
      logins.set(u.username, reg);
      if (u.role && u.role !== "player") staff.set(reg.user.id, u.role);
    }

    for (const p of COMMUNITY.posts) {
      const created = doReq(p.by, "POST", "posts", {
        gameId: p.game,
        boardId: p.board,
        title: p.title,
        content: p.text
      });
      const postId = created.post.id;
      if (p.recruitStatus && p.board === 4 && p.recruitStatus !== "open") {
        doReq(p.by, "PATCH", "posts/" + postId + "/recruit-status", { status: p.recruitStatus });
      }
      keyed.set(p.key, postId);
      const ids = [null];
      for (const entry of p.thread || []) {
        const [writer, content, parentIdx = 0] = entry;
        const c = doReq(writer, "POST", "posts/" + postId + "/comments", {
          content,
          parentId: ids[parentIdx]
        });
        ids.push(c.comment.id);
      }
    }

    for (const [group, verb] of [["following", "follow"], ["bookmarks", "bookmark"]]) {
      for (const [username, keys] of Object.entries(COMMUNITY[group] || {})) {
        for (const key of keys) {
          doReq(username, "POST", "posts/" + keyed.get(key) + "/" + verb, {});
        }
      }
    }

    (COMMUNITY.messages || []).forEach(([from, to, content], idx) => {
      const toId = logins.get(to).user.id;
      const fromId = logins.get(from).user.id;
      doReq(from, "POST", "chats/" + toId + "/messages", { content });
      if (idx < 2) {
        doReq(to, "POST", "chats/" + fromId + "/read", {});
      }
    });

    for (const key of COMMUNITY.featured || []) {
      if (keyed.has(key)) featured.push(keyed.get(key));
    }

    return { store, staff, featured };
  }

  let bundle;
  function loadOrCreateBundle() {
    try {
      const saved = localStorage.getItem(STORAGE_STATE_KEY);
      if (saved) return deserializeDemo(saved);
    } catch (_) {}
    const fresh = buildSeededBundle();
    saveBundle(fresh);
    return fresh;
  }

  function saveBundle(target) {
    try {
      localStorage.setItem(STORAGE_STATE_KEY, serializeDemo(target));
    } catch (_) {}
  }

  bundle = loadOrCreateBundle();

  function roleOf(userId) {
    return bundle.staff.get(userId) || "player";
  }

  function handleDemoApi(method, pathname, body, token) {
    const uid = token ? bundle.store.tokens.get(token) : null;
    const me = uid ? bundle.store.usersById.get(uid) : null;
    const level = me ? roleOf(uid) : "guest";
    const manage = level === "admin";
    const edit = manage || level === "editor";

    if (method === "GET" && pathname === "/api/demo") {
      const commentCounts = new Map();
      for (const c of bundle.store.commentsById.values()) {
        commentCounts.set(c.postId, (commentCounts.get(c.postId) || 0) + 1);
      }
      const summary = (p) => ({
        id: p.id,
        title: p.title,
        gameId: p.gameId,
        game: GAMES.find((g) => g.id === p.gameId).name,
        board: BOARDS.find((b) => b.id === p.boardId).name,
        author: bundle.store.usersById.get(p.authorId).nickname,
        commentCount: commentCounts.get(p.id) || 0,
        recruitStatus: p.boardId === 4 ? (p.recruitStatus || "open") : null,
        featured: bundle.featured.includes(p.id)
      });
      const validPicks = bundle.featured.filter((id) => bundle.store.postsById.has(id)).slice().reverse();
      return {
        ok: true,
        role: level,
        nickname: me ? me.nickname : undefined,
        username: me ? me.username : undefined,
        totals: {
          users: bundle.store.usersById.size,
          posts: bundle.store.postsById.size,
          comments: bundle.store.commentsById.size
        },
        picks: validPicks.map((id) => summary(bundle.store.postsById.get(id))),
        posts: edit ? Array.from(bundle.store.postsById.values()).reverse().map(summary) : undefined,
        users: manage
          ? Array.from(bundle.store.usersById.values()).map((u) => ({
              id: u.id,
              nickname: u.nickname,
              username: u.username,
              role: roleOf(u.id)
            }))
          : undefined
      };
    }

    if (method === "POST" && pathname === "/api/demo/switch") {
      const username = body && typeof body.username === "string" ? body.username.toLowerCase() : "";
      if (!username) return { ok: true, user: null, token: null };
      const targetId = bundle.store.userIdByUsername.get(username);
      if (!targetId) return { ok: false, error: "NOT_FOUND" };
      const user = bundle.store.usersById.get(targetId);
      const newToken = cryptoShim.randomBytes(24).toString("hex");
      bundle.store.tokens.set(newToken, user.id);
      saveBundle(bundle);
      return { ok: true, user: { id: user.id, username: user.username, nickname: user.nickname }, token: newToken };
    }

    if (!me) return { ok: false, error: "AUTH_REQUIRED" };
    if (method === "PATCH" && pathname === "/api/demo/role" && manage) {
      if (!Number.isInteger(body.id) || !bundle.store.usersById.has(body.id)) return { ok: false, error: "NOT_FOUND" };
      if (roleOf(body.id) === "admin" || !["editor", "player"].includes(body.role)) return { ok: false, error: "FORBIDDEN" };
      if (body.role === "editor") bundle.staff.set(body.id, "editor");
      else bundle.staff.delete(body.id);
      saveBundle(bundle);
      return { ok: true };
    }
    if (method === "PATCH" && pathname === "/api/demo/featured" && edit) {
      if (!bundle.store.postsById.has(body.id)) return { ok: false, error: "NOT_FOUND" };
      if (typeof body.enabled !== "boolean") return { ok: false, error: "INVALID_CONTENT" };
      bundle.featured = bundle.featured.filter((id) => id !== body.id);
      if (body.enabled) bundle.featured.push(body.id);
      saveBundle(bundle);
      return { ok: true };
    }
    return { ok: false, error: "FORBIDDEN" };
  }

  function dispatchApi(method, urlObj, body, token) {
    const pathname = urlObj.pathname;
    if (method === "GET" && pathname === "/health") {
      return { ok: true, mode: "github-pages-demo" };
    }
    if (method === "GET" && pathname === "/api/games") {
      return { ok: true, games: copy(GAMES) };
    }
    if (method === "GET" && pathname === "/api/games/search") {
      return { ok: true, games: copy(searchGames(GAMES, urlObj.searchParams.get("q"))) };
    }
    if (method === "GET" && pathname === "/api/boards") {
      return { ok: true, boards: copy(BOARDS) };
    }
    if (method === "POST" && pathname === "/api/reset") {
      bundle = buildSeededBundle();
      saveBundle(bundle);
      return { ok: true, restoredDemo: true };
    }
    if (pathname.startsWith("/api/demo")) {
      return handleDemoApi(method, pathname, body, token);
    }

    const res = forum.handle(bundle.store, method, pathname + urlObj.search, body, {
      token,
      games: copy(GAMES),
      boards: copy(BOARDS)
    });
    if (method !== "GET" && res && res.ok) {
      if (method === "DELETE" && res.post === null) {
        const deletedId = Number(pathname.split("/").pop());
        bundle.featured = bundle.featured.filter((id) => id !== deletedId);
      }
      saveBundle(bundle);
    }
    return res;
  }

  // Intercept window.fetch for /api/* and /health
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const rawUrl = typeof input === "string" ? input : (input && input.url ? input.url : "");
    let urlObj;
    try {
      urlObj = new URL(rawUrl, window.location.origin);
    } catch (_) {
      return nativeFetch(input, init);
    }

    // Normalize subpath if caller uses ./api/... or /api/...
    let normalizedPath = urlObj.pathname;
    const apiIdx = normalizedPath.indexOf("/api/");
    if (apiIdx >= 0) {
      normalizedPath = normalizedPath.slice(apiIdx);
    } else if (normalizedPath.endsWith("/health")) {
      normalizedPath = "/health";
    } else {
      return nativeFetch(input, init);
    }

    const method = ((init && init.method) || (typeof input !== "string" && input.method) || "GET").toUpperCase();
    let body = {};
    if (init && typeof init.body === "string" && init.body.trim()) {
      try { body = JSON.parse(init.body); } catch (_) {
        return new Response(JSON.stringify({ ok: false, error: "INVALID_JSON" }), {
          status: 400,
          headers: { "content-type": "application/json; charset=utf-8" }
        });
      }
    }
    let authHeader = "";
    if (init && init.headers) {
      if (init.headers instanceof Headers) authHeader = init.headers.get("Authorization") || "";
      else authHeader = init.headers.Authorization || init.headers.authorization || "";
    }
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    const normalizedUrl = new URL(normalizedPath + urlObj.search, "http://localhost");
    const result = dispatchApi(method, normalizedUrl, body, token);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  };

  // Auto-sign in as momo on very first visit to this tab so interviewer sees full rich experience immediately
  function ensureInitialSession() {
    if (sessionStorage.getItem(STORAGE_TOKEN_KEY)) return;
    if (sessionStorage.getItem(STORAGE_BOOTED_KEY)) return;
    sessionStorage.setItem(STORAGE_BOOTED_KEY, "1");
    const res = handleDemoApi("POST", "/api/demo/switch", { username: "momo" }, null);
    if (res.ok && res.token) {
      sessionStorage.setItem(STORAGE_TOKEN_KEY, res.token);
    }
  }
  ensureInitialSession();

  // Mount sleek top persona-switcher bar on main workbench
  function getCurrentUsername() {
    const token = sessionStorage.getItem(STORAGE_TOKEN_KEY);
    if (!token) return "";
    const uid = bundle.store.tokens.get(token);
    const user = uid ? bundle.store.usersById.get(uid) : null;
    return user ? user.username : "";
  }

  function mountDemoBar() {
    if (document.body.dataset.demoPage === "curation") return;
    if (document.getElementById("gh-demo-bar")) return;
    document.body.classList.add("has-gh-demo-bar");

    const bar = document.createElement("div");
    bar.id = "gh-demo-bar";
    bar.className = "gh-demo-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "线上体验服快捷身份切换");

    const personas = [
      { id: "momo", label: "小满 · 组队楼主" },
      { id: "ginkgo", label: "银杏 · 开黑队友" },
      { id: "lan", label: "阿岚 · 社区编辑" },
      { id: "orbit", label: "远星 · 管理员" },
      { id: "newbie", label: "初来乍到 · 空状态" },
      { id: "", label: "游客视角" }
    ];
    const current = getCurrentUsername();

    const tag = document.createElement("div");
    tag.className = "gh-demo-tag";
    tag.innerHTML = '<span class="gh-demo-dot"></span><span>线上体验服</span><span class="gh-demo-sub" style="font-weight:500;color:#94a3b8;">· 36帖/108+评 · 一键切号：</span>';
    bar.appendChild(tag);

    const pills = document.createElement("div");
    pills.className = "gh-demo-pills";
    personas.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gh-demo-pill" + (current === p.id ? " is-active" : "");
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        sessionStorage.setItem(STORAGE_BOOTED_KEY, "1");
        if (!p.id) {
          sessionStorage.removeItem(STORAGE_TOKEN_KEY);
        } else {
          const res = handleDemoApi("POST", "/api/demo/switch", { username: p.id }, null);
          if (res.ok && res.token) sessionStorage.setItem(STORAGE_TOKEN_KEY, res.token);
        }
        window.location.reload();
      });
      pills.appendChild(btn);
    });
    bar.appendChild(pills);

    const spacer = document.createElement("div");
    spacer.className = "gh-demo-spacer";
    bar.appendChild(spacer);

    const actions = document.createElement("div");
    actions.className = "gh-demo-actions";

    const demoLink = document.createElement("a");
    demoLink.className = "gh-demo-pill gh-demo-link";
    demoLink.href = "./demo.html";
    demoLink.textContent = "★ 社区精选与权限";
    actions.appendChild(demoLink);

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "gh-demo-pill gh-demo-reset";
    resetBtn.textContent = "重置模拟数据";
    resetBtn.addEventListener("click", () => {
      bundle = buildSeededBundle();
      saveBundle(bundle);
      const res = handleDemoApi("POST", "/api/demo/switch", { username: "momo" }, null);
      if (res.ok && res.token) sessionStorage.setItem(STORAGE_TOKEN_KEY, res.token);
      window.location.reload();
    });
    actions.appendChild(resetBtn);

    bar.appendChild(actions);
    document.body.prepend(bar);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountDemoBar);
  } else {
    mountDemoBar();
  }

  window.__NETVIOS_DEMO__ = {
    switchUser(username) {
      return handleDemoApi("POST", "/api/demo/switch", { username }, null);
    },
    defaultPassword: DEMO_DEFAULT_PASSWORD
  };
})();
