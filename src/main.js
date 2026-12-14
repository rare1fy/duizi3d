import { board, atlas } from './board.js';
import { rules, createGame, hintPair } from './play.js';
import { load } from './modules.js';
import { jadeFeedback } from './jade-fx.js';
import { jadeSound } from './jade-sound.js';
import { haptic } from './jade-clock.js';
import { settlementBeats } from './enamel-dialogs.js';
import { isWeChat, storage, setHapticsEnabled, isHapticsEnabled, loadImage, prefersReducedMotion } from './platform.js';

const configs = new Map();
const showcase = !isWeChat && typeof location !== 'undefined' && new URLSearchParams(location.search).get('table') === 'jade';
let stage = null;

let config, game, art, lease = null, pending = 0, marks = [], markedSlots = [], bad = null;
let prefs = { variant: 'a', number: 1, marker: '', skin: 'enamel', background: 'background-1', sound: true, ambience: true, voice: true, haptics: true };
if (!showcase) {
  const saved = storage.get('jade-table-v3');
  const legacy = storage.get('jade-table-v2') || storage.get('jade-table-v1');
  if (!saved && legacy) Object.assign(prefs,legacy,{skin: legacy.skin && legacy.skin !== 'basic' ? legacy.skin : 'enamel'});
  if (saved && typeof saved === 'object') Object.assign(prefs, saved);
}
if (showcase) prefs.number = 5;
setHapticsEnabled(prefs.haptics !== false);
const sound = jadeSound(() => stage?.viewport().width || 390, !isWeChat && prefs.sound);
const effects = jadeFeedback(sound);

function save() {
  if (!showcase) storage.set('jade-table-v3', prefs);
}

async function readConfig(variant) {
  if (!/^[abcd]$/.test(variant)) throw Error('未知配置变体');
  if (!configs.has(variant)) {
    const response = await fetch('./data/' + variant + '.json');
    if (!response.ok) throw Error('关卡配置加载失败');
    const data = await response.json();
    data.mainLevelThemeSkins.unshift({ id: 'enamel', kind: 'tile', displayName: '珐琅' });
    configs.set(variant, data);
  }
  return configs.get(variant);
}

function updateRackResonance(boardTileId) {
  if (!game || !stage) return;
  if (boardTileId == null) {
    stage.setRackResonance(null);
    return;
  }
  const state = game.session.getState();
  const target = state.remainingTiles.find(t => t.id === boardTileId);
  if (!target) {
    stage.setRackResonance(null);
    return;
  }
  const matches = state.stashTiles.filter(s => s.tileType === target.tileType).map(s => s.id);
  stage.setRackResonance(matches);
  if (matches.length) {
    const pt = stage.screen(boardTileId);
    if (pt) stage.vfx.cornerGlint(pt.x, pt.y, pt.width, stage.viewport());
  }
}

function guideOpening(state) {
  if (prefs.number === 1 && !state.stashTiles.length && state.status === 'playing') {
    stage.ui.showIntro('轻点两张相同的牌');
  } else if (prefs.number === 2 && state.status === 'playing') {
    const rack = state.stashTiles;
    const canMatch = state.remainingTiles.some(tile => state.clickableTileIds.includes(tile.id)
      && rack.some(held => held.tileType === tile.tileType));
    stage.ui.showIntro(canMatch ? '点相同的牌，和玉槽里的牌配对'
      : rack.length ? '再取一张边牌，解开中间的牌' : '先从左右两端取牌');
  } else stage.ui.dismissIntro();
}

function start() {
  effects.clear();
  sound.clear(true);
  sound.setEnabled(prefs.sound);
  sound.setVoice(prefs.voice);
  sound.setAmbience(prefs.ambience);
  setHapticsEnabled(prefs.haptics !== false);
  stage.setHome(false);
  stage.ui.closeModal();
  stage.ui.resetFeedback();
  if (lease) { lease.release(); lease = null; }

  game = createGame(config, prefs.number, { marker: prefs.marker, skin: prefs.skin, showcase });
  pending = 0;
  stage.frame(game.tiles);
  stage.setTheme(prefs.background);
  marks = [];
  markedSlots = [];
  bad = null;

  guideOpening(game.session.getState());
  stage.ui.showToast('');
  refresh();
  save();
}

