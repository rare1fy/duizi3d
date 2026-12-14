// Pure WebGL feedback coordinator — ZERO DOM elements, ZERO CSS animations!
import { planPair, rackBeat } from './jade-pair.js';
import { clamp, haptic } from './jade-clock.js';
import { prefersReducedMotion } from './platform.js';
import { callFor } from './jade-calls.js';

// Count only face-up matches that were already legal before the pick.
function onlyWayOut(state) {
  const exposed = new Set(state.clickableTileIds);
  let matches = 0;
  for (const tile of state.remainingTiles) {
    if (!exposed.has(tile.id) || (tile.covered && tile.id !== state.openedCoveredTileId)) continue;
    if (state.stashTiles.some(s => s.tileType === tile.tileType) && ++matches > 1) return false;
  }
  return matches === 1;
}

export function jadeFeedback(sound) {
  const arrivals = new Set();
  let nextContact = 0;
  let dangerSince = null, lastRescue = -Infinity;

  function clear() {
    arrivals.clear();
    nextContact = 0;
    dangerSince = null;
    lastRescue = -Infinity;
  }

  function present(game, before, result, stage, art) {
    if (!result.accepted) return 0;
    const animate = !prefersReducedMotion();
    const face = tile => art(game.faceName(tile));
    const isWin = result.state.status === 'won';
    const savedFromDanger = before.stashTiles.length >= 3 && result.state.stashTiles.length < 3;
    const now = stage.clock.fx.rtime * 1000;
    // The session commits elapsed time with the accepted move.
    const waited = dangerSince !== null && result.state.elapsedMs - dangerSince >= 4000;
    if (result.state.stashTiles.length !== 3) dangerSince = null;
    else if (before.stashTiles.length < 3) dangerSince = result.state.elapsedMs;

    function origin(tile) {
      const index = before.stashTiles.findIndex(old => old.id === tile.id);
      return stage.flightPoint(tile.id) || (index < 0 ? stage.screen(tile.id) : stage.ui.slotRect(index));
    }

    const pairs = result.events.filter(
      e => e.type === 'pair-eliminated' || e.type === 'flower-bonus-pair-eliminated'
    );

    if (pairs.length) {
      const field = stage.ui.getLayout().field;
      const clutch = savedFromDanger && before.moveCount - lastRescue >= 8 && (waited || onlyWayOut(before));
      if (clutch) lastRescue = before.moveCount;
      let finishMs = 0;
      for (const [index, event] of pairs.entries()) {
        const left = origin(event.firstTile);
        const right = origin(event.secondTile);
        arrivals.delete(event.firstTile.id);
        arrivals.delete(event.secondTile.id);
        const combo = event.comboCount;
        const call = !index ? callFor(game.faceName(event.secondTile)) : null;
        const isFinal = isWin && index === pairs.length - 1;
        const rescue = !index && clutch && !isFinal;
        const reward = !index && (event.firstTile.collectible || event.firstTile.flowerPairId != null);
        const p = left && right ? planPair(left,right,field,index,combo,isFinal,
          stage.ui.allSlots(),result.state.stashTiles.length) : null;
        // A quick sixth pair must not finish before the fifth's wind-up.
        // The game has already accepted both pairs, so input stays live.
        let delay = animate ? index*250 : 0;
        if (animate && p) {
          const wait = Math.max(0,nextContact-now-delay-p.contact);
          if (index) delay += wait;
          else {
            // Queue in the wells or in the final arc. Keep the pickup immediate.
            p.draw += wait;
            p.contact += wait;
            p.duration += wait;
          }
          nextContact = now + delay + p.contact + (p.slam ? 245 : 135);
          if (p.slam) stage.clock.after((delay+p.contact-298)/1000, () => sound.playScene('windup',p.x), true);
        }
        if (!index) {
          if (animate && p) sound.play('lift', { x: right.x });
          haptic('light');
        }

        const credit = index === pairs.length - 1 && animate && p;
        if (credit) stage.ui.holdScore(result.state.score);
        const fireImpact = () => {
          if (animate && p) stage.ui.creditScore(event.score,event.scoreDelta);
          const fractureDelay = animate && p ? p.hold / 1000 : .034;
          sound.playPairImpact({ x: p?.x, combo, bonus: index > 0, isFinal, fractureDelay, call, rescue });
          if (reward) sound.playScene('reward',p?.x);
          if (savedFromDanger && !index && !rescue) sound.playScene('relief',p?.x);
          haptic(p?.slam || rescue ? 'heavy' : 'medium');
          if (animate && p) {
            const curVp = stage.viewport();
            stage.vfx.pairImpact(p.x,p.y,p.width,combo,index>0,curVp,isFinal,fractureDelay,p.gap/1000,rescue);
            if (p.slam || rescue || !p.landing) stage.boardImpact(p.x, p.y, combo, isFinal, fractureDelay);
            // Give the shards time to clear the centre before the score flies out.
            const dst = stage.ui.scoreTarget();
            const orbCount = p.slam ? 4 : clamp(Math.ceil(combo/3),1,2);
            stage.clock.after(fractureDelay + .16, () => {
              stage.vfx.spawnScoreOrbs(p.x, p.y, dst.x, dst.y, curVp, orbCount, () => stage.ui.pulseScore());
            }, true);
            if (savedFromDanger && index === 0) {
              stage.vfx.reliefPulse(stage.ui.allSlots(), curVp);
            }
            if (isFinal) {
              stage.clock.after(fractureDelay + .21, () => stage.vfx.victoryFountain(stage.viewport()), true);
            }
          } else {
            stage.ui.pulseScore();
          }
        };

        if (animate && p) {
          const side = p.landing || left.x <= right.x ? -1 : 1;
          stage.fly(event.firstTile.id, face(event.firstTile), left, p, 'pair', side, delay, {
            onImpact: fireImpact,
          });
          stage.fly(event.secondTile.id, face(event.secondTile), right, p, 'pair', -side, delay);
          finishMs = Math.max(finishMs, delay + p.duration);
        } else {
          fireImpact();
        }
      }
      return animate ? finishMs + (isWin ? 385 : 112) : isWin ? 620 : 120;
    }

    const stored = result.state.stashTiles.find(
      tile => !before.stashTiles.some(old => old.id === tile.id)
    );
    if (stored) {
      const index = result.state.stashTiles.indexOf(stored);
      const from = origin(stored);
      const to = stage.ui.slotRect(index);
      const warn = index === 2 && result.state.status === 'playing';
      arrivals.delete(stored.id);
      haptic('light');
      if (!animate || !from || !to) {
        sound.playRackLand(to?.x);
        if (warn) sound.playScene('danger',to?.x);
        return result.state.status === 'lost' ? 180 : 0;
      }
      sound.play('lift', { x: from.x });
      arrivals.add(stored.id);
      stage.fly(stored.id, face(stored), from, to, 'rack', to.x < from.x ? -1 : 1, 0, {
        onDone() {
          arrivals.delete(stored.id);
          const curState = game.session.getState();
          const slotIdx = curState.stashTiles.findIndex(t => t.id === stored.id);
          const actual = slotIdx >= 0 ? stage.ui.slotRect(slotIdx) : to;
          if (slotIdx < 0 || !actual) return;
          sound.playRackLand(actual.x);
          if (warn && slotIdx === 2 && curState.stashTiles.length === 3) sound.playScene('danger',actual.x);
          haptic('light');
          stage.vfx.rackLand(actual.x, actual.y, actual.width, stage.viewport(), slotIdx);
        },
      });
      return Math.max(rackBeat.flight + rackBeat.rebound, nextContact - now + 200);
    }

    const reveal = result.events.find(e => e.type === 'covered-tile-revealed');
    if (reveal) {
      const p = stage.screen(reveal.tile.id);
      sound.playFlip(p?.x);
      haptic('light');
    }
    return 0;
  }

  function undo(tile, from, to, frame, stage) {
    arrivals.delete(tile.id);
    dangerSince = null;
    sound.playScene('undo',from?.x);
    haptic('light');
    if (!from || !to || prefersReducedMotion()) {
      sound.play('rack', { x: to?.x, gain: 0.72, pitch: 0.9 });
      return;
    }
    arrivals.add(tile.id);
    stage.fly(tile.id, frame, from, to, 'undo', from.x < to.x ? 1 : -1, 0, {
      onDone() {
        arrivals.delete(tile.id);
        stage.vfx.rackLand(to.x, to.y, to.width, stage.viewport(), -1);
        sound.play('rack', { x: to.x, gain: 0.72, pitch: 0.9 });
      },
    });
  }

  return {
    present,
    undo,
    clear,
    travelling: id => arrivals.has(id),
  };
}
