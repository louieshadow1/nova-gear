<h1 align="center">赛博外设墙<br><sub>NOVA&nbsp;GEAR</sub></h1>

<p align="center">
  <strong>拆开键盘，给整面外设墙换个配色。</strong><br>
  在浏览器里拆看 3 把键盘和 4 只鼠标的 80 组部件，把收藏做成海报。
</p>

<p align="center">
  <strong><a href="https://louieshadow1.github.io/nova-gear/?lang=zh">进入 3D 展厅 ↗</a></strong> ·
  <a href="https://louieshadow1.github.io/nova-gear/?lang=zh&theme=dark#wall~nightfall">整墙换色</a> ·
  <a href="#快速上手">快速上手</a> ·
  <a href="README.en.md">English</a>
</p>

<a href="https://louieshadow1.github.io/nova-gear/?lang=zh">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="media/nova-gear-dark.jpg">
    <img src="NOVA/showroom/preview.jpg" width="100%" alt="NOVA GEAR 赛博外设墙。深蓝键帽、金黄上盖和鹦鹉螺 980 的内部结构分层悬浮。">
  </picture>
</a>

<p align="center">
  <a href="#七款设备">七款设备</a> ·
  <a href="https://github.com/louieshadow1/nova-gear/issues/new?template=device-request.yml">申请新型号</a> ·
  <a href="CONTRIBUTING.md">参与适配</a>
</p>

展厅里用的是虚拟样机，无需连接实物设备。

### 先试试这两件事

