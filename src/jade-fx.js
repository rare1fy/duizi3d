// Pure WebGL feedback coordinator — ZERO DOM elements, ZERO CSS animations!
import { pairTiming, rackDuration } from './jade-flight.js';
import { clamp, haptic } from './jade-clock.js';
import { prefersReducedMotion } from './platform.js';

export function jadeFeedback(sound) {
  const arrivals = new Set();

  function clear() {
    arrivals.clear();
  }

  function present(game, before, result, stage, art) {
    if (!result.accepted) return 0;
    const animate = !prefersReducedMotion();
    const face = tile => art(game.faceName(tile));
    const isWin = result.state.status === 'won';
    const savedFromDanger = before.stashTiles.length >= 3 && result.state.stashTiles.length < 3;

    function origin(tile) {
      const index = before.stashTiles.findIndex(old => old.id === tile.id);
      return stage.flightPoint(tile.id) || (index < 0 ? stage.screen(tile.id) : stage.ui.slotRect(index));
    }

    const pairs = result.events.filter(
      e => e.type === 'pair-eliminated' || e.type === 'flower-bonus-pair-eliminated'
    );

    if (pairs.length) {
      const field = stage.ui.getLayout().field;
      // Keep the join near the two selected pieces, clear of the rails.
      const width = Math.min(field.width * 0.205, field.height * 0.15);
      let finishMs = 0;
      for (const [index, event] of pairs.entries()) {
        const left = origin(event.firstTile);
        const right = origin(event.secondTile);
        arrivals.delete(event.firstTile.id);
        arrivals.delete(event.secondTile.id);
        const delay = animate ? index * 165 : 0;
        const combo = event.comboCount;
        const isFinal = isWin && index === pairs.length - 1;
        const p = left && right ? {
          x: clamp((left.x + right.x) * .5, field.left + width * 1.33, field.left + field.width - width * 1.33),
          y: clamp((left.y + right.y) * .5 + (index ? width * 1.45 : 0),
            field.top + width * 1.62, field.top + field.height - width * 1.12),
          width: index ? width * 0.86 : width,
        } : null;

        const timing = p && pairTiming(left, right, p);
        if (!index) {
          if (animate && p) sound.play('lift', { x: right.x });
          haptic('light');
        }

        const credit = index === pairs.length - 1 && animate && p;
        if (credit) stage.ui.holdScore(result.state.score);
        const fireImpact = () => {
          if (credit) stage.ui.creditScore(result.state.score);
          sound.playPairImpact({ x: p?.x, combo, bonus: index > 0, isFinal });
          haptic(isFinal || combo >= 4 ? 'heavy' : 'medium');
          if (animate && p) {
            const curVp = stage.viewport();
            stage.vfx.pairImpact(p.x, p.y, p.width, combo, index > 0, curVp, isFinal);
            stage.boardImpact(p.x, p.y, combo, isFinal);
            // Release the score motes after contact, keeping the seam flash clear.
            const dst = stage.ui.scoreTarget();
            const orbCount = clamp(combo, 1, 4);
            stage.clock.after(.114, () => {
              stage.vfx.spawnScoreOrbs(p.x, p.y, dst.x, dst.y, curVp, orbCount, () => stage.ui.pulseScore());
            });
            if (savedFromDanger && index === 0) {
              stage.vfx.reliefPulse(stage.ui.allSlots(), curVp);
            }
            if (isFinal) {
              stage.clock.after(.105, () => stage.vfx.victoryFountain(stage.viewport()), true);
            }
          } else {
            stage.ui.pulseScore();
          }
        };

        if (animate && p) {
          const side = left.x <= right.x ? -1 : 1;
          stage.fly(event.firstTile.id, face(event.firstTile), left, p, 'pair', side, delay, {
            timing, onImpact: fireImpact,
          });
          stage.fly(event.secondTile.id, face(event.secondTile), right, p, 'pair', -side, delay, { timing });
          finishMs = Math.max(finishMs, delay + timing.duration);
        } else {
          fireImpact();
        }
      }
      return animate ? finishMs + (isWin ? 465 : 112) : 120;
    }

    const stored = result.state.stashTiles.find(
      tile => !before.stashTiles.some(old => old.id === tile.id)
    );
    if (stored) {
      const index = result.state.stashTiles.indexOf(stored);
      const from = origin(stored);
      const to = stage.ui.slotRect(index);
      arrivals.delete(stored.id);
      haptic('light');
      if (!animate || !from || !to) {
        sound.playRackLand(to?.x);
        return 0;
      }
      sound.play('lift', { x: from.x });
      arrivals.add(stored.id);
      stage.fly(stored.id, face(stored), from, to, 'rack', to.x < from.x ? -1 : 1, 0, {
        onDone() {
          arrivals.delete(stored.id);
          const curState = game.session.getState();
          const slotIdx = curState.stashTiles.findIndex(t => t.id === stored.id);
          const actual = slotIdx >= 0 ? stage.ui.slotRect(slotIdx) : to;
          if (!actual) return;
          sound.playRackLand(actual.x);
          haptic('light');
          stage.vfx.rackLand(actual.x, actual.y, actual.width, stage.viewport(), slotIdx);
        },
      });
      return rackDuration(from, to) + 98;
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
    sound.play('lift', { x: from?.x, pitch: 0.9 });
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
