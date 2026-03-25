(function () {
  const config = window.GAME_CONFIG;

  if (!config || !config.activity || !Array.isArray(config.levels) || config.levels.length < 3) {
    throw new Error("缺少有效的活动配置，至少需要 3 个关卡。");
  }

  const activity = config.activity;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  const dom = {
    heroEyebrow: document.querySelector("#heroEyebrow"),
    heroTitle: document.querySelector("#heroTitle"),
    heroDescription: document.querySelector("#heroDescription"),
    board: document.querySelector("#board"),
    boardTitle: document.querySelector("#boardTitle"),
    boardHint: document.querySelector("#boardHint"),
    levelText: document.querySelector("#levelText"),
    remainingEggsText: document.querySelector("#remainingEggsText"),
    toolsText: document.querySelector("#toolsText"),
    scoreText: document.querySelector("#scoreText"),
    progressText: document.querySelector("#progressText"),
    progressBar: document.querySelector("#progressBar"),
    levelConfigText: document.querySelector("#levelConfigText"),
    easterEggRuleText: document.querySelector("#easterEggRuleText"),
    rewardText: document.querySelector("#rewardText"),
    statusText: document.querySelector("#statusText"),
    levelNameBadge: document.querySelector("#levelNameBadge"),
    streakBadge: document.querySelector("#streakBadge"),
    levelList: document.querySelector("#levelList"),
    logList: document.querySelector("#logList"),
    restartButton: document.querySelector("#restartButton"),
    clearLogButton: document.querySelector("#clearLogButton"),
    modal: document.querySelector("#modal"),
    modalTitle: document.querySelector("#modalTitle"),
    modalBody: document.querySelector("#modalBody"),
    modalActionButton: document.querySelector("#modalActionButton"),
    toastLayer: document.querySelector("#toastLayer"),
    startScreen: document.querySelector("#startScreen"),
    startTitle: document.querySelector("#startTitle"),
    startDescription: document.querySelector("#startDescription"),
    startEasterEggDescription: document.querySelector("#startEasterEggDescription"),
    timelineSummary: document.querySelector("#timelineSummary"),
    startLevelList: document.querySelector("#startLevelList"),
    startButton: document.querySelector("#startButton"),
    finishScreen: document.querySelector("#finishScreen"),
    finishTitle: document.querySelector("#finishTitle"),
    finishDescription: document.querySelector("#finishDescription"),
    finishScore: document.querySelector("#finishScore"),
    finishEggs: document.querySelector("#finishEggs"),
    finishTools: document.querySelector("#finishTools"),
    finishEasterEggs: document.querySelector("#finishEasterEggs"),
    finishRank: document.querySelector("#finishRank"),
    finishSummary: document.querySelector("#finishSummary"),
    playAgainButton: document.querySelector("#playAgainButton")
  };

  const state = {
    started: false,
    currentLevelIndex: 0,
    tools: activity.initialTools,
    score: 0,
    totalCollectedGoldEggs: 0,
    easterEggCount: 0,
    completedLevels: 0,
    streak: 0,
    currentLevel: null,
    logEntries: [],
    lastLevelTriggeredEasterEgg: false,
    waitingForAdvance: false,
    animationQueue: null
  };

  const audio = {
    enabled: false,
    context: null
  };

  dom.startButton.addEventListener("click", startActivity);
  dom.restartButton.addEventListener("click", restartActivity);
  dom.clearLogButton.addEventListener("click", clearLog);
  dom.modalActionButton.addEventListener("click", handleModalAction);
  dom.playAgainButton.addEventListener("click", handlePlayAgain);

  init();

  function init() {
    hydrateStaticContent();
    validateConfig();
    prepareFreshRun(true);
    render();
    showStartScreen();
  }

  function hydrateStaticContent() {
    dom.heroEyebrow.textContent = activity.subtitle;
    dom.heroTitle.textContent = activity.title;
    dom.heroDescription.textContent = config.copy.description || activity.description;

    dom.startTitle.textContent = config.copy.startTitle;
    dom.startDescription.textContent = config.copy.startDescription;
    dom.startEasterEggDescription.textContent = config.copy.easterEggDescription;
    dom.timelineSummary.textContent = "共 " + config.levels.length + " 关";

    dom.finishTitle.textContent = config.copy.finishTitle;
    dom.finishDescription.textContent = config.copy.finishDescription;

    renderStartTimeline();
  }

  function validateConfig() {
    config.levels.forEach(function (level) {
      if (level.obstacleCount > activity.totalSlots) {
        throw new Error("关卡遮挡物数量不能超过总点位数量。");
      }
      if (level.goldEggCount > level.obstacleCount) {
        throw new Error("金蛋数量不能超过遮挡物数量。");
      }
    });
  }

  function prepareFreshRun(initializing) {
    state.currentLevelIndex = 0;
    state.tools = activity.initialTools;
    state.score = 0;
    state.totalCollectedGoldEggs = 0;
    state.easterEggCount = 0;
    state.completedLevels = 0;
    state.streak = 0;
    state.currentLevel = null;
    state.logEntries = [];
    state.lastLevelTriggeredEasterEgg = false;
    state.waitingForAdvance = false;
    state.animationQueue = null;

    loadLevel(0);

    if (initializing) {
      addLog("活动已载入，等待开始。");
      return;
    }

    addLog("活动已重置，回到第 1 关。");
  }

  function startActivity() {
    unlockAudio();
    state.started = true;
    prepareFreshRun(false);
    hideStartScreen();
    hideFinishScreen();
    hideModal();
    addLog("玩家进入活动，开始挑战。");
    showToast("活动开始", "已发放初始 " + activity.currencyName + " x" + activity.initialTools + "。");
    playSound("start");
    render();
  }

  function restartActivity() {
    unlockAudio();
    state.started = true;
    prepareFreshRun(false);
    hideStartScreen();
    hideFinishScreen();
    hideModal();
    showToast("重新开始", "关卡与数值已重置。");
    playSound("start");
    render();
  }

  function handlePlayAgain() {
    state.started = true;
    prepareFreshRun(false);
    hideFinishScreen();
    hideModal();
    showToast("再次挑战", "祝你这次多出几个彩蛋。");
    playSound("start");
    render();
  }

  function clearLog() {
    state.logEntries = [];
    addLog("已清空事件记录。");
    renderLog();
  }

  function loadLevel(levelIndex) {
    const levelConfig = config.levels[levelIndex];
    const obstaclePositions = pickRandomPositions(activity.totalSlots, levelConfig.obstacleCount);
    const goldEggPositions = pickRandomSubset(obstaclePositions, levelConfig.goldEggCount);
    const obstacleSet = new Set(obstaclePositions);
    const goldSet = new Set(goldEggPositions);

    state.currentLevel = {
      index: levelIndex,
      config: levelConfig,
      foundGoldEggs: 0,
      hadEasterEgg: false,
      cells: Array.from({ length: activity.totalSlots }, function (_, cellIndex) {
        return {
          index: cellIndex,
          hasObstacle: obstacleSet.has(cellIndex),
          hasGoldEgg: goldSet.has(cellIndex),
          revealed: !obstacleSet.has(cellIndex),
          isEasterEgg: false,
          autoOpened: false
        };
      })
    };

    addLog(
      "进入第 " +
        levelConfig.id +
        " 关「" +
        levelConfig.name +
        "」，本关有 " +
        levelConfig.obstacleCount +
        " 个遮挡物，隐藏 " +
        levelConfig.goldEggCount +
        " 个金蛋。"
    );
  }

  function pickRandomPositions(total, count) {
    return shuffle(
      Array.from({ length: total }, function (_, index) {
        return index;
      })
    ).slice(0, count);
  }

  function pickRandomSubset(list, count) {
    return shuffle(list.slice()).slice(0, count);
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      const temp = copy[index];
      copy[index] = copy[swapIndex];
      copy[swapIndex] = temp;
    }
    return copy;
  }

  function handleCellClick(cellIndex) {
    if (!state.started || state.waitingForAdvance || !state.currentLevel) {
      return;
    }

    const cell = state.currentLevel.cells[cellIndex];
    if (!cell || !cell.hasObstacle || cell.revealed) {
      return;
    }

    animateShake(cellIndex);
    playSound("hit");

    if (state.tools <= 0) {
      addLog(activity.currencyName + "不足，无法继续砸开遮挡物。");
      showToast("道具不足", "当前没有可消耗的 " + activity.currencyName + "。");
      playSound("fail");
      render();
      return;
    }

    state.tools -= 1;
    cell.revealed = true;

    if (!cell.hasGoldEgg) {
      addLog("点位 " + (cell.index + 1) + " 为空，本次未找到金蛋。");
      state.animationQueue = { index: cell.index, kind: "empty" };
      playSound("empty");
      render();
      return;
    }

    state.currentLevel.foundGoldEggs += 1;
    state.totalCollectedGoldEggs += 1;

    const foundIndex = state.currentLevel.foundGoldEggs;
    const triggeredEasterEgg = shouldTriggerEasterEgg(foundIndex);

    if (triggeredEasterEgg) {
      cell.isEasterEgg = true;
      state.currentLevel.hadEasterEgg = true;
      state.easterEggCount += 1;

      const autoCleared = revealRemainingObstacles();
      addLog(
        "点位 " +
          (cell.index + 1) +
          " 命中彩蛋，自动清空剩余遮挡物并额外收集 " +
          autoCleared.collectedGoldEggs +
          " 个金蛋。"
      );
      showToast("彩蛋触发", "本关剩余遮挡物已被一键清空。");
      state.animationQueue = { index: cell.index, kind: "easter" };
      playSound("easter");
      finishLevel(true);
      return;
    }

    addLog("点位 " + (cell.index + 1) + " 找到第 " + foundIndex + " 个金蛋。");
    showToast("找到金蛋", "本关已收集 " + foundIndex + " / " + state.currentLevel.config.goldEggCount + "。");
    state.animationQueue = { index: cell.index, kind: "gold" };
    playSound("gold");

    if (state.currentLevel.foundGoldEggs >= state.currentLevel.config.goldEggCount) {
      finishLevel(false);
      return;
    }

    render();
  }

  function shouldTriggerEasterEgg(foundIndex) {
    const currentLevelId = state.currentLevel.config.id;
    if (currentLevelId < activity.startLevelForEasterEgg) {
      return false;
    }

    if (state.lastLevelTriggeredEasterEgg || state.currentLevel.hadEasterEgg) {
      return false;
    }

    const easterEggRules = getEasterEggRules(state.currentLevel.config.easterEggConfigId);
    const rule =
      easterEggRules.find(function (item) {
        return item.goldFoundIndex === foundIndex;
      }) || easterEggRules[easterEggRules.length - 1];

    return Math.random() < rule.probability;
  }

  function getEasterEggRules(configId) {
    const rules = config.easterEggConfigs[configId] || config.easterEggConfigs[activity.defaultEasterEggConfigId];
    return rules.slice().sort(function (left, right) {
      return left.goldFoundIndex - right.goldFoundIndex;
    });
  }

  function revealRemainingObstacles() {
    let collectedGoldEggs = 0;

    state.currentLevel.cells.forEach(function (cell) {
      if (!cell.hasObstacle || cell.revealed) {
        return;
      }

      cell.revealed = true;
      cell.autoOpened = true;

      if (cell.hasGoldEgg) {
        collectedGoldEggs += 1;
      }
    });

    state.currentLevel.foundGoldEggs += collectedGoldEggs;
    state.totalCollectedGoldEggs += collectedGoldEggs;

    return { collectedGoldEggs: collectedGoldEggs };
  }

  function finishLevel(triggeredEasterEgg) {
    const reward = state.currentLevel.config.reward || {};
    const isLastLevel = state.currentLevelIndex === config.levels.length - 1;
    const rewardText = formatReward(reward);

    state.score += reward.points || 0;
    state.tools += reward.tools || 0;
    state.waitingForAdvance = true;
    state.lastLevelTriggeredEasterEgg = triggeredEasterEgg;
    state.completedLevels += 1;
    state.streak = state.completedLevels;

    addLog(
      "第 " +
        state.currentLevel.config.id +
        " 关完成，获得奖励：" +
        rewardText +
        "，称号「" +
        (reward.badge || "通关") +
        "」。"
    );

    playSound(isLastLevel ? "finish" : "reward");

    if (isLastLevel) {
      render();
      showFinishScreen();
      return;
    }

    showModal(
      "第 " + state.currentLevel.config.id + " 关完成",
      "本关已完成，获得 " +
        rewardText +
        "，称号「" +
        (reward.badge || "通关") +
        "」。点击继续进入第 " +
        config.levels[state.currentLevelIndex + 1].id +
        " 关。"
    );

    render();
  }

  function handleModalAction() {
    hideModal();

    state.currentLevelIndex += 1;
    state.waitingForAdvance = false;
    loadLevel(state.currentLevelIndex);
    render();
  }

  function formatReward(reward) {
    const parts = [];
    if (reward.points) {
      parts.push("积分 +" + reward.points);
    }
    if (reward.tools) {
      parts.push(activity.currencyName + " +" + reward.tools);
    }
    return parts.length ? parts.join("，") : "无";
  }

  function addLog(message) {
    const timestamp = new Date();
    const timeText =
      padNumber(timestamp.getHours()) +
      ":" +
      padNumber(timestamp.getMinutes()) +
      ":" +
      padNumber(timestamp.getSeconds());

    state.logEntries.unshift("[" + timeText + "] " + message);
    state.logEntries = state.logEntries.slice(0, activity.maxLogs);
  }

  function padNumber(value) {
    return String(value).padStart(2, "0");
  }

  function showModal(title, body) {
    dom.modalTitle.textContent = title;
    dom.modalBody.textContent = body;
    dom.modalActionButton.textContent = "进入下一关";
    dom.modal.classList.remove("hidden");
  }

  function hideModal() {
    dom.modal.classList.add("hidden");
  }

  function showStartScreen() {
    dom.startScreen.classList.remove("hidden");
  }

  function hideStartScreen() {
    dom.startScreen.classList.add("hidden");
  }

  function showFinishScreen() {
    const summary = buildFinishSummary();
    dom.finishScore.textContent = String(state.score);
    dom.finishEggs.textContent = String(state.totalCollectedGoldEggs);
    dom.finishTools.textContent = String(state.tools);
    dom.finishEasterEggs.textContent = String(state.easterEggCount);
    dom.finishRank.textContent = summary.rank;
    dom.finishSummary.textContent = summary.text;
    dom.finishScreen.classList.remove("hidden");
    showToast("活动完成", "最终评价 " + summary.rank + "，可点击再玩一次重新挑战。");
  }

  function hideFinishScreen() {
    dom.finishScreen.classList.add("hidden");
  }

  function buildFinishSummary() {
    const maxScore = config.levels.reduce(function (total, level) {
      return total + ((level.reward && level.reward.points) || 0);
    }, 0);
    const scoreRate = maxScore ? state.score / maxScore : 0;

    if (scoreRate >= 1 && state.tools >= 10) {
      return { rank: "S", text: "满额通关且保留了大量道具，属于极佳表现。" };
    }
    if (scoreRate >= 1) {
      return { rank: "A", text: "已完成全部关卡并拿满积分，整体发挥稳定。" };
    }
    if (scoreRate >= 0.75) {
      return { rank: "B", text: "推进顺利，仍有进一步优化开彩蛋节奏的空间。" };
    }
    return { rank: "C", text: "成功跑通玩法流程，建议再尝试更高效率的开蛋路线。" };
  }

  function render() {
    renderSummary();
    renderBoard();
    renderLevelList();
    renderLog();
    playQueuedAnimation();
  }

  function renderSummary() {
    const level = state.currentLevel;
    const reward = level.config.reward || {};
    const remainingEggs = level.config.goldEggCount - level.foundGoldEggs;
    const easterEggRules = getEasterEggRules(level.config.easterEggConfigId);
    const progress = getProgressPercent();

    dom.levelText.textContent = level.config.id + " / " + config.levels.length;
    dom.remainingEggsText.textContent = String(Math.max(remainingEggs, 0));
    dom.toolsText.textContent = String(state.tools);
    dom.scoreText.textContent = String(state.score);
    dom.progressText.textContent = progress + "%";
    dom.progressBar.style.width = progress + "%";
    dom.boardTitle.textContent = "第 " + level.config.id + " 关";
    dom.boardHint.textContent = getBoardHint();
    dom.levelNameBadge.textContent = level.config.name;
    dom.streakBadge.textContent = "连胜 " + state.streak;
    dom.levelConfigText.textContent =
      activity.totalSlots +
      " 个点位 / " +
      level.config.obstacleCount +
      " 个遮挡物 / " +
      level.config.goldEggCount +
      " 个金蛋";
    dom.rewardText.textContent = formatReward(reward);
    dom.statusText.textContent = getStatusText();
    dom.easterEggRuleText.textContent =
      "第 " +
      activity.startLevelForEasterEgg +
      " 关开始生效；若上一关触发彩蛋，本关禁用。当前表：" +
      easterEggRules
        .map(function (item) {
          return "第" + item.goldFoundIndex + "蛋 " + Math.round(item.probability * 100) + "%";
        })
        .join(" / ");
  }

  function getProgressPercent() {
    const level = state.currentLevel;
    const totalLevels = config.levels.length;
    const levelProgress = state.waitingForAdvance
      ? 0
      : level.config.goldEggCount
      ? level.foundGoldEggs / level.config.goldEggCount
      : 0;
    const value = ((state.completedLevels + Math.min(levelProgress, 1)) / totalLevels) * 100;
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  function getBoardHint() {
    if (!state.started) {
      return "点击开始活动后消耗 " + activity.currencyName + " 砸开遮挡物。";
    }
    if (state.waitingForAdvance) {
      return "本关已完成，点击弹窗进入下一关。";
    }
    if (state.tools <= 0) {
      return activity.currencyName + " 不足，需重新开始活动。";
    }
    return "每次点击一个遮挡物会消耗 1 个" + activity.currencyName + "。";
  }

  function getStatusText() {
    if (!state.started) {
      return "待开始";
    }
    if (state.waitingForAdvance) {
      return "关卡待结算";
    }
    if (state.tools <= 0) {
      return "道具不足";
    }
    if (state.currentLevel.hadEasterEgg) {
      return "彩蛋已触发";
    }
    return "进行中";
  }

  function renderBoard() {
    dom.board.innerHTML = "";

    state.currentLevel.cells.forEach(function (cell) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = String(cell.index);
      button.className = getCellClassName(cell);
      button.disabled = !state.started || !cell.hasObstacle || cell.revealed || state.waitingForAdvance;
      button.addEventListener("click", function () {
        handleCellClick(cell.index);
      });

      const index = document.createElement("span");
      index.className = "cell-index";
      index.textContent = "点位 " + (cell.index + 1);

      const label = document.createElement("strong");
      label.className = "cell-label";
      label.textContent = getCellEmoji(cell);

      const meta = document.createElement("span");
      meta.className = "cell-meta";
      meta.textContent = getCellText(cell);

      button.appendChild(index);
      button.appendChild(label);
      button.appendChild(meta);

      if (cell.autoOpened) {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "彩蛋清空";
        button.appendChild(tag);
      }

      dom.board.appendChild(button);
    });
  }

  function getCellClassName(cell) {
    const classNames = ["cell"];

    if (!cell.hasObstacle) {
      classNames.push("empty-slot");
    } else if (!cell.revealed) {
      classNames.push("covered");
    } else if (cell.isEasterEgg) {
      classNames.push("revealed-easter");
    } else if (cell.hasGoldEgg) {
      classNames.push("revealed-gold");
    } else {
      classNames.push("revealed-empty");
    }

    if (cell.autoOpened) {
      classNames.push("auto-opened");
    }

    return classNames.join(" ");
  }

  function getCellEmoji(cell) {
    if (!cell.hasObstacle) {
      return "·";
    }
    if (!cell.revealed) {
      return "⛏";
    }
    if (cell.isEasterEgg) {
      return "🌈";
    }
    if (cell.hasGoldEgg) {
      return "🥇";
    }
    return "○";
  }

  function getCellText(cell) {
    if (!cell.hasObstacle) {
      return "本关空位";
    }
    if (!cell.revealed) {
      return "点击挪走遮挡物";
    }
    if (cell.isEasterEgg) {
      return "命中彩蛋";
    }
    if (cell.hasGoldEgg) {
      return "找到金蛋";
    }
    return "空遮挡物";
  }

  function renderLevelList() {
    dom.levelList.innerHTML = "";

    config.levels.forEach(function (level, index) {
      const item = document.createElement("li");
      item.className = "level-item";

      if (index < state.completedLevels) {
        item.classList.add("completed");
      }
      if (index === state.currentLevelIndex) {
        item.classList.add("active");
      }

      const header = document.createElement("div");
      header.className = "level-item-header";

      const title = document.createElement("strong");
      title.textContent = "第 " + level.id + " 关 · " + level.name;

      const flag = document.createElement("span");
      flag.className = "badge";
      flag.textContent =
        index < state.completedLevels
          ? "已完成"
          : index === state.currentLevelIndex
            ? "当前"
            : "待挑战";

      const desc = document.createElement("p");
      desc.textContent =
        level.obstacleCount +
        " 障碍 / " +
        level.goldEggCount +
        " 金蛋 / " +
        formatReward(level.reward || {});

      header.appendChild(title);
      header.appendChild(flag);
      item.appendChild(header);
      item.appendChild(desc);
      dom.levelList.appendChild(item);
    });
  }

  function renderStartTimeline() {
    dom.startLevelList.innerHTML = "";

    config.levels.forEach(function (level) {
      const item = document.createElement("li");
      item.className = "timeline-item";

      const header = document.createElement("div");
      header.className = "timeline-item-header";

      const index = document.createElement("span");
      index.className = "timeline-item-index";
      index.textContent = "第 " + level.id + " 关";

      const title = document.createElement("strong");
      title.textContent = level.name;

      const desc = document.createElement("p");
      desc.textContent =
        level.obstacleCount +
        " 个遮挡物，" +
        level.goldEggCount +
        " 个金蛋，奖励 " +
        formatReward(level.reward || {}) +
        "。";

      header.appendChild(index);
      header.appendChild(title);
      item.appendChild(header);
      item.appendChild(desc);
      dom.startLevelList.appendChild(item);
    });
  }

  function renderLog() {
    dom.logList.innerHTML = "";

    state.logEntries.forEach(function (entry) {
      const item = document.createElement("li");
      item.textContent = entry;
      dom.logList.appendChild(item);
    });
  }

  function showToast(title, message) {
    const toast = document.createElement("div");
    toast.className = "toast";

    const strong = document.createElement("strong");
    strong.textContent = title;

    const span = document.createElement("span");
    span.textContent = message;

    toast.appendChild(strong);
    toast.appendChild(span);
    dom.toastLayer.appendChild(toast);

    window.setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 2800);
  }

  function playQueuedAnimation() {
    if (!state.animationQueue) {
      return;
    }

    const queue = state.animationQueue;
    state.animationQueue = null;

    const cell = dom.board.querySelector('[data-index="' + queue.index + '"]');
    if (!cell) {
      return;
    }

    if (queue.kind === "gold" || queue.kind === "easter") {
      createParticleBurst(cell, queue.kind === "easter" ? 18 : 12);
    }
  }

  function animateShake(cellIndex) {
    const cell = dom.board.querySelector('[data-index="' + cellIndex + '"]');
    if (!cell) {
      return;
    }

    cell.classList.remove("is-shaking");
    window.requestAnimationFrame(function () {
      cell.classList.add("is-shaking");
      window.setTimeout(function () {
        cell.classList.remove("is-shaking");
      }, 260);
    });
  }

  function createParticleBurst(cell, amount) {
    const burst = document.createElement("div");
    burst.className = "particle-burst";

    for (let index = 0; index < amount; index += 1) {
      const particle = document.createElement("span");
      particle.className = "particle";
      particle.style.setProperty("--dx", randomRange(-90, 90) + "px");
      particle.style.setProperty("--dy", randomRange(-80, 80) + "px");
      burst.appendChild(particle);
    }

    cell.appendChild(burst);

    window.setTimeout(function () {
      if (burst.parentNode) {
        burst.parentNode.removeChild(burst);
      }
    }, 760);
  }

  function randomRange(min, max) {
    return Math.round(Math.random() * (max - min) + min);
  }

  function unlockAudio() {
    if (!AudioContextClass || audio.enabled) {
      return;
    }

    try {
      audio.context = new AudioContextClass();
      audio.enabled = true;
    } catch (error) {
      audio.enabled = false;
    }
  }

  function playSound(type) {
    if (!audio.enabled || !audio.context) {
      return;
    }

    if (audio.context.state === "suspended") {
      audio.context.resume();
    }

    const now = audio.context.currentTime;
    const patterns = {
      start: [
        [440, 0.08, "triangle"],
        [660, 0.12, "triangle"]
      ],
      hit: [[180, 0.05, "square"]],
      empty: [[140, 0.08, "sawtooth"]],
      gold: [
        [540, 0.08, "triangle"],
        [760, 0.12, "triangle"]
      ],
      easter: [
        [480, 0.08, "triangle"],
        [720, 0.08, "triangle"],
        [960, 0.14, "sine"]
      ],
      reward: [
        [520, 0.08, "triangle"],
        [700, 0.1, "triangle"]
      ],
      finish: [
        [520, 0.08, "triangle"],
        [700, 0.1, "triangle"],
        [880, 0.16, "triangle"]
      ],
      fail: [[110, 0.1, "square"]]
    };

    const sequence = patterns[type];
    if (!sequence) {
      return;
    }

    sequence.forEach(function (tone, index) {
      const oscillator = audio.context.createOscillator();
      const gain = audio.context.createGain();
      const startAt = now + index * 0.08;

      oscillator.type = tone[2];
      oscillator.frequency.value = tone[0];
      gain.gain.setValueAtTime((config.audio && config.audio.masterVolume) || 0.06, startAt);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + tone[1]);

      oscillator.connect(gain);
      gain.connect(audio.context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + tone[1]);
    });
  }
})();