function enterCourt() {
  stage.ui.closeModal();
  if (game && game.session.getState().status!=='playing') {
    if (game.session.getState().status==='won') prefs.number=game.next();
    game=null;
    save();
  }
  stage.setHome(true,prefs.number,prefs.sound,!!game);
}

function changeScene(cue, commit, ready) {
  stage.transition(commit, ready);
  sound.playScene(cue);
}

function deal(number, cue='enter') {
  changeScene(cue, () => {
    prefs.number=number;
    start();
    lease=game.session.acquireElapsedTimerPause();
  }, () => {
    lease?.release();
    lease=null;
  });
}

function openLevels(page=clampPage(prefs.number)) {
  const records={};
  if (!showcase) for(let n=page*20+1;n<=page*20+20;n++){
    const best=storage.get(['jade-result',prefs.variant,prefs.marker,n].join(':'));
    if (best) records[n]=best;
  }
  stage.ui.levels({page,number:prefs.number,records});
  stage.request();
}

function clampPage(number) { return Math.min(4,Math.floor((number-1)/20)); }

function refresh() {
  if (stage?.isHome()) {
    stage.refreshHome(prefs.number,prefs.sound,!!game);
    return;
  }
  if (!game || !stage) return;
  const state = game.session.getState();
  stage.sync(game, state, marks, bad);

  const rackTiles = [];
  let litMask = 0;
  for (const [index, tile] of state.stashTiles.entries()) {
    if (markedSlots.includes(tile.id)) litMask |= 1 << index;
    const anchor = () => stage.ui.slotRect(index);
    stage.retarget(tile.id, anchor());
    rackTiles.push({ id: tile.id, frame: art(game.faceName(tile)), anchor });
  }
  stage.setRack(rackTiles, litMask);
  stage.vfx.setDanger(state.status === 'playing' && state.stashTiles.length >= rules.stashCapacity - 1);
  if (state.comboCount < 2) stage.vfx.resetFever();

  stage.ui.syncGame({
    level: prefs.number,
    totalTiles: game.tiles.length,
    remainingTiles: state.remainingTiles.length,
    score: state.score,
    stashCount: state.stashTiles.length,
    undoEnabled: state.stashTiles.length > 0 && state.status === 'playing',
    soundOn: prefs.sound,
    hapticsOn: isHapticsEnabled(),
  });
}

function blockedMessage(result) {
  const above = result.rejection?.blockReason === 'above';
  return above ? '这张牌被压住了，先移开上面的牌' : '左右被夹住了，先移开一侧的牌';
}

function act(id) {
  const before = game.session.getState();
  if (stage.isHome() || stage.ui.getModal() || before.status !== 'playing') return;
  const move = game.session.clickTile(id);
  marks = [];
  markedSlots = [];
  bad = null;
  stage.setRackResonance(null);

  if (!move.accepted) {
    bad = id;
    sound.playBlocked(stage.screen(id)?.x);
    haptic('light');
    stage.ui.showToast(blockedMessage(move), 1.25);
    const current = game;
    setTimeout(() => {
      if (game === current && bad === id) {
        bad = null;
        refresh();
      }
    }, 520);
  } else {
    pending = 0;
    if (prefs.number <= 2) guideOpening(move.state);
    stage.ui.showToast('');
  }

  const delay = effects.present(game, before, move, stage, art);
  refresh();
  if (move.state.status !== 'playing') {
    const current = game;
    // Finish on the presentation clock so the last pair also lands on slow GPUs.
    stage.clock.after(delay / 1000, () => { if (game === current) ending(); }, true);
  }
}

