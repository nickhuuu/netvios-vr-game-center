"use strict";
/**
 * NetVios VR Game Center — Delivery Acceptance Browser E2E Suite
 *
 * Covers:
 *   T01: Core business loop (lobby search, auth, post CRUD, nested comments, cascade delete, follow/bookmark, notifications)
 *   T02: Dual-account state isolation (two isolated contexts + same-browser account switch: drafts, Xiaohe, KB, private VR profile)
 *   T03: DM auto-read (opening conversation auto-marks incoming messages read, clears badges & linked MESSAGE notifications, updates read receipt)
 *   T04: Fast conversation switching (delayed-response race protection, no stale overwrite, no false auto-read on abandoned peer, per-peer draft isolation)
 *   T05: Recruitment status transitions (plain squad open->full->closed->open across views + structured squad apply/approve/auto-full/leave/reopen/manual-close)
 *   T06: V4 + NV-EXT interactive UI closure (Q&A best answer/like, enhanced search highlight, KB, Schedule, VR device/report, Game Hub, Safety, Subscriptions/Feed)
 *   T07: Mobile layout & responsive geometry (390x844 & 320x844 across all core views + mobile chat thread back nav + Xiaohe + 0 horizontal overflow)
 *
 * Zero impact on production package.json: Playwright is loaded externally via NODE_PATH or global/npx cache.
 */

const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const assert = require("node:assert/strict");

function loadPlaywright() {
  try {
    return require("playwright");
  } catch (err) {
    if (process.env.PLAYWRIGHT_PATH) {
      return require(process.env.PLAYWRIGHT_PATH);
    }
    throw new Error(
      "Playwright is not resolvable. Run with NODE_PATH pointing to a Playwright installation (production package.json intentionally keeps 0 dependencies).\n" +
      err.message
    );
  }
}

const { chromium } = loadPlaywright();
const ROOT = path.resolve(__dirname, "..", "..");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

