"""Optional browser regression. Build NOVA/index.html first, then use Playwright."""
from argparse import ArgumentParser
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "NOVA" / "index.html"


def check_wall(page):
    ui = page.locator
    page.goto(HTML.as_uri(), timeout=60000)
    ui("#wallBar:not([hidden])").wait_for()
    assert page.evaluate("!NOVAConnections.live")
    ui("#newDevice").click()
    ui("#pkFiles").set_input_files(ROOT / "examples" / "desk.wall.json")
    ui("#pkReview [data-pk=import]").click()
    expect(ui(".mine .pk-tile")).to_have_count(12)
    ui(".pk-tile[data-id=sample-headset] .pk-face").click()
    ui("#lab").click()
    ui("#pkControls [data-token=volume]").fill("71")
    ui("#pkControls [data-pk=save]").click()
    expect(ui("#pkSaved")).to_contain_text("已更新")
    ui("#simulate").click()
    ui("#board[data-scene=desk] .linked-gear[data-id=sample-headset]").wait_for()
    ui("#openLinks").click()
    ui('.quick-links [data-ids="nautilus-980 aj159-apex"]').click()
    ui("#board[data-scene=desk] .mounted.on-desk").first.wait_for()
    assert page.evaluate("NOVAConnections.snapshot().filter(s => s.connected).length") == 3
    page.set_viewport_size({"width": 390, "height": 844})
    ui("#openLinks").click()
    ui("#clearLinks").click()
    ui("#board.mine .pk-tile").first.wait_for()
    ui("#undoReturn").click()
    ui("#board[data-scene=desk] .linked-gear[data-id=sample-headset]").wait_for()
    page.reload(timeout=60000)
    # Offline preview restores simulated connections while opening the personal wall.
    ui("#board.mine .pk-tile[data-id=sample-headset][data-online=true]").wait_for()
    expect(ui("#myWall [data-pk=desk]")).to_have_text("电脑桌 3")
    ui("#myWall [data-pk=desk]").click()
    ui("#board[data-scene=desk] .linked-gear[data-id=sample-headset]").click()
    ui("#lab").click()
    expect(ui("#pkControls [data-token=volume]")).to_have_value("71")


def check_suspended_animation(page):
    page.goto(HTML.as_uri(), timeout=60000)
    page.locator("#newDevice").click()
    page.locator("#pkFiles").set_input_files(ROOT / "examples" / "headset.nova.json")
    page.locator(".pk-tile[data-id=studio-headset]").wait_for()
    # Electron can report a visible page while delivering no animation callbacks.
    page.evaluate("""() => {
        window.requestAnimationFrame = () => 0
        NOVAConnections.setConnected('nautilus-980', true)
        NOVAConnections.setConnected('studio-headset', true)
    }""")
    page.wait_for_function("""() =>
        document.querySelector('#board').dataset.scene === 'desk' &&
        !!document.querySelector('.linked-gear[data-seat=stand-left]')""",
        polling=100, timeout=8000)


def main(channel):
    if not HTML.is_file():
        raise SystemExit("Build the app with python -B -X utf8 NOVA/build.py first.")
    errors = []

    def local_only(route):
        url = route.request.url
        if url == HTML.as_uri() or url.startswith(("data:", "blob:", "about:")):
            route.continue_()
        else:
            errors.append("Unexpected network or file request")
            route.abort()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=channel, headless=True, chromium_sandbox=True,
                                     args=["--disable-background-networking"])
        try:
            for check, motion in [(check_wall, "reduce"), (check_suspended_animation, "no-preference")]:
                ctx = browser.new_context(service_workers="block", reduced_motion=motion)
                ctx.route("**/*", local_only)
                page = ctx.new_page()
                page.set_default_timeout(18000)
                page.on("pageerror", lambda error: errors.append(str(error)))
                check(page)
                ctx.close()
                assert not errors, errors
                print("PASS", check.__name__)
        finally:
            browser.close()


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--channel", choices=("msedge", "chrome"), help="Use an installed browser")
    main(parser.parse_args().channel)
