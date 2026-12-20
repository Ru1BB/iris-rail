# Iris Rail v5 · 主坦射线与争点

本版沿用一辆主坦、一辆导弹车和两架无人机的 12 点阵容。发布文件为仓库根目录的 [controller.js](../controller.js)。线上启用状态以 [battle.training 机器人页](https://battle.training/bots/iris-rail) 为准。

## 决策变化

- 主坦朝预测拦截点检查射线。废墟（6）阻断直射，建筑（8）按楼顶和估算的弹道高度判断。该估算忽略炮口偏移和移动散布。
- 中心开放 100 帧后，如果对方占中且己方落后，主坦利用装填间隙或射线受阻的时间接近中心。射程内有两辆及以上敌方主坦时保留原距离策略。
- 导弹车准备就绪但锁定目标持续处于发射安全余量之外时，给目标 10 帧返回窗口。仍然无法开火且有可射目标时才切换。
- 无人机按定点坐标差的平方和选择最近威胁。等距时按接触列表的先后顺序决定。

## 历史败局复测

使用官方 Armor s3.0.1 模拟器，挑出 v4 换边两局都输给 Hunter 的 7 组，以及 v4 在城区换边两局都输给 v2 或 v3 的 5 组。每个对手与地图组合均按原始起点换边，两版合计 48 局，已逐局通过回放校验。v4 复现全部 24 场失利，v5 赢回 4 局（Hunter 3 局，v3 1 局），v5 无指令拒绝。[逐局记录](results/focus.json)仅用于定位原有弱点，不能据此估计整体胜率。

## 复现

使用 Node.js 25，在仓库根目录运行。第一条命令覆盖 18 种合成场景，每种包含两个出发方、四个方向、三种距离。另两条命令打印计划，均无需下载 SDK。

```sh
node --permission --allow-fs-read=. v5/regression.mjs
node --permission --allow-fs-read=. v5/compare.mjs --plan focus
node --permission --allow-fs-read=. v5/compare.mjs --plan fresh
```

重新对战前，按[仓库首页](../README.md)说明获取并检查官方引擎和规则，将文件放在根目录的 sdk/。脚本校验引擎 SHA-256、规则哈希 9b40fd0b 和对手源码。每局校验选阵、控制器异常和回放。历史复测另核对 v4 的胜负、结束原因、时长、地图哈希和指令拒绝记录。

```sh
node --permission --allow-fs-read=. v5/compare.mjs sdk focus > v5/focus-local.json
node --permission --allow-fs-read=. v5/compare.mjs sdk fresh > v5/fresh-local.json
```

fresh 使用预先选定的 n=15001…15032，每个版本对五类陪练及 v2、v3 逐图换边，共 896 局。最后可追加从零开始的分片编号和总分片数，例如 `fresh 0 4`。同一地图和对手的两个出发方与两个版本始终在同一分片。release 表示 v4，candidate 表示 v5，entered 是主坦首次进入中心圈的观察帧，firstGroundLoss 是首次损失地面单位的帧。null 表示未观察到该事件。

v5 源码 SHA-256 为 `6d8816c81e41460e9ada90b5c9756cfee6a4c2ad86db3523e4906faa22f0f1aa`。
