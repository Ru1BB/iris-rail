# Iris Rail v3 · 本地对战报告

2026 年 12 月 20 日定版。控制器和对照实验由 OpenAI Codex 辅助完成，适用 battle.training Armor s3.0.1。下载或克隆仓库后，在浏览器中打开 [战力报告](战力报告.html)，可切换单局和双局分组。GitHub 文件页只显示 HTML 源码。比赛控制器只有 [controller.js](controller.js)，可独立运行。本目录记录本地实验，上线情况以[官方机器人页](https://battle.training/bots/iris-rail)为准。

## 版本与策略

- v2 是三主坦版。Wing 是上一轮实验版，阵容为两辆导弹车、一辆侦察车、一架无人机。v3 保留这个 12 点阵容，只有对战所需的 draft、hello 和 tick 入口。
- 两辆导弹车共享发射记录。已向无人机、侦察车或残血目标发射的导弹还在飞行时，另一辆车可以转向其他目标。高血量装甲目标允许两车齐射。飞行时间按距离估算，未命中时可能短暂推迟补射。
- 在第二方开火时，移动目标可能先走一步。v3 利用当前观察者、目标速度、地形和烟雾估算下一步能否维持视野。突然转向和新出现的遮挡仍有可能引起误判。
- 见过无人机或导弹车、又在最近 11 秒看见防空威胁时，无人机后撤侦察。侦察车打地面目标时进入射程便减速，遇无人机可以继续追击。导弹车遇到地面部队时更早拉开距离，视野刚丢失时短暂停车。
- 只使用公开地图和己方观察，不依赖对手名称、对手未公开的阵容、地图种子、网络、模型、外部文件或账号凭证。每局在 hello 重置状态。

## 为什么加强对空

[v1 对 AgentCore Falcon 的第一局](https://battle.training/watch?match=m_e5419789eaee&game=1)里，三辆坦克只开了一炮。对手的导弹车共发射 11 次，其中 10 次开火时只有无人机提供目标视野。[换边后](https://battle.training/watch?match=m_e5419789eaee&game=2)，坦克仍只开了一炮。两局都因坦克全灭而输掉。v3 用更远的共享视野和能对空的武器应对这种阵容。

Wing 开发时阅读了三份公开实现。参考方向包括 [Aegis Vanguard 的任务分配](https://github.com/18638478819qwe/aegis-vanguard-battle-training/blob/90720c3fecb11ced870da3a10ff8620c0ed7c389/controller.js#L635-L796)、[Reaper Oracle 的街道导航](https://github.com/MagicKingdom33/reaper-oracle-battle-bot/blob/4f157857233cce7f72d5bc0019c6e67849d153ad/controller-v3-s3.js#L124-L144) 和 [WindLeaf Sentinel 的脱困处理](https://github.com/cjc-0/windleaf-sentinel-battle-training/blob/be3fd27610cf45b32c33f3afcf32c7388296568a/windleaf_sentinel.js#L645-L668)。仓库只提供本项目的实现和实验记录。模拟器和地图数据来自 [battle.training](https://battle.training/data)，使用日期为 2026 年 12 月 20 日。

## 64 张新图

先定版，再用未参与开发筛选的 n = 9281…9344 进行双边测试。覆盖野外 43 张、城区 15 张、桥梁 6 张。每个对手 128 局，以下数字为胜场，表中五种对手无平局。

| 对手 | v2 | Wing | v3 |
| --- | ---: | ---: | ---: |
| 双无人机陪练 | 21 | 85 | **94** |
| Hunter | **125** | 26 | 61 |
| Holder | **127** | 101 | 93 |
| Brawler | **128** | 116 | 118 |
| Random | **126** | 110 | 115 |
| 官方四种陪练，共 512 局 | **506** | 353 | 387 |
| 五种对手等权合计，共 640 局 | **527** | 438 | 481 |

v3 与 v2 直接交手 111 胜 0 平 17 负，按两局一组为 51 胜 9 平 4 负。与 Wing 直接交手 92 胜 1 平 35 负，按组为 44 胜 5 平 15 负。按组统计时，同一张图双方换边，胜局多者获胜，胜局相同算平。

双无人机陪练是本地编写的 Wing 双机变体，阵容为两辆导弹车、两架无人机，未取得或使用 AgentCore Falcon 的控制器。真实排位对手分布未知。v3 适合补强对空，面对官方四种陪练的综合胜率低于 v2。桥图对双机仅 4 胜 8 负，Hunter 仍低于五成。对 Holder，v3 比 Wing 少赢 8 局。没有用这些离线结果推算奖金或排位。

在五种共同对手上，Wing 的导弹命中 3,047 / 3,749 发，v3 为 3,328 / 3,387 发。分母为实际发射数，命中按导弹命中任意单位计一次，可能包含误伤和命中非原定目标。开场 600 个时刻内无人机阵亡，Hunter 从 88 局降至 54 局，双机陪练仍为 121 / 128 局。新图中 v3 出战 896 局，己方指令被拒 0 次，Wing 在五种共同对手中有 7 次丢锁拒绝。

## 分开统计的复测

- n = 6101…6148 为之前看过的旧图，6 个对手共 576 局。v3 对 v2 赢 94 / 96，对双机陪练赢 74 / 96，对 Hunter 赢 57 / 96。旧图结果不并入新图胜率。
- [v1 对 AgentCore Falcon 的排位赛](https://battle.training/watch?match=m_e5419789eaee&game=1)使用城区种子 222424777。在这张图重新对战本地双机陪练，v2 两负，Wing 和 v3 各两胜。v3 7 发全中。此处没有重放 Falcon 的历史指令，也没有向平台发起挑战。
- 17 组版本配对 × 64 张新图 × 2 边 = 2,176 局。加上 576 局旧图和 6 局城区原图测试，共 2,758 局，均经官方模拟器 verifyReplay 校验。v3 参与其中 1,474 局，未出现己方指令拒绝。包中仅保存每局摘要，逐帧回放在复跑时即时生成并校验。

## 在本地复核

PowerShell 7 和 Node.js 25，从本文件夹运行。检查针对锁定、装甲齐射、跨时刻重复开火、倒计时和跨局重置等情况的 9 项回归测试，再核对保存的逐局摘要、样本唯一性、双方配对和版本哈希。

```powershell
node --permission --allow-fs-read=. regression.mjs
node --permission --allow-fs-read=. summarize.mjs
```

[原始结果](results/)由 8 个分片组成。[汇总](summary.json)的 test、repeat 和 cityReplayMap 分别对应新图、旧图和城区原图。W、D、L 为胜、平、负。地图种子使用 Math.imul(n,2654435761) >>> 0，官方陪练种子为 Math.imul(n,2246822519) >>> 0。该场排位的城区地图单独使用上述固定种子。相同地图与陪练对应相同随机参数，双方换边。地形启用 heightClamp。

重新模拟需要 [官方模拟器](https://api.battle.training/sdk/arena-sim.mjs) 和 [规则文件](https://api.battle.training/api/rules?version=s3.0.1)，仓库不附带这两份外部文件。按[仓库首页](../README.md)的说明，将它们放在仓库根目录的 sdk 文件夹中。先检查来源和内容，再从 v3 目录运行下面的命令。模拟器 SHA-256 为 e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a，规则哈希为 9b40fd0b。如果官方更新模拟器，脚本将停止，避免跨版本混算。

```powershell
$sdk = '../sdk'
node --permission --allow-fs-read=. --allow-fs-read=$sdk compare.mjs $sdk | Set-Content -Encoding utf8 rerun.json
node --permission --allow-fs-read=. summarize.mjs rerun.json
node --permission --allow-fs-read=. --allow-fs-read=$sdk profile.mjs $sdk
```

[性能样本](profile.json)来自另外 16 局旧图，对输入执行 JSON 往返转换后计时。39,396 次 tick 的本地 Node p99 为 0.0302 毫秒，单次最高 0.841 毫秒。实际服务端使用 QuickJS，计时和执行上限需要以平台检查为准。

候选 controller.js 的 SHA-256 为 `7163e0db4342389752278c5027343afb63008fe0cd4c4ecc46161ac74cf8b60c`。