- **找一个零件**　拖动滑杆，取出 [A3 的旋钮和键帽](https://louieshadow1.github.io/nova-gear/?lang=zh#a3-rosy~-27,39,3,100,0,100)，或在 [M800 PRO](https://louieshadow1.github.io/nova-gear/?lang=zh#m800-pro~-130,33,-3,100,-1,100) 的部件目录里找到左右微动。点部件名回到整机。
- **搭一面墙**　进入「外设墙」，点一下「极夜」给七件外设一起换色。再选一把键盘，到「3D 展台」改掉键帽颜色，回来拍一张竖版海报。

![A3 Rosy 键盘与 M800 PRO 鼠标从整机展开，再重新组装的 3D 动图](media/explode.webp)

[看 29.8 秒宣传片](media/nova-gear.mp4?raw=true) · [中文字幕](media/nova-gear.zh-CN.srt) · [七件原色合影](media/nova-gear.png) · [自选配色](media/gear-wall.jpg)

## 快速上手

**直接试玩**　打开[在线展厅](https://louieshadow1.github.io/nova-gear/?lang=zh)，拖动鼠标或用手指旋转设备。无需安装，也不需要连接或授权任何硬件。想拍海报，可以从[极夜外设墙](https://louieshadow1.github.io/nova-gear/?lang=zh&theme=dark#wall~nightfall)开始。

**离线使用**　[下载源码 ZIP](https://github.com/louieshadow1/nova-gear/archive/refs/heads/main.zip) 并解压，在含有 `NOVA/` 和 `tools/` 的目录里运行。两种入口都只需要 Python 3.10 或更新版本的标准库。

**单文件展厅**　运行下面的命令，双击 `dist/NOVA-GEAR.html`。不用联网或授权设备。中英文可以随时切换。

```sh
python -B -X utf8 tools/build-showroom.py --offline
```

**想搭自己的墙**　运行下面的命令，用桌面版 Edge 或 Chrome 打开 `NOVA/index.html`。点「3D 展厅」看样机，也可以进入「我的墙」导入个人设备。在墙面点灯光按钮，切换深海、落日、极光和原色，保存当前整墙图片。

```sh
python -B -X utf8 NOVA/build.py
```

### 极夜、花期、熔岩，你选哪一套？

<p align="center">
  <a href="https://louieshadow1.github.io/nova-gear/?lang=zh&amp;theme=dark#wall~nightfall"><img src="media/wall-nightfall.jpg" width="32%" alt="极夜 · 青紫键鼠与极光灯"></a>
  <a href="https://louieshadow1.github.io/nova-gear/?lang=zh#wall~bloom"><img src="media/wall-bloom.jpg" width="32%" alt="花期 · 奶油粉键鼠与落日灯"></a>
  <a href="https://louieshadow1.github.io/nova-gear/?lang=zh&amp;theme=dark#wall~lava"><img src="media/wall-lava.jpg" width="32%" alt="熔岩 · 炭灰和橙黄色键鼠"></a>
</p>

点上面的海报就能打开对应的搭配。选一件外设去「3D 展台」改色，再回到墙面保存「整墙海报」。切换搭配后，可以点「我的」找回本页最近一次自己调的颜色和灯光。

展厅里的试色是虚拟效果，只保留在当前页面。点击分享按钮，保存 PNG 或复制在线视图链接。[查看操作说明](NOVA/README.md#3d-展厅)。实时旋转、自定义试色和部件选择需要 WebGL。无法加载 3D 时，仍可切换整机和拆解预览图，试用三套整墙搭配并保存海报。

### 把设备挂到「我的墙」

在[设备包](设备包/)里找到型号，把整个型号目录拖到墙上。也可以同时拖入该型号下的「外观」和「驱动」。点选设备打开「配置实验室」，试试「一键拆解」，再切到「驱动面板」调整参数并保存。

如需一次导入七件，用 Node.js 20 或更新版本生成示例整墙，无需安装 npm 依赖。

```sh
node tools/build-wall.mjs
```

把 `dist/NOVA-七款外设整墙.json` 拖到墙上，核对后选择「恢复备份」。已有相同 ID 时，先导出自己的墙，以免覆盖原调校。生成器只读取仓库内的示例，目标文件已存在时会停止。再次生成前请先把原文件另存。

在「联动墙」的「设备连接」里可以模拟上桌。用「断开回墙」把设备挂回原位。

## 七款设备

**3 把键盘、4 只鼠标，共 80 个可拆解部件。** 点击型号打开设备包，点「3D」直接试玩。七款都能导入「我的墙」，离线展示、拆解并保存本地调校。表中最后一列说明各型号连接实物时能做什么。

| 型号 | 部件 | 本地调校示例 | 实物联动与限制 |
| --- | ---: | --- | --- |
| [贱驴 A3 瑰奇](设备包/贱驴%20A3%20瑰奇/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#a3-rosy) | 8 | 连接方案、灯色、亮度 | Windows 下有线 A3R 1.27 可读灯、控灯和确认改键。无线模式预览调校 |
| [客制化鹦鹉螺 980](设备包/客制化鹦鹉螺%20980/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#nautilus-980) | 7 | USB 或蓝牙方案 | Windows 可查连接状态和蓝牙电量。按键映射仅本地预览 |
| [迈从 K99 V2 晴空蓝](设备包/迈从%20K99%20V2%20晴空蓝/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#k99-v2) | 13 | 连接方案、灯色、亮度 | 通过第三方网页驱动 Let Me Drive 调整映射、背光、休眠 |
| [雷蛇 巴塞利斯蛇 X 极速版](设备包/雷蛇%20巴塞利斯蛇%20X%20极速版/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#basilisk-x) | 16 | DPI、回报率 | 初代 RZ01-03150 用 2.4G 接收器读取，识别有效板载槽后可确认写入按键。蓝牙只编辑和测试 |
| [黑爵 AJ159 APEX](设备包/黑爵%20AJ159%20APEX/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#aj159-apex) | 7 | DPI、回报率 | 有线或 2.4G 可读取板载方案，Windows 联动版可配置板载绑定。蓝牙只编辑 |
| [多彩 M800PRO](设备包/多彩%20M800PRO/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#m800-pro) | 18 | DPI、回报率、工作模式 | 仅支持本地编辑与导出，尚未接入硬件读写 |
| [迈从 A7 V2 Pro](设备包/迈从%20A7%20V2%20Pro/) · [3D ↗](https://louieshadow1.github.io/nova-gear/?lang=zh#mchose-a7-v2-pro) | 11 | 目标 DPI | 通过第三方网页驱动 OpenMouse 调整 DPI 档位、回报率和抬升高度 |

**保存调校只更新本机方案。** 实物读写需要在对应控制台或网页驱动中另行连接、核对型号并授权。可用功能因硬件版本、固件和连接方式而异。3D 内部结构与拆解方向仅供展示。

## 一起支持更多外设

喜欢这面墙，欢迎点一下 GitHub 右上角的 **Star**。想把自己的设备也挂上来？即使不会建模或写代码，一份型号资料、一个经过核对的 DPI 档位，或一次有线和无线的对比测试，都能帮助下一个使用同款设备的人。

- **想新增型号或反馈兼容性**　打开仓库的 **Issues → New issue**，选择「申请支持新外设」或「反馈兼容性」，按[反馈说明](SUPPORT.md)填写。
- **想自己适配**　先看[新外设上墙制作指南](docs/NOVA-外设上墙制作指南.md)和[设备包格式](NOVA/设备包格式.md)。可从[一份鼠标驱动](examples/旅行鼠标.driver.json)或[一个能拆解的旋钮](examples/Orbit%20音量旋钮/)开始，再按[贡献指南](CONTRIBUTING.md)提交 Pull Request。

## Windows 联动版与桌面版

Windows x64 下需要 PowerShell 7、Python、.NET Framework 4.x 的 64 位编译器和 Windows 元数据。以下命令会重新构建网页与联动程序。

```powershell
& './连接与席位/制作/build.ps1'
```

运行生成的 `NOVA-设备联动.exe` 可在默认浏览器中使用本机联动。需要独立窗口和网页驱动标签时，按[桌面版说明](NOVA/desktop/README.md)准备 Electron 运行库并打包。网页驱动会连接第三方网站。读取或写入实物前请核对型号、连接方式与设备授权，先备份板载设置。

## 开发资料与隐私

- [墙面、桌面、设备操作与源码说明](NOVA/README.md)
- [新外设上墙制作指南](docs/NOVA-外设上墙制作指南.md) · [设备包规范](NOVA/设备包格式.md) · [设备包检查工具](tools/check-device.mjs)
- [展厅构建脚本](tools/build-showroom.py) · [展厅检查](tools/test-showroom.py) · [个人墙构建脚本](NOVA/build.py) · [整墙生成器](tools/build-wall.mjs)

个人墙和绑定保存在本地浏览器或桌面程序旁的「本机数据」。导出的个人墙、设备备份和适配器请求可能包含私人设置，请保存在仓库之外。提交前检查暂存文件及作者信息。

## 许可

本项目原创部分采用 [MIT + NO CLAUDE 1.0](LICENSE)（`LicenseRef-MITNC-1.0`），其中包含对 Anthropic 等排除方的限制。第三方代码、商标和厂商素材保留各自的权利与许可。见 [Three.js](NOVA/lib/three-LICENSE.txt)、[Basilisk](NOVA/lib/Basilisk-NOTICE.txt) 和 [AJ159](NOVA/lib/AJ159-NOTICE.txt) 的声明。
