# NOVA GEAR · 外设墙

把键盘和鼠标挂到洞洞板上，点选设备查看 3D 拆解、调整本地方案，或把它们移到虚拟桌面。浏览与拆解可以离线使用。

<p align="center">
  <img src="NOVA/assets/a3-rosy/hero.webp" alt="贱驴 A3 瑰奇" width="32%">
  <img src="NOVA/assets/mchose-a7-v2-pro/hero.webp" alt="迈从 A7 V2 Pro" width="32%">
  <img src="NOVA/assets/nautilus-980/hero.webp" alt="鹦鹉螺 980" width="32%">
</p>

## 先在浏览器里试用

在仓库根目录使用 Python 3.10 或更新版本运行以下命令，只需标准库。

```sh
python -B -X utf8 NOVA/build.py
```

用桌面版 Edge 或 Chrome 打开生成的 `NOVA/index.html`。首次进入联动墙时，可在「设备连接」里模拟上桌。使用「断开回墙」把设备挂回去。浏览器需支持 WebGL 才能查看实时 3D。

## 把七款设备挂到「我的墙」

单件导入时，从[设备包](设备包/)里拖一个型号的文件夹到墙上。也可以同时拖入该型号下的「外观」和「驱动」。驱动目录中只有调校参数。

如需一次导入七件，用 Node.js 20 或更新版本生成示例整墙，无需安装 npm 依赖。

```sh
node tools/build-wall.mjs
```

把 `dist/NOVA-七款外设整墙.json` 拖到墙上，核对后选择「恢复备份」。已有相同 ID 时，先导出自己的墙，以免覆盖原调校。生成器只读取仓库内的示例，目标文件已存在时会停止。再次生成前请先把原文件另存。

| 设备 | 可选部件 | 调校示例 |
| --- | ---: | --- |
| 雷蛇 巴塞利斯蛇 X 极速版 | 16 | DPI、回报率 |
| 贱驴 A3 瑰奇 | 8 | 连接方案、灯色、亮度 |
| 客制化鹦鹉螺 980 | 7 | 有线或蓝牙 |
| 黑爵 AJ159 APEX | 7 | DPI、回报率 |
| 多彩 M800PRO | 18 | DPI、回报率、工作模式 |
| 迈从 A7 V2 Pro | 11 | 目标 DPI |
| 迈从 K99 V2 晴空蓝 | 13 | 连接方案、灯色、亮度 |

模型的内部结构与分离方向仅供展示。滚动或拖动墙面浏览下方的设备，打开「配置实验室」试试拆解和复原。导入与保存本地方案不会自动写入硬件。

## Windows 联动版与桌面版

Windows x64 下需要 PowerShell 7、Python、.NET Framework 4.x 的 64 位编译器和 Windows 元数据。以下命令会重新构建网页与联动程序。

```powershell
& './连接与席位/制作/build.ps1'
```

运行生成的 `NOVA-设备联动.exe` 可在默认浏览器中使用本机联动。需要独立窗口和网页驱动标签时，按[桌面版说明](NOVA/desktop/README.md)准备 Electron 运行库并打包。网页驱动会连接第三方网站。读取或写入实物前请核对型号、连接方式与设备授权，先备份板载设置。

## 开发资料与隐私

- [墙面、桌面、设备操作与源码说明](NOVA/README.md)
- [设备包规范](NOVA/设备包格式.md) 与 [Orbit 音量旋钮示例](examples/Orbit%20音量旋钮/)
- [网页构建脚本](NOVA/build.py) 与 [整墙生成器](tools/build-wall.mjs)

个人墙和绑定保存在本地浏览器或桌面程序旁的「本机数据」。导出的个人墙、设备备份和适配器请求可能包含私人设置，请保存在仓库之外。提交前检查暂存文件及作者信息。

## 许可

本项目原创部分采用 [MIT + NO CLAUDE 1.0](LICENSE)（`LicenseRef-MITNC-1.0`），其中包含对 Anthropic 等排除方的限制。第三方代码、商标和厂商素材保留各自的权利与许可。见 [Three.js](NOVA/lib/three-LICENSE.txt)、[Basilisk](NOVA/lib/Basilisk-NOTICE.txt) 和 [AJ159](NOVA/lib/AJ159-NOTICE.txt) 的声明。