async function startServer(port) {
  const child = spawn("node", ["main.js"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"]
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Server start timeout")), 8000);
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes(`Game forum listening on ${port}`)) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => process.stderr.write(chunk));
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}`));
    });
  });
  return child;
}

async function apiJson(base, method, urlPath, body, token) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json; charset=utf-8";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  return res.json();
}

async function loginUI(page, username, password) {
  await page.locator("#open-auth-btn").click();
  await page.locator("#auth-modal").waitFor();
  await page.locator('[data-auth-tab="login"]').click();
  await page.locator("#login-username").fill(username);
  await page.locator("#login-password").fill(password);
  await page.locator("#login-submit-btn").click();
  await page.locator("#logout-btn").waitFor();
}

async function registerUI(page, username, nickname, password) {
  await page.locator("#open-auth-btn").click();
  await page.locator("#auth-modal").waitFor();
  await page.locator('[data-auth-tab="register"]').click();
  await page.locator("#reg-username").fill(username);
  await page.locator("#reg-nickname").fill(nickname);
  await page.locator("#reg-password").fill(password);
  await page.locator("#register-submit-btn").click();
  await page.locator("#logout-btn").waitFor();
}

async function assertNoOverflow(page, label) {
  const info = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth
  }));
  assert(info.sw <= info.cw + 1, `${label}: horizontal overflow (${info.sw} > ${info.cw})`);
}

async function closeModals(page) {
  for (let i = 0; i < 4; i += 1) {
    const anyOpen = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".modal-backdrop")).some((m) => !m.hidden)
    );
    if (!anyOpen) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
  }
}

async function run() {
  const port = await getFreePort();
  const base = `http://127.0.0.1:${port}`;
  const server = await startServer(port);
  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  const consoleErrors = [];
  const failedRequests = [];

  function attachErrorListeners(page, label) {
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(`[${label}] ${msg.text()}`);
    });
    page.on("pageerror", (err) => consoleErrors.push(`[${label}] ${String(err)}`));
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`[${label}] ${res.status()} ${res.url()}`);
    });
  }

  try {
    // =========================================================================
    // T01: Core Business Loop (Lobby -> Auth -> Post CRUD -> Nested Comments -> Cascade Delete -> Follow/Bookmark -> Notifs)
    // =========================================================================
    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await ctxA.newPage();
    pageA.setDefaultTimeout(7000);
    attachErrorListeners(pageA, "A");

    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await ctxB.newPage();
    pageB.setDefaultTimeout(7000);
    attachErrorListeners(pageB, "B");

    await pageA.goto(base, { waitUntil: "networkidle" });
    await pageA.locator(".game-card").first().waitFor();
    await pageA.fill("#game-query", "策略");
    await pageA.press("#game-query", "Enter");
    await pageA.locator("#result-count").getByText(/共 2 款/).waitFor();
    await pageA.fill("#game-query", "");
    await pageA.press("#game-query", "Enter");

    await registerUI(pageA, "e2e_alice", "验收甲", "password123");

    // Create post via UI
    await pageA.locator('.nav-btn[data-view="forum"]').click();
    await pageA.locator("#new-post-btn").click();
    await pageA.locator("#post-modal").waitFor();
    await pageA.locator("#post-game-select").selectOption("101");
    await pageA.locator("#post-board-select").selectOption("2");
    await pageA.locator("#post-title-input").fill("星轨远征核心闭环验收帖");
    await pageA.locator("#post-content-input").fill("第一阶段打法要点与配装说明。");
    await pageA.locator("#post-submit-btn").click();
    await pageA.locator("#detail-post-title").getByText("星轨远征核心闭环验收帖").waitFor();
    const corePostId = Number(new URL(pageA.url()).hash.replace("#post/", ""));
    assert(corePostId >= 1, `Invalid post id from hash: ${pageA.url()}`);

    // Edit post via UI
    await pageA.locator("#post-detail-card").getByRole("button", { name: "编辑帖子" }).click();
    await pageA.locator("#post-modal").waitFor();
    await pageA.locator("#post-title-input").fill("星轨远征核心闭环验收帖（已修订）");
    await pageA.locator("#post-submit-btn").click();
    await pageA.locator("#detail-post-title").getByText("星轨远征核心闭环验收帖（已修订）").waitFor();

    // User B registers in isolated context B, follows, bookmarks, and posts top-level comment
    await pageB.goto(`${base}/#post/${corePostId}`, { waitUntil: "networkidle" });
    await registerUI(pageB, "e2e_bob", "验收乙", "password123");
    await pageB.locator("#detail-post-title").getByText("星轨远征核心闭环验收帖（已修订）").waitFor();
    await pageB.locator("#post-detail-card").getByRole("button", { name: "关注" }).click();
    await pageB.locator("#post-detail-card").getByRole("button", { name: "已关注" }).waitFor();
    await pageB.locator("#post-detail-card").getByRole("button", { name: "收藏" }).click();
    await pageB.locator("#post-detail-card").getByRole("button", { name: "已收藏" }).waitFor();
    await pageB.fill("#comment-input", "乙的一楼评论");
    await pageB.click("#comment-submit-btn");
    await pageB.locator(".comment-content").filter({ hasText: "乙的一楼评论" }).waitFor();

    // User A sees notification, replies to B's comment (nested child), then deletes B's comment (cascade removes both!)
    await pageA.locator('.nav-btn[data-view="notifications"]').click();
    await pageA.locator("#notif-list .notif-item.is-unread").first().waitFor();
    await pageA.goto(`${base}/#post/${corePostId}`, { waitUntil: "networkidle" });
    const c1Item = pageA.locator(".comment-item").filter({ hasText: "乙的一楼评论" }).first();
    await c1Item.waitFor();
    await c1Item.getByRole("button", { name: "回复" }).click();
    await pageA.fill("#comment-input", "甲的二层回复");
    await pageA.click("#comment-submit-btn");
    await pageA.locator(".comment-content").filter({ hasText: "甲的二层回复" }).waitFor();
    assert.equal(await pageA.locator(".comment-item").count(), 2);

    // Cascade delete parent comment
    await c1Item.getByRole("button", { name: "删除" }).click();
    await pageA.locator("#confirm-ok-btn").click();
    await pageA.waitForFunction(() => document.querySelectorAll(".comment-item").length === 0);
    assert.equal((await apiJson(base, "GET", `/api/posts/${corePostId}`)).post.commentCount, 0);

    // Delete post cleans up B's following/bookmarks
    await pageA.locator("#post-detail-card").getByRole("button", { name: "删除帖子" }).click();
    await pageA.locator("#confirm-ok-btn").click();
    await pageA.waitForFunction(() => !window.location.hash.startsWith("#post/"));
    assert.equal((await apiJson(base, "GET", "/api/posts")).total, 0);
    console.log("PASS T01: Core business loop (lobby search, auth, post CRUD, nested comments, cascade delete, follow/bookmark, notifications)");

    // =========================================================================
    // T02: Dual-Account State Isolation (Cross-context + Same-browser switch: drafts, Xiaohe, KB, VR private profile)
    // =========================================================================
    // Login API tokens for seed/assertion helpers
    const loginA = await apiJson(base, "POST", "/api/auth/login", { username: "e2e_alice", password: "password123" });
    const loginB = await apiJson(base, "POST", "/api/auth/login", { username: "e2e_bob", password: "password123" });
    const regC = await apiJson(base, "POST", "/api/auth/register", { username: "e2e_carol", password: "password123", nickname: "验收丙" });
    assert(loginA.ok && loginB.ok && regC.ok);

    // Create a shared guide post and bookmark by both A & B; A adds private KB folder/note/tag and private VR device
    const guidePost = (await apiJson(base, "POST", "/api/posts", {
      boardId: 2, gameId: 103, title: "峡谷视野控制与辅助攻略 Raid", content: "双账号隔离与增强搜索测试正文"
    }, loginA.token)).post;
    await apiJson(base, "POST", `/api/posts/${guidePost.id}/bookmark`, {}, loginA.token);
    await apiJson(base, "POST", `/api/posts/${guidePost.id}/bookmark`, {}, loginB.token);
    const folderA = (await apiJson(base, "POST", "/api/me/bookmark-folders", { name: "甲的私密夹" }, loginA.token)).folder;
    await apiJson(base, "PATCH", `/api/me/bookmarks/${guidePost.id}/meta`, {
      folderId: folderA.id, note: "甲的私有笔记_SECRET", tags: ["甲专属标签"]
    }, loginA.token);
    await apiJson(base, "PATCH", "/api/me/vr-device", {
      headsetModel: "Quest 3 Private", connectionMode: "pcvr_wireless", visibility: "private"
    }, loginA.token);

    // Context B must NEVER see A's KB folder, private note, or private VR device
    await pageB.locator('.nav-btn[data-view="bookmarks"]').click();
    await pageB.locator("#bookmarks-list .post-card").first().waitFor();
    const bBookmarksText = await pageB.locator("#view-bookmarks").textContent();
    assert(!bBookmarksText.includes("甲的私密夹"), "User B saw User A's KB folder");
    assert(!bBookmarksText.includes("甲的私有笔记_SECRET"), "User B saw User A's private KB note");
    const pubVrForB = await apiJson(base, "GET", `/api/users/${loginA.user.id}/vr-device`, undefined, loginB.token);
    assert.equal(pubVrForB.device, null, "Private VR device leaked to another user");

    // Same-browser account switch: A saves draft + Xiaohe turn -> logout -> B logs in -> zero draft & zero Xiaohe leakage
    await pageA.locator('.nav-btn[data-view="forum"]').click();
    await pageA.locator("#new-post-btn").click();
    await pageA.locator("#post-title-input").fill("甲的未发草稿_ISOLATION");
    await pageA.locator("#post-content-input").fill("甲的私密草稿内容");
    await pageA.locator('[data-close-modal="post-modal"]').first().click();
    await pageA.locator("#vios-launch").click();
    await pageA.fill("#vios-question", "峡谷竞技场有攻略吗");
    await pageA.press("#vios-question", "Enter");
    await pageA.locator(".vios-line.is-mine").first().waitFor();
    await pageA.keyboard.press("Escape");

    await pageA.locator("#logout-btn").click();
    await pageA.locator("#open-auth-btn").waitFor();
    await loginUI(pageA, "e2e_bob", "password123");

    await pageA.locator('.nav-btn[data-view="forum"]').click();
    await pageA.locator("#new-post-btn").click();
    assert.equal(await pageA.locator("#post-draft-banner").isVisible(), false, "User B saw User A's draft banner after switching accounts");
    await pageA.locator('[data-close-modal="post-modal"]').first().click();
    await pageA.locator("#vios-launch").click();
    assert.equal(await pageA.locator(".vios-line.is-mine").count(), 0, "User B saw User A's Xiaohe chat history");
    await pageA.keyboard.press("Escape");

    // Switch pageA back to Alice and discard test draft
    await pageA.locator("#logout-btn").click();
    await pageA.locator("#open-auth-btn").waitFor();
    await loginUI(pageA, "e2e_alice", "password123");
    await pageA.locator('.nav-btn[data-view="forum"]').click();
    await pageA.locator("#new-post-btn").click();
    await pageA.locator("#post-draft-banner").waitFor();
    await pageA.locator("#discard-draft-btn").click();
    await pageA.locator('[data-close-modal="post-modal"]').first().click();
    console.log("PASS T02: Dual-account state isolation (cross-context KB/VR privacy + same-browser draft/Xiaohe isolation)");

    // =========================================================================
    // T03: DM Auto-Read (Opening conversation auto-marks incoming messages read, clears badges & MESSAGE notifs, updates sender receipt)
    // =========================================================================
    // Clear existing notifications for A first
    const existingNotifsA = await apiJson(base, "GET", "/api/notifications", undefined, loginA.token);
    if (existingNotifsA.notifications.length) {
      await apiJson(base, "POST", "/api/notifications/read", { ids: existingNotifsA.notifications.map((n) => n.id) }, loginA.token);
    }

    // Bob sends 2 unread messages to Alice; Alice has 1 outgoing message to Bob first
    await apiJson(base, "POST", `/api/chats/${loginB.user.id}/messages`, { content: "甲先发给乙的一条消息" }, loginA.token);
    await apiJson(base, "POST", `/api/chats/${loginA.user.id}/messages`, { content: "乙的未读消息1" }, loginB.token);
    await apiJson(base, "POST", `/api/chats/${loginA.user.id}/messages`, { content: "乙的未读消息2" }, loginB.token);

    // Verify before opening: Alice has 2 unread chat messages & 2 unread MESSAGE notifications
    const beforeChatsA = await apiJson(base, "GET", "/api/chats", undefined, loginA.token);
    const beforeNotifsA = await apiJson(base, "GET", "/api/notifications", undefined, loginA.token);
    assert.equal(beforeChatsA.chats[0].unreadCount, 2);
    assert.equal(beforeNotifsA.unreadCount, 2);

    // Track POST /api/chats/{bobId}/read triggered automatically on click
    let autoReadTriggered = 0;
    const autoReadListener = (req) => {
      if (req.method() === "POST" && req.url().endsWith(`/api/chats/${loginB.user.id}/read`)) {
        autoReadTriggered += 1;
      }
    };
    pageA.on("request", autoReadListener);

    await pageA.locator('.nav-btn[data-view="chats"]').click();
    await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收乙" }).waitFor();
    await pageA.locator("#nav-chat-badge").getByText("2").waitFor();

    // Open Bob's conversation -> MUST auto-mark read without clicking #chat-mark-read-btn!
    await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收乙" }).click();
    await pageA.locator("#chat-messages").getByText("乙的未读消息2").waitFor();
    await pageA.waitForFunction(() => {
      const badge = document.getElementById("nav-chat-badge");
      return badge && badge.hidden;
    }, { timeout: 4000 });
    pageA.off("request", autoReadListener);

    assert(autoReadTriggered >= 1, "Opening unread conversation did not auto-call POST /api/chats/:peerId/read");
    assert.equal(await pageA.locator("#chat-mark-read-btn").isVisible(), false, "Manual mark-read button should hide after auto-read");

    // Verify server-side truth: incoming messages from B are read, outgoing message from A to B stays unread (B hasn't opened it)
    const afterMsgsA = (await apiJson(base, "GET", `/api/chats/${loginB.user.id}/messages`, undefined, loginA.token)).messages;
    const fromB = afterMsgsA.filter((m) => m.fromId === loginB.user.id);
    const fromA = afterMsgsA.filter((m) => m.fromId === loginA.user.id);
    assert(fromB.every((m) => m.isRead === true), `Expected all incoming messages from B read: ${JSON.stringify(fromB)}`);
    assert(fromA.every((m) => m.isRead === false), `Outgoing message from A must remain unread until B reads it: ${JSON.stringify(fromA)}`);
    assert.equal((await apiJson(base, "GET", "/api/notifications", undefined, loginA.token)).unreadCount, 0, "Linked MESSAGE notifications were not cleared");

    // Verify Bob sees "已读" receipt on his sent messages in context B
    await pageB.locator('.nav-btn[data-view="chats"]').click();
    await pageB.locator("#chat-list .chat-item").filter({ hasText: "验收甲" }).click();
    await pageB.locator("#chat-messages").getByText("乙的未读消息2").waitFor();
    await pageB.locator("#chat-messages").getByText("已读").first().waitFor();
    console.log("PASS T03: DM auto-read (auto POST /read, badge & MESSAGE notif sync, sender read receipt, outgoing preserved)");

    // =========================================================================
    // T04: Fast Conversation Switching (Delayed response race protection + no false auto-read + per-peer draft isolation)
    // =========================================================================
    // Seed fresh unread messages from BOTH Bob and Carol to Alice
    await apiJson(base, "POST", `/api/chats/${loginA.user.id}/messages`, { content: "乙的慢速竞态消息_SLOW_B" }, loginB.token);
    await apiJson(base, "POST", `/api/chats/${loginA.user.id}/messages`, { content: "丙的快速直达消息_FAST_C" }, regC.token);

    // Refresh Alice's chat sidebar so both Bob and Carol appear with unreadCount=1
    await pageA.locator("#chats-refresh-btn").click();
    await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收丙" }).waitFor();
    await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收乙" }).waitFor();

    // First open Carol cleanly and type a draft for Carol
    await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收丙" }).click();
    await pageA.locator("#chat-messages").getByText("丙的快速直达消息_FAST_C").waitFor();
    await pageA.fill("#chat-input", "给丙的专属草稿_DRAFT_C");

    // Now send ONE more unread message from Bob & Carol so both have unread again, then test rapid B -> C switch with delayed B!
    await apiJson(base, "POST", `/api/chats/${loginA.user.id}/messages`, { content: "乙的延迟返回第二条_RACE_B2" }, loginB.token);
    await apiJson(base, "POST", `/api/chats/${loginA.user.id}/messages`, { content: "丙的即时返回第二条_RACE_C2" }, regC.token);
    await pageA.locator("#chats-refresh-btn").click();
    await pageA.waitForTimeout(150);

    let releaseSlowB;
    let bReadCalledDuringRace = false;
    const raceRoute = async (route) => {
      const url = route.request().url();
      if (route.request().method() === "GET" && url.endsWith(`/api/chats/${loginB.user.id}/messages`)) {
        const resp = await route.fetch();
        await new Promise((resolve) => { releaseSlowB = resolve; });
        await route.fulfill({ response: resp });
        return;
      }
      if (route.request().method() === "POST" && url.endsWith(`/api/chats/${loginB.user.id}/read`)) {
        bReadCalledDuringRace = true;
      }
      await route.continue();
    };
    await pageA.route("**/api/chats/**", raceRoute);
    try {
      // Rapidly click Bob (starts slow GET) -> immediately click Carol (fast GET)
      await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收乙" }).click();
      await pageA.waitForTimeout(40);
      // Draft for Bob should be empty (not Carol's draft!)
      assert.equal(await pageA.locator("#chat-input").inputValue(), "", "Switching to Bob leaked Carol's draft");
      await pageA.fill("#chat-input", "给乙的专属草稿_DRAFT_B");

      // Immediately switch back to Carol while Bob's GET is still in flight
      await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收丙" }).click();
      await pageA.locator("#chat-messages").getByText("丙的即时返回第二条_RACE_C2").waitFor();
      assert.equal(await pageA.locator("#chat-peer-name").textContent(), "验收丙");
      assert.equal(await pageA.locator("#chat-input").inputValue(), "给丙的专属草稿_DRAFT_C", "Carol's isolated draft was lost on fast switch");

      // Release Bob's slow stale response now!
      assert(releaseSlowB, "Expected slow GET for Bob to be intercepted");
      releaseSlowB();
      await pageA.waitForTimeout(300);

      // Assert stale Bob response did NOT overwrite Carol's view, did NOT leak Bob's messages, and did NOT mark Bob read!
      assert.equal(await pageA.locator("#chat-peer-name").textContent(), "验收丙", "Stale Bob response overwrote peer header");
      const msgText = await pageA.locator("#chat-messages").textContent();
      assert(msgText.includes("丙的即时返回第二条_RACE_C2"), "Carol's messages disappeared after stale Bob response");
      assert(!msgText.includes("乙的延迟返回第二条_RACE_B2"), "Stale Bob messages leaked into Carol's thread!");
      assert.equal(bReadCalledDuringRace, false, "Abandoned Bob conversation was falsely marked read!");

      const chatsAfterRace = (await apiJson(base, "GET", "/api/chats", undefined, loginA.token)).chats;
      const bobEntry = chatsAfterRace.find((c) => c.peerId === loginB.user.id);
      const carolEntry = chatsAfterRace.find((c) => c.peerId === regC.user.id);
      assert(bobEntry && bobEntry.unreadCount >= 1, `Bob should remain unread when switched away early: ${JSON.stringify(bobEntry)}`);
      assert(carolEntry && carolEntry.unreadCount === 0, `Carol should be auto-marked read: ${JSON.stringify(carolEntry)}`);
    } finally {
      if (releaseSlowB) releaseSlowB();
      await pageA.unroute("**/api/chats/**", raceRoute);
    }

    // Switching to Bob cleanly now restores Bob's draft
    await pageA.locator("#chat-list .chat-item").filter({ hasText: "验收乙" }).click();
    await pageA.locator("#chat-messages").getByText("乙的延迟返回第二条_RACE_B2").waitFor();
    assert.equal(await pageA.locator("#chat-input").inputValue(), "给乙的专属草稿_DRAFT_B", "Bob's isolated draft was not restored");
    console.log("PASS T04: Fast conversation switching (race-safe seq guard, no stale overwrite, no false read, per-peer draft isolation)");

    // =========================================================================
    // T05: Recruitment Status Transitions (Plain squad open->full->closed->open + Structured squad apply/approve/auto-full/leave/reopen)
    // =========================================================================
    const plainSquad = (await apiJson(base, "POST", "/api/posts", {
      boardId: 4, gameId: 103, title: "纯文本招募状态流转验收", content: "今晚八点缺辅助"
    }, loginA.token)).post;
    await pageA.goto(`${base}/#post/${plainSquad.id}`, { waitUntil: "networkidle" });
    await pageA.locator("#post-detail-card .pill-recruit-open").getByText("招募中").waitFor();
    await pageA.locator("#post-detail-card").getByRole("button", { name: "标记已满员" }).click();
    await pageA.locator("#post-detail-card .pill-recruit-full").getByText("已满员").waitFor();
    await pageA.locator("#post-detail-card").getByRole("button", { name: "结束招募" }).click();
    await pageA.locator("#post-detail-card .pill-recruit-closed").getByText("已结束").waitFor();
    await pageA.locator("#post-detail-card").getByRole("button", { name: "重新开放招募" }).click();
    await pageA.locator("#post-detail-card .pill-recruit-open").getByText("招募中").waitFor();

    // Structured squad (capacity 2) created via API, Bob applies via UI, Alice approves via UI -> auto full -> Bob leaves -> auto open
    const structSquad = (await apiJson(base, "POST", "/api/posts", {
      boardId: 4, gameId: 103, title: "结构化车队流转验收", content: "2人双排测试",
      squad: {
        capacity: 2,
        captainRole: "输出",
        neededRoles: [{ role: "辅助", count: 1 }],
        startTime: "2026-12-18T20:00",
        endTime: "2026-12-18T22:00",
        requirements: { micRequired: false, newbieFriendly: true, playStyle: "ranked" }
      }
    }, loginA.token)).post;

    await pageB.goto(`${base}/#post/${structSquad.id}`, { waitUntil: "networkidle" });
    await pageB.locator("#post-detail-card").getByRole("button", { name: "申请加入" }).click();
    await pageB.locator("#squad-apply-modal").waitFor();
    await pageB.locator("#squad-apply-role").selectOption("辅助");
    await pageB.locator("#squad-apply-note").fill("稳定辅助申请加入");
    await pageB.locator("#squad-apply-submit-btn").click();
    await pageB.locator("#squad-apply-modal").waitFor({ state: "hidden" });
    await pageB.locator("#post-detail-card").getByRole("button", { name: "撤回申请" }).waitFor();

    // Captain Alice approves via UI -> auto full (2/2)
    await pageA.goto(`${base}/#post/${structSquad.id}`, { waitUntil: "networkidle" });
    await pageA.locator("#post-detail-card").getByRole("button", { name: /管理申请/ }).click();
    await pageA.locator("#squad-apps-modal").waitFor();
    await pageA.locator("#squad-apps-modal").getByRole("button", { name: "通过" }).first().click();
    await pageA.locator("#post-detail-card .pill-recruit-full").getByText("已满员").waitFor();
    await closeModals(pageA);

    // Member Bob leaves via UI -> auto reopen to open (1/2)
    await pageB.goto(`${base}/#post/${structSquad.id}`, { waitUntil: "networkidle" });
    await pageB.locator("#post-detail-card").getByRole("button", { name: "退出队伍" }).click();
    await pageB.locator("#confirm-ok-btn").click();
    await pageB.locator("#post-detail-card .pill-recruit-open").getByText("招募中").waitFor();
    console.log("PASS T05: Recruitment status transitions (plain open->full->closed->open + structured apply/approve/auto-full/leave/reopen)");

    // =========================================================================
    // T06: V4 & NV-EXT Interactive UI Closure (Q&A, Enhanced Search, KB, Schedule, VR, Game Hub, Safety, Feed)
    // =========================================================================
    // V4 Q&A Best Answer + Like
    const qaPost = (await apiJson(base, "POST", "/api/posts", {
      boardId: 3, gameId: 101, title: "星轨二阶段破盾求助", content: "总是被团灭怎么破"
    }, loginA.token)).post;
    await apiJson(base, "POST", `/api/posts/${qaPost.id}/comments`, { parentId: null, content: "先留冰属性控制技能打断读条" }, loginB.token);
    await pageA.goto(`${base}/#post/${qaPost.id}`, { waitUntil: "networkidle" });
    await pageA.locator(".comment-item").first().getByRole("button", { name: /采纳/ }).click();
    await pageA.locator("#post-detail-card").getByText("已解决").first().waitFor();
    await pageA.locator(".comment-item").first().locator(".comment-like-btn").click();
    await pageA.locator(".comment-item").first().locator(".comment-like-btn").getByText("1").waitFor();

    // V4 Enhanced Search highlight
    await pageA.locator('.nav-btn[data-view="forum"]').click();
    await pageA.locator('#search-mode-bar [data-search-mode="enhanced"]').click();
    await pageA.fill("#post-query", "峡谷攻略");
    await pageA.press("#post-query", "Enter");
    await pageA.locator("#post-list mark").first().waitFor();
    await pageA.locator('#search-mode-bar [data-search-mode="normal"]').click();

    // NV-EXT 1: Game Community Hub from Forum game filter
    await pageA.locator("#forum-game-filter").selectOption("103");
    await pageA.locator("#nv-ext-forum-hub-btn").waitFor({ state: "visible" });
    await pageA.locator("#nv-ext-forum-hub-btn").click();
    await pageA.locator("#nv-ext-hub-modal").waitFor({ state: "visible" });
    await pageA.locator("#nv-ext-hub-title").getByText("峡谷竞技场").waitFor();
    await closeModals(pageA);

    // NV-EXT 2: Profile -> Schedule, VR Device & Reports, Safety & Privacy
    await pageA.locator("#open-profile-btn").click();
    await pageA.locator("#profile-modal").waitFor({ state: "visible" });

    await pageA.locator("#nv-ext-open-schedule-btn").click();
    await pageA.locator("#nv-ext-schedule-modal").waitFor({ state: "visible" });
    await pageA.locator("#nv-ext-schedule-list").getByText("结构化车队流转验收").waitFor();
    await closeModals(pageA);

    await pageA.locator("#open-profile-btn").click();
    await pageA.locator("#nv-ext-open-vr-btn").click();
    await pageA.locator("#nv-ext-vr-modal").waitFor({ state: "visible" });
    await pageA.locator("#nv-ext-vr-profile-summary").getByText("Quest 3 Private").waitFor();
    await closeModals(pageA);

    await pageA.locator("#open-profile-btn").click();
    await pageA.locator("#nv-ext-open-safety-btn").click();
    await pageA.locator("#nv-ext-safety-modal").waitFor({ state: "visible" });
    await closeModals(pageA);

    // NV-EXT 3: Following -> Game Subscriptions & Personal Feed
    await pageA.locator('.nav-btn[data-view="following"]').click();
    await pageA.locator("#nv-ext-open-feed-btn").click();
    await pageA.locator("#nv-ext-feed-modal").waitFor({ state: "visible" });
    await closeModals(pageA);
    console.log("PASS T06: V4 & NV-EXT interactive UI closure (Q&A, enhanced search highlight, Game Hub, Schedule, VR, Safety, Feed)");

    // =========================================================================
    // T07: Mobile Layout & Responsive Geometry (390x844 & 320x844, non-overlap header, mobile chat thread/back, Xiaohe, 0 overflow)
    // =========================================================================
    for (const width of [390, 320]) {
      await pageA.setViewportSize({ width, height: 844 });
      await pageA.locator('.mobile-tab-btn[data-view="lobby"]').click();
      await pageA.waitForTimeout(180);
      await assertNoOverflow(pageA, `Mobile Lobby ${width}px`);

      const brandBox = await pageA.locator("#brand-home-mobile").boundingBox();
      const cmdBox = await pageA.locator("#open-cmd-btn").boundingBox();
      assert(brandBox && cmdBox && brandBox.x + brandBox.width <= cmdBox.x + 2,
        `Mobile header overlap at ${width}px: brandRight=${brandBox && brandBox.x + brandBox.width}, cmdLeft=${cmdBox && cmdBox.x}`);

      for (const view of ["forum", "following", "bookmarks", "notifications", "chats"]) {
        await pageA.locator(`.mobile-tab-btn[data-view="${view}"]`).click();
        await pageA.waitForTimeout(120);
        await assertNoOverflow(pageA, `Mobile ${view} ${width}px`);
      }

      // On mobile chats: verify thread opens cleanly and back button returns to chat list
      if (width === 390) {
        const backBtnVisible = await pageA.locator("#chat-mobile-back").isVisible();
        if (backBtnVisible) {
          await pageA.locator("#chat-mobile-back").click();
          await pageA.locator("#chat-list .chat-item").first().waitFor({ state: "visible" });
        }
        await pageA.locator("#chat-list .chat-item").first().click();
        await pageA.locator("#chat-thread-active").waitFor({ state: "visible" });
        await assertNoOverflow(pageA, "Mobile Chat Thread 390px");
        await pageA.locator("#chat-mobile-back").click();
        await pageA.locator("#chat-list .chat-item").first().waitFor({ state: "visible" });
      }

      // Open Xiaohe assistant drawer on mobile and check 0 overflow
      await pageA.locator("#vios-launch").click();
      await pageA.waitForTimeout(100);
      await assertNoOverflow(pageA, `Mobile Xiaohe ${width}px`);
      await pageA.keyboard.press("Escape");
    }
    console.log("PASS T07: Mobile layout & responsive geometry (390px & 320px across all views, chat back nav, Xiaohe, 0 overflow)");

    await ctxA.close();
    await ctxB.close();

    assert.equal(consoleErrors.length, 0, `Console/page errors detected:\n${consoleErrors.join("\n")}`);
    assert.equal(failedRequests.length, 0, `HTTP >=400 errors detected:\n${failedRequests.join("\n")}`);
    console.log("\nALL 7 ACCEPTANCE E2E SUITES PASSED (0 console errors, 0 HTTP 4xx/5xx)!");
  } finally {
    await browser.close();
    if (!server.killed) server.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
