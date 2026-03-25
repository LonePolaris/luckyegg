window.GAME_CONFIG = {
  activity: {
    id: "golden-egg-20260325",
    title: "砸金蛋",
    subtitle: "单日活动扩充原型",
    description:
      "消耗活动道具砸开遮挡物，找齐每关金蛋即可结算奖励。部分彩蛋会引爆全场，直接清空当关剩余遮挡物。",
    currencyName: "金锤",
    totalSlots: 9,
    initialTools: 28,
    startLevelForEasterEgg: 2,
    defaultEasterEggConfigId: "low",
    maxLogs: 18
  },
  copy: {
    startTitle: "活动开启",
    startDescription:
      "每关固定 9 个点位。只有遮挡物下可能藏有金蛋，收集完一关里的全部金蛋才能进入下一关。",
    easterEggDescription:
      "从第 2 关开始，开出金蛋时会按概率判定是否升级成彩蛋；若上一关已经触发彩蛋，则本关禁用彩蛋。",
    finishTitle: "活动结算",
    finishDescription: "已根据策划文档补齐完整数值，并扩展为可配置活动页结构。"
  },
  audio: {
    masterVolume: 0.06
  },
  easterEggConfigs: {
    low: [
      { goldFoundIndex: 1, probability: 0.08 },
      { goldFoundIndex: 2, probability: 0.16 },
      { goldFoundIndex: 3, probability: 0.28 },
      { goldFoundIndex: 4, probability: 0.45 },
      { goldFoundIndex: 5, probability: 0.7 }
    ],
    mid: [
      { goldFoundIndex: 1, probability: 0.1 },
      { goldFoundIndex: 2, probability: 0.22 },
      { goldFoundIndex: 3, probability: 0.38 },
      { goldFoundIndex: 4, probability: 0.58 },
      { goldFoundIndex: 5, probability: 0.85 }
    ],
    high: [
      { goldFoundIndex: 1, probability: 0.15 },
      { goldFoundIndex: 2, probability: 0.3 },
      { goldFoundIndex: 3, probability: 0.5 },
      { goldFoundIndex: 4, probability: 0.75 },
      { goldFoundIndex: 5, probability: 1 }
    ]
  },
  levels: [
    {
      id: 1,
      name: "暖场试手",
      obstacleCount: 5,
      goldEggCount: 2,
      reward: { points: 80, tools: 1, badge: "热身完成" },
      easterEggConfigId: "low"
    },
    {
      id: 2,
      name: "矿洞初探",
      obstacleCount: 6,
      goldEggCount: 3,
      reward: { points: 120, tools: 1, badge: "好运降临" },
      easterEggConfigId: "low"
    },
    {
      id: 3,
      name: "金砂堆场",
      obstacleCount: 6,
      goldEggCount: 3,
      reward: { points: 160, tools: 2, badge: "节奏提升" },
      easterEggConfigId: "mid"
    },
    {
      id: 4,
      name: "流光宝窟",
      obstacleCount: 7,
      goldEggCount: 4,
      reward: { points: 220, tools: 2, badge: "宝窟突破" },
      easterEggConfigId: "mid"
    },
    {
      id: 5,
      name: "秘藏回廊",
      obstacleCount: 8,
      goldEggCount: 4,
      reward: { points: 300, tools: 3, badge: "秘藏猎手" },
      easterEggConfigId: "high"
    },
    {
      id: 6,
      name: "终极藏宝室",
      obstacleCount: 9,
      goldEggCount: 5,
      reward: { points: 420, tools: 5, badge: "金蛋征服者" },
      easterEggConfigId: "high"
    }
  ]
};
