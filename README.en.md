<h1 align="center">NOVA&nbsp;GEAR<br><sub>赛博外设墙</sub></h1>

<p align="center">
  <strong>Hang your gear on the wall. Plug it in and watch it move to your desk.</strong><br>
  Add photos or models, explore parts and tune local profiles. The Windows build follows device connections.
</p>

<p align="center">
  <strong><a href="#windows-and-personal-gear">Windows app</a></strong> ·
  <a href="docs/import.md#english">Import your gear</a> ·
  <a href="https://louieshadow1.github.io/nova-gear/?lang=en">Open showroom ↗</a> ·
  <a href="https://louieshadow1.github.io/nova-gear/?lang=en&theme=dark#wall~nightfall">Style the wall</a> ·
  <a href="#get-started">Get started</a> ·
  <a href="README.md">简体中文</a>
</p>

<a href="#windows-and-personal-gear">
  <img src="media/personal-wall.jpg" width="100%" alt="NOVA GEAR desk with a keyboard, a mouse, an imported headset and a six-part dial">
</a>

<p align="center">
  <a href="#devices">Devices</a> ·
  <a href="https://github.com/louieshadow1/nova-gear/issues/new?template=device-request-en.yml">Request a device</a> ·
  <a href="#add-your-gear">Contribute</a>
</p>

## Windows and personal gear

