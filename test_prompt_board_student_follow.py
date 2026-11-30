"""Управление камерой. Независимые аккаунты и окна, обмен через локальный транспорт Playwright."""
import json
import socket
from playwright.sync_api import sync_playwright, expect
import test_prompt10_shared_board_load as base


class Realtime:
    """Передаёт реальные сообщения страницы другим подписчикам того же канала."""
    def __init__(self):
        self.rooms = {}
        self.block_camera = False
        self.messages = []

    def connect(self, ws):
        def incoming(raw):
            m = json.loads(raw)
            topic = m["topic"]
            members = self.rooms.setdefault(topic, {})
            if m["op"] == "join":
                members[ws] = None
            elif m["op"] == "leave":
                members.pop(ws, None)
            elif m["op"] == "presence":
                members[ws] = m["data"]
            elif m["op"] == "send":
                self.messages.append(m)
                if self.block_camera and m["event"] == "camera":
                    return
                for peer in members:
                    if peer != ws:
                        peer.send(raw)
                return
            for peer in members:
                data = [x for x in members.values() if x]
                peer.send(json.dumps(dict(op="sync", topic=topic, data=data)))
        ws.on_message(incoming)


WIRE = """() => {
  const user = CURRENT_USER.id;
  CURRENT_USER.app_metadata = { mathh_role: user === 'T' ? 'teacher' : 'student' };
  const ws = new WebSocket('ws://' + location.host + '/follow-test');
  const queue = [], channels = new Map();
  function post(m){ const raw = JSON.stringify(m); if (ws.readyState === 1) ws.send(raw); else queue.push(raw); }
  ws.onopen = () => { for (const raw of queue) ws.send(raw); };
  ws.onmessage = ({data}) => {
    const m = JSON.parse(data), ch = channels.get(m.topic);
    if (!ch) return;
    if (m.op === 'sync') {
      ch.people = m.data;
      ch.listeners.filter(l => l.type === 'presence').forEach(l => l.cb());
    } else ch.listeners.filter(l => l.type === 'broadcast' && l.filter.event === m.event)
      .forEach(l => l.cb({payload: m.payload}));
  };
  SB.channel = (topic, opts) => {
    if (topic.startsWith('board-camera:') && !opts?.config.private) throw Error('Открытый канал камеры');
    const ch = {
      topic, people: [], listeners: [], state: 'joining',
      on(type, filter, cb){ ch.listeners.push({type, filter, cb}); return ch; },
      subscribe(cb){
        __fake.handlers.push(ch);
        post({op:'join', topic});
        setTimeout(() => { ch.state = 'joined'; cb('SUBSCRIBED'); }, 0);
        return ch;
      },
      presenceState(){ return { [topic.split(':').pop()]: ch.people }; },
      async track(data){ post({op:'presence', topic, data}); return 'ok'; },
      async send(msg){ post({op:'send', topic, ...msg}); return 'ok'; }
    };
    channels.set(topic, ch);
    return ch;
  };
  SB.removeChannel = async ch => {
    channels.delete(ch.topic);
    post({op:'leave', topic:ch.topic});
  };
}"""


def view(page):
    return page.evaluate("boardsViewCenter()")


def at_view(page, wanted):
    page.wait_for_function("""w => {
        const v = boardsViewCenter();
        return Math.abs(v.x-w.x)<0.01 && Math.abs(v.y-w.y)<0.01 && Math.abs(v.zoom-w.zoom)<0.0001;
    }""", arg=wanted, timeout=4000)


def move(page, delta):
    page.mouse.move(370, 310)
    page.mouse.wheel(0, delta)


