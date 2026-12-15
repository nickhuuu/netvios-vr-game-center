"""公开样例与完整契约自测：运行中的服务默认位于 http://127.0.0.1:8000。

默认运行保持原公开样例流程不变；附加 --full 参数运行全量 TDD 契约与边界断言。
可设置 BASE_URL 指向预览服务。此脚本只用 Python 标准库。
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


BASE_URL = os.environ.get("BASE_URL", "http://127.0.0.1:8000").rstrip("/")


def request(method, path, body=None, token=None):
    data = None if body is None else json.dumps(body, ensure_ascii=False).encode("utf-8")
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(BASE_URL + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            assert response.status == 200, (path, response.status)
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise AssertionError(f"{method} {path}: HTTP {error.code}, {error.read().decode('utf-8')}") from error


def expect_ok(value):
    assert value.get("ok") is True, value
    return value


def expect_err(value, expected_error):
    assert value.get("ok") is False, f"Expected error {expected_error}, got: {value}"
    assert value.get("error") == expected_error, f"Expected {expected_error}, got: {value}"
    return value


def assert_public_user(user):
    assert isinstance(user, dict), user
    assert set(["id", "username", "nickname"]).issubset(user.keys()), user
    for forbidden in ("password", "passwordHash", "passwordSalt", "salt", "hash"):
        assert forbidden not in user, f"Sensitive field leaked: {forbidden} in {user}"


def run_sample():
    expect_ok(request("GET", "/health"))
    games = expect_ok(request("GET", "/api/games"))["games"]
    boards = expect_ok(request("GET", "/api/boards"))["boards"]
    assert len(games) >= 2 and len(boards) >= 2
    found = expect_ok(request("GET", "/api/games/search?q=%E7%AD%96%E7%95%A5"))["games"]
    assert found and all("策略" in [game["name"], game["genre"], *game["tags"]] for game in found)
    expect_ok(request("POST", "/api/reset", {}))

    alice = expect_ok(request("POST", "/api/auth/register", {
        "username": "Alice_1", "password": "pass12345", "nickname": "小艾"
    }))
    bob = expect_ok(request("POST", "/api/auth/register", {
        "username": "bob_2", "password": "pass67890", "nickname": "小波"
    }))
    assert alice["user"]["id"] == 1 and alice["user"]["username"] == "alice_1"
    post = expect_ok(request("POST", "/api/posts", {
        "boardId": boards[0]["id"], "gameId": games[0]["id"],
        "title": "  新手心得  ", "content": "这款游戏的第一关很好玩"
    }, alice["token"]))["post"]
    assert post["id"] == 1 and post["title"] == "新手心得"
    comment = expect_ok(request("POST", f"/api/posts/{post['id']}/comments", {
        "parentId": None, "content": "感谢分享"
    }, bob["token"]))
    assert comment["post"]["commentCount"] == 1
    notifications = expect_ok(request("GET", "/api/notifications", token=alice["token"]))
    assert notifications["unreadCount"] == 1
    assert notifications["notifications"][0]["type"] == "COMMENT"
    listed = expect_ok(request("GET", "/api/posts?q=%E6%96%B0%E6%89%8B"))
    assert listed["total"] == 1 and listed["posts"][0]["id"] == post["id"]
    print("公开样例通过：连接、游戏搜索、注册、发帖、跟帖、通知、帖子搜索。")


def test_auth_and_profile():
    expect_ok(request("POST", "/api/reset", {}))
    games = expect_ok(request("GET", "/api/games"))["games"]
    boards = expect_ok(request("GET", "/api/boards"))["boards"]

    # 1. Invalid registrations must fail without consuming IDs
    expect_err(request("POST", "/api/auth/register", {"username": "ab", "password": "pass12345", "nickname": "A"}), "INVALID_USERNAME")
    expect_err(request("POST", "/api/auth/register", {"username": "a" * 21, "password": "pass12345", "nickname": "A"}), "INVALID_USERNAME")
    expect_err(request("POST", "/api/auth/register", {"username": "bad-name", "password": "pass12345", "nickname": "A"}), "INVALID_USERNAME")
    expect_err(request("POST", "/api/auth/register", {"username": " alice ", "password": "pass12345", "nickname": "A"}), "INVALID_USERNAME")
    expect_err(request("POST", "/api/auth/register", {"username": "valid_1", "password": "1234567", "nickname": "A"}), "INVALID_PASSWORD")
    expect_err(request("POST", "/api/auth/register", {"username": "valid_1", "password": "x" * 65, "nickname": "A"}), "INVALID_PASSWORD")
    expect_err(request("POST", "/api/auth/register", {"username": "valid_1", "password": "pass12345", "nickname": "   "}), "INVALID_NICKNAME")
    expect_err(request("POST", "/api/auth/register", {"username": "valid_1", "password": "pass12345", "nickname": "n" * 31}), "INVALID_NICKNAME")

    # 2. Password is NOT trimmed; nickname trims only half-width ASCII spaces; username stored lowercase
    alice = expect_ok(request("POST", "/api/auth/register", {
        "username": "Alice_01",
        "password": "  pass1234  ",
        "nickname": "  小 艾  "
    }))
    assert_public_user(alice["user"])
    assert alice["user"]["id"] == 1
    assert alice["user"]["username"] == "alice_01"
    assert alice["user"]["nickname"] == "小 艾"
    assert isinstance(alice["token"], str) and len(alice["token"]) >= 16

    # Duplicate username (case-insensitive) does not consume ID
    expect_err(request("POST", "/api/auth/register", {"username": "ALICE_01", "password": "pass12345", "nickname": "别人"}), "USERNAME_TAKEN")

    # Exact boundary lengths: username 3 & 20, password 8 & 64, nickname 1 & 30
    bob = expect_ok(request("POST", "/api/auth/register", {
        "username": "b_2",
        "password": "p" * 8,
        "nickname": " B "
    }))
    assert bob["user"]["id"] == 2 and bob["user"]["nickname"] == "B"
    charlie = expect_ok(request("POST", "/api/auth/register", {
        "username": "C" + "0" * 19,
        "password": "q" * 64,
        "nickname": "  " + ("名" * 30) + "  "
    }))
    assert charlie["user"]["id"] == 3 and len(charlie["user"]["nickname"]) == 30

    # 3. Login: password NOT trimmed, username case-insensitive, multi-token session
    expect_err(request("POST", "/api/auth/login", {"username": "alice_01", "password": "pass1234"}), "INVALID_CREDENTIALS")
    expect_err(request("POST", "/api/auth/login", {"username": "no_such", "password": "  pass1234  "}), "INVALID_CREDENTIALS")
    alice_login2 = expect_ok(request("POST", "/api/auth/login", {"username": "ALICE_01", "password": "  pass1234  "}))
    assert_public_user(alice_login2["user"])
    assert alice_login2["token"] != alice["token"]

    # Logout invalidates only the current token
    expect_err(request("POST", "/api/auth/logout", {}), "AUTH_REQUIRED")
    expect_err(request("POST", "/api/auth/logout", {}, token="bad-token"), "INVALID_TOKEN")
    expect_ok(request("POST", "/api/auth/logout", {}, token=alice["token"]))
    expect_err(request("GET", "/api/me", token=alice["token"]), "INVALID_TOKEN")
    me = expect_ok(request("GET", "/api/me", token=alice_login2["token"]))
    assert_public_user(me["user"])
    assert me["user"]["id"] == 1

    # Public read endpoints: allow anonymous, reject invalid/revoked token with INVALID_TOKEN
    pub_user = expect_ok(request("GET", "/api/users/1"))
    assert_public_user(pub_user["user"])
    expect_err(request("GET", "/api/users/999"), "NOT_FOUND")
    expect_err(request("GET", "/api/users/1", token="invalid-tok"), "INVALID_TOKEN")
    expect_err(request("GET", "/api/users/1", token=alice["token"]), "INVALID_TOKEN")
    expect_err(request("GET", "/api/posts", token="invalid-tok"), "INVALID_TOKEN")
    expect_err(request("GET", "/api/posts", token=alice["token"]), "INVALID_TOKEN")

    # Update nickname does not change historical authorId
    post = expect_ok(request("POST", "/api/posts", {
        "boardId": boards[0]["id"], "gameId": games[0]["id"],
        "title": "原帖", "content": "正文"
    }, token=alice_login2["token"]))["post"]
    expect_err(request("PATCH", "/api/me", {"nickname": "   "}, token=alice_login2["token"]), "INVALID_NICKNAME")
    updated = expect_ok(request("PATCH", "/api/me", {"nickname": "  新小艾  "}, token=alice_login2["token"]))
    assert_public_user(updated["user"])
    assert updated["user"]["nickname"] == "新小艾"
    detail = expect_ok(request("GET", f"/api/posts/{post['id']}"))
    assert detail["post"]["authorId"] == 1
    expect_err(request("GET", f"/api/posts/{post['id']}", token="bad-tok"), "INVALID_TOKEN")

    # Password change invalidates ALL existing tokens of that user, not other users
    alice_login3 = expect_ok(request("POST", "/api/auth/login", {"username": "alice_01", "password": "  pass1234  "}))
    expect_err(request("PATCH", "/api/me/password", {"oldPassword": "wrongpass", "newPassword": "newpass123"}, token=alice_login2["token"]), "OLD_PASSWORD_MISMATCH")
    expect_err(request("PATCH", "/api/me/password", {"oldPassword": "  pass1234  ", "newPassword": "short"}, token=alice_login2["token"]), "INVALID_PASSWORD")
    expect_ok(request("GET", "/api/me", token=alice_login2["token"]))
    expect_ok(request("PATCH", "/api/me/password", {"oldPassword": "  pass1234  ", "newPassword": "newPass!2026"}, token=alice_login2["token"]))
    expect_err(request("GET", "/api/me", token=alice_login2["token"]), "INVALID_TOKEN")
    expect_err(request("GET", "/api/me", token=alice_login3["token"]), "INVALID_TOKEN")
    expect_ok(request("GET", "/api/me", token=bob["token"]))
    expect_err(request("POST", "/api/auth/login", {"username": "alice_01", "password": "  pass1234  "}), "INVALID_CREDENTIALS")
    alice_new = expect_ok(request("POST", "/api/auth/login", {"username": "alice_01", "password": "newPass!2026"}))
    assert alice_new["user"]["id"] == 1


def test_posts_search_sort_pagination():
    expect_ok(request("POST", "/api/reset", {}))
    games = expect_ok(request("GET", "/api/games"))["games"]
    boards = expect_ok(request("GET", "/api/boards"))["boards"]
    g1, g2 = games[0]["id"], games[1]["id"]
    b1, b2 = boards[0]["id"], boards[1]["id"]

    alice = expect_ok(request("POST", "/api/auth/register", {"username": "alice", "password": "password1", "nickname": "甲"}))
    bob = expect_ok(request("POST", "/api/auth/register", {"username": "bob", "password": "password2", "nickname": "乙"}))

    # Auth & validation failures do not consume post ID
    expect_err(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "t", "content": "c"}), "AUTH_REQUIRED")
    expect_err(request("POST", "/api/posts", {"boardId": 999, "gameId": g1, "title": "t", "content": "c"}, token=alice["token"]), "INVALID_BOARD")
    expect_err(request("POST", "/api/posts", {"boardId": b1, "gameId": 9999, "title": "t", "content": "c"}, token=alice["token"]), "INVALID_GAME")
    expect_err(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "   ", "content": "c"}, token=alice["token"]), "INVALID_TITLE")
    expect_err(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "t" * 81, "content": "c"}, token=alice["token"]), "INVALID_TITLE")
    expect_err(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "t", "content": "   "}, token=alice["token"]), "INVALID_CONTENT")
    expect_err(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "t", "content": "c" * 3001}, token=alice["token"]), "INVALID_CONTENT")

    # Create 3 target posts in (g1, b1) with "Raid" in title or content
    p1 = expect_ok(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "  Raid 攻略  ", "content": "首领机制"}, token=alice["token"]))["post"]
    p2 = expect_ok(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "副本心得", "content": "  昨晚 rAiD 很顺利  "}, token=alice["token"]))["post"]
    p3 = expect_ok(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": "周末RAID招募", "content": "欢迎新手"}, token=bob["token"]))["post"]
    assert [p1["id"], p2["id"], p3["id"]] == [1, 2, 3]
    assert p1["title"] == "Raid 攻略" and p2["content"] == "昨晚 rAiD 很顺利"

    # Distractors: different game or different board
    expect_ok(request("POST", "/api/posts", {"boardId": b1, "gameId": g2, "title": "Raid 干扰游戏", "content": "x"}, token=alice["token"]))
    expect_ok(request("POST", "/api/posts", {"boardId": b2, "gameId": g1, "title": "Raid 干扰版块", "content": "x"}, token=alice["token"]))

    # Comment counts: p1 -> 2, p2 -> 2, p3 -> 0
    expect_ok(request("POST", "/api/posts/1/comments", {"parentId": None, "content": "c1"}, token=bob["token"]))
    expect_ok(request("POST", "/api/posts/1/comments", {"parentId": 1, "content": "c2"}, token=alice["token"]))
    expect_ok(request("POST", "/api/posts/2/comments", {"parentId": None, "content": "c3"}, token=bob["token"]))
    expect_ok(request("POST", "/api/posts/2/comments", {"parentId": None, "content": "c4"}, token=alice["token"]))

    q = urllib.parse.quote("  rAiD  ")
    hot = expect_ok(request("GET", f"/api/posts?q={q}&gameId={g1}&boardId={b1}&sort=hot"))
    assert hot["total"] == 3 and [p["id"] for p in hot["posts"]] == [2, 1, 3], hot

    latest = expect_ok(request("GET", f"/api/posts?q={q}&gameId={g1}&boardId={b1}&sort=latest"))
    assert latest["total"] == 3 and [p["id"] for p in latest["posts"]] == [3, 2, 1], latest

    paged = expect_ok(request("GET", f"/api/posts?q={q}&gameId={g1}&boardId={b1}&sort=hot&page=2&pageSize=2"))
    assert paged["total"] == 3 and [p["id"] for p in paged["posts"]] == [3], paged

    # Chinese exact match & blank query returns all
    zh = expect_ok(request("GET", f"/api/posts?q={urllib.parse.quote('首领机制')}"))
    assert zh["total"] == 1 and zh["posts"][0]["id"] == 1
    blank_q = expect_ok(request("GET", "/api/posts?q=%20%20%20"))
    assert blank_q["total"] == 5

    # Half-width space trimming preserves internal characters (newlines/tabs)
    multiline = expect_ok(request("POST", "/api/posts", {
        "boardId": b1, "gameId": g1, "title": "  多行\t标题  ", "content": "  第一行\n第二行  "
    }, token=alice["token"]))["post"]
    assert multiline["title"] == "多行\t标题" and multiline["content"] == "第一行\n第二行"
    expect_ok(request("DELETE", f"/api/posts/{multiline['id']}", {}, token=alice["token"]))

    # Edit & permissions
    expect_err(request("PATCH", "/api/posts/1", {"title": "改", "content": "改"}, token=bob["token"]), "FORBIDDEN")
    expect_err(request("PATCH", "/api/posts/999", {"title": "改", "content": "改"}, token=alice["token"]), "NOT_FOUND")
    expect_err(request("PATCH", "/api/posts/1", {"title": "   ", "content": "改"}, token=alice["token"]), "INVALID_TITLE")
    edited = expect_ok(request("PATCH", "/api/posts/1", {"title": "  " + "A" * 80 + "  ", "content": "B" * 3000}, token=alice["token"]))["post"]
    assert edited["id"] == 1 and edited["boardId"] == b1 and edited["gameId"] == g1 and edited["authorId"] == 1 and edited["commentCount"] == 2
    assert len(edited["title"]) == 80 and len(edited["content"]) == 3000

    # Delete permissions
    expect_err(request("DELETE", "/api/posts/1", {}, token=bob["token"]), "FORBIDDEN")
    expect_err(request("DELETE", "/api/posts/999", {}, token=alice["token"]), "NOT_FOUND")
    expect_err(request("GET", "/api/posts/999"), "NOT_FOUND")

    # Pagination default 10 & max cap 50
    expect_ok(request("POST", "/api/reset", {}))
    u = expect_ok(request("POST", "/api/auth/register", {"username": "pager", "password": "password1", "nickname": "分页"}))
    for i in range(55):
        expect_ok(request("POST", "/api/posts", {"boardId": b1, "gameId": g1, "title": f"P{i + 1}", "content": "body"}, token=u["token"]))
    default_page = expect_ok(request("GET", "/api/posts"))
    assert default_page["total"] == 55 and len(default_page["posts"]) == 10
    assert default_page["posts"][0]["id"] == 55 and default_page["posts"][-1]["id"] == 46
    capped = expect_ok(request("GET", "/api/posts?page=1&pageSize=80"))
    assert capped["total"] == 55 and len(capped["posts"]) == 50
    page2_capped = expect_ok(request("GET", "/api/posts?page=2&pageSize=80"))
    assert page2_capped["total"] == 55 and len(page2_capped["posts"]) == 5


def test_comments_follow_bookmark():
    expect_ok(request("POST", "/api/reset", {}))
    games = expect_ok(request("GET", "/api/games"))["games"]
    boards = expect_ok(request("GET", "/api/boards"))["boards"]

    a = expect_ok(request("POST", "/api/auth/register", {"username": "u_a", "password": "password1", "nickname": "甲"}))
    b = expect_ok(request("POST", "/api/auth/register", {"username": "u_b", "password": "password2", "nickname": "乙"}))
    c = expect_ok(request("POST", "/api/auth/register", {"username": "u_c", "password": "password3", "nickname": "丙"}))

    p1 = expect_ok(request("POST", "/api/posts", {"boardId": boards[0]["id"], "gameId": games[0]["id"], "title": "T1", "content": "C1"}, token=a["token"]))["post"]
    p2 = expect_ok(request("POST", "/api/posts", {"boardId": boards[0]["id"], "gameId": games[0]["id"], "title": "T2", "content": "C2"}, token=a["token"]))["post"]

    # Comment validation & cross-post parent must fail without consuming ID
    expect_err(request("POST", "/api/posts/999/comments", {"parentId": None, "content": "hi"}, token=b["token"]), "NOT_FOUND")
    expect_err(request("POST", "/api/posts/1/comments", {"parentId": None, "content": "   "}, token=b["token"]), "INVALID_CONTENT")
    expect_err(request("POST", "/api/posts/1/comments", {"parentId": None, "content": "x" * 1001}, token=b["token"]), "INVALID_CONTENT")
    expect_err(request("POST", "/api/posts/1/comments", {"parentId": 99, "content": "hi"}, token=b["token"]), "INVALID_PARENT")

    c1 = expect_ok(request("POST", "/api/posts/1/comments", {"parentId": None, "content": "  " + "x" * 1000 + "  "}, token=b["token"]))["comment"]
    assert c1["id"] == 1 and len(c1["content"]) == 1000

    # Cross-post parentId rejected without consuming ID
    expect_err(request("POST", "/api/posts/2/comments", {"parentId": c1["id"], "content": "跨帖回复"}, token=c["token"]), "INVALID_PARENT")
    c2 = expect_ok(request("POST", "/api/posts/1/comments", {"parentId": c1["id"], "content": "二层"}, token=c["token"]))["comment"]
    assert c2["id"] == 2
    c3 = expect_ok(request("POST", "/api/posts/1/comments", {"parentId": c2["id"], "content": "三层"}, token=b["token"]))["comment"]
    c4 = expect_ok(request("POST", "/api/posts/1/comments", {"parentId": None, "content": "兄弟顶层"}, token=c["token"]))["comment"]
    assert [c3["id"], c4["id"]] == [3, 4]

    # Wrong postId on delete returns NOT_FOUND
    expect_err(request("DELETE", f"/api/posts/2/comments/{c1['id']}", {}, token=a["token"]), "NOT_FOUND")
    # Third party cannot delete c1 (author is b, post author is a)
    expect_err(request("DELETE", f"/api/posts/1/comments/{c1['id']}", {}, token=c["token"]), "FORBIDDEN")
    # Post author can delete c1 + descendants (c1, c2, c3), leaving c4 intact
    after_del = expect_ok(request("DELETE", f"/api/posts/1/comments/{c1['id']}", {}, token=a["token"]))
    assert after_del["post"]["commentCount"] == 1
    detail = expect_ok(request("GET", "/api/posts/1"))
    assert [cm["id"] for cm in detail["comments"]] == [4]
    # Next comment ID is 5 (not reused)
    c5 = expect_ok(request("POST", "/api/posts/1/comments", {"parentId": 4, "content": "接力"}, token=b["token"]))["comment"]
    assert c5["id"] == 5

    # Follow & Bookmark
    expect_err(request("POST", "/api/posts/999/follow", {}, token=b["token"]), "NOT_FOUND")
    expect_err(request("DELETE", "/api/posts/1/follow", {}, token=b["token"]), "NOT_FOLLOWING")
    expect_err(request("DELETE", "/api/posts/1/bookmark", {}, token=b["token"]), "NOT_BOOKMARKED")

    f1 = expect_ok(request("POST", "/api/posts/1/follow", {}, token=b["token"]))["post"]
    assert f1["following"] is True and f1["bookmarked"] is False
    expect_err(request("POST", "/api/posts/1/follow", {}, token=b["token"]), "ALREADY_FOLLOWING")
    f2 = expect_ok(request("POST", "/api/posts/2/follow", {}, token=b["token"]))["post"]
    assert f2["following"] is True

    bm1 = expect_ok(request("POST", "/api/posts/1/bookmark", {}, token=b["token"]))["post"]
    assert bm1["following"] is True and bm1["bookmarked"] is True
    expect_err(request("POST", "/api/posts/1/bookmark", {}, token=b["token"]), "ALREADY_BOOKMARKED")
    expect_ok(request("POST", "/api/posts/2/bookmark", {}, token=b["token"]))

    # Anonymous viewer sees false/false; B sees true/true; C sees false/false
    anon_p1 = expect_ok(request("GET", "/api/posts/1"))["post"]
    assert anon_p1["following"] is False and anon_p1["bookmarked"] is False
    c_p1 = expect_ok(request("GET", "/api/posts/1", token=c["token"]))["post"]
    assert c_p1["following"] is False and c_p1["bookmarked"] is False
    b_p1 = expect_ok(request("GET", "/api/posts/1", token=b["token"]))["post"]
    assert b_p1["following"] is True and b_p1["bookmarked"] is True

    # Following and bookmarks lists ordered by post id DESC
    following_list = expect_ok(request("GET", "/api/me/following", token=b["token"]))["posts"]
    bookmarks_list = expect_ok(request("GET", "/api/me/bookmarks", token=b["token"]))["posts"]
    assert [p["id"] for p in following_list] == [2, 1]
    assert [p["id"] for p in bookmarks_list] == [2, 1]

    # Optional activity must reflect the newest surviving comment without changing default fields/order.
    assert all("latestComment" not in p for p in following_list + bookmarks_list)
    def activity():
        return expect_ok(request("GET", "/api/me/following?activity=1", token=b["token"]))["posts"]

    preview = activity()
    assert [p["id"] for p in preview] == [2, 1]
    assert preview[0]["latestComment"] is None and preview[1]["latestComment"] == c5
    expect_ok(request("DELETE", "/api/posts/1/comments/5", {}, token=b["token"]))
    assert activity()[1]["latestComment"] == c4
    expect_ok(request("DELETE", "/api/posts/1/comments/4", {}, token=a["token"]))
    assert activity()[1]["latestComment"] is None

    # Cancel and re-create
    expect_ok(request("DELETE", "/api/posts/1/follow", {}, token=b["token"]))
    expect_err(request("DELETE", "/api/posts/1/follow", {}, token=b["token"]), "NOT_FOLLOWING")
    expect_ok(request("POST", "/api/posts/1/follow", {}, token=b["token"]))
    expect_ok(request("DELETE", "/api/posts/1/bookmark", {}, token=b["token"]))
    expect_err(request("DELETE", "/api/posts/1/bookmark", {}, token=b["token"]), "NOT_BOOKMARKED")
    expect_ok(request("POST", "/api/posts/1/bookmark", {}, token=b["token"]))

    # Self-follow & self-bookmark allowed with NO notification
    before_a_notifs = expect_ok(request("GET", "/api/notifications", token=a["token"]))["notifications"]
    expect_ok(request("POST", "/api/posts/1/follow", {}, token=a["token"]))
    expect_ok(request("POST", "/api/posts/1/bookmark", {}, token=a["token"]))
    after_a_notifs = expect_ok(request("GET", "/api/notifications", token=a["token"]))["notifications"]
    assert len(after_a_notifs) == len(before_a_notifs)

    # Deleting post removes it from following and bookmarks
    expect_ok(request("DELETE", "/api/posts/2", {}, token=a["token"]))
    assert [p["id"] for p in expect_ok(request("GET", "/api/me/following", token=b["token"]))["posts"]] == [1]
    assert [p["id"] for p in expect_ok(request("GET", "/api/me/bookmarks", token=b["token"]))["posts"]] == [1]


def test_chats_and_bidirectional_read():
    expect_ok(request("POST", "/api/reset", {}))
    a = expect_ok(request("POST", "/api/auth/register", {"username": "chat_a", "password": "password1", "nickname": "甲"}))
    b = expect_ok(request("POST", "/api/auth/register", {"username": "chat_b", "password": "password2", "nickname": "乙"}))
    c = expect_ok(request("POST", "/api/auth/register", {"username": "chat_c", "password": "password3", "nickname": "丙"}))

    # Validation & isolation
    expect_err(request("POST", "/api/chats/999/messages", {"content": "hi"}, token=a["token"]), "NOT_FOUND")
    expect_err(request("POST", f"/api/chats/{a['user']['id']}/messages", {"content": "self"}, token=a["token"]), "SELF_MESSAGE")
    expect_err(request("POST", f"/api/chats/{b['user']['id']}/messages", {"content": "   "}, token=a["token"]), "INVALID_CONTENT")
    expect_err(request("POST", f"/api/chats/{b['user']['id']}/messages", {"content": "m" * 1001}, token=a["token"]), "INVALID_CONTENT")
    expect_err(request("GET", "/api/chats/999/messages", token=a["token"]), "NOT_FOUND")
    expect_err(request("POST", "/api/chats/999/read", {}, token=a["token"]), "NOT_FOUND")

    # Initially no chats
    assert expect_ok(request("GET", "/api/chats", token=a["token"]))["chats"] == []

    # A sends 2 messages to B, B replies 1 message to A (verify ID starts at 1 after failed attempts)
    m1 = expect_ok(request("POST", f"/api/chats/{b['user']['id']}/messages", {"content": "  第一条  "}, token=a["token"]))["message"]
    m2 = expect_ok(request("POST", f"/api/chats/{b['user']['id']}/messages", {"content": "第二条"}, token=a["token"]))["message"]
    m3 = expect_ok(request("POST", f"/api/chats/{a['user']['id']}/messages", {"content": "收到"}, token=b["token"]))["message"]
    assert [m1["id"], m2["id"], m3["id"]] == [1, 2, 3]
    assert m1["content"] == "第一条" and m1["isRead"] is False

    # Third party C cannot see A<->B messages
    assert expect_ok(request("GET", "/api/chats", token=c["token"]))["chats"] == []
    assert expect_ok(request("GET", f"/api/chats/{a['user']['id']}/messages", token=c["token"]))["messages"] == []

    # Reading history does NOT mark messages as read
    hist_b = expect_ok(request("GET", f"/api/chats/{a['user']['id']}/messages", token=b["token"]))["messages"]
    assert [m["id"] for m in hist_b] == [1, 2, 3]
    assert [m["isRead"] for m in hist_b] == [False, False, False]
    chats_b = expect_ok(request("GET", "/api/chats", token=b["token"]))["chats"]
    chats_a = expect_ok(request("GET", "/api/chats", token=a["token"]))["chats"]
    assert chats_b[0]["peerId"] == a["user"]["id"] and chats_b[0]["unreadCount"] == 2 and chats_b[0]["lastMessage"]["id"] == 3
    assert chats_a[0]["peerId"] == b["user"]["id"] and chats_a[0]["unreadCount"] == 1 and chats_a[0]["lastMessage"]["id"] == 3

    # Marking 1 MESSAGE notification read does NOT change chat unreadCount or message.isRead
    notifs_b = expect_ok(request("GET", "/api/notifications", token=b["token"]))
    assert notifs_b["unreadCount"] == 2
    first_msg_notif = notifs_b["notifications"][0]
    read_n = expect_ok(request("POST", "/api/notifications/read", {"ids": [first_msg_notif["id"]]}, token=b["token"]))
    assert read_n["unreadCount"] == 1
    assert expect_ok(request("GET", "/api/chats", token=b["token"]))["chats"][0]["unreadCount"] == 2

    # Explicitly marking chat read marks received messages & corresponding MESSAGE notifications, not sent messages
    read_c = expect_ok(request("POST", f"/api/chats/{a['user']['id']}/read", {}, token=b["token"]))
    assert read_c["unreadCount"] == 0
    assert expect_ok(request("GET", "/api/chats", token=b["token"]))["chats"][0]["unreadCount"] == 0
    assert expect_ok(request("GET", "/api/notifications", token=b["token"]))["unreadCount"] == 0
    hist_after = expect_ok(request("GET", f"/api/chats/{a['user']['id']}/messages", token=b["token"]))["messages"]
    assert [m["isRead"] for m in hist_after] == [True, True, False]
    # A's unreadCount is STILL 1
    assert expect_ok(request("GET", "/api/chats", token=a["token"]))["chats"][0]["unreadCount"] == 1
    # Repeat read is idempotent
    assert expect_ok(request("POST", f"/api/chats/{a['user']['id']}/read", {}, token=b["token"]))["unreadCount"] == 0

    # Chat ordering by lastMessage.id descending
    expect_ok(request("POST", f"/api/chats/{c['user']['id']}/messages", {"content": "给丙"}, token=a["token"]))
    a_chats = expect_ok(request("GET", "/api/chats", token=a["token"]))["chats"]
    assert [ch["peerId"] for ch in a_chats] == [c["user"]["id"], b["user"]["id"]]
    expect_ok(request("POST", f"/api/chats/{b['user']['id']}/messages", {"content": "再给乙"}, token=a["token"]))
    a_chats2 = expect_ok(request("GET", "/api/chats", token=a["token"]))["chats"]
    assert [ch["peerId"] for ch in a_chats2] == [b["user"]["id"], c["user"]["id"]]


def test_three_user_notifications_cascade_and_reset():
    expect_ok(request("POST", "/api/reset", {}))
    games = expect_ok(request("GET", "/api/games"))["games"]
    boards = expect_ok(request("GET", "/api/boards"))["boards"]

    a = expect_ok(request("POST", "/api/auth/register", {"username": "n_a", "password": "password1", "nickname": "甲"}))
    b = expect_ok(request("POST", "/api/auth/register", {"username": "n_b", "password": "password2", "nickname": "乙"}))
    c = expect_ok(request("POST", "/api/auth/register", {"username": "n_c", "password": "password3", "nickname": "丙"}))

    # A creates P1
    p1 = expect_ok(request("POST", "/api/posts", {"boardId": boards[0]["id"], "gameId": games[0]["id"], "title": "三人通知", "content": "测试"}, token=a["token"]))["post"]
    # B comments C1 -> A gets N1 (COMMENT)
    c1 = expect_ok(request("POST", f"/api/posts/{p1['id']}/comments", {"parentId": None, "content": "C1"}, token=b["token"]))["comment"]
    # C replies to C1 with C2 -> B gets N2 (REPLY) first, A gets N3 (COMMENT) second
    c2 = expect_ok(request("POST", f"/api/posts/{p1['id']}/comments", {"parentId": c1["id"], "content": "C2"}, token=c["token"]))["comment"]
    # A posts top-level C3 -> no notification
    c3 = expect_ok(request("POST", f"/api/posts/{p1['id']}/comments", {"parentId": None, "content": "C3"}, token=a["token"]))["comment"]
    # B replies to C3 with C4 -> A is both parent author and post author -> ONLY N4 (REPLY)
    c4 = expect_ok(request("POST", f"/api/posts/{p1['id']}/comments", {"parentId": c3["id"], "content": "C4"}, token=b["token"]))["comment"]

    notifs_a = expect_ok(request("GET", "/api/notifications", token=a["token"]))
    notifs_b = expect_ok(request("GET", "/api/notifications", token=b["token"]))
    assert [n["id"] for n in notifs_a["notifications"]] == [4, 3, 1], notifs_a
    assert [n["type"] for n in notifs_a["notifications"]] == ["REPLY", "COMMENT", "COMMENT"]
    assert notifs_a["unreadCount"] == 3
    assert [n["id"] for n in notifs_b["notifications"]] == [2], notifs_b
    assert notifs_b["notifications"][0] == {
        "id": 2, "type": "REPLY", "actorId": c["user"]["id"],
        "postId": p1["id"], "commentId": c2["id"], "messageId": None, "isRead": False
    }
    assert notifs_a["notifications"][1] == {
        "id": 3, "type": "COMMENT", "actorId": c["user"]["id"],
        "postId": p1["id"], "commentId": c2["id"], "messageId": None, "isRead": False
    }
    assert notifs_a["notifications"][0] == {
        "id": 4, "type": "REPLY", "actorId": b["user"]["id"],
        "postId": p1["id"], "commentId": c4["id"], "messageId": None, "isRead": False
    }

    # B deletes C1 -> C1, C2 removed; C3, C4 remain; commentCount=2; A only has [4], B empty
    del_c1 = expect_ok(request("DELETE", f"/api/posts/{p1['id']}/comments/{c1['id']}", {}, token=b["token"]))
    assert del_c1["post"]["commentCount"] == 2
    assert [n["id"] for n in expect_ok(request("GET", "/api/notifications", token=a["token"]))["notifications"]] == [4]
    assert expect_ok(request("GET", "/api/notifications", token=b["token"]))["notifications"] == []

    # C follows -> N5 (FOLLOW), C bookmarks -> no notif, C messages A -> N6 (MESSAGE)
    expect_ok(request("POST", f"/api/posts/{p1['id']}/follow", {}, token=c["token"]))
    expect_ok(request("POST", f"/api/posts/{p1['id']}/bookmark", {}, token=c["token"]))
    msg = expect_ok(request("POST", f"/api/chats/{a['user']['id']}/messages", {"content": "私信给甲"}, token=c["token"]))["message"]

    notifs_a2 = expect_ok(request("GET", "/api/notifications", token=a["token"]))
    assert [n["id"] for n in notifs_a2["notifications"]] == [6, 5, 4], notifs_a2
    n6, n5, _ = notifs_a2["notifications"]
    assert n5 == {"id": 5, "type": "FOLLOW", "actorId": c["user"]["id"], "postId": p1["id"], "commentId": None, "messageId": None, "isRead": False}
    assert n6 == {"id": 6, "type": "MESSAGE", "actorId": c["user"]["id"], "postId": None, "commentId": None, "messageId": msg["id"], "isRead": False}

    # Notification read ignores nonexistent, other user's IDs, and duplicates
    other_msg = expect_ok(request("POST", f"/api/chats/{b['user']['id']}/messages", {"content": "给乙"}, token=c["token"]))["message"]
    assert other_msg["id"] == 2
    b_notif_id = expect_ok(request("GET", "/api/notifications", token=b["token"]))["notifications"][0]["id"]
    assert b_notif_id == 7
    read_res = expect_ok(request("POST", "/api/notifications/read", {"ids": [9999, b_notif_id, 5, 5]}, token=a["token"]))
    assert read_res["unreadCount"] == 2
    assert expect_ok(request("GET", "/api/notifications", token=b["token"]))["unreadCount"] == 1

    # A deletes P1 -> post gone from search/lists, A only keeps N6 (MESSAGE), DM still readable
    del_post = expect_ok(request("DELETE", f"/api/posts/{p1['id']}", {}, token=a["token"]))
    assert del_post["post"] is None
    assert expect_ok(request("GET", "/api/posts"))["total"] == 0
    assert expect_ok(request("GET", "/api/me/following", token=c["token"]))["posts"] == []
    assert expect_ok(request("GET", "/api/me/bookmarks", token=c["token"]))["posts"] == []
    notifs_a3 = expect_ok(request("GET", "/api/notifications", token=a["token"]))
    assert [n["id"] for n in notifs_a3["notifications"]] == [6] and notifs_a3["unreadCount"] == 1
    assert len(expect_ok(request("GET", f"/api/chats/{c['user']['id']}/messages", token=a["token"]))["messages"]) == 1

    # Reset invalidates tokens and restarts all 5 ID sequences from 1, preserving games & boards
    expect_ok(request("POST", "/api/reset", {}))
    expect_err(request("GET", "/api/me", token=a["token"]), "INVALID_TOKEN")
    assert len(expect_ok(request("GET", "/api/games"))["games"]) == len(games)
    assert len(expect_ok(request("GET", "/api/boards"))["boards"]) == len(boards)

    u1 = expect_ok(request("POST", "/api/auth/register", {"username": "fresh_1", "password": "password1", "nickname": "新甲"}))
    u2 = expect_ok(request("POST", "/api/auth/register", {"username": "fresh_2", "password": "password2", "nickname": "新乙"}))
    assert u1["user"]["id"] == 1 and u2["user"]["id"] == 2
    np = expect_ok(request("POST", "/api/posts", {"boardId": boards[0]["id"], "gameId": games[0]["id"], "title": "首帖", "content": "首文"}, token=u1["token"]))["post"]
    nc = expect_ok(request("POST", "/api/posts/1/comments", {"parentId": None, "content": "首评"}, token=u2["token"]))["comment"]
    nm = expect_ok(request("POST", "/api/chats/1/messages", {"content": "首信"}, token=u2["token"]))["message"]
    nn = expect_ok(request("GET", "/api/notifications", token=u1["token"]))["notifications"]
    assert np["id"] == 1 and nc["id"] == 1 and nm["id"] == 1
    assert [n["id"] for n in nn] == [2, 1]


def test_static_assets_and_boundaries():
    """Verify local brand/mascot/cover assets serve HTTP 200 offline and extra API edge contracts."""
    asset_paths = [
        ("/assets/netvios-logo.png", "image/png"),
        ("/assets/brand-mark.svg", "image/svg+xml"),
        ("/assets/mascot/vios-idle.svg", "image/svg+xml"),
        ("/assets/mascot/vios-bot.svg", "image/svg+xml"),
        ("/assets/covers/game-101.jpg", "image/jpeg"),
        ("/assets/covers/game-108.jpg", "image/jpeg"),
    ]
    for asset_path, expected_ct in asset_paths:
        with urllib.request.urlopen(BASE_URL + asset_path, timeout=5) as resp:
            assert resp.status == 200, (asset_path, resp.status)
            ct = resp.headers.get("content-type", "")
            assert expected_ct in ct, (asset_path, ct)
            assert len(resp.read()) > 100, asset_path

    # Verify blank / unmatched game search and 8-char lowercase password contract
    all_games = expect_ok(request("GET", "/api/games/search?q="))["games"]
    assert len(all_games) == 8
    no_games = expect_ok(request("GET", "/api/games/search?q=no_such_game_xyz"))["games"]
    assert no_games == []
    expect_ok(request("POST", "/api/reset", {}))
    simple_user = expect_ok(request("POST", "/api/auth/register", {
        "username": "simple_pw", "password": "abcdefgh", "nickname": "极简密码"
    }))
    assert simple_user["user"]["id"] == 1


def test_recruitment_lifecycle():
    """Verify squad recruitment status lifecycle (open/full/closed), permissions, filtering, and contract safety."""
    expect_ok(request("POST", "/api/reset", {}))
    games = expect_ok(request("GET", "/api/games"))["games"]
    boards = expect_ok(request("GET", "/api/boards"))["boards"]
    squad_board = next(b for b in boards if b["id"] == 4)
    normal_board = next(b for b in boards if b["id"] == 1)

    alice = expect_ok(request("POST", "/api/auth/register", {"username": "rec_a", "password": "password1", "nickname": "队长甲"}))
    bob = expect_ok(request("POST", "/api/auth/register", {"username": "rec_b", "password": "password2", "nickname": "队友乙"}))

    p_squad = expect_ok(request("POST", "/api/posts", {
        "boardId": squad_board["id"], "gameId": games[2]["id"],
        "title": "今晚八点五黑缺辅助", "content": "来稳定辅助"
    }, token=alice["token"]))["post"]
    p_squad2 = expect_ok(request("POST", "/api/posts", {
        "boardId": squad_board["id"], "gameId": games[2]["id"],
        "title": "明晚九点双排冲分", "content": "有麦优先"
    }, token=alice["token"]))["post"]
    p_normal = expect_ok(request("POST", "/api/posts", {
        "boardId": normal_board["id"], "gameId": games[2]["id"],
        "title": "普通综合讨论", "content": "非组队帖"
    }, token=alice["token"]))["post"]

    assert p_squad["recruitStatus"] == "open"
    assert "recruitStatus" not in p_normal

    # Auth, ownership, board, and value guards (must not mutate state)
    expect_err(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "full"}), "AUTH_REQUIRED")
    expect_err(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "full"}, token="bad-tok"), "INVALID_TOKEN")
    expect_err(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "full"}, token=bob["token"]), "FORBIDDEN")
    expect_err(request("PATCH", f"/api/posts/{p_normal['id']}/recruit-status", {"status": "closed"}, token=alice["token"]), "INVALID_BOARD")
    expect_err(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "invalid"}, token=alice["token"]), "INVALID_STATUS")
    expect_err(request("PATCH", "/api/posts/999/recruit-status", {"status": "closed"}, token=alice["token"]), "NOT_FOUND")
    assert expect_ok(request("GET", f"/api/posts/{p_squad['id']}"))["post"]["recruitStatus"] == "open"

    # Follow & comment so we verify following?activity=1 sync and preservation of comments
    expect_ok(request("POST", f"/api/posts/{p_squad['id']}/follow", {}, token=bob["token"]))
    expect_ok(request("POST", f"/api/posts/{p_squad['id']}/comments", {"parentId": None, "content": "我能补辅助"}, token=bob["token"]))

    # Author transitions: open -> full -> closed -> open
    full_post = expect_ok(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "full"}, token=alice["token"]))["post"]
    assert full_post["recruitStatus"] == "full" and full_post["commentCount"] == 1

    # Default GET /api/posts preserves original order (latest: id desc) & all posts
    all_squads = expect_ok(request("GET", f"/api/posts?boardId={squad_board['id']}"))
    assert [p["id"] for p in all_squads["posts"]] == [p_squad2["id"], p_squad["id"]]
    # Optional recruitStatus filter returns only matching squads
    only_open = expect_ok(request("GET", f"/api/posts?boardId={squad_board['id']}&recruitStatus=open"))
    assert [p["id"] for p in only_open["posts"]] == [p_squad2["id"]]
    only_full = expect_ok(request("GET", f"/api/posts?boardId={squad_board['id']}&recruitStatus=full"))
    assert [p["id"] for p in only_full["posts"]] == [p_squad["id"]]

    # Following list syncs live status and latest comment
    fol = expect_ok(request("GET", "/api/me/following?activity=1", token=bob["token"]))["posts"]
    assert len(fol) == 1 and fol[0]["recruitStatus"] == "full" and fol[0]["latestComment"]["content"] == "我能补辅助"

    closed_post = expect_ok(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "closed"}, token=alice["token"]))["post"]
    assert closed_post["recruitStatus"] == "closed"
    reopened_post = expect_ok(request("PATCH", f"/api/posts/{p_squad['id']}/recruit-status", {"status": "open"}, token=alice["token"]))["post"]
    assert reopened_post["recruitStatus"] == "open"
    assert len(expect_ok(request("GET", f"/api/posts/{p_squad['id']}"))["comments"]) == 1


def test_v4_structured_squad_and_matching():
    """Verify player profiles, structured squad slots, apply/withdraw/decide/leave/kick, auto-full/reopen, and matching."""
    expect_ok(request("POST", "/api/reset", {}))
    alice = expect_ok(request("POST", "/api/auth/register", {"username": "sq_a", "password": "password1", "nickname": "队长甲"}))
    bob = expect_ok(request("POST", "/api/auth/register", {"username": "sq_b", "password": "password2", "nickname": "辅助乙"}))
    carol = expect_ok(request("POST", "/api/auth/register", {"username": "sq_c", "password": "password3", "nickname": "输出丙"}))

    expect_err(request("GET", "/api/me/profile"), "AUTH_REQUIRED")
    prof_b = expect_ok(request("PATCH", "/api/me/profile", {
        "roles": ["辅助"],
        "timeSlots": [{"day": "2026-12-14", "startMin": 1200, "endMin": 1350}],
        "preferredGameIds": [103],
        "playStyle": "ranked",
        "mic": True
    }, token=bob["token"]))["profile"]
    assert prof_b["roles"] == ["辅助"]

    # Invalid squad must not consume post ID
    expect_err(request("POST", "/api/posts", {
        "boardId": 4, "gameId": 103, "title": "bad", "content": "bad",
        "squad": {"capacity": 1, "startTime": "2026-12-14T20:00", "endTime": "2026-12-14T22:00"}
    }, token=alice["token"]), "INVALID_SQUAD")

    p1 = expect_ok(request("POST", "/api/posts", {
        "boardId": 4, "gameId": 103, "title": "峡谷排位开黑", "content": "缺辅助和输出",
        "squad": {
            "capacity": 3, "captainRole": "坦克",
            "neededRoles": [{"role": "辅助", "count": 1}, {"role": "输出", "count": 1}],
            "startTime": "2026-12-14T20:00", "endTime": "2026-12-14T22:00",
            "requirements": {"micRequired": True, "newbieFriendly": False, "playStyle": "ranked"}
        }
    }, token=alice["token"]))["post"]
    assert p1["id"] == 1 and p1["squad"]["remainingSlots"] == 2

    m = expect_ok(request("GET", "/api/squads/match?gameId=103&useProfile=1", token=bob["token"]))
    assert m["matches"][0]["post"]["id"] == p1["id"] and m["matches"][0]["overlapMinutes"] == 120

    expect_err(request("POST", f"/api/posts/{p1['id']}/squad/apply", {"role": "辅助"}, token=alice["token"]), "CANNOT_APPLY_OWN_SQUAD")
    app_b = expect_ok(request("POST", f"/api/posts/{p1['id']}/squad/apply", {"role": "辅助", "note": "稳健辅助"}, token=bob["token"]))["application"]
    expect_err(request("POST", f"/api/posts/{p1['id']}/squad/apply", {"role": "辅助"}, token=bob["token"]), "ALREADY_APPLIED")
    expect_err(request("POST", f"/api/posts/{p1['id']}/squad/applications/{app_b['id']}/decide", {"decision": "approve"}, token=carol["token"]), "FORBIDDEN")
    app_c = expect_ok(request("POST", f"/api/posts/{p1['id']}/squad/apply", {"role": "输出"}, token=carol["token"]))["application"]

    expect_ok(request("POST", f"/api/posts/{p1['id']}/squad/applications/{app_b['id']}/decide", {"decision": "approve"}, token=alice["token"]))
    full_res = expect_ok(request("POST", f"/api/posts/{p1['id']}/squad/applications/{app_c['id']}/decide", {"decision": "approve"}, token=alice["token"]))
    assert full_res["post"]["recruitStatus"] == "full" and full_res["squad"]["remainingSlots"] == 0
    expect_err(request("PATCH", f"/api/posts/{p1['id']}/recruit-status", {"status": "open"}, token=alice["token"]), "SQUAD_FULL")

    # Member leaves -> auto reopen; manual close + kick stays closed
    reopen = expect_ok(request("POST", f"/api/posts/{p1['id']}/squad/leave", {}, token=carol["token"]))
    assert reopen["post"]["recruitStatus"] == "open" and reopen["squad"]["memberCount"] == 2
    expect_ok(request("PATCH", f"/api/posts/{p1['id']}/recruit-status", {"status": "closed"}, token=alice["token"]))
    kicked = expect_ok(request("DELETE", f"/api/posts/{p1['id']}/squad/members/{bob['user']['id']}", {}, token=alice["token"]))
    assert kicked["post"]["recruitStatus"] == "closed" and kicked["squad"]["memberCount"] == 1
    assert expect_ok(request("GET", "/api/notifications", token=alice["token"]))["notifications"] == []


def test_v4_qa_sync_rec_search_kb():
    """Verify Q&A best answer & likes, incremental sync, recommendations, enhanced search, and knowledge base."""
    expect_ok(request("POST", "/api/reset", {}))
    alice = expect_ok(request("POST", "/api/auth/register", {"username": "v4_a", "password": "password1", "nickname": "玩家甲"}))
    bob = expect_ok(request("POST", "/api/auth/register", {"username": "v4_b", "password": "password2", "nickname": "玩家乙"}))

    # 1) Q&A best answer + comment likes + cascade delete reversion
    p_qa = expect_ok(request("POST", "/api/posts", {
        "boardId": 3, "gameId": 101, "title": "星轨二阶段机制求助", "content": "护盾怎么破"
    }, token=alice["token"]))["post"]
    assert p_qa["qaStatus"] == "unsolved"
    c1 = expect_ok(request("POST", f"/api/posts/{p_qa['id']}/comments", {"parentId": None, "content": "用冰属性打断"}, token=bob["token"]))["comment"]
    c2 = expect_ok(request("POST", f"/api/posts/{p_qa['id']}/comments", {"parentId": c1["id"], "content": "二阶段辅助留大招"}, token=bob["token"]))["comment"]
    expect_err(request("POST", f"/api/posts/{p_qa['id']}/accepted-answer", {"commentId": c2["id"]}, token=bob["token"]), "FORBIDDEN")
    expect_ok(request("POST", f"/api/posts/{p_qa['id']}/accepted-answer", {"commentId": c2["id"]}, token=alice["token"]))
    assert expect_ok(request("GET", "/api/posts?boardId=3&qaStatus=solved"))["total"] == 1
    assert expect_ok(request("POST", f"/api/posts/{p_qa['id']}/comments/{c2['id']}/like", {}, token=alice["token"]))["likeCount"] == 1
    expect_err(request("POST", f"/api/posts/{p_qa['id']}/comments/{c2['id']}/like", {}, token=alice["token"]), "ALREADY_LIKED")
    # Deleting parent c1 cascades c2 -> reverts qaStatus to unsolved
    expect_ok(request("DELETE", f"/api/posts/{p_qa['id']}/comments/{c1['id']}", {}, token=alice["token"]))
    assert expect_ok(request("GET", f"/api/posts/{p_qa['id']}"))["post"]["qaStatus"] == "unsolved"

    # 2) Near-realtime read-only sync
    s0 = expect_ok(request("GET", "/api/sync", token=bob["token"]))
    assert expect_ok(request("GET", f"/api/sync?sinceVersion={s0['version']}", token=bob["token"]))["unchanged"] is True
    expect_ok(request("POST", f"/api/chats/{bob['user']['id']}/messages", {"content": "实时消息测试"}, token=alice["token"]))
    s1 = expect_ok(request("GET", f"/api/sync?sinceVersion={s0['version']}&chatPeerId={alice['user']['id']}&afterMessageId=0", token=bob["token"]))
    assert s1["chatUnreadTotal"] == 1 and len(s1["chatDelta"]["newMessages"]) == 1
    assert expect_ok(request("GET", f"/api/chats/{alice['user']['id']}/messages", token=bob["token"]))["messages"][0]["isRead"] is False

    # 3) Personalized recommendations (cold start vs dynamic behavior contrast)
    p_guide = expect_ok(request("POST", "/api/posts", {
        "boardId": 2, "gameId": 103, "title": "峡谷竞技场辅助视野攻略 Raid", "content": "高分段眼位与开团思路"
    }, token=alice["token"]))["post"]
    c_search = expect_ok(request("POST", f"/api/posts/{p_guide['id']}/comments", {"parentId": None, "content": "独家河道反蹲技巧"}, token=bob["token"]))["comment"]
    assert expect_ok(request("GET", "/api/recommendations?limit=4", token=bob["token"]))["mode"] in ("cold_start", "personalized")
    expect_ok(request("PATCH", "/api/me/profile", {"preferredGameIds": [103]}, token=bob["token"]))
    rec_b = expect_ok(request("GET", "/api/recommendations?limit=4", token=bob["token"]))
    assert rec_b["mode"] == "personalized" and rec_b["games"][0]["game"]["id"] == 103

    # 4) Enhanced search (Chinese fuzzy, ASCII typo, comment locator, facets)
    enh_zh = expect_ok(request("GET", f"/api/search?q={urllib.parse.quote('峡谷攻略')}"))
    assert enh_zh["total"] >= 1 and enh_zh["hits"][0]["post"]["id"] == p_guide["id"]
    enh_typo = expect_ok(request("GET", "/api/search?q=riad"))
    assert enh_typo["total"] == 1 and enh_typo["hits"][0]["post"]["id"] == p_guide["id"]
    enh_cmt = expect_ok(request("GET", f"/api/search?q={urllib.parse.quote('河道反蹲')}&includeComments=1"))
    assert enh_cmt["total"] == 1 and enh_cmt["hits"][0]["matchedComment"]["id"] == c_search["id"]
    assert expect_ok(request("GET", f"/api/search?q={urllib.parse.quote('河道反蹲')}&includeComments=0"))["total"] == 0

    # 5) Personal knowledge base (folders, notes, deduped tags, isolation, folder delete preservation)
    expect_ok(request("POST", f"/api/posts/{p_guide['id']}/bookmark", {}, token=bob["token"]))
    folder = expect_ok(request("POST", "/api/me/bookmark-folders", {"name": "辅助精选"}, token=bob["token"]))["folder"]
    meta = expect_ok(request("PATCH", f"/api/me/bookmarks/{p_guide['id']}/meta", {
        "folderId": folder["id"], "note": "开局前必看眼位", "tags": ["辅助", "S1", "s1"]
    }, token=bob["token"]))["meta"]
    assert meta["tags"] == ["辅助", "S1"]
    assert expect_ok(request("GET", f"/api/me/knowledge?q={urllib.parse.quote('开局前必看')}", token=bob["token"]))["items"][0]["post"]["id"] == p_guide["id"]
    expect_err(request("DELETE", f"/api/me/bookmark-folders/{folder['id']}", {}, token=alice["token"]), "NOT_FOUND")
    expect_ok(request("DELETE", f"/api/me/bookmark-folders/{folder['id']}", {}, token=bob["token"]))
    kb_after = expect_ok(request("GET", "/api/me/knowledge", token=bob["token"]))
    assert kb_after["totalCount"] == 1 and kb_after["items"][0]["meta"]["folderId"] is None
    assert kb_after["items"][0]["meta"]["note"] == "开局前必看眼位"


def run_full():
    run_sample()
    suites = [
        ("账户、凭据与资料", test_auth_and_profile),
        ("帖子增改删、筛选排序与分页", test_posts_search_sort_pagination),
        ("评论树、级联删除与关注收藏", test_comments_follow_bookmark),
        ("私聊与双向已读语义", test_chats_and_bidirectional_read),
        ("三人通知、级联清理与重置", test_three_user_notifications_cascade_and_reset),
        ("本地素材分发与边界契约", test_static_assets_and_boundaries),
        ("组队招募状态闭环与权限校验", test_recruitment_lifecycle),
        ("结构化组队槽位、审批与可解释匹配", test_v4_structured_squad_and_matching),
        ("问答采纳点赞、增量同步、推荐、增强搜索与知识库", test_v4_qa_sync_rec_search_kb),
    ]
    for name, fn in suites:
        fn()
        print(f"[PASS] {name}")
    print(f"全量契约测试通过：公开样例 + {len(suites)} 组扩展断言。")


def main():
    if "--full" in sys.argv[1:]:
        run_full()
    else:
        run_sample()


if __name__ == "__main__":
    main()