- **Add a device** · Drop photos, a [headset card](examples/headset.nova.json), a [six-part 3D dial](examples/Orbit.nova.json) or a [twelve-category example wall](examples/desk.wall.json). A card needs only `deviceId`, `name` and `category`. Set `driver` to `true` to enable local tuning. See the [import guide](docs/import.md#english), [device schema](docs/device.schema.json) and [wall schema](docs/wall.schema.json).
- **Try it offline** · Click a device, then **模拟连接** to simulate a connection. Open **配置实验室** to inspect parts or adjust a local profile. Model features require an appropriate GLB.
- **Connect a real device** · [Download the source ZIP](https://github.com/louieshadow1/nova-gear/archive/refs/heads/main.zip) and extract it. On Windows x64, run the commands below from the source root using PowerShell 7, Python 3.12, .NET Framework 4.x and Windows metadata. In **设备连接**, match a detected device to a card once and press **保存**. Reconnecting it brings it to the desk. Losing all channels returns it to the wall. The optional [desktop package](NOVA/desktop/README.md) adds a dedicated window.

```powershell
& './连接与席位/制作/build.ps1'
& './NOVA-设备联动.exe'
```

Windows detection includes keyboards, mice and some audio devices, cameras, monitors, HID controllers and USB accessories. Support depends on the information Windows exposes. A receiver may remain present when the device is off. Matching is local and does not grant hardware control. Back up before replacing a device or changing apps.

## Online showroom

Try 3 keyboards, 4 mice and 80 assemblies without connecting any hardware.

1. **Look inside.** Inspect the [A3 Rosy keycaps and dial](https://louieshadow1.github.io/nova-gear/?lang=en#a3-rosy~-27,39,3,100,0,100). Switch to the [M800 PRO](https://louieshadow1.github.io/nova-gear/?lang=en#m800-pro~-130,33,-3,100,-1,100), open **Parts** and inspect the left and right switches individually.
2. **Style the whole collection.** Go to **Gear Wall** and choose **Nightfall**. Pick a keyboard, change its keycap colors in **3D Studio**, then return to the wall to save a portrait poster.

![An A3 Rosy mechanical keyboard and M800 PRO mouse open up layer by layer and come back together.](media/explode.webp)

<details>
<summary>See the layers of the Nautilus 980</summary>

<a href="https://louieshadow1.github.io/nova-gear/?lang=en">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/nova-gear-dark.jpg">
    <img src="NOVA/showroom/preview.jpg" width="100%" alt="NOVA GEAR. A Nautilus 980 keyboard with blue keycaps floating above a yellow case, switches and circuit board.">
  </picture>
</a>

</details>

[Watch the 30-second trailer](media/nova-gear.mp4?raw=true) · [Original collection photo](media/nova-gear.png) · [Custom color mix](media/gear-wall.jpg)

## Get started

**Play online** · [Open the showroom](https://louieshadow1.github.io/nova-gear/?lang=en) and drag to rotate. No installation or hardware access is required. To make a poster, start with the [Nightfall wall](https://louieshadow1.github.io/nova-gear/?lang=en&theme=dark#wall~nightfall).

**Use it offline** · [Download the source ZIP](https://github.com/louieshadow1/nova-gear/archive/refs/heads/main.zip) and extract it. Run the commands from the directory containing `NOVA/` and `tools/`. Both builds use only the Python 3.10+ standard library.

**Offline showroom** · Build a single HTML file and open `dist/NOVA-GEAR.html` in a recent desktop browser. Choose **EN** in the header if needed.

```sh
python -B -X utf8 tools/build-showroom.py --offline
```

**Personal wall** · Build the full app and open `NOVA/index.html` in desktop Edge or Chrome. The personal workspace uses Chinese labels. Select **我的墙** (My Wall), then drag in a complete model folder from [设备包](设备包/). Use the light button to change the wall lighting and save a local PNG.

```sh
python -B -X utf8 NOVA/build.py
```

### Nightfall, Bloom or Lava?

<p align="center">
  <a href="https://louieshadow1.github.io/nova-gear/?lang=en&amp;theme=dark#wall~nightfall"><img src="media/wall-nightfall.jpg" width="32%" alt="Nightfall in blue and mint"></a>
  <a href="https://louieshadow1.github.io/nova-gear/?lang=en#wall~bloom"><img src="media/wall-bloom.jpg" width="32%" alt="Bloom in pink and cream"></a>
  <a href="https://louieshadow1.github.io/nova-gear/?lang=en&amp;theme=dark#wall~lava"><img src="media/wall-lava.jpg" width="32%" alt="Lava in graphite and orange"></a>
</p>

Choose any poster to open that color set. Pick a device to customize, then return to the wall and select **Wall poster**. Use **Mine** to return to your most recent custom mix of colors and lighting during a session.

**Serve a local copy** · To serve the showroom locally, run both commands below and visit `http://127.0.0.1:8000/?lang=en` for the studio or append `#wall` for the collection. A link works for anyone who can reach the same host. A loopback address only works on your machine.

```sh
python -B -X utf8 tools/build-showroom.py
python -m http.server 8000 --bind 127.0.0.1 --directory dist/showroom
```

- Drag to rotate. Click a part to isolate it. Double-click to reset the camera. Focus the model and use the arrow keys to turn it, Space to separate the layers and Home to reset.
- The sample finishes are concepts. They last for the current page session. Save a PNG or use **Share** on a served page to keep a view. Interactive 3D and custom finishes require WebGL. Static views, all three wall presets and wall posters also work without it.
- The showroom contains only the seven example models. It has no hardware controls. Its links encode sample choices, colors and camera settings. Only the `dist/showroom/` directory is intended for static hosting.
- To import the full collection into the personal workspace, run `node tools/build-wall.mjs` with Node.js 20+. Drag `dist/NOVA-七款外设整墙.json` onto your wall and choose **恢复备份** (Restore). Export your existing wall first, since matching IDs can replace settings.

## Devices

Select a model to open it in 3D. All seven devices support offline viewing and local profiles. The last column covers separate hardware features of the full app, including any required Windows integration or third-party sites.

| Device | Assemblies | Hardware support and limits |
| --- | ---: | --- |
| [JamesDonkey A3 Rosy](https://louieshadow1.github.io/nova-gear/?lang=en#a3-rosy) | 8 | Wired A3R 1.27 on Windows supports lighting and confirmed key remapping. Wireless settings are previews. |
| [Custom Nautilus 980](https://louieshadow1.github.io/nova-gear/?lang=en#nautilus-980) | 7 | Windows can report connection status and Bluetooth battery. Keymaps are previews. |
| [MCHOSE K99 V2](https://louieshadow1.github.io/nova-gear/?lang=en#k99-v2) | 13 | Let Me Drive web interface for mapping, lighting and sleep settings. |
| [Razer Basilisk X HyperSpeed](https://louieshadow1.github.io/nova-gear/?lang=en#basilisk-x) | 16 | Original RZ01-03150 over 2.4 GHz supports reading and confirmed button changes after identifying the active slot. Bluetooth editing stays local. |
| [AJAZZ AJ159 APEX](https://louieshadow1.github.io/nova-gear/?lang=en#aj159-apex) | 7 | Read onboard profiles over USB or 2.4 GHz. Windows integration supports bindings. Bluetooth editing stays local. |
| [DELUX M800 PRO](https://louieshadow1.github.io/nova-gear/?lang=en#m800-pro) | 18 | Local profile editing and export only. |
| [MCHOSE A7 V2 Pro](https://louieshadow1.github.io/nova-gear/?lang=en#mchose-a7-v2-pro) | 11 | OpenMouse web interface for DPI, polling rate and lift-off distance. |

Saving a local profile does not write to hardware. Check the exact device revision, firmware and connection, and back up your onboard settings before explicitly authorizing a write. The internal layouts are illustrative. See [Windows integration](README.md#windows-联动版与桌面版) and [desktop packaging](NOVA/desktop/README.md) in Chinese.

## Add your gear

If you like this project, give it a **Star** to find it again. A [device request](https://github.com/louieshadow1/nova-gear/issues/new?template=device-request-en.yml), a tested profile or a model you can share will help expand the collection.

- Start with a [sample mouse profile](examples/旅行鼠标.driver.json) or the [Orbit volume knob](examples/Orbit%20音量旋钮/). Check your work with `node tools/check-device.mjs "path/to/device"`.
- Include the model revision, connection type, sources and test results. Specify which parts are illustrative and what you tested on physical hardware. See the [contribution guide](CONTRIBUTING.md) and [kit format](NOVA/设备包格式.md) in Chinese.
- Keep personal wall exports, serial numbers, local paths, hardware backups and raw logs private. Review any photos in your posters before sharing them.

## License

Original work uses [MIT + NO CLAUDE 1.0](LICENSE) (`LicenseRef-MITNC-1.0`). The license includes an exclusion for Anthropic and other parties described in Section 2. Third-party materials and trademarks retain their respective terms. See the notices for [Three.js](NOVA/lib/three-LICENSE.txt), [Basilisk](NOVA/lib/Basilisk-NOTICE.txt) and [AJ159](NOVA/lib/AJ159-NOTICE.txt).