function ending() {
  const state = game.session.getState();
  const won = state.status === 'won';
  if (!won) {
    sound.playScene('loss');
    haptic('heavy');
    stage.ui.openLost();
    stage.request();
    return;
  }

  const recordKey = ['jade-result', prefs.variant, prefs.marker, prefs.number].join(':');
  const previous = storage.get(recordKey, null);
  const current = { score: state.score, maxComboCount: state.maxComboCount, elapsedMs: state.elapsedMs };
  const bestScore = previous?.bestScore ?? previous?.score ?? -Infinity;
  const bestElapsedMs = previous?.bestElapsedMs ?? previous?.elapsedMs ?? Infinity;
  const isRecord = current.score > bestScore || current.elapsedMs < bestElapsedMs;
  const copy = load('vita-victory-prompt.ts').selectVitaVictoryPrompt(
    { resultStats: current, previousResultStats: previous, thresholds: game.level.victoryThresholds },
    { getAllByType: type => config.vitaVictoryPromptCopies.filter(row => row.type === type) }
  );
  if (!showcase) storage.set(recordKey, {
    ...current,
    bestScore: Math.max(bestScore,current.score),
    bestElapsedMs: Math.min(bestElapsedMs,current.elapsedMs),
  });

  if (game.level.victoryResultMode === 'skip') {
    sound.playWinFanfare();
    stage.clock.after(.26, () => deal(game.next(),'next'), true);
    return;
  }

  sound.playWinFanfare(true);
  const stars = state.maxComboCount >= 3 || state.elapsedMs <= Math.max(8000, game.tiles.length * 1450) ? 3 : 2;
  stage.ui.openWin({
    title: copy.titleText || '清盘大吉',
    message: copy.messageText || '行云流水，一气呵成',
    score: state.score,
    maxCombo: state.maxComboCount,
    elapsedMs: state.elapsedMs,
    stars,
    isRecord,
  });
  const completed = game;
  const beat = (key, play) => stage.clock.after(settlementBeats[key], () => {
    if (completed === game && stage.ui.getModal()==='win') play();
  }, true);
  if (!prefersReducedMotion()) {
    beat('tally', () => sound.playScene('tally'));
    beat('settle', () => sound.playScene('settle'));
  }
  if (isRecord) beat('record', () => {
    sound.playRecord();
    haptic('medium');
  });
  stage.request();
}

function openSettingsSheet() {
  if (!stage.isHome()) {
    if (!game || game.session.getState().status !== 'playing') return;
    lease = game.session.acquireElapsedTimerPause();
  }
  const skins = config.mainLevelThemeSkins.filter(row => row.kind === 'tile');
  const backgrounds = config.mainLevelThemeSkins.filter(row => row.kind === 'background');
  stage.ui.openSettings({
    variant: prefs.variant,
    number: prefs.number,
    skin: prefs.skin,
    background: prefs.background,
    sound: prefs.sound,
    ambience: prefs.ambience,
    voice: prefs.voice,
    haptics: prefs.haptics !== false,
    skins,
    backgrounds,
  });
  stage.request();
}

function closeSettingsSheet() {
  stage.ui.dismissModal(() => {
    if (!stage.isHome() && lease) { lease.release(); lease = null; }
  });
  stage.setTheme(prefs.background);
  stage.request();
}

