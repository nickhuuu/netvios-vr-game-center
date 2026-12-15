"""Independent API contract regression suite for Round 2 NV-EXT (5 modules).

Covers:
  1. VR Device Profile & Experience Reports (privacy isolation, CRUD, duplicate guard, filters, post-delete marker)
  2. Game Events & Squad Schedule (confirmed/pending derivation, overlap conflict, reschedule, cancel, waitlist, ICS)
  3. Game Community Hub (game-scoped aggregation, privacy exclusion, live updates)
  4. Community Trust & Content Governance (block, hide, report, spoiler preference, scoped private-data clear)
  5. Game Subscriptions & Personal Feed (subscribe/unsubscribe, feed events, read cursor, zero /api/notifications leakage)

Uses only Python standard library. Run against a running formal server (default http://127.0.0.1:8000, override via BASE_URL).
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:8000").rstrip("/")


def req(method, path, body=None, token=None):
    data = None if body is None else json.dumps(body, ensure_ascii=False).encode("utf-8")
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(BASE_URL + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=5) as resp:
            assert resp.status == 200, (path, resp.status)
            return json.load(resp)
    except urllib.error.HTTPError as err:
        raise AssertionError(f"{method} {path}: HTTP {err.code} {err.read().decode('utf-8')}") from err


def ok(res):
    assert res.get("ok") is True, f"Expected ok=True, got: {res}"
    return res


def err(res, code):
    assert res.get("ok") is False, f"Expected error {code}, got: {res}"
    assert res.get("error") == code, f"Expected {code}, got: {res}"
    return res


def register(username, nickname, password="password123"):
    return ok(req("POST", "/api/auth/register", {
        "username": username,
        "nickname": nickname,
        "password": password,
    }))


def test_01_vr_device_and_reports():
    ok(req("POST", "/api/reset", {}))
    alice = register("vr_alice", "头显甲")
    bob = register("vr_bob", "头显乙")

    # Auth guard & default private visibility
    err(req("GET", "/api/me/vr-device"), "AUTH_REQUIRED")
    err(req("PATCH", "/api/me/vr-device", {"headsetModel": "Quest 3"}), "AUTH_REQUIRED")
    err(req("PATCH", "/api/me/vr-device", {"connectionMode": "bad_mode"}, token=alice["token"]), "INVALID_VR_DEVICE")

    dev = ok(req("PATCH", "/api/me/vr-device", {
        "headsetModel": "Meta Quest 3",
        "connectionMode": "pcvr_wireless",
        "playPosture": "standing",
        "locomotionPref": "teleport",
        "playSpace": "medium",
        "comfortPrefs": ["防晕眩", "稳定帧率"],
        "visibility": "private",
    }, token=alice["token"]))["device"]
    assert dev["headsetModel"] == "Meta Quest 3" and dev["visibility"] == "private"

    # Private profile hidden from other users & guests; owner can read
    assert ok(req("GET", f"/api/users/{alice['user']['id']}/vr-device"))["device"] is None
    assert ok(req("GET", f"/api/users/{alice['user']['id']}/vr-device", token=bob["token"]))["device"] is None
    assert ok(req("GET", f"/api/users/{alice['user']['id']}/vr-device", token=alice["token"]))["device"]["headsetModel"] == "Meta Quest 3"

    # Toggle public -> visible to others; delete resets profile
    ok(req("PATCH", "/api/me/vr-device", {"visibility": "public"}, token=alice["token"]))
    assert ok(req("GET", f"/api/users/{alice['user']['id']}/vr-device", token=bob["token"]))["device"]["headsetModel"] == "Meta Quest 3"

    # Create VR report linked to a real post of same game
    post = ok(req("POST", "/api/posts", {
        "boardId": 1, "gameId": 101, "title": "星轨 VR 实测帖", "content": "画面表现"
    }, token=alice["token"]))["post"]
    err(req("POST", "/api/vr-reports", {
        "gameId": 102, "postId": post["id"], "headsetModel": "Meta Quest 3", "summary": "跨游戏绑定应拒绝"
    }, token=alice["token"]), "INVALID_POST")

    rep = ok(req("POST", "/api/vr-reports", {
        "gameId": 101,
        "postId": post["id"],
        "headsetModel": "Meta Quest 3",
        "connectionMode": "pcvr_wireless",
        "playPosture": "standing",
        "tags": ["清晰", "流畅", "清晰"],
        "summary": "无线串流 90Hz 画面清晰无卡顿",
    }, token=alice["token"]))["report"]
    assert rep["id"] == 1 and rep["tags"] == ["清晰", "流畅"] and rep["sourcePostValid"] is True

    # Duplicate report rejected
    err(req("POST", "/api/vr-reports", {
        "gameId": 101,
        "headsetModel": "Meta Quest 3",
        "summary": "无线串流 90Hz 画面清晰无卡顿",
    }, token=alice["token"]), "DUPLICATE_VR_REPORT")

    # Filter by gameId, headset, tag
    listed = ok(req("GET", f"/api/vr-reports?gameId=101&headset=Quest&tag={urllib.parse.quote('清晰')}"))
    assert listed["total"] == 1 and listed["reports"][0]["id"] == rep["id"]

    # Unauthorized edit/delete rejected
    err(req("PATCH", f"/api/vr-reports/{rep['id']}", {"summary": "越权修改"}, token=bob["token"]), "FORBIDDEN")
    err(req("DELETE", f"/api/vr-reports/{rep['id']}", {}, token=bob["token"]), "FORBIDDEN")

    # Deleting linked post marks sourcePostDeleted cleanly without deleting report
    ok(req("DELETE", f"/api/posts/{post['id']}", {}, token=alice["token"]))
    after_del_post = ok(req("GET", "/api/vr-reports?gameId=101"))["reports"][0]
    assert after_del_post["sourcePostValid"] is False and after_del_post["sourcePostDeleted"] is True

    # Owner deletes report & device profile
    ok(req("DELETE", f"/api/vr-reports/{rep['id']}", {}, token=alice["token"]))
    assert ok(req("GET", "/api/vr-reports?gameId=101"))["total"] == 0
    ok(req("DELETE", "/api/me/vr-device", {}, token=alice["token"]))
    assert ok(req("GET", "/api/me/vr-device", token=alice["token"]))["device"]["headsetModel"] == ""


def test_02_schedule_conflicts_waitlist_and_ics():
    ok(req("POST", "/api/reset", {}))
    alice = register("sch_alice", "日程甲")
    bob = register("sch_bob", "日程乙")
    carol = register("sch_carol", "日程丙")

    err(req("GET", "/api/me/schedule"), "AUTH_REQUIRED")
    err(req("GET", "/api/me/schedule/ics"), "AUTH_REQUIRED")

    # Squad 1: 20:00-22:00 (capacity 2), Squad 2: 21:00-23:00 (overlaps), Squad 3: 22:00-23:30 (adjacent to sq1 -> no conflict with sq1)
    sq1 = ok(req("POST", "/api/posts", {
        "boardId": 4, "gameId": 103, "title": "日程车队A", "content": "20-22点",
        "squad": {"capacity": 2, "captainRole": "输出", "neededRoles": [{"role": "辅助", "count": 1}], "startTime": "2026-12-16T20:00", "endTime": "2026-12-16T22:00"}
    }, token=alice["token"]))["post"]
    sq2 = ok(req("POST", "/api/posts", {
        "boardId": 4, "gameId": 101, "title": "日程车队B重叠", "content": "21-23点",
        "squad": {"capacity": 2, "captainRole": "坦克", "neededRoles": [{"role": "输出", "count": 1}], "startTime": "2026-12-16T21:00", "endTime": "2026-12-16T23:00"}
    }, token=alice["token"]))["post"]
    sq3 = ok(req("POST", "/api/posts", {
        "boardId": 4, "gameId": 106, "title": "日程车队C相邻", "content": "22-23:30",
        "squad": {"capacity": 2, "captainRole": "输出", "neededRoles": [{"role": "辅助", "count": 1}], "startTime": "2026-12-16T22:00", "endTime": "2026-12-16T23:30"}
    }, token=bob["token"]))["post"]

    # Bob applies to sq1 -> pending appears in Bob's schedule -> Alice approves -> full
    app_b = ok(req("POST", f"/api/posts/{sq1['id']}/squad/apply", {"role": "辅助"}, token=bob["token"]))["application"]
    sch_bob_pending = ok(req("GET", "/api/me/schedule", token=bob["token"]))
    ev_sq1_bob = next(e for e in sch_bob_pending["events"] if e["postId"] == sq1["id"])
    assert ev_sq1_bob["relation"] == "pending"
    # Adjacent [20:00,22:00) and [22:00,23:30) MUST NOT conflict!
    assert ev_sq1_bob["conflicts"] == [], ev_sq1_bob

    ok(req("POST", f"/api/posts/{sq1['id']}/squad/applications/{app_b['id']}/decide", {"decision": "approve"}, token=alice["token"]))

    # Alice has overlap conflict between sq1 and sq2
    sch_a = ok(req("GET", "/api/me/schedule", token=alice["token"]))
    assert sch_a["conflictCount"] == 2
    assert any(c["postId"] == sq2["id"] for c in next(e for e in sch_a["events"] if e["postId"] == sq1["id"])["conflicts"])

    # Waitlist on full squad sq1: Carol joins -> Bob leaves -> Captain promotes Carol
    err(req("POST", f"/api/schedule/events/{sq2['id']}/waitlist", {"role": "输出"}, token=carol["token"]), "SQUAD_NOT_FULL")
    wl = ok(req("POST", f"/api/schedule/events/{sq1['id']}/waitlist", {"role": "辅助", "note": "随时可补"}, token=carol["token"]))["entry"]
    err(req("POST", f"/api/schedule/events/{sq1['id']}/waitlist", {"role": "辅助"}, token=carol["token"]), "ALREADY_WAITLISTED")
    ok(req("POST", f"/api/posts/{sq1['id']}/squad/leave", {}, token=bob["token"]))
    promo = ok(req("POST", f"/api/schedule/events/{sq1['id']}/waitlist/{wl['id']}/promote", {}, token=alice["token"]))
    assert promo["promotedUserId"] == carol["user"]["id"] and promo["post"]["recruitStatus"] == "full"

    # Captain reschedules sq2 cleanly; non-captain blocked
    err(req("PATCH", f"/api/schedule/events/{sq2['id']}/time", {"startTime": "2026-12-17T20:00", "endTime": "2026-12-17T22:00"}, token=bob["token"]), "FORBIDDEN")
    ok(req("PATCH", f"/api/schedule/events/{sq2['id']}/time", {"startTime": "2026-12-17T20:00", "endTime": "2026-12-17T22:00"}, token=alice["token"]))
    assert ok(req("GET", "/api/me/schedule", token=alice["token"]))["conflictCount"] == 0

    # ICS export contains valid VCALENDAR & VEVENT
    ics_res = ok(req("GET", "/api/me/schedule/ics", token=alice["token"]))
    assert ics_res["eventCount"] == 2 and "BEGIN:VCALENDAR" in ics_res["ics"] and "BEGIN:VEVENT" in ics_res["ics"]

    # Cancel event prevents further rescheduling
    ok(req("POST", f"/api/schedule/events/{sq2['id']}/cancel", {"reason": "临时有事"}, token=alice["token"]))
    err(req("PATCH", f"/api/schedule/events/{sq2['id']}/time", {"startTime": "2026-12-18T20:00", "endTime": "2026-12-18T22:00"}, token=alice["token"]), "EVENT_CANCELLED")


def test_03_game_community_hub():
    ok(req("POST", "/api/reset", {}))
    alice = register("hub_alice", "中心甲")
    bob = register("hub_bob", "中心乙")

    err(req("GET", "/api/games/9999/hub"), "NOT_FOUND")
    p103 = ok(req("POST", "/api/posts", {"boardId": 2, "gameId": 103, "title": "峡谷聚合攻略", "content": "正文"}, token=alice["token"]))["post"]
    ok(req("POST", "/api/posts", {"boardId": 2, "gameId": 101, "title": "星轨无关帖", "content": "不应串到103"}, token=alice["token"]))
    ok(req("POST", "/api/vr-reports", {"gameId": 103, "headsetModel": "Pico 4", "summary": "峡谷体验流畅"}, token=alice["token"]))

    # Guest & logged-in user can read hub; posts strictly scoped to gameId=103
    hub_guest = ok(req("GET", "/api/games/103/hub"))
    assert hub_guest["game"]["id"] == 103
    assert any(p["id"] == p103["id"] for p in hub_guest["sections"]["guides"])
    assert all(p["gameId"] == 103 for p in hub_guest["sections"]["guides"])
    assert len(hub_guest["sections"]["reports"]) == 1

    # Post deletion immediately reflects in hub
    ok(req("DELETE", f"/api/posts/{p103['id']}", {}, token=alice["token"]))
    hub_after = ok(req("GET", "/api/games/103/hub", token=bob["token"]))
    assert all(p["id"] != p103["id"] for p in hub_after["sections"]["guides"])


def test_04_safety_governance_and_privacy():
    ok(req("POST", "/api/reset", {}))
    alice = register("safe_alice", "治理甲")
    bob = register("safe_bob", "治理乙")

    p_a = ok(req("POST", "/api/posts", {"boardId": 1, "gameId": 101, "title": "甲的帖子", "content": "剧情内容"}, token=alice["token"]))["post"]
    rep_a = ok(req("POST", "/api/vr-reports", {"gameId": 101, "headsetModel": "Quest 3", "summary": "甲的报告"}, token=alice["token"]))["report"]

    # Self-block & self-report rejected
    err(req("POST", "/api/me/safety/blocks", {"userId": alice["user"]["id"]}, token=alice["token"]), "CANNOT_BLOCK_SELF")
    err(req("POST", "/api/me/safety/reports", {"targetType": "post", "targetId": p_a["id"], "reason": "spam"}, token=alice["token"]), "CANNOT_REPORT_OWN")

    # Bob blocks Alice, hides p_a, sets spoilerMode=show, submits report (duplicate rejected)
    ok(req("POST", "/api/me/safety/blocks", {"userId": alice["user"]["id"]}, token=bob["token"]))
    err(req("POST", "/api/me/safety/blocks", {"userId": alice["user"]["id"]}, token=bob["token"]), "ALREADY_BLOCKED")
    ok(req("POST", "/api/me/safety/hidden-posts", {"postId": p_a["id"]}, token=bob["token"]))
    ok(req("PATCH", "/api/me/safety/preferences", {"spoilerMode": "show"}, token=bob["token"]))
    sr = ok(req("POST", "/api/me/safety/reports", {"targetType": "post", "targetId": p_a["id"], "reason": "spoiler", "detail": "含剧透"}, token=bob["token"]))["report"]
    err(req("POST", "/api/me/safety/reports", {"targetType": "post", "targetId": p_a["id"], "reason": "spoiler"}, token=bob["token"]), "DUPLICATE_REPORT")

    # Blocking hides Alice's VR report in Bob's VR list, while core GET /api/posts remains strictly unchanged!
    assert ok(req("GET", "/api/vr-reports?gameId=101", token=bob["token"]))["total"] == 0
    assert ok(req("GET", "/api/vr-reports?gameId=101"))["total"] == 1
    assert ok(req("GET", "/api/posts", token=bob["token"]))["total"] == 1

    # Unblock & unhide + scoped private data clear
    ok(req("DELETE", f"/api/me/safety/blocks/{alice['user']['id']}", {}, token=bob["token"]))
    ok(req("DELETE", f"/api/me/safety/hidden-posts/{p_a['id']}", {}, token=bob["token"]))
    assert ok(req("GET", "/api/vr-reports?gameId=101", token=bob["token"]))["total"] == 1
    assert len(ok(req("GET", "/api/me/safety/reports", token=bob["token"]))["reports"]) == 1
    err(req("POST", "/api/me/safety/clear-private-data", {"scopes": []}, token=bob["token"]), "INVALID_SCOPE")
    ok(req("POST", "/api/me/safety/clear-private-data", {"scopes": ["safety_prefs", "safety_reports"]}, token=bob["token"]))
    assert ok(req("GET", "/api/me/safety/reports", token=bob["token"]))["reports"] == []
    assert sr["id"] == 1 and rep_a["id"] == 1


def test_05_game_subscriptions_and_personal_feed():
    ok(req("POST", "/api/reset", {}))
    alice = register("feed_alice", "动态甲")
    bob = register("feed_bob", "动态乙")

    err(req("GET", "/api/me/game-subscriptions"), "AUTH_REQUIRED")
    err(req("GET", "/api/me/feed"), "AUTH_REQUIRED")
    err(req("POST", "/api/me/game-subscriptions", {"gameId": 9999}, token=bob["token"]), "INVALID_GAME")

    sub = ok(req("POST", "/api/me/game-subscriptions", {"gameId": 103}, token=bob["token"]))
    assert sub["gameIds"] == [103]
    err(req("POST", "/api/me/game-subscriptions", {"gameId": 103}, token=bob["token"]), "ALREADY_SUBSCRIBED")

    # Alice publishes a post in subscribed game 103 and an unsubscribed game 102
    p103 = ok(req("POST", "/api/posts", {"boardId": 2, "gameId": 103, "title": "峡谷新版本攻略", "content": "内容"}, token=alice["token"]))["post"]
    ok(req("POST", "/api/posts", {"boardId": 2, "gameId": 102, "title": "农场无关更新", "content": "内容"}, token=alice["token"]))

    feed = ok(req("GET", "/api/me/feed", token=bob["token"]))
    assert len(feed["items"]) == 1 and feed["items"][0]["postId"] == p103["id"]
    assert feed["unreadCount"] == 1
    # Core /api/notifications MUST stay untouched by subscription feed!
    assert ok(req("GET", "/api/notifications", token=bob["token"]))["notifications"] == []

    # Mark feed read -> unreadCount drops to 0
    marked = ok(req("POST", "/api/me/feed/read", {"all": True}, token=bob["token"]))
    assert marked["unreadCount"] == 0

    # Unsubscribe removes 103 cleanly; reset wipes all NV-EXT state
    ok(req("DELETE", "/api/me/game-subscriptions/103", {}, token=bob["token"]))
    assert ok(req("GET", "/api/me/game-subscriptions", token=bob["token"]))["gameIds"] == []
    ok(req("POST", "/api/reset", {}))


def main():
    suites = [
        ("NV-EXT 01: VR 设备档案与体验报告", test_01_vr_device_and_reports),
        ("NV-EXT 02: 游戏活动日程、冲突检测、候补与 ICS 导出", test_02_schedule_conflicts_waitlist_and_ics),
        ("NV-EXT 03: 游戏专属社区中心聚合", test_03_game_community_hub),
        ("NV-EXT 04: 轻量社区治理与隐私数据清理", test_04_safety_governance_and_privacy),
        ("NV-EXT 05: 游戏订阅与个人动态隔离", test_05_game_subscriptions_and_personal_feed),
    ]
    for name, fn in suites:
        fn()
        print(f"[PASS] {name}")
    print(f"NV-EXT 独立接口回归通过：{len(suites)}/{len(suites)} 模块。")


if __name__ == "__main__":
    main()