def run(browser):
    wire = Realtime()
    def open_user(uid, width, role):
        ctx = browser.new_context(viewport={"width": width, "height": 780})
        ctx.route_web_socket("**/follow-test", wire.connect)
        return base.open_shared(ctx, uid, [], [], role=role, setup_js=WIRE)

    t = open_user("T", 1430, "owner")
    s = open_user("S", 850, "editor")
    other = open_user("V", 680, "viewer")
    errors = []
    for p in [t, s, other]:
        p.on("pageerror", lambda e: errors.append(str(e)))

    def button(uid):
        return t.locator(f'.bd-peer[data-uid="{uid}"] + .bd-follow-button')

    expect(button("S")).to_be_visible()
    expect(button("V")).to_be_visible()
    expect(s.locator(".bd-follow-button")).to_have_count(0)
    untouched = view(other)
    move(s, 250)
    t.locator("#railZoomIn").dispatch_event("click")
    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_visible()
    expect(button("S")).to_have_text("Отпустить")
    at_view(s, view(t))
    move(t, 250)
    t.wait_for_timeout(180)
    at_view(s, view(t))
    at_view(other, untouched)
    before = view(s)
    move(s, -120)
    s.locator("#railZoomIn").dispatch_event("click")
    s.locator('.bd-peer[data-uid="T"]').click()
    s.mouse.move(320, 410)
    s.mouse.down(button="middle")
    s.mouse.move(410, 500)
    s.mouse.up(button="middle")
    at_view(s, before)
    s.set_viewport_size({"width": 690, "height": 670})
    at_view(s, before)
    s.locator('[data-tool="pen"]').first.dispatch_event("click")
    s.mouse.move(240, 320)
    s.mouse.down()
    s.mouse.move(295, 345, steps=8)
    move(t, -180)
    t.wait_for_function('v => Math.abs(boardsViewCenter().y-v.y)>1', arg=before)
    at_view(s, view(t))
    s.mouse.move(310, 355, steps=3)
    s.mouse.up()
    at_view(s, view(t))
    t.wait_for_function("getCurrentBoard().objects.some(o => o.type === 'pen' && o.by === 'S')")
    stroke = s.evaluate("getCurrentBoard().objects.find(o => o.type === 'pen').points")
    assert len(stroke) > 2 and max(p["y"] for p in stroke) - min(p["y"] for p in stroke) < 100
    s.mouse.move(335, 380)
    s.mouse.down()
    s.mouse.move(370, 410, steps=6)
    s.mouse.up()
    t.wait_for_function("getCurrentBoard().objects.filter(o => o.type === 'pen' && o.by === 'S').length === 2")
    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_hidden()
    released = view(s)
    move(t, 140)
    t.wait_for_timeout(200)
    at_view(s, released)
    move(s, -100)
    s.wait_for_function("v => Math.abs(boardsViewCenter().y-v.y)>1", arg=released)
    print("  Привязка, масштаб, разные окна, самостоятельное письмо и отпускание — готово")

    button("V").click()
    at_view(other, view(t))
    n = other.evaluate("getCurrentBoard().objects.length")
    other.mouse.move(300, 300)
    other.mouse.down()
    other.mouse.move(330, 320, steps=4)
    other.mouse.up()
    assert other.evaluate("getCurrentBoard().objects.length") == n
    button("V").click()
    expect(other.locator("#bdFollowStatus")).to_be_hidden()

    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_visible()
    wire.block_camera = True
    expect(s.locator("#bdFollowStatus")).to_be_hidden(timeout=11000)
    expect(button("S")).to_have_attribute("aria-pressed", "false", timeout=4000)
    wire.block_camera = False
    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_visible()
    t.locator("#bdBack").click()
    expect(s.locator("#bdFollowStatus")).to_be_hidden()
    t.evaluate("openBoard('bShared')")
    expect(button("S")).to_be_visible()
    expect(button("S")).to_have_attribute("aria-pressed", "false")
    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_visible()
    s.locator("#bdBack").click()
    s.evaluate("openBoard('bShared')")
    expect(button("S")).to_be_visible()
    expect(button("S")).to_have_attribute("aria-pressed", "false")
    expect(s.locator("#bdFollowStatus")).to_be_hidden()
    t.set_viewport_size({"width": 390, "height": 780})
    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_visible()
    at_view(s, view(t))
    expect(button("S")).to_have_text("Отпустить")
    t.locator("#railZoomIn").dispatch_event("click")
    at_view(s, view(t))
    button("S").click()
    expect(s.locator("#bdFollowStatus")).to_be_hidden()
    assert not errors, errors
    print("  Второй ученик, просмотр, обрыв связи и повторный вход — готово")


if __name__ == "__main__":
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        base.PORT = sock.getsockname()[1]
    base.BASE = f"http://127.0.0.1:{base.PORT}"
    with base.local_server(), sync_playwright() as pw:
        for engine in [pw.chromium, pw.webkit]:
            print(engine.name, flush=True)
            browser = engine.launch()
            try:
                run(browser)
            finally:
                browser.close()
    print("готово")