async function handleAction(actionId, x) {
  if (actionId === 'modal:noop') return;
  sound.unlock();
  haptic('light');

  if (actionId==='home:play') {
    if (!game) deal(prefs.number);
    else changeScene('enter',()=>{
      stage.setHome(false);
      refresh();
    },()=>{
      // Keep the timer paused until the doors release input.
      lease?.release();
      lease=null;
    });
    return;
  }
  if (actionId==='set:home' || actionId==='modal:home') {
    stage.setTheme(prefs.background);
    changeScene('home',enterCourt);
    return;
  }
  if (actionId==='home:turn') {
    sound.playUiTap(x);
    stage.turnTiles();
    sound.play('rack',{gain:.48,delay:.14});
    return;
  }
  if (actionId==='home:levels') { sound.playScene('levels',x); openLevels(); return; }
  if (actionId.startsWith('levels:page:')) { sound.playScene('page',x); openLevels(Number(actionId.slice(12))); return; }
  if (actionId.startsWith('levels:go:')) { deal(Number(actionId.slice(10))); return; }
  if (actionId==='album:close'||actionId==='levels:close') {
    sound.playScene('close',x);
    stage.ui.dismissModal();
    stage.request();
    return;
  }
  if (actionId==='home:album'||actionId.startsWith('album:')) {
    sound.playScene(actionId==='home:album'?'album':'page',x);
    stage.ui.album(art,actionId==='home:album'?9:Number(actionId.slice(6)));
    stage.request();
    return;
  }

  if (actionId === 'sound') {
    prefs.sound = !prefs.sound;
    sound.setEnabled(prefs.sound);
    if (prefs.sound) sound.playScene('on',x);
    save();
    refresh();
    return;
  }
  if (actionId === 'settings') {
    if (!stage.isHome() && game?.session.getState().status !== 'playing') return;
    sound.playScene('open',x);
    openSettingsSheet();
    return;
  }
  if (actionId === 'hint') {
    if (!game) return;
    const hint = hintPair(game.hint(), game.session.getState(), pending++);
    marks = hint?.boardTileIds || [];
    markedSlots = hint?.stashTileIds || [];
    if (hint) {
      bad = null;
      stage.setRackResonance(null);
      stage.ui.showToast('');
      sound.playScene('hint',x);
    } else {
      sound.playBlocked(x);
      stage.ui.showToast('暂无可行对子，可试试洗牌');
    }
    refresh();
    return;
  }
  if (actionId === 'shuffle') {
    if (!game) return;
    const move = game.session.shuffleTiles();
    marks = [];
    markedSlots = [];
    if (move.accepted) {
      sound.play('shuffle');
      haptic('medium');
      stage.shuffle();
      if (prefs.number <= 2) guideOpening(move.state);
    } else {
      sound.playBlocked(x);
      stage.ui.showToast('当前牌面无需洗牌');
    }
    refresh();
    return;
  }
  if (actionId === 'undo') {
    if (!game) return;
    const before = game.session.getState().stashTiles;
    const tile = before.at(-1);
    const from = tile && (stage.flightPoint(tile.id) || stage.ui.slotRect(before.length - 1));
    const move = game.session.undoLastStashTile();
    marks = [];
    markedSlots = [];
    if (!move.accepted) {
      sound.playBlocked(x);
      stage.ui.showToast('槽里没有可撤回的牌');
    }
    refresh();
    if (move.accepted) {
      effects.undo(tile, from, stage.screen(tile.id, true), art(game.faceName(tile)), stage);
      if (prefs.number <= 2) guideOpening(move.state);
    }
    return;
  }

  // Modal actions
  if (actionId === 'modal:next') {
    deal(game.next(),'next');
    return;
  }
  if (actionId === 'modal:replay') {
    deal(prefs.number,'restart');
    return;
  }
  if (actionId === 'modal:revive') {
    stage.ui.closeModal();
    game.session.reviveFromLost();
    stage.shuffle();
    sound.playScene('revive',x);
    stage.ui.showToast('玉槽已清空，继续寻对！', 1.6);
    refresh();
    return;
  }

  // Settings sheet actions
  const draft = stage.ui.getSettingsDraft();
  if (!draft) return;
  if (actionId === 'set:cancel') {
    sound.playScene('close',x);
    closeSettingsSheet();
    return;
  }
  if (actionId === 'set:apply') {
    const variant = draft.variant;
    const nextConfig = await readConfig(variant);
    if (stage.ui.getSettingsDraft() !== draft || draft.variant !== variant) return;
    config = nextConfig;
    Object.assign(prefs, {
      variant: draft.variant,
      number: Math.max(1, Math.min(9999, draft.number)),
      skin: draft.skin,
      background: draft.background,
    });
    deal(prefs.number,stage.isHome()?'enter':'restart');
    return;
  }
  const toggle = ['set:sound','set:ambience','set:haptics','set:voice'].includes(actionId);
  if (!toggle) sound.playScene('select',x);
  if (actionId === 'set:lv5') {
    stage.ui.updateSettingsDraft({ number: 5 });
  } else if (actionId === 'set:lv-10') {
    stage.ui.updateSettingsDraft({ number: Math.max(1, draft.number - 10) });
  } else if (actionId === 'set:lv-1') {
    stage.ui.updateSettingsDraft({ number: Math.max(1, draft.number - 1) });
  } else if (actionId === 'set:lv+1') {
    stage.ui.updateSettingsDraft({ number: Math.min(9999, draft.number + 1) });
  } else if (actionId === 'set:lv+10') {
    stage.ui.updateSettingsDraft({ number: Math.min(9999, draft.number + 10) });
  } else if (actionId.startsWith('set:skin:')) {
    stage.ui.updateSettingsDraft({ skin: actionId.slice(9) });
  } else if (actionId.startsWith('set:bg:')) {
    const bg = actionId.slice(7);
    stage.ui.updateSettingsDraft({ background: bg });
    stage.setTheme(bg); // Live WebGL background preview!
  } else if (actionId.startsWith('set:var:')) {
    const v = actionId.slice(8);
    stage.ui.updateSettingsDraft({variant: v});
    stage.request();
    const nextCfg = await readConfig(v);
    if (stage.ui.getSettingsDraft() !== draft || draft.variant !== v) return;
    stage.ui.updateSettingsDraft({
      skins: nextCfg.mainLevelThemeSkins.filter(row => row.kind === 'tile'),
      backgrounds: nextCfg.mainLevelThemeSkins.filter(row => row.kind === 'background'),
    });
  } else if (toggle) {
    // Feedback switches apply immediately, even when resuming the current hand.
    const key = actionId.slice(4);
    const enabled = !draft[key];
    prefs[key] = enabled;
    stage.ui.updateSettingsDraft({ [key]: enabled });
    if (key === 'sound') sound.setEnabled(enabled);
    else if (key === 'voice') sound.setVoice(enabled);
    else if (key === 'ambience') sound.setAmbience(enabled);
    else setHapticsEnabled(enabled);
    if (key !== 'sound' || enabled) sound.playScene(enabled?'on':'off',x);
    save();
    refresh();
  }
  stage.request();
}

