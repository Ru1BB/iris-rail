# Iris Rail v4 · 三个版本的对战报告

2026 年 12 月 20 日。用于 battle.training Armor s3.0.1 的 v4 发布版本，由 OpenAI Codex 辅助开发与测试。[官方页](https://battle.training/bots/iris-rail)列出实际启用的版本和排位成绩。[仓库根目录](../controller.js)和本目录中的 [controller.js](controller.js) 在本次发布时内容一致，均可独立运行。

下载或克隆仓库后，在本地浏览器打开 [战力报告](战力报告.html)，可以切换新图单局、双局组和上轮原图。另有 [逐局 CSV](matches.csv)、[完整汇总](summary.json) 和 [同图胜负变化](changes.json)。

## 一辆主坦、一辆导弹车、两架无人机

四个单位花费 4 + 4 + 2 + 2 = 12 点。v2 是三辆主战坦克，v3 是两辆导弹车、一辆侦察车和一架无人机。测试过两主坦配一辆导弹车的方案，它对 Hunter 和 Holder 很强，但在开发测试 64 局中对 v2 只赢 8 局。最终选用带两架无人机的混合阵容，保留对空能力，同时给地面部队增加正面装甲。

- 两架无人机从两翼交替搜索，接近防空威胁时避让。只要仍有队友能观察到目标，导弹车就能利用共享视野。
- 主坦优先选择能自己看见的目标。临近装填完成先刹车，尽量用正面装甲迎敌，远距离高速移动时延后开火。
- 侦察到地面威胁时，开局最多 30 秒让主坦在中心外先稳住。看到装甲输送车后提前争点，将交战距离从 28 格缩到 17 格。该车在规则中的占点倍率为 2。
- 导弹车尽量维持已有锁定。后手发射前预判目标下一步是否会离开队友视野，检查地形、林地、雾及烟幕。
- 固定选阵，不读取对手姓名、隐藏阵容、地图种子、比赛历史或外部服务。各局独立初始化。两架无人机都不能占点，主坦和导弹车的存活尤其重要。

## 全新地图测试

定版后对 n = 12801…12896 的 96 张新地图进行同图换边实测。野外 70 张、城区 19 张、桥梁 7 张。每个对手各 192 局。

| 对手 | v2 胜场 | v3 胜场 | v4 胜场 | v4 胜率 |
| --- | ---: | ---: | ---: | ---: |
| 双无人机陪练 | 33 | 146 | 187 | 97.4% |
| Hunter | 188 | 89 | 151 | 78.6% |
| Holder | 189 | 159 | 180 | 93.8% |
| Brawler | 192 | 170 | 189 | 98.4% |
| Random | 184 | 181 | 174 | 90.6% |
| 三个重点对手，576 局 | 410 | 394 | 518 | 89.9% |
| 全部五个对手，960 局 | 786 | 745 | 881 | 91.8% |

双无人机陪练是 [Wing](wing.js) 的本地变体，使用两辆导弹车和两架无人机。其他四种陪练来自比赛模拟器。这里没有用到 AgentCore Falcon 的真实控制器，不能据此推算真实排名或奖金。

| 直接交手，前者视角 | 单局胜 / 平 / 负 | 单局胜率 | 换边组胜 / 平 / 负 |
| --- | ---: | ---: | ---: |
| v4 对 v2 | 168 / 0 / 24 | 87.5% | 78 / 12 / 6 |
| v4 对 v3 | 156 / 0 / 36 | 81.3% | 71 / 14 / 11 |
| v3 对 v2 | 179 / 0 / 13 | 93.2% | 85 / 9 / 2 |

一组包含同图两局，交换起点。按组比较时胜局更多的一方获胜，胜局相同算平。

## 胜负变化与弱点

v3 到 v4 对双机陪练有 45 局由负转胜、4 局由胜转负，Hunter 为 79 和 17，Holder 为 32 和 11。Hunter 全灭败局从 91 降到 35。Holder 全灭败局从 20 降至 1，剩余的 11 局败因是占点落后。v2 对 Hunter 和 Holder 的单项成绩仍高于 v4。面对 Random，v4 比 v3 少赢 7 局。

所有 3,846 局通过本地回放校验。v4 实际参与 1,730 局，记录到两次锁定拒绝，均发生于后手，且两局均获胜。野外图 n=12811 对双机陪练，桥梁图 n=12810 对 v2。视野预测无法保证对手下一步的转向或遮挡。定版后未按测试图再调参。

## 用上轮 64 张地图复核

这里固定使用 n = 9281…9344。前两列来自 [v3 公开逐局记录](https://github.com/Ru1BB/iris-rail/tree/8b591430e7325f56bfa777416e8312fb9cd7346e/v3/results)，v4 在同图同起点重跑。每项共 128 局。旧图不计入上面的新图胜率。

| 对手 | v2 | v3 | v4 |
| --- | ---: | ---: | ---: |
| 双无人机陪练 | 21 胜 | 94 胜 | 119 胜 |
| Hunter | 125 胜 | 61 胜 | 105 胜 |
| Holder | 127 胜 | 93 胜 | 122 胜 |

另按 [Iris Rail v1 排位赛](https://battle.training/watch?match=m_e5419789eaee&game=1) 的城区种子 222424777 换边测试。对同一个本地双机陪练，v2 两负，v3 和 v4 各两胜。

## 复测

使用 PowerShell 7 和 Node.js 25，在仓库的 v4 目录运行。前两行检查代码逻辑、保存的源码哈希和每局记录。第三行将 previous.json 中上轮 v2、v3 的 768 条摘要与本轮记录按地图、阵营和对手对应，计算翻盘与回退。第四行计算摘要供比较。均无需网络。

```powershell
node --permission --allow-fs-read=. regression.mjs
node --permission --allow-fs-read=. summarize.mjs
node --permission --allow-fs-read=. changes.mjs
Get-FileHash -Algorithm SHA256 controller.js
```

重新模拟还需 [官方引擎](https://api.battle.training/sdk/arena-sim.mjs) 和 [官方规则](https://api.battle.training/api/rules?version=s3.0.1)。按[仓库首页](../README.md)说明核实来源和内容，将这两个文件保存到仓库根目录的 sdk/arena-sim.mjs 和 sdk/rules.json，再从 v4 目录运行下面的命令。

```powershell
$sdk = '../sdk'
node --permission --allow-fs-read=. --allow-fs-read=$sdk compare.mjs $sdk | Set-Content -Encoding utf8 rerun.json
node --permission --allow-fs-read=. summarize.mjs rerun.json
node --permission --allow-fs-read=. --allow-fs-read=$sdk profile.mjs $sdk
```

引擎 SHA-256 为 e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a，规则哈希为 9b40fd0b。地图种子为 Math.imul(n,2654435761) >>> 0，官方陪练种子为 Math.imul(n,2246822519) >>> 0，地形启用 heightClamp。test 是 18 组配对 × 96 张新图 × 2 边 = 3,456 局，repeat 是 384 局旧图，cityReplayMap 是 6 局指定城区图。results 目录按 8 个分片保存每局摘要。逐帧回放在复跑时即时生成和检查。

[本地性能样本](profile.json)含 16 局，35,957 次 tick 的 Node.js p99 为 0.024 毫秒，最大 1.6812 毫秒。实际平台使用 QuickJS，本地计时不能替代平台检查。

v4 控制器 SHA-256 为 `ed6dd4ae441143fafb74d9dff25f695bfbc1128ac473c640e11f04ee2e784300`。
