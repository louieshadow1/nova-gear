# 把自己的外设挂上 NOVA GEAR

[单件模板](../examples/headset.nova.json) · [12 件整墙示例](../examples/desk.wall.json) · [可拆解的音量旋钮](../examples/Orbit.nova.json) · [单件 Schema](device.schema.json) · [整墙 Schema](wall.schema.json) · [English](#english)

## 先试一件

1. 在 Windows 联动版或桌面版打开「添加设备 → 试挂耳机」。从源码开始时，见[联动版构建说明](../README.md#windows-联动版与桌面版)。在其他系统上可用 `python -B -X utf8 NOVA/build.py` 生成并打开 `NOVA/index.html`，体验离线模拟。
2. 在「我的墙」点耳机，进入「配置实验室」。调整音量或均衡器，点「保存调校」。要试拆解，拖入 `Orbit.nova.json`，再拖动实验室里的拆解滑块。
3. 在 Windows 版点「设备连接」。找到刚接入的实物，在它这一行选中耳机、确认实际连接方式并点「保存」。之后同一台电脑、同一程序和同一份本地数据中，系统再次报告这件设备在线，NOVA 就会让它自动上桌。离线 HTML 版在设备页点「模拟连接」即可预览。刷新后若回到「我的墙」，点带有已连接数量的「电脑桌」即可查看之前的模拟席位。
4. 点桌上的设备可重新进入展示和调校。点「返回装备墙」只切换视角。点「断开回墙」手动收起，8 秒内可撤销。实物仍在线时可选「重新上桌」。所有通道实际断开后，下次连接会重新上桌。

还没做模型也可以开始。**拖一张自己的照片**，或者按下面的格式写一张设备卡。设备名和品类可在「编辑设备」里修正。设备 ID 在创建后固定，想指定 ID 请使用设备卡或「手动添加」。

## 写第一份 .nova.json

把下面的内容保存成 UTF-8 文本 `my-headphones.nova.json`，用英文双引号。文件中只保留 JSON，不要加注释、尾逗号或 Markdown 围栏。

```json
{
  "deviceId": "my-headphones",
  "name": "我的耳机",
  "category": "headset"
}
```

只写这三个字段会显示品类示意图。要用自己的照片，在文件选择框里同时选中这张卡和一张 PNG、JPEG 或 WebP 图片。要开启本地调校，可以写成下面这样。

```json
{
  "schemaVersion": 1,
  "deviceId": "my-headphones",
  "name": "我的耳机",
  "category": "headset",
  "description": "书桌左侧的有线耳机",
  "driver": true,
  "profile": { "volume": 42, "mute": false }
}
```

两份示例使用同一个 ID，第二份适合在首次导入前修改。重新导入同一 ID 需确认替换，原附件、调校和实物绑定会被替换或移除。想补资料或改名字，直接点「编辑设备」可保留同品类的绑定。改品类、删除或确认替换后请重新绑定。

| 字段 | 填写规则 |
| --- | --- |
| `deviceId` | 必填。小写字母开头，其余可用小写英文字母、数字、短横线、下划线。最长 48 位，匹配 `^[a-z][a-z0-9_-]{0,47}$`。请勿使用原型保留名 `constructor`、`prototype` 或五个内置 ID |
| `name` | 必填。非空设备名，最多 56 个字符 |
| `category` | 必填。下表中的一个英文代码 |
| `schemaVersion` | 可选。当前版本填数字 `1` |
| `description` | 可选。简介，最多 360 个字符 |
| `model`、`cover` | 可选。各自为含 `name` 和 `base64` 的对象。文件名含后缀、不含路径。数据使用标准 Base64，无换行或 URL 前缀。建议用界面选文件，导出时会自动嵌入 |
| `driver` | 可选。省略、`null` 或 `false` 仅展示，`true` 启用品类模板。也可用 [profile 对象](../NOVA/设备包格式.md#带本地调校的设备包)自定义能力 |
| `profile` | 可选。已声明能力对应的当前值。缺省项使用驱动控件的默认值。需要驱动支持 |

五个内置 ID 为 `basilisk-x`、`a3-rosy`、`nautilus-980`、`aj159-apex`、`m800-pro`。自己的设备请另取 ID。文件不接受系统路径、在线资源地址、脚本、硬件标识、配对令牌或任意新字段。

## 品类与本地调校

| 品类 | 设备 | `driver: true` 的默认控件 |
| --- | --- | --- |
| `keyboard` | 键盘 | 回报率、触发行程、快速触发、灯色 |
| `mouse` | 鼠标 | DPI、回报率、灯色 |
| `headset` | 耳机 | 音量、均衡器、静音、灯色 |
| `speaker` | 音箱 | 音量、均衡器、静音 |
| `mic` | 麦克风 | 增益、静音、工作模式 |
| `pad` | 鼠标垫 | 灯色、亮度 |
| `monitor` | 显示器 | 亮度、色彩模式、工作模式 |
| `gamepad` | 游戏手柄 | 工作模式、灯色 |
| `webcam` | 摄像头 | 亮度、工作模式 |
| `tablet` | 数位板 | 工作模式 |
| `hub` | 扩展坞 | 工作模式 |
| `other` | 其他外设 | 工作模式、灯色 |

模板用于记录本地方案。发布真实型号时，只声明已经确认的能力。例如[旅行鼠标的驱动描述](../examples/旅行鼠标.driver.json)可单独使用，也可以把它的内容放入设备卡的 `driver`。调校保存在本机，只有点击「保存调校」后再导出设备包，才会带上新值。「导出配置」只会导出当前参数，不能用作设备包。

要操作实物，需要对应型号的受支持控制台，或自行实现并核对的 [folder-v1 适配器](../NOVA/设备包格式.md#驱动接入范围)。设备包不会安装程序，也不会自动发送控制命令。绑定只决定展示位置。实机写入前核对型号、连接方式和目标设置。

## 一次选择哪些文件

| 输入 | 结果 |
| --- | --- |
| 一张或多张照片 | 每张生成一件，按文件名推断名称和品类。透明背景的照片最适合挂墙 |
| 一张设备卡 + 一张照片和 / 或一个 GLB | 合为一件。卡中已经内嵌的附件请勿重复选取 |
| 一个 GLB、一份独立驱动 JSON、一张照片 | 可只选其中一项，或选同一件设备的两到三项。不要额外混入完整设备包 |
| 多个 `.nova.json` | 每份一件。批量导入时只选择设备包，不能有重复 ID |
| 一个解压后的设备目录 | 例如 [Orbit 音量旋钮](../examples/Orbit%20音量旋钮/)。`外观/` 放照片或模型，可附 `设备.json`。 `驱动/` 放独立 `*.driver.json`。可只用一项 |
| 一份整墙备份 | 单独导入，核对设备和替换提示后恢复 |

图片每张最多 6 MiB，单边不超过 8192 像素，总像素不超过 16,777,216。模型使用自包含 GLB 2.0，最多 48 MiB。多部件拆解需要独立的网格节点。完整的模型限制见[制作指南](NOVA-外设上墙制作指南.md)。独立驱动和目录元数据各不超过 128 KiB。一次最多选 80 个文件，合计不超过 180 MiB。个人设备最多 80 件，整墙的模型和图片合计不超过 128 MiB，导入和导出的单个 JSON 不超过 180 MiB。

## 实物与席位

- NOVA 默认检测键鼠。导入其他品类后，Windows 版会补查可枚举的 USB 外设、显示器、音频设备、摄像头及部分 HID 控制器。只读连接状态与设备信息，不打开音视频流。没有电子接口的鼠标垫、系统不报告的设备、某些蓝牙设备和共享接收器可能无法独立识别，仍可上墙和离线模拟。
- 同一实物可能有不同的 USB、蓝牙或接收器记录，把它们分别匹配到同一张卡。所有通道连续两次检测不到才自动回墙。检测服务中断时保留最后位置。2.4G 接收器在位不一定表示外设开机。Windows 更换设备标识后需要重新绑定。
- 内置键鼠沿用专用桌位和充电底座。导入的键鼠使用空余键鼠席位，其他设备使用两侧空位。设备多时，可左右滚动屏幕中的配件栏。导入设备在桌面显示封面或示意图，点开实验室后才载入立体模型。
- 绑定保存在当前本机环境，不写进分享文件。选择「不展示」可停止对应实物的展示。Windows 版不会自动把导入卡当成已有的驱动型号。

## 备份与校验

「我的墙 → 导出备份」保留顺序、附件和调校。用 [desk.wall.json](../examples/desk.wall.json) 练习。备份的四个顶层字段都要保留。

```json
{
  "format": "nova-wall",
  "schemaVersion": 1,
  "devices": [
    { "deviceId": "pilot", "name": "手柄", "category": "gamepad", "driver": true },
    { "deviceId": "desk-mic", "name": "麦克风", "category": "mic" }
  ],
  "order": ["desk-mic", "pilot"]
}
```

`order` 只填本包或内置设备的 ID，不可重复。省略的设备追加在后面。恢复不会删除其他本地设备。不同浏览器、HTML 版和桌面版分别保存，请在切换前导出。存储受限时按页面提示及时备份。分享前检查照片、定位信息、模型内容和个人设置。

在仓库根目录用 Node.js 20 或以上版本检查文件，无需安装 npm 包。

```sh
node tools/check-device.mjs examples/headset.nova.json examples/desk.wall.json
node tools/check-device.mjs --together examples/Orbit.glb examples/Orbit.webp examples/Orbit.driver.json
node tools/check-device.mjs
node --test tools/test-import.mjs tools/test-links.mjs
```

前两条检查指定输入，第三条检查仓库的七个设备目录，最后一条运行导入及联动测试。Schema 只检查结构。还要在程序中检查图片、模型拆解和调校。硬件效果需另外验证。

## English

Build the [full app](../README.en.md) and open **添加设备** (Add device). Select **试挂耳机** for a trial or drop a photo, [device card](../examples/headset.nova.json), [GLB package](../examples/Orbit.nova.json) or [wall backup](../examples/desk.wall.json). A UTF-8 card needs only `deviceId`, `name` and `category`. Choose a unique lowercase ID, starting with a letter, up to 48 characters including digits, hyphens and underscores. Use one of the twelve category codes above. Set `driver` to `true` for a local profile. To attach media, select the card together with one image and/or a self-contained GLB.

Select **配置实验室** to inspect a model and save local settings. In the Windows build, open **设备连接**, match a detected device and press **保存**. Matching is local. Reconnecting the same Windows device brings its picture back to the desk. This depends on what Windows reports. Receivers, shared devices and passive accessories have limits. The offline HTML build offers **模拟连接** for a simulated connection. Importing a package does not grant hardware access. Back up before replacing a card, switching browsers or updating the app.