async function boot() {
  const canvas = isWeChat ? GameGlobal.canvas : document.getElementById('game');
  const font = !isWeChat && document.fonts
    ? document.fonts.load('900 20px EnamelRounded').catch(() => {}) : Promise.resolve();
  let table,court,wide,title;
  [config, art, table,court,wide,title] = await Promise.all([
    readConfig(prefs.variant), font.then(() => atlas()), loadImage('./data/enamel-table.png'),
    loadImage('./data/jade-court.webp'), loadImage('./data/jade-court-wide.webp'),
    loadImage('./data/jade-title.webp'), sound.ready,
  ]);
  Object.assign(art,{table,court,wide,title});
  stage = board(
    canvas,
    art,
    act,
    id => {
      const result = game.session.beginTileDrag(id);
      if (result.accepted) {
        sound.play('lift', { x: stage.screen(id)?.x });
        haptic('light');
        refresh();
      } else {
        sound.playBlocked(stage.screen(id)?.x);
        stage.ui.showToast(blockedMessage(result), 1.25);
      }
      return result.accepted;
    },
    id => {
      game.session.endTileDrag(id);
      refresh();
    },
    {
      onInteract() {
        sound.unlock();
      },
      onGate() { sound.play('gate',{jitter:0}); },
      onUiPress(btn, x) {
        sound.playTouch(x);
      },
      onAction(btn, x) {
        void handleAction(btn, x);
      },
      onTouchFocus(id, x) {
        updateRackResonance(id);
        if (id != null) {
          sound.playTouch(x);
          haptic('light');
        }
      },
      onHover(id, x) {
        updateRackResonance(id);
        if (id != null) sound.playTouch(x, true);
      },
      onDealLand(x) {
        sound.playDealTick(x);
      },
      onStarStamp(idx) {
        sound.playStarStamp(idx);
        haptic(idx === 2 ? 'heavy' : 'medium');
      },
      onResize() {
        refresh();
      },
      onKeyNav() {
        refresh();
      },
    }
  );
  if (showcase) start();
  else {
    sound.setEnabled(prefs.sound);
    sound.setVoice(prefs.voice);
    sound.setAmbience(prefs.ambience);
    enterCourt();
  }
  if (!isWeChat) requestAnimationFrame(() => document.getElementById('loading')?.remove());
}

boot().catch(error => {
  if (!isWeChat) {
    const message=document.querySelector('#loading span');
    if (message) message.textContent='加载失败，请刷新重试';
  }
  console.error('3D消麻将启动失败:', error);
});
