import {System} from '../src/modules.js';
// ------------------------------------------------------------------
// recovered script: session
// uuid: chunks:///_virtual/session.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./clickable.ts, ./clickable-topology.ts, ./flower-tiles.ts, ./shuffle.ts, ./returned-tile.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/session.ts',
  [
    './rollupPluginModLoBabelHelpers.js',
    'cc',
    './clickable.ts',
    './clickable-topology.ts',
    './flower-tiles.ts',
    './shuffle.ts',
    './returned-tile.ts',
  ],
  function (e) {
    var t, n, i, r, o, s, a, l, u, c, d;
    return {
      setters: [
        function (e) {
          (t = e.extends), (n = e.objectWithoutPropertiesLoose), (i = e.createForOfIteratorHelperLoose);
        },
        function (e) {
          r = e.cclegacy;
        },
        function (e) {
          o = e.getVitaTileClickBlockReason;
        },
        function (e) {
          s = e.VitaClickableTopology;
        },
        function (e) {
          (a = e.isVitaFlowerPair), (l = e.selectVitaFlowerBonusPair);
        },
        function (e) {
          (u = e.createShuffledRemainingTiles), (c = e.hasRemainingTilesChanged);
        },
        function (e) {
          d = e.settleVitaReturnedTile;
        },
      ],
      execute: function () {
        var h = ['covered'];
        function p(e, t, n, i, r, o, s, a, l, u) {
          return {
            status: e,
            remainingTiles: t,
            stashTiles: n,
            clickableTileIds: 'playing' === e ? u.collectClickableTileIds(t) : [],
            openedCoveredTileId: f(i, t),
            moveCount: r,
            elapsedMs: o,
            comboCount: s,
            maxComboCount: a,
            score: l,
          };
        }
        function f(e, t) {
          var n;
          if (null === e) return null;
          var i =
            null !=
            (n = t.find(function (t) {
              return t.id === e;
            }))
              ? n
              : null;
          return null !== i && v(i) ? e : null;
        }
        function v(e) {
          return !!e.covered;
        }
        function _(e) {
          return e.covered ? (e.covered, n(e, h)) : e;
        }
        function g(e) {
          var t;
          if (null === e.openedCoveredTileId) return null;
          var n =
            null !=
            (t = e.remainingTiles.find(function (t) {
              return t.id === e.openedCoveredTileId;
            }))
              ? t
              : null;
          return null !== n && v(n) ? n : null;
        }
        function m(e) {
          return e.hasBeenRevealed ? e : t({}, e, { hasBeenRevealed: !0 });
        }
        function y(e, n, i) {
          var r = e.remainingTiles;
          if (i !== n) {
            var o = r.indexOf(n);
            if (o < 0) throw new Error('Covered tile ' + n.id + ' is missing from remaining tiles.');
            var s = r.slice();
            (s[o] = i), (r = s);
          }
          return t({}, e, { remainingTiles: r, openedCoveredTileId: i.id });
        }
        function b(e, t) {
          var n;
          return null !=
            (n = e.find(function (e) {
              return e.tileType === t;
            }))
            ? n
            : null;
        }
        function w(e, t, n) {
          return e.stashTiles.length + n <= t.rules.stashCapacity;
        }
        function S(e, t) {
          var n = g(e);
          null !== n && t.push({ type: 'covered-tile-concealed', tile: n });
        }
        function k(e) {
          return Number.isFinite(e) ? Math.max(0, e) : 0;
        }
        function C() {
          return 'undefined' == typeof performance ? 0 : performance.now();
        }
        function T(e) {
          return Number.isFinite(e) ? Math.max(0, e) : 0;
        }
        function R(e) {
          return 1 + 0.1 * e;
        }
        function I(e, t, n, i, r) {
          var o = d(e, n, i.layoutConfig);
          return (
            (function (e, t, n) {
              for (var i = x(t, n), r = e.length, o = 0; o < e.length; o += 1)
                if (x(e[o], n) > i) {
                  r = o;
                  break;
                }
              e.splice(r, 0, t);
            })(n, o, r),
            { type: 'tile-returned-from-stash', tile: o, stashIndex: t }
          );
        }
        function x(e, t) {
          var n;
          return null != (n = t.get(e.id)) ? n : Number.MAX_SAFE_INTEGER;
        }
        r._RF.push({}, '284cb0J91RDSorp0BLwvhTO', 'session', void 0),
          e(
            'VitaSession',
            (function () {
              function e(e, t, n) {
                var i;
                void 0 === n && (n = new s(e.tiles, e.layoutConfig)),
                  (this._state = void 0),
                  (this._input = void 0),
                  (this._clickableTopology = void 0),
                  (this._originalOrderByTileId = new Map()),
                  (this._monotonicNowMs = void 0),
                  (this._lastClickTimeMs = null),
                  (this._pauseStartTimeMs = null),
                  (this._elapsedTimerPauseLeaseCount = 0),
                  (this._input = e),
                  (this._state = t),
                  (this._clickableTopology = n),
                  (this._monotonicNowMs = null != (i = e.monotonicNowMs) ? i : C);
                for (var r = 0; r < e.tiles.length; r += 1) this._originalOrderByTileId.set(e.tiles[r].id, r);
              }
              e.create = function (t) {
                var n = (function (e) {
                  for (var t, n = [], r = new Set(), o = i(e.tiles); !(t = o()).done; ) {
                    var s = t.value;
                    if (r.has(s.id)) {
                      n.push({ code: 'tile-id-duplicated', field: 'tiles.id' });
                      break;
                    }
                    r.add(s.id);
                  }
                  return n;
                })(t);
                if (n.length > 0) return { ok: !1, errors: n };
                var r = [].concat(t.tiles),
                  o = 0 === r.length ? 'won' : 'playing',
                  a = new s(t.tiles, t.layoutConfig),
                  l = p(o, r, [], null, 0, 0, 0, 0, 0, a),
                  u = new e(t, l, a),
                  c = [{ type: 'session-started', state: l }];
                return (
                  'won' === o && c.push({ type: 'game-won', state: l }),
                  { ok: !0, session: u, state: l, events: c }
                );
              };
              var n = e.prototype;
              return (
                (n.getState = function () {
                  return this._state;
                }),
                (n.acquireElapsedTimerPause = function () {
                  var e = this;
                  if ('playing' !== this._state.status) return null;
                  0 === this._elapsedTimerPauseLeaseCount &&
                    (this._pauseStartTimeMs = k(this._monotonicNowMs())),
                    (this._elapsedTimerPauseLeaseCount += 1);
                  var t = !0;
                  return {
                    release: function () {
                      return !!t && ((t = !1), e._releaseElapsedTimerPause(), !0);
                    },
                  };
                }),
                (n._releaseElapsedTimerPause = function () {
                  if (
                    !(
                      this._elapsedTimerPauseLeaseCount <= 0 ||
                      ((this._elapsedTimerPauseLeaseCount -= 1), this._elapsedTimerPauseLeaseCount > 0)
                    )
                  ) {
                    var e = this._pauseStartTimeMs;
                    if (((this._pauseStartTimeMs = null), null !== e)) {
                      var t = k(this._monotonicNowMs()),
                        n = Math.max(0, t - e);
                      null !== this._lastClickTimeMs && (this._lastClickTimeMs += n);
                    }
                  }
                }),
                (n.interruptCombo = function (e) {
                  if ('playing' !== this._state.status || this._state.comboCount <= 0)
                    return { interrupted: !1, state: this._state, events: [] };
                  var n = this._state.comboCount,
                    i = p(
                      this._state.status,
                      this._state.remainingTiles,
                      this._state.stashTiles,
                      this._state.openedCoveredTileId,
                      this._state.moveCount,
                      this._state.elapsedMs,
                      0,
                      this._state.maxComboCount,
                      this._state.score,
                      this._clickableTopology,
                    ),
                    r = t(
                      { type: 'combo-interrupted', previousComboCount: n, reason: e.reason },
                      void 0 === e.tileId ? {} : { tileId: e.tileId },
                      { state: i },
                    );
                  return (this._state = i), { interrupted: !0, state: i, events: [r] };
                }),
                (n.shuffleTiles = function (e) {
                  var t;
                  if ((void 0 === e && (e = {}), 'playing' !== this._state.status))
                    return { accepted: !1, rejection: { code: 'game-ended' }, state: this._state };
                  var n = null != (t = e.random) ? t : Math.random,
                    i = u(this._state, this._input, n);
                  if (!c(this._state.remainingTiles, i))
                    return { accepted: !1, rejection: { code: 'no-shuffle-candidate' }, state: this._state };
                  var r = p(
                    'playing',
                    i,
                    this._state.stashTiles,
                    null,
                    this._state.moveCount,
                    this._state.elapsedMs,
                    this._state.comboCount,
                    this._state.maxComboCount,
                    this._state.score,
                    this._clickableTopology,
                  );
                  return (this._state = r), { accepted: !0, state: r, events: [] };
                }),
                (n.beginTileDrag = function (e) {
                  var t = this._validateBoardTileInput(e, !0);
                  if (!t.accepted) return t;
                  var n = t.tile;
                  if (!v(n)) return { accepted: !0, state: this._state, events: [] };
                  var i = [],
                    r = this._state;
                  if (
                    (null !== r.openedCoveredTileId && r.openedCoveredTileId !== n.id && S(r, i),
                    r.openedCoveredTileId !== n.id)
                  ) {
                    var o = m(n);
                    i.push({ type: 'covered-tile-revealed', tile: o }), (r = y(r, n, o));
                  }
                  return (this._state = r), { accepted: !0, state: r, events: i };
                }),
                (n.endTileDrag = function (e) {
                  return { changed: !1, state: this._state, events: [] };
                }),
                (n.clickTile = function (e) {
                  var t = this._validateBoardTileInput(e, !0);
                  return t.accepted ? this._acceptTileClick(t.tile) : t;
                }),
                (n._validateBoardTileInput = function (e, t) {
                  var n, i;
                  if ('playing' !== this._state.status)
                    return {
                      accepted: !1,
                      rejection: { code: 'game-ended', tileId: e },
                      state: this._state,
                      events: [],
                    };
                  var r =
                    null !=
                    (n = this._state.remainingTiles.find(function (t) {
                      return t.id === e;
                    }))
                      ? n
                      : null;
                  if (null === r)
                    return {
                      accepted: !1,
                      rejection: { code: 'tile-not-found', tileId: e },
                      state: this._state,
                      events: [],
                    };
                  if (this._state.clickableTileIds.indexOf(e) >= 0) return { accepted: !0, tile: r };
                  var s = {
                      code: 'tile-not-clickable',
                      tileId: e,
                      blockReason:
                        null != (i = o(r, this._state.remainingTiles, this._input.layoutConfig)) ? i : void 0,
                    },
                    a = t
                      ? this.interruptCombo({ reason: 'tile-not-clickable', tileId: e })
                      : { state: this._state, events: [] };
                  return { accepted: !1, rejection: s, state: a.state, events: a.events };
                }),
                (n._acceptTileClick = function (e) {
                  var t = this._state,
                    n = [],
                    i = g(t);
                  if (v(e) && t.openedCoveredTileId !== e.id) {
                    if (null !== i && i.tileType === e.tileType && w(t, this._input, 2)) {
                      var r = m(e);
                      return (
                        n.push({ type: 'covered-tile-revealed', tile: r }),
                        this._moveBoardPairToStash(i, r, t, n)
                      );
                    }
                    null !== i && S(t, n);
                    var o = m(e);
                    return (
                      n.push({ type: 'covered-tile-revealed', tile: o }),
                      null !== b(t.stashTiles, o.tileType)
                        ? this._moveBoardTileToStash(o, t, n)
                        : ((t = y(t, e, o)), (this._state = t), { accepted: !0, state: t, events: n })
                    );
                  }
                  return null !== i && i.id !== e.id && i.tileType === e.tileType && w(t, this._input, 2)
                    ? this._moveBoardPairToStash(i, e, t, n)
                    : this._moveBoardTileToStash(e, t, n);
                }),
                (n._moveBoardTileToStash = function (e, t, n) {
                  var i,
                    r = _(e),
                    o = t.remainingTiles.filter(function (t) {
                      return t.id !== e.id;
                    }),
                    s = t.stashTiles.length,
                    l = t.comboCount,
                    u = t.maxComboCount,
                    c = t.score,
                    d = b(t.stashTiles, e.tileType);
                  if ((n.push({ type: 'tile-moved-to-stash', tile: r, stashIndex: s }), null !== d)) {
                    var h = a(d, r);
                    h || ((l += 1), (u = Math.max(u, l)));
                    var p = h ? 1 : R(l);
                    if (
                      ((c += p),
                      (i = t.stashTiles.filter(function (e) {
                        return e.id !== d.id;
                      })),
                      n.push({
                        type: 'pair-eliminated',
                        firstTile: d,
                        secondTile: r,
                        tileType: e.tileType,
                        comboCount: l,
                        scoreDelta: p,
                        score: c,
                      }),
                      h)
                    ) {
                      var f = this._settleFlowerBonusPairs(d, r, o, i, l, c, n);
                      return (
                        (c = f.score),
                        this._commitAcceptedMove(
                          t,
                          f.remainingTiles,
                          f.stashTiles,
                          l,
                          u,
                          c,
                          n,
                          1 + f.pairCount,
                        )
                      );
                    }
                  } else i = [].concat(t.stashTiles, [r]);
                  return this._commitAcceptedMove(t, o, i, l, u, c, n);
                }),
                (n._settleFlowerBonusPairs = function (e, t, n, i, r, o, s) {
                  for (
                    var a,
                      u = this,
                      c = n,
                      d = i,
                      h = o,
                      p = 0,
                      f = null != (a = this._input.flowerTileRandom) ? a : Math.random,
                      v = function () {
                        var n = l(c, d, u._input.layoutConfig, f);
                        if (null === n) return 1;
                        var i = n.firstTile.id,
                          o = n.secondTile.id;
                        (c = c.filter(function (e) {
                          return e.id !== i && e.id !== o;
                        })),
                          (d = d.filter(function (e) {
                            return e.id !== i && e.id !== o;
                          })),
                          (h += 1),
                          s.push({
                            type: 'flower-bonus-pair-eliminated',
                            sourceFirstTile: e,
                            sourceSecondTile: t,
                            firstTile: n.firstTile,
                            secondTile: n.secondTile,
                            pairIndex: p,
                            comboCount: r,
                            scoreDelta: 1,
                            score: h,
                          }),
                          (p += 1);
                      };
                    p < this._input.rules.maxFlowerBonusPairCount && !v();

                  );
                  return { remainingTiles: c, stashTiles: d, score: h, pairCount: p };
                }),
                (n._moveBoardPairToStash = function (e, t, n, i) {
                  var r = _(e),
                    o = _(t),
                    s = n.remainingTiles.filter(function (n) {
                      return n.id !== e.id && n.id !== t.id;
                    }),
                    l = n.stashTiles.length,
                    u = a(r, o),
                    c = n.comboCount + (u ? 0 : 1),
                    d = u ? 1 : R(c),
                    h = u ? n.maxComboCount : Math.max(n.maxComboCount, c),
                    p = n.score + d;
                  return (
                    i.push(
                      { type: 'tile-moved-to-stash', tile: r, stashIndex: l },
                      { type: 'tile-moved-to-stash', tile: o, stashIndex: l + 1 },
                      {
                        type: 'pair-eliminated',
                        firstTile: r,
                        secondTile: o,
                        tileType: t.tileType,
                        comboCount: c,
                        scoreDelta: d,
                        score: p,
                      },
                    ),
                    this._commitAcceptedMove(n, s, n.stashTiles, c, h, p, i)
                  );
                }),
                (n._commitAcceptedMove = function (e, t, n, r, o, s, a, l) {
                  void 0 === l && (l = 1),
                    (function (e, t, n) {
                      var r = g(e);
                      if (
                        null !== r &&
                        t.some(function (e) {
                          return e.id === r.id;
                        })
                      ) {
                        for (var o, s = i(n); !(o = s()).done; ) {
                          var a = o.value;
                          if ('covered-tile-concealed' === a.type && a.tile.id === r.id) return;
                        }
                        n.push({ type: 'covered-tile-concealed', tile: r });
                      }
                    })(e, t, a);
                  var u = (function (e, t, n) {
                      return 0 === e.length && 0 === t.length ? 'won' : t.length >= n ? 'lost' : 'playing';
                    })(t, n, this._input.rules.stashCapacity),
                    c = k(this._monotonicNowMs()),
                    d = (function (e, t, n, i) {
                      if (null === t) return T(e);
                      var r = Math.max(0, n - t);
                      return T(e) + Math.min(r, i);
                    })(e.elapsedMs, this._lastClickTimeMs, c, this._input.rules.maxClickIntervalMs),
                    h = p(u, t, n, null, e.moveCount + l, d, r, o, s, this._clickableTopology);
                  return (
                    'won' === u
                      ? a.push({ type: 'game-won', state: h })
                      : 'lost' === u && a.push({ type: 'game-lost', state: h }),
                    (this._state = h),
                    (this._lastClickTimeMs = c),
                    { accepted: !0, state: h, events: a }
                  );
                }),
                (n.undoLastStashTile = function () {
                  var e;
                  if ('playing' !== this._state.status)
                    return { accepted: !1, rejection: { code: 'game-ended' }, state: this._state };
                  var t = this._state.stashTiles.length - 1,
                    n = null != (e = this._state.stashTiles[t]) ? e : null;
                  if (null === n)
                    return { accepted: !1, rejection: { code: 'stash-empty' }, state: this._state };
                  var i = this._state.stashTiles.slice(0, t),
                    r = this._state.remainingTiles.slice(),
                    o = I(n, t, r, this._input, this._originalOrderByTileId);
                  this._rebuildClickableTopology(r, i);
                  var s = p(
                      'playing',
                      r,
                      i,
                      this._state.openedCoveredTileId,
                      Math.max(0, this._state.moveCount - 1),
                      this._state.elapsedMs,
                      this._state.comboCount,
                      this._state.maxComboCount,
                      this._state.score,
                      this._clickableTopology,
                    ),
                    a = [o];
                  return (this._state = s), { accepted: !0, state: s, events: a };
                }),
                (n.reviveFromLost = function () {
                  if ('lost' !== this._state.status)
                    return { accepted: !1, rejection: { code: 'game-not-lost' }, state: this._state };
                  if (0 === this._state.stashTiles.length)
                    return { accepted: !1, rejection: { code: 'stash-empty' }, state: this._state };
                  for (
                    var e = [].concat(this._state.remainingTiles),
                      t = [],
                      n = this._state.stashTiles.length - 1;
                    n >= 0;
                    n -= 1
                  ) {
                    var i = this._state.stashTiles[n];
                    i && t.push(I(i, n, e, this._input, this._originalOrderByTileId));
                  }
                  this._rebuildClickableTopology(e, []);
                  var r = p(
                      'playing',
                      e,
                      [],
                      this._state.openedCoveredTileId,
                      Math.max(0, this._state.moveCount - this._state.stashTiles.length),
                      this._state.elapsedMs,
                      this._state.comboCount,
                      this._state.maxComboCount,
                      this._state.score,
                      this._clickableTopology,
                    ),
                    o = [].concat(t, [{ type: 'game-revived', state: r }]);
                  return (this._state = r), { accepted: !0, state: r, events: o };
                }),
                (n._rebuildClickableTopology = function (e, t) {
                  this._clickableTopology = new s(e.concat(t), this._input.layoutConfig);
                }),
                e
              );
            })(),
          ),
          r._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: clickable
// uuid: chunks:///_virtual/clickable.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./index90.ts, ./blocker-graph.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/clickable.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './index90.ts', './blocker-graph.ts'],
  function (e) {
    var t, n, i, r, o, s;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        null,
        function (e) {
          (i = e.getVitaTileBlockReasonByBlockers),
            (r = e.collectVitaTileBlockers),
            (o = e.buildVitaBlockerGraph),
            (s = e.isVitaTileClickableByBlockers);
        },
      ],
      execute: function () {
        function a(e, t, n) {
          return i(r(e, t, n));
        }
        function l(e, t, n) {
          return u(c(e, o(e, t), n));
        }
        function u(e) {
          for (var n, i = [], r = t(e); !(n = r()).done; ) {
            var o = n.value;
            if (1 === o.unlockerTileIds.length) {
              var s = o.unlockerTileIds[0];
              void 0 !== s && i.push({ tile: o.tile, unlockerTileId: s });
            }
          }
          return i;
        }
        function c(e, n, i) {
          for (var r, o = [], s = t(e); !(r = s()).done; ) {
            var a = r.value;
            if (!i.has(a.id)) {
              var l = d(n.get(a.id), i);
              0 !== l.length && o.push({ tile: a, unlockerTileIds: l });
            }
          }
          return o;
        }
        function d(e, t) {
          if (!e) return [];
          var n = [];
          return h(n, e, e.above, t), h(n, e, e.left, t), h(n, e, e.right, t), n;
        }
        function h(e, n, i, r) {
          for (var o, s = t(i); !(o = s()).done; ) {
            var a = o.value;
            r.has(a) && p(n, a) && (e.indexOf(a) >= 0 || e.push(a));
          }
        }
        function p(e, t) {
          return !!f(e.above, t) && (f(e.left, t) || f(e.right, t));
        }
        function f(e, t) {
          return 0 === e.length || (1 === e.length && e[0] === t);
        }
        e({
          analyzeVitaTileClickability: function (e, n) {
            for (var i, r = o(e, n), a = [], l = new Set(), d = t(e); !(i = d()).done; ) {
              var h = i.value;
              s(r.get(h.id)) && (a.push(h), l.add(h.id));
            }
            for (var p = c(e, r, l), f = u(p), v = [], _ = 0, g = f; _ < g.length; _++) {
              var m = g[_];
              v.push(m.tile);
            }
            return {
              clickableTiles: a,
              clickableTileIds: l,
              singleBlockedTiles: v,
              singleBlockedTileUnlocks: f,
              blockedTileUnlocks: p,
            };
          },
          findVitaBlockedTileUnlocks: function (e, t, n) {
            return c(e, o(e, t), n);
          },
          findVitaClickableTiles: function (e, t) {
            var n = o(e, t);
            return e.filter(function (e) {
              return s(n.get(e.id));
            });
          },
          findVitaSingleBlockedTileUnlocks: l,
          findVitaSingleBlockedTiles: function (e, t, n) {
            return l(e, t, n).map(function (e) {
              return e.tile;
            });
          },
          getVitaTileClickBlockReason: a,
          isVitaTileClickable: function (e, t, n) {
            return null === a(e, t, n);
          },
        }),
          n._RF.push({}, '1d9f0yOyLVDDYlVGgg0qlh+', 'clickable', void 0),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: blocker-graph
// uuid: chunks:///_virtual/blocker-graph.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./layout-geometry.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/blocker-graph.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './layout-geometry.ts'],
  function (e) {
    var t, n, i, r;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        function (e) {
          (i = e.createVitaLayoutBounds), (r = e.hasVitaLayoutOverlap);
        },
      ],
      execute: function () {
        function o(e, n, o) {
          for (var s, a, l, u = i(e, o), c = [], d = [], h = [], p = t(n); !(s = p()).done; ) {
            var f = s.value;
            if (f.id !== e.id) {
              var v = i(f, o);
              f.z > e.z
                ? r(u, v) && c.push(f.id)
                : f.z === e.z &&
                  ((l = v), (a = u).bottom < l.top && l.bottom < a.top) &&
                  (v.right === u.left ? d.push(f.id) : v.left === u.right && h.push(f.id));
            }
          }
          return { above: c, left: d, right: h };
        }
        function s(e, n, i) {
          for (
            var r = Math.floor(n.x / i.tileUnits), o = Math.floor(n.y / i.tileUnits), s = [], a = -1;
            a <= 1;
            a += 1
          ) {
            var l = e.get(r + a);
            if (l)
              for (var u = -1; u <= 1; u += 1) {
                var c = l.get(o + u);
                if (c)
                  for (var d, h = t(c); !(d = h()).done; ) {
                    var p = d.value;
                    s.push(p);
                  }
              }
          }
          return s;
        }
        function a(e, n, i, r, o) {
          for (var s, a = t(r); !(s = a()).done; ) {
            var l = s.value;
            if (
              !(l.z <= i.z) &&
              l.x <= e &&
              e + 1 <= l.x + o.tileUnits &&
              l.y <= n &&
              n + 1 <= l.y + o.tileUnits
            )
              return !0;
          }
          return !1;
        }
        e({
          buildVitaBlockerGraph: function (e, n) {
            for (
              var i,
                r = (function (e, n) {
                  for (var i, r = new Map(), o = n.tileUnits, s = t(e); !(i = s()).done; ) {
                    var a = i.value,
                      l = Math.floor(a.x / o),
                      u = Math.floor(a.y / o),
                      c = r.get(l);
                    c || ((c = new Map()), r.set(l, c));
                    var d = c.get(u);
                    d ? d.push(a) : c.set(u, [a]);
                  }
                  return r;
                })(e, n),
                a = new Map(),
                l = t(e);
              !(i = l()).done;

            ) {
              var u = i.value;
              a.set(u.id, o(u, s(r, u, n), n));
            }
            return a;
          },
          collectVitaTileBlockers: o,
          getVitaTileBlockReasonByBlockers: function (e) {
            return e
              ? e.above.length > 0
                ? 'above'
                : e.left.length > 0 && e.right.length > 0
                  ? 'both-sides'
                  : null
              : null;
          },
          isVitaLayoutTileFullyCoveredByHigherTiles: function (e, t, n) {
            for (var i = e.x + n.tileUnits, r = e.y + n.tileUnits, o = e.x; o < i; o += 1)
              for (var s = e.y; s < r; s += 1) if (!a(o, s, e, t, n)) return !1;
            return !0;
          },
          isVitaTileClickableByBlockers: function (e) {
            return !e || (!(e.above.length > 0) && (0 === e.left.length || 0 === e.right.length));
          },
        }),
          n._RF.push({}, '7128fsSfo1CfKXKOcy+KNa7', 'blocker-graph', void 0),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: layout-geometry
// uuid: chunks:///_virtual/layout-geometry.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./layout-config.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/layout-geometry.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './layout-config.ts'],
  function (e) {
    var t, n, i;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        function (e) {
          i = e.VITA_LAYOUT_BASE_Z;
        },
      ],
      execute: function () {
        function r(e, n, r, o) {
          if (n === i) return !0;
          for (var s, a = e.x + o.tileUnits, l = e.y + o.tileUnits, u = t(r); !(s = u()).done; ) {
            var c = s.value;
            if (c.z === n - 1 && e.x < c.x + o.tileUnits && c.x < a && e.y < c.y + o.tileUnits && c.y < l)
              return !0;
          }
          return !1;
        }
        e({
          createVitaLayoutBounds: function (e, t) {
            return { left: e.x, right: e.x + t.tileUnits, bottom: e.y, top: e.y + t.tileUnits };
          },
          hasVitaLayoutOverlap: function (e, t) {
            return e.left < t.right && t.left < e.right && e.bottom < t.top && t.bottom < e.top;
          },
          isVitaLayoutTileSupported: function (e, t, n) {
            return r(e, e.z, t, n);
          },
          isVitaLayoutTileSupportedAtZ: r,
        }),
          n._RF.push({}, '68b6aiEfi1GBJRGMFh3O3oe', 'layout-geometry', void 0),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: layout-config
// uuid: chunks:///_virtual/layout-config.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/layout-config.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      e('deriveVitaLayoutSpec', function (e) {
        return {
          width: e.slotColumns * e.tileUnits,
          height: e.slotRows * e.tileUnits,
          tileWidth: e.tileUnits,
          tileHeight: e.tileUnits,
        };
      }),
        t._RF.push({}, 'caeba4kWNJH66LliND6HdzL', 'layout-config', void 0),
        e('VITA_LAYOUT_CONFIG', { slotColumns: 8, slotRows: 10, tileUnits: 2 }),
        e('VITA_LAYOUT_BASE_Z', 0),
        e('VITA_LAYOUT_COORDINATE_STEP', 1),
        t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: clickable-topology
// uuid: chunks:///_virtual/clickable-topology.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./index90.ts, ./blocker-graph.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/clickable-topology.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './index90.ts', './blocker-graph.ts'],
  function (e) {
    var t, n, i;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        null,
        function (e) {
          i = e.buildVitaBlockerGraph;
        },
      ],
      execute: function () {
        n._RF.push({}, '784a8JPlCxOl7CgvW1MIacq', 'clickable-topology', void 0),
          e(
            'VitaClickableTopology',
            (function () {
              function e(e, t) {
                var n = this;
                (this._indexByTileId = new Map()),
                  (this._records = void 0),
                  (this._activeGenerationByIndex = void 0),
                  (this._activeGeneration = 0);
                for (var r = 0; r < e.length; r += 1) this._indexByTileId.set(e[r].id, r);
                var o = i(e, t);
                (this._records = e.map(function (e) {
                  var t = o.get(e.id);
                  return {
                    above: n._collectBlockerIndices(null == t ? void 0 : t.above),
                    left: n._collectBlockerIndices(null == t ? void 0 : t.left),
                    right: n._collectBlockerIndices(null == t ? void 0 : t.right),
                  };
                })),
                  (this._activeGenerationByIndex = new Uint32Array(e.length));
              }
              var n = e.prototype;
              return (
                (n.collectClickableTileIds = function (e) {
                  for (var n, i = this._beginGeneration(), r = t(e); !(n = r()).done; ) {
                    var o = n.value,
                      s = this._indexByTileId.get(o.id);
                    void 0 !== s && (this._activeGenerationByIndex[s] = i);
                  }
                  for (var a, l = [], u = t(e); !(a = u()).done; ) {
                    var c = a.value,
                      d = this._indexByTileId.get(c.id),
                      h = void 0 === d ? void 0 : this._records[d];
                    (h &&
                      (this._hasActiveBlocker(h.above, i) ||
                        (this._hasActiveBlocker(h.left, i) && this._hasActiveBlocker(h.right, i)))) ||
                      l.push(c.id);
                  }
                  return l;
                }),
                (n._collectBlockerIndices = function (e) {
                  var n = [];
                  if (!e) return n;
                  for (var i, r = t(e); !(i = r()).done; ) {
                    var o = i.value,
                      s = this._indexByTileId.get(o);
                    void 0 !== s && n.push(s);
                  }
                  return n;
                }),
                (n._beginGeneration = function () {
                  return 4294967295 === this._activeGeneration
                    ? (this._activeGenerationByIndex.fill(0),
                      (this._activeGeneration = 1),
                      this._activeGeneration)
                    : ((this._activeGeneration += 1), this._activeGeneration);
                }),
                (n._hasActiveBlocker = function (e, n) {
                  for (var i, r = t(e); !(i = r()).done; ) {
                    var o = i.value;
                    if (this._activeGenerationByIndex[o] === n) return !0;
                  }
                  return !1;
                }),
                e
              );
            })(),
          ),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: flower-tiles
// uuid: chunks:///_virtual/flower-tiles.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./clickable.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/flower-tiles.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './clickable.ts'],
  function (e) {
    var t, n, i;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        function (e) {
          i = e.analyzeVitaTileClickability;
        },
      ],
      execute: function () {
        function r(e) {
          return void 0 !== e.flowerPairId && void 0 !== e.flowerSide;
        }
        function o(e, n) {
          for (var i, o = 0, s = t(e); !(i = s()).done; ) {
            var l = i.value;
            if (!r(l.tile))
              for (var u, c = t(l.unlockerTileIds); !(u = c()).done; ) {
                var d = a(n, u.value);
                d && !r(d) && d.tileType === l.tile.tileType && (o += 1);
              }
          }
          return o;
        }
        function s(e, n, i) {
          for (var o, s = 0, l = t(e); !(o = l()).done; ) {
            var u = o.value;
            if (!r(u.tile))
              for (var c, d = t(u.unlockerTileIds); !(c = d()).done; ) {
                var h = a(n, c.value);
                if (h && !r(h) && h.tileType === u.tile.tileType) {
                  if (s === i) return { firstTile: h, secondTile: u.tile };
                  s += 1;
                }
              }
          }
          return null;
        }
        function a(e, n) {
          for (var i, r = t(e); !(i = r()).done; ) {
            var o = i.value;
            if (o.id === n) return o;
          }
          return null;
        }
        function l(e, t) {
          return Math.min(e - 1, Math.max(0, Math.floor(t() * e)));
        }
        e({
          isVitaFlowerPair: function (e, t) {
            return r(e) && r(t) && e.flowerPairId === t.flowerPairId && e.flowerSide !== t.flowerSide;
          },
          isVitaFlowerTile: r,
          selectVitaFlowerBonusPair: function (e, n, a, u) {
            var c = i(e, a),
              d = (function (e, n) {
                for (var i, o = 0, s = t(e); !(i = s()).done; ) {
                  var a = i.value;
                  if (!r(a))
                    for (var l, u = t(n); !(l = u()).done; ) {
                      var c = l.value;
                      r(c) || c.tileType !== a.tileType || (o += 1);
                    }
                }
                return o;
              })(c.clickableTiles, n);
            if (d > 0)
              return (function (e, n, i) {
                for (var o, s = 0, a = t(e); !(o = a()).done; ) {
                  var l = o.value;
                  if (!r(l))
                    for (var u, c = t(n); !(u = c()).done; ) {
                      var d = u.value;
                      if (!r(d) && d.tileType === l.tileType) {
                        if (s === i) return { firstTile: d, secondTile: l };
                        s += 1;
                      }
                    }
                }
                return null;
              })(c.clickableTiles, n, l(d, u));
            var h = (function (e) {
              for (var t = 0, n = 0; n < e.length; n += 1) {
                var i = e[n];
                if (i && !r(i))
                  for (var o = n + 1; o < e.length; o += 1) {
                    var s = e[o];
                    s && !r(s) && s.tileType === i.tileType && (t += 1);
                  }
              }
              return t;
            })(c.clickableTiles);
            if (((d = h), 0 === (d += o(c.blockedTileUnlocks, e)))) return null;
            var p = l(d, u),
              f = (function (e, t) {
                for (var n = 0, i = 0; i < e.length; i += 1) {
                  var o = e[i];
                  if (o && !r(o))
                    for (var s = i + 1; s < e.length; s += 1) {
                      var a = e[s];
                      if (a && !r(a) && a.tileType === o.tileType) {
                        if (n === t) return { firstTile: o, secondTile: a };
                        n += 1;
                      }
                    }
                }
                return null;
              })(c.clickableTiles, p);
            return null !== f ? f : ((p -= h), s(c.blockedTileUnlocks, e, p));
          },
        }),
          n._RF.push({}, '735c1FAMa1D5JXET7LtakIM', 'flower-tiles', void 0),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: shuffle
// uuid: chunks:///_virtual/shuffle.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./clickable.ts, ./covered-tiles.ts, ./flower-tiles.ts, ./special-tiles.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/shuffle.ts',
  [
    './rollupPluginModLoBabelHelpers.js',
    'cc',
    './clickable.ts',
    './covered-tiles.ts',
    './flower-tiles.ts',
    './special-tiles.ts',
  ],
  function (e) {
    var t, n, i, r, o, s, a, l;
    return {
      setters: [
        function (e) {
          (t = e.createForOfIteratorHelperLoose), (n = e.objectWithoutPropertiesLoose), (i = e.extends);
        },
        function (e) {
          r = e.cclegacy;
        },
        function (e) {
          o = e.analyzeVitaTileClickability;
        },
        function (e) {
          s = e.redistributeCoveredTiles;
        },
        function (e) {
          a = e.isVitaFlowerTile;
        },
        function (e) {
          l = e.isVitaSpecialTile;
        },
      ],
      execute: function () {
        e({
          createShuffledRemainingTiles: function (e, n, i) {
            var r = (function (e, n) {
                for (var i, r = e.remainingTiles, s = new Map(), a = [], l = t(r); !(i = l()).done; ) {
                  var u = i.value;
                  s.set(u.id, u), a.push(u.id);
                }
                for (
                  var c, d = o(r, n.layoutConfig), h = d.clickableTileIds, p = [], f = t(d.clickableTiles);
                  !(c = f()).done;

                ) {
                  var v = c.value;
                  p.push(v.id);
                }
                var _ = [],
                  g = new Set();
                return (
                  (function (e, n, i) {
                    for (var r, o = t(i); !(r = o()).done; ) {
                      var s = r.value;
                      n.has(s) || (n.add(s), e.push(s));
                    }
                  })(_, g, p),
                  (function (e, n, i) {
                    for (var r, o = t(i); !(r = o()).done; ) {
                      var s = r.value;
                      n.has(s.id) || (n.add(s.id), e.push(s.id));
                    }
                  })(_, g, d.singleBlockedTiles),
                  {
                    tileTemplateById: s,
                    orderedTileIds: a,
                    clickableTileIds: h,
                    clickableOrderedIds: p,
                    futureTileIds: _,
                    futureTileIdSet: g,
                  }
                );
              })(e, n),
              a = { topology: r, tileIdentityById: h(e.remainingTiles) },
              u = (function (e, t) {
                return p(
                  e,
                  function (e) {
                    return (function (e, t) {
                      var n,
                        i = w(I(e), t),
                        r = i.clickableBoardSingles;
                      if (r.length < 1) return e;
                      var o = new c(t);
                      return null !=
                        (n = f({
                          state: e,
                          currentMetrics: m(i),
                          incomingTiles: v(e, r, i),
                          outgoingTiles: r,
                          evaluateSwap: function (e) {
                            return o.evaluate(e, e.topology.clickableOrderedIds);
                          },
                        }))
                        ? n
                        : e;
                    })(e, t);
                  },
                  3,
                );
              })(
                (a = (function (e, n) {
                  return p(
                    e,
                    function (e) {
                      return (function (e, n) {
                        var i = I(e),
                          r = w(i, n),
                          o = m(r);
                        if (r.stashSingles.length < 1) return e;
                        for (
                          var s,
                            a = (function (e, t) {
                              var n = [],
                                i = new Set();
                              return b(n, i, t.clickableBoardSingles), b(n, i, e), n;
                            })(i, r),
                            l = new c(n),
                            u = t(r.stashSingles);
                          !(s = u()).done;

                        ) {
                          var d = s.value,
                            h = f({
                              state: e,
                              currentMetrics: o,
                              incomingTiles: x(e, d.tileType),
                              outgoingTiles: a,
                              evaluateSwap: function (e) {
                                var t = l.evaluate(e, e.topology.clickableOrderedIds);
                                return t.stashSingleCount < o.stashSingleCount ? t : null;
                              },
                            });
                          if (null !== h) return h;
                        }
                        return e;
                      })(e, n);
                    },
                    n.length,
                  );
                })(
                  (a = (function (e, t) {
                    var n = I(e);
                    if (n.length < 2) return e;
                    var i = n.map(L);
                    return (
                      (function (e, t) {
                        for (var n = e.length - 1; n > 0; n -= 1) {
                          var i = Math.floor(t() * (n + 1)),
                            r = e[n];
                          (e[n] = e[i]), (e[i] = r);
                        }
                      })(i, t),
                      (function (e, t) {
                        if (
                          (function (e, t) {
                            for (var n = 0; n < e.length; n += 1) {
                              var i = e[n],
                                r = t[n];
                              if (!i || !r || !F(i, r)) return !1;
                            }
                            return !0;
                          })(e, t) &&
                          !(t.length < 2)
                        ) {
                          for (var n = t[0], i = 0; i < t.length - 1; i += 1) t[i] = t[i + 1];
                          t[t.length - 1] = n;
                        }
                      })(n, i),
                      (function (e, t, n) {
                        for (var i = new Map(e.tileIdentityById), r = 0; r < t.length; r += 1) {
                          var o = t[r],
                            s = n[r];
                          void 0 !== o && s && i.set(o, s);
                        }
                        return { topology: e.topology, tileIdentityById: i };
                      })(
                        e,
                        n.map(function (e) {
                          return e.id;
                        }),
                        i,
                      )
                    );
                  })(a, i)),
                  e.stashTiles,
                ).state),
                e.stashTiles,
              );
            return (
              (a = u.state),
              0 === u.optimizedCount &&
                (a = (function (e) {
                  return p(
                    e,
                    function (e) {
                      return (function (e) {
                        var t,
                          n = w(
                            (function (e) {
                              return P(e, e.topology.futureTileIds);
                            })(e),
                            [],
                          ),
                          i = n.clickableBoardSingles.filter(function (t) {
                            return !(function (e, t) {
                              return e.topology.clickableTileIds.has(t);
                            })(e, t.id);
                          });
                        if (i.length < 1) return e;
                        var r = new c([]);
                        return null !=
                          (t = f({
                            state: e,
                            currentMetrics: m(n),
                            incomingTiles: _(e, i, n),
                            outgoingTiles: i,
                            evaluateSwap: function (e) {
                              return r.evaluate(e, e.topology.futureTileIds);
                            },
                          }))
                          ? t
                          : e;
                      })(e);
                    },
                    3,
                  );
                })(a).state),
              s(P(a, r.orderedTileIds), {
                coveredTileCount: d(e.remainingTiles),
                random: i,
                isEligible: function (e) {
                  return !l(e) && (!n.coveredTilePlacementIds || n.coveredTilePlacementIds.has(e.id));
                },
                clearRevealHistory: !0,
              })
            );
          },
          hasRemainingTilesChanged: function (e, t) {
            if (e.length !== t.length) return !0;
            for (var n = 0; n < e.length; n += 1) {
              var i = e[n],
                r = t[n];
              if (!i || !r) return !0;
              var o = !!i.covered,
                s = !!r.covered;
              if (
                i.tileType !== r.tileType ||
                i.collectible !== r.collectible ||
                i.flowerPairId !== r.flowerPairId ||
                i.flowerSide !== r.flowerSide ||
                o !== s
              )
                return !0;
            }
            return !1;
          },
        });
        var u = ['collectible', 'flowerPairId', 'flowerSide'];
        r._RF.push({}, 'd4262mhGixJpowPjaJOPQk2', 'shuffle', void 0);
        var c = (function () {
          function e(e) {
            (this._buckets = new Map()),
              (this._metrics = { stashSingleCount: 0, orphanSingleCount: 0, singleCount: 0, pairCount: 0 }),
              (this._stashTiles = e);
          }
          var n = e.prototype;
          return (
            (n.evaluate = function (e, n) {
              for (var i, r = t(this._buckets.values()); !(i = r()).done; ) {
                var o = i.value;
                (o.boardCount = 0), (o.stashCount = 0);
              }
              for (var s, a = t(n); !(s = a()).done; ) {
                var l = s.value,
                  u = e.tileIdentityById.get(l);
                u && (this._getBucket(u.tileType).boardCount += 1);
              }
              for (var c, d = t(this._stashTiles); !(c = d()).done; ) {
                var h = c.value;
                this._getBucket(h.tileType).stashCount += 1;
              }
              for (var p, f = 0, v = 0, _ = 0, g = 0, m = t(this._buckets.values()); !(p = m()).done; ) {
                var y = p.value,
                  b = y.boardCount + y.stashCount;
                0 !== b &&
                  ((g += Math.floor(b / 2)),
                  b % 2 == 1 &&
                    ((_ += 1), (v += 1 === b ? 1 : 0), (f += y.boardCount < y.stashCount ? 1 : 0)));
              }
              return (
                (this._metrics.stashSingleCount = f),
                (this._metrics.orphanSingleCount = v),
                (this._metrics.singleCount = _),
                (this._metrics.pairCount = g),
                this._metrics
              );
            }),
            (n._getBucket = function (e) {
              var t = this._buckets.get(e);
              return t || ((t = { boardCount: 0, stashCount: 0 }), this._buckets.set(e, t)), t;
            }),
            e
          );
        })();
        function d(e) {
          for (var n, i = 0, r = t(e); !(n = r()).done; ) n.value.covered && (i += 1);
          return i;
        }
        function h(e) {
          for (var n, i = new Map(), r = t(e); !(n = r()).done; ) {
            var o = n.value;
            i.set(o.id, L(o));
          }
          return i;
        }
        function p(e, t, n) {
          for (var i = e, r = 0; r < n; ) {
            var o = t(i);
            if (o === i) break;
            (i = o), (r += 1);
          }
          return { state: i, optimizedCount: r };
        }
        function f(e) {
          for (
            var n,
              i = new Map(e.state.tileIdentityById),
              r = { topology: e.state.topology, tileIdentityById: i },
              o = null,
              s = null,
              a = null,
              l = t(e.incomingTiles);
            !(n = l()).done;

          )
            for (var u, c = n.value, d = t(e.outgoingTiles); !(u = d()).done; ) {
              var h = u.value;
              if (c.id !== h.id) {
                var p = i.get(c.id),
                  f = i.get(h.id);
                if (p && f) {
                  i.set(c.id, f), i.set(h.id, p);
                  var v = e.evaluateSwap(r, c, h);
                  i.set(c.id, p),
                    i.set(h.id, f),
                    null === v ||
                      y(e.currentMetrics, v) <= 0 ||
                      ((null === a || y(a, v) > 0) &&
                        ((o = c.id),
                        (s = h.id),
                        (a = {
                          stashSingleCount: v.stashSingleCount,
                          orphanSingleCount: v.orphanSingleCount,
                          singleCount: v.singleCount,
                          pairCount: v.pairCount,
                        })));
                }
              }
            }
          return null === o || null === s
            ? null
            : (function (e, t, n) {
                var i = e.tileIdentityById.get(t),
                  r = e.tileIdentityById.get(n);
                if (!i || !r) return e;
                var o = new Map(e.tileIdentityById);
                return o.set(t, r), o.set(n, i), { topology: e.topology, tileIdentityById: o };
              })(e.state, o, s);
        }
        function v(e, t, n) {
          return g(t, n, function (t) {
            return x(e, t);
          });
        }
        function _(e, t, n) {
          return g(t, n, function (t) {
            return (function (e, t) {
              return A(e, function (n, i) {
                return !e.topology.futureTileIdSet.has(n) && i === t;
              });
            })(e, t);
          });
        }
        function g(e, n, i) {
          for (var r, o = [], s = new Set(), a = t(e); !(r = a()).done; ) b(o, s, i(r.value.tileType));
          for (var l, u = t(n.pairedTileTypes); !(l = u()).done; ) b(o, s, i(l.value));
          return o;
        }
        function m(e) {
          return {
            stashSingleCount: e.stashSingles.length,
            orphanSingleCount: e.orphanSingleCount,
            singleCount: e.clickableBoardSingles.length + e.stashSingles.length,
            pairCount: e.pairCount,
          };
        }
        function y(e, t) {
          return e.stashSingleCount !== t.stashSingleCount
            ? e.stashSingleCount - t.stashSingleCount
            : e.orphanSingleCount !== t.orphanSingleCount
              ? e.orphanSingleCount - t.orphanSingleCount
              : e.singleCount !== t.singleCount
                ? e.singleCount - t.singleCount
                : t.pairCount - e.pairCount;
        }
        function b(e, n, i) {
          for (var r, o = t(i); !(r = o()).done; ) {
            var s = r.value;
            n.has(s.id) || (n.add(s.id), e.push(s));
          }
        }
        function w(e, n) {
          for (var i, r = new Map(), o = [], s = [], a = [], l = 0, u = 0, c = t(e); !(i = c()).done; ) {
            var d = i.value;
            S(r, d.tileType).clickableBoardTiles.push(d);
          }
          for (var h, p = t(n); !(h = p()).done; ) {
            var f = h.value;
            S(r, f.tileType).stashTiles.push(f);
          }
          for (var v, _ = t(r.values()); !(v = _()).done; ) {
            var g = v.value,
              m = k(g);
            m > 0 && a.push(g.tileType), 0 === m && 1 === C(g) && (l += 1), (u += m), T(g, o, s);
          }
          return {
            clickableBoardSingles: o,
            stashSingles: s,
            pairedTileTypes: a,
            orphanSingleCount: l,
            pairCount: u,
          };
        }
        function S(e, t) {
          var n = e.get(t);
          return n || ((n = { tileType: t, clickableBoardTiles: [], stashTiles: [] }), e.set(t, n)), n;
        }
        function k(e) {
          return Math.floor(C(e) / 2);
        }
        function C(e) {
          return e.clickableBoardTiles.length + e.stashTiles.length;
        }
        function T(e, t, n) {
          var i = e.clickableBoardTiles.length,
            r = e.stashTiles.length;
          i >= r ? R(e.clickableBoardTiles, r, t) : R(e.stashTiles, i, n);
        }
        function R(e, t, n) {
          var i = e.length - t,
            r = e[t];
          i % 2 == 1 && r && n.push(r);
        }
        function I(e) {
          return P(e, e.topology.clickableOrderedIds);
        }
        function x(e, t) {
          return A(e, function (n, i) {
            return !e.topology.clickableTileIds.has(n) && i === t;
          });
        }
        function P(e, n) {
          for (var i, r = [], o = t(n); !(i = o()).done; ) {
            var s = E(e, i.value);
            null !== s && r.push(s);
          }
          return r;
        }
        function A(e, n) {
          for (var i, r = [], o = t(e.topology.orderedTileIds); !(i = o()).done; ) {
            var s = i.value,
              a = e.tileIdentityById.get(s);
            if (a && n(s, a.tileType)) {
              var l = E(e, s);
              null !== l && r.push(l);
            }
          }
          return r;
        }
        function E(e, t) {
          var r = e.topology.tileTemplateById.get(t);
          if (!r) return null;
          var o = e.tileIdentityById.get(t);
          if (!o) return r;
          if (F(r, o)) return r;
          r.collectible, r.flowerPairId, r.flowerSide;
          var s = n(r, u);
          return i({}, s, o);
        }
        function L(e) {
          return a(e)
            ? { tileType: e.tileType, flowerPairId: e.flowerPairId, flowerSide: e.flowerSide }
            : void 0 !== e.collectible
              ? { tileType: e.tileType, collectible: e.collectible }
              : { tileType: e.tileType };
        }
        function F(e, t) {
          return (
            e.tileType === t.tileType &&
            e.collectible === t.collectible &&
            e.flowerPairId === t.flowerPairId &&
            e.flowerSide === t.flowerSide
          );
        }
        r._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: covered-tiles
// uuid: chunks:///_virtual/covered-tiles.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./clickable.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/covered-tiles.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './clickable.ts'],
  function (e) {
    var t, n, i, r, o, s, a;
    return {
      setters: [
        function (e) {
          (t = e.inheritsLoose),
            (n = e.extends),
            (i = e.createForOfIteratorHelperLoose),
            (r = e.objectWithoutPropertiesLoose),
            (o = e.wrapNativeSuper);
        },
        function (e) {
          s = e.cclegacy;
        },
        function (e) {
          a = e.findVitaClickableTiles;
        },
      ],
      execute: function () {
        e({
          createCoveredTileProgressPlacementIdSet: function (e, t, n, r) {
            var o, s;
            if (
              ((function (e, t) {
                if (!(Number.isFinite(e) && Number.isFinite(t) && e >= 0 && t <= 1 && e <= t))
                  throw new d(
                    'covered-tile-progress-range-invalid',
                    'Covered tile progress range must satisfy 0 <= start <= end <= 1.',
                    e,
                    t,
                  );
              })(n, r),
              n === u && r === c)
            )
              return new Set(
                e.map(function (e) {
                  return e.id;
                }),
              );
            for (
              var l = e.slice(),
                h = l.length,
                p = [],
                f = function () {
                  var e = a(l, t);
                  if (0 === e.length)
                    throw new d(
                      'covered-tile-progress-unresolvable',
                      'Covered tile progress cannot be resolved because the remaining layout has no clickable tile.',
                      n,
                      r,
                      l.length,
                    );
                  var i = new Set(
                    e.map(function (e) {
                      return e.id;
                    }),
                  );
                  p.push({ tiles: e, remainingTileCount: l.length }),
                    (l = l.filter(function (e) {
                      return !i.has(e.id);
                    }));
                };
              l.length > 0;

            )
              f();
            for (
              var v = new Set(),
                _ = h - (null != (o = null == (s = p[p.length - 1]) ? void 0 : s.tiles.length) ? o : 0),
                g = 0,
                m = p;
              g < m.length;
              g++
            ) {
              var y = m[g],
                b = _ <= 0 ? 0 : (h - y.remainingTileCount) / _;
              if (!(b < n || b > r))
                for (var w, S = i(y.tiles); !(w = S()).done; ) {
                  var k = w.value;
                  v.add(k.id);
                }
            }
            return v;
          },
          distributeCoveredTiles: function (e, t) {
            var i,
              r = t.isEligible ? e.filter(t.isEligible) : e,
              o = t.placementTileIds,
              s = o
                ? r.filter(function (e) {
                    return o.has(e.id);
                  })
                : r,
              a = (function (e, t) {
                return !Number.isFinite(t) || t <= 0 || e <= 0
                  ? 0
                  : t >= 1
                    ? e
                    : Math.min(e, Math.max(0, Math.round(t * e)));
              })(s.length, t.coveredTileRate),
              l = new Set(
                s.map(function (e) {
                  return e.id;
                }),
              );
            if (0 === e.length) return [];
            if (a <= 0) return e;
            if (a >= s.length)
              return e.map(function (e) {
                return l.has(e.id) ? n({}, e, { covered: !0 }) : f(e);
              });
            var u = h(s, a, null != (i = t.random) ? i : Math.random);
            return e.map(function (e) {
              return u.has(e.id) ? n({}, e, { covered: !0 }) : f(e);
            });
          },
          redistributeCoveredTiles: function (e, t) {
            var n,
              r = t.isEligible ? e.filter(t.isEligible) : e,
              o = (function (e, t) {
                return !Number.isFinite(t) || t <= 0 || e <= 0 ? 0 : Math.min(e, Math.max(0, Math.floor(t)));
              })(r.length, t.coveredTileCount),
              s = !0 === t.clearRevealHistory;
            if (0 === e.length) return [];
            if (o <= 0)
              return e.map(function (e) {
                return v(e, !1, s);
              });
            if (o >= r.length) {
              for (var a, l = new Set(), u = i(r); !(a = u()).done; ) {
                var c = a.value;
                l.add(c.id);
              }
              return e.map(function (e) {
                return v(e, l.has(e.id), s);
              });
            }
            var d = h(r, o, null != (n = t.random) ? n : Math.random);
            return e.map(function (e) {
              return v(e, d.has(e.id), s);
            });
          },
        });
        var l = ['covered'];
        s._RF.push({}, '712ffw02UNDIp/jAKn1Qmsr', 'covered-tiles', void 0);
        var u = e('DEFAULT_VITA_COVERED_TILE_PROGRESS_START', 0),
          c = e('DEFAULT_VITA_COVERED_TILE_PROGRESS_END', 1),
          d = e(
            'VitaCoveredTileProgressError',
            (function (e) {
              function n(t, n, i, r, o) {
                var s;
                return (
                  ((s = e.call(this, n) || this).code = void 0),
                  (s.progressStart = void 0),
                  (s.progressEnd = void 0),
                  (s.remainingTileCount = void 0),
                  (s.name = 'VitaCoveredTileProgressError'),
                  (s.code = t),
                  (s.progressStart = i),
                  (s.progressEnd = r),
                  (s.remainingTileCount = o),
                  s
                );
              }
              return t(n, e), n;
            })(o(Error)),
          );
        function h(e, t, n) {
          for (
            var r = (function (e, t, n) {
                for (var r, o = new Map(), s = [], a = i(e); !(r = a()).done; ) {
                  var l = r.value,
                    u = o.get(l.z);
                  u || ((u = []), o.set(l.z, u), s.push(l.z)), u.push(l);
                }
                s.sort(g);
                for (var c = [], d = 0, h = 0, p = s; h < p.length; h++) {
                  var f,
                    v = p[h],
                    _ = null != (f = o.get(v)) ? f : [],
                    m = (_.length / e.length) * t,
                    y = Math.floor(m);
                  c.push({ z: v, tiles: _, baseCount: y, fraction: m - y, tieBreaker: n() }), (d += y);
                }
                for (
                  var b = Math.max(0, t - d),
                    w = new Set(),
                    S = c.slice().sort(function (e, t) {
                      return t.fraction - e.fraction || e.tieBreaker - t.tieBreaker || g(e.z, t.z);
                    }),
                    k = 0;
                  k < b;
                  k += 1
                ) {
                  var C = S[k];
                  C && w.add(C.z);
                }
                return c.map(function (e) {
                  return { z: e.z, tiles: e.tiles, coveredCount: e.baseCount + (w.has(e.z) ? 1 : 0) };
                });
              })(e, t, n),
              o = new Set(),
              s = 0,
              a = r;
            s < a.length;
            s++
          ) {
            var l = a[s],
              u = l.tiles.slice();
            p(u, n);
            for (var c = 0; c < l.coveredCount; c += 1) {
              var d = u[c];
              d && o.add(d.id);
            }
          }
          return o;
        }
        function p(e, t) {
          for (var n = e.length - 1; n > 0; n -= 1) {
            var i = _(n, t),
              r = e[n],
              o = e[i];
            r && o && ((e[n] = o), (e[i] = r));
          }
        }
        function f(e) {
          return 'covered' in e ? (e.covered, r(e, l)) : e;
        }
        function v(e, t, i) {
          var r = !t && 'covered' in e,
            o = t && !0 !== e.covered,
            s = i && !0 === e.hasBeenRevealed;
          if (!r && !o && !s) return e;
          var a = n({}, e);
          return t ? (a.covered = !0) : delete a.covered, s && delete a.hasBeenRevealed, a;
        }
        function _(e, t) {
          var n = Math.floor(t() * (e + 1));
          return Math.min(e, Math.max(0, n));
        }
        function g(e, t) {
          return e - t;
        }
        s._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: special-tiles
// uuid: chunks:///_virtual/special-tiles.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./collectible-tiles.ts, ./flower-tiles.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/special-tiles.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './collectible-tiles.ts', './flower-tiles.ts'],
  function (e) {
    var t, n, i, r, o;
    return {
      setters: [
        function (e) {
          (t = e.createForOfIteratorHelperLoose), (n = e.extends);
        },
        function (e) {
          i = e.cclegacy;
        },
        function (e) {
          r = e.getVitaTileCollectibleId;
        },
        function (e) {
          o = e.isVitaFlowerTile;
        },
      ],
      execute: function () {
        e({
          injectVitaSpecialTiles: function (e, n) {
            for (var i, r = t(n.collectibles); !(i = r()).done; ) {
              var o = i.value;
              if (!Number.isSafeInteger(o.pairCount) || o.pairCount < 0)
                return {
                  ok: !1,
                  error: {
                    code: 'collectible-pair-count-invalid',
                    collectibleId: o.id,
                    requestedPairCount: o.pairCount,
                  },
                };
            }
            var s = (function (e) {
                return !Number.isFinite(e) || e <= 0 ? 0 : Math.floor(e);
              })(n.targetFlowerPairCount),
              f = (function (e) {
                for (var n, i = new Map(), r = 0, o = 0, s = t(e); !(n = s()).done; ) {
                  var a = n.value,
                    l = i.get(a.tileType);
                  l || ((l = []), i.set(a.tileType, l)),
                    l.push(a),
                    l.length % 2 == 0 && (r += 1),
                    (o = Math.max(o, a.tileType));
                }
                return { tilesByType: i, availableFlowerPairCount: r, maxExistingTileType: o };
              })(e),
              v = Math.min(s, f.availableFlowerPairCount),
              _ = new Map(),
              g = [],
              m = n.collectibles.some(function (e) {
                return e.pairCount > 0;
              });
            if (v > 0 || (m && e.length > 0)) {
              var y,
                b = null != (y = n.random) ? y : Math.random,
                w = (function (e, n) {
                  for (var i, r = [], o = t(e); !(i = o()).done; ) {
                    var s = i.value,
                      l = s[0],
                      u = s[1];
                    r.push({ tileType: l, tiles: u, tieBreaker: n() });
                  }
                  return r.sort(a), r;
                })(f.tilesByType, b);
              !(function (e, n, i, r, o) {
                if (0 !== n) {
                  for (
                    var s = (function (e, t) {
                        for (var n = new Map(), i = new Set(), r = 0; r < e; r += 1)
                          for (var o = 0; o < t.length; o += 1) {
                            var s = t[o];
                            if (s && !i.has(o) && 2 === s.tiles.length) {
                              i.add(o), n.set(r, s.tiles);
                              break;
                            }
                          }
                        return { tilesByPairId: n, bucketIndexes: i };
                      })(n, e),
                      a = n - s.tilesByPairId.size,
                      u = [],
                      c = 0;
                    c < e.length;
                    c += 1
                  ) {
                    var f = e[c];
                    f && !s.bucketIndexes.has(c) && u.push(f);
                  }
                  for (
                    var v = (function (e, t, n) {
                        for (var i = [], r = 0; r < e.length; r += 1) {
                          var o,
                            s = e[r],
                            a = null != (o = t[r]) ? o : 0;
                          if (s && 0 !== a) {
                            var l = s.tiles.slice();
                            p(l, n);
                            for (var u = 0; u < 2 * a; u += 1) {
                              var c = l[u];
                              c && i.push(c);
                            }
                          }
                        }
                        return i;
                      })(
                        u,
                        (function (e, n, i, r) {
                          if (0 === n)
                            return e.map(function () {
                              return 0;
                            });
                          var o = new Map();
                          o.set('0:0', {
                            pairCount: 0,
                            fullBucketCount: 0,
                            partialBucketCount: 0,
                            touchedBucketCount: 0,
                            sizeScore: 0,
                            tieScore: 0,
                            consumedPairCounts: [],
                          });
                          for (var s, a = t(e); !(s = a()).done; ) {
                            for (
                              var l,
                                u = s.value,
                                c = new Map(),
                                p = Math.floor(u.tiles.length / 2),
                                f = t(o.values());
                              !(l = f()).done;

                            )
                              for (var v = l.value, _ = Math.min(p, n - v.pairCount), g = 0; g <= _; g += 1) {
                                var m = g > 0,
                                  y = m && g === p && u.tiles.length % 2 == 0,
                                  b = {
                                    pairCount: v.pairCount + g,
                                    fullBucketCount: v.fullBucketCount + (y ? 1 : 0),
                                    partialBucketCount: v.partialBucketCount + (m && !y ? 1 : 0),
                                    touchedBucketCount: v.touchedBucketCount + (m ? 1 : 0),
                                    sizeScore: v.sizeScore + (m ? u.tiles.length : 0),
                                    tieScore: v.tieScore + (m ? u.tieBreaker : 0),
                                    consumedPairCounts: [].concat(v.consumedPairCounts, [g]),
                                  },
                                  w = b.pairCount + ':' + b.fullBucketCount,
                                  S = c.get(w);
                                (!S || d(b, S) < 0) && c.set(w, b);
                              }
                            o = c;
                          }
                          for (var k, C = null, T = t(o.values()); !(k = T()).done; ) {
                            var R = k.value;
                            R.pairCount === n && (null === C || h(R, C, i, r) < 0) && (C = R);
                          }
                          if (null === C)
                            throw new Error(
                              'Flower tile fallback planner could not satisfy a validated pair count.',
                            );
                          return C.consumedPairCounts;
                        })(u, a, n, s.bucketIndexes.size),
                        o,
                      ),
                      _ = 0,
                      g = 0;
                    g < n;
                    g += 1
                  ) {
                    var m = s.tilesByPairId.get(g),
                      y = null != m ? m : v.slice(_, _ + 2);
                    m || (_ += 2), l(g, y, i, r);
                  }
                }
              })(w, v, f.maxExistingTileType, _, b);
              for (var S, k = f.maxExistingTileType + v + 1, C = t(n.collectibles); !(S = C()).done; ) {
                var T = S.value,
                  R = u(w, _, T.pairCount);
                R.pairCount > 0 && (c(R.tiles, k, T.id, _), (k += 1)),
                  g.push({
                    id: T.id,
                    targetPairCount: T.pairCount,
                    appliedPairCount: R.pairCount,
                    targetSatisfied: R.pairCount >= T.pairCount,
                  });
              }
            } else
              for (var I, x = t(n.collectibles); !(I = x()).done; ) {
                var P = I.value;
                g.push({
                  id: P.id,
                  targetPairCount: P.pairCount,
                  appliedPairCount: 0,
                  targetSatisfied: P.pairCount <= 0,
                });
              }
            var A = {
              targetFlowerPairCount: s,
              appliedFlowerPairCount: v,
              availableFlowerPairCount: f.availableFlowerPairCount,
              flowerTargetSatisfied: v >= s,
              collectibles: g,
            };
            return 0 === _.size
              ? { ok: !0, tiles: e, allocation: A }
              : {
                  ok: !0,
                  tiles: e.map(function (e) {
                    var t;
                    return null != (t = _.get(e.id)) ? t : e;
                  }),
                  allocation: A,
                };
          },
          isVitaSpecialTile: function (e) {
            return o(e) || null !== r(e);
          },
        }),
          i._RF.push({}, '88d0crBk/VFYIGLpgYO4UJ+', 'special-tiles', void 0);
        var s = { tiles: [], pairCount: 0 };
        function a(e, t) {
          return e.tiles.length - t.tiles.length || e.tieBreaker - t.tieBreaker || e.tileType - t.tileType;
        }
        function l(e, t, i, r) {
          for (var o = i + e + 1, s = 0; s < t.length; s += 1) {
            var a = t[s];
            a && r.set(a.id, n({}, a, { tileType: o, flowerPairId: e, flowerSide: 0 === s ? 'a' : 'b' }));
          }
        }
        function u(e, n, i) {
          if (0 === i) return s;
          for (
            var r = [],
              o = 0,
              a = 0,
              l = (function (e, n) {
                for (var i, r = [], o = t(e); !(i = o()).done; ) {
                  for (var s, a = i.value, l = [], u = t(a.tiles); !(s = u()).done; ) {
                    var c = s.value;
                    n.has(c.id) || l.push(c);
                  }
                  0 !== l.length && r.push({ tileType: a.tileType, tiles: l, tieBreaker: a.tieBreaker });
                }
                return (
                  r.sort(function (e, t) {
                    return (
                      Math.floor(e.tiles.length / 2) - Math.floor(t.tiles.length / 2) ||
                      e.tieBreaker - t.tieBreaker ||
                      e.tileType - t.tileType
                    );
                  }),
                  r
                );
              })(e, n);
            a < l.length;
            a++
          ) {
            for (var u, c = l[a], d = t(c.tiles); !(u = d()).done; ) {
              var h = u.value;
              r.push(h);
            }
            if (((o += c.tiles.length), Math.floor(o / 2) >= i)) break;
          }
          return { tiles: r, pairCount: Math.floor(o / 2) };
        }
        function c(e, i, r, o) {
          for (var s, a = t(e); !(s = a()).done; ) {
            var l = s.value;
            o.set(l.id, n({}, l, { tileType: i, collectible: r }));
          }
        }
        function d(e, t) {
          return (
            e.partialBucketCount - t.partialBucketCount ||
            e.touchedBucketCount - t.touchedBucketCount ||
            e.sizeScore - t.sizeScore ||
            e.tieScore - t.tieScore ||
            (function (e, t) {
              for (var n = Math.min(e.length, t.length), i = 0; i < n; i += 1) {
                var r,
                  o,
                  s = (null != (r = e[i]) ? r : 0) - (null != (o = t[i]) ? o : 0);
                if (0 !== s) return s;
              }
              return e.length - t.length;
            })(e.consumedPairCounts, t.consumedPairCounts)
          );
        }
        function h(e, t, n, i) {
          return Math.abs(n - i - e.fullBucketCount) - Math.abs(n - i - t.fullBucketCount) || d(e, t);
        }
        function p(e, t) {
          for (var n = e.length - 1; n > 0; n -= 1) {
            var i = Math.min(n, Math.max(0, Math.floor(t() * (n + 1)))),
              r = e[n];
            (e[n] = e[i]), (e[i] = r);
          }
        }
        i._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: collectible-tiles
// uuid: chunks:///_virtual/collectible-tiles.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/collectible-tiles.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      e('getVitaTileCollectibleId', function (e) {
        var t;
        return null != (t = e.collectible) ? t : null;
      }),
        t._RF.push({}, '3b1c9pUbg9NKpx3WKHwttTi', 'collectible-tiles', void 0),
        t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: returned-tile
// uuid: chunks:///_virtual/returned-tile.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./index90.ts, ./layout-config.ts, ./layout-geometry.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/returned-tile.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './index90.ts', './layout-config.ts', './layout-geometry.ts'],
  function (e) {
    var t, n, i, r;
    return {
      setters: [
        function (e) {
          t = e.extends;
        },
        function (e) {
          n = e.cclegacy;
        },
        null,
        function (e) {
          i = e.VITA_LAYOUT_BASE_Z;
        },
        function (e) {
          r = e.isVitaLayoutTileSupportedAtZ;
        },
      ],
      execute: function () {
        e('settleVitaReturnedTile', function (e, n, o) {
          for (var s = e.z; s > i && !r(e, s, n, o); ) s -= 1;
          return s === e.z ? e : t({}, e, { z: s });
        }),
          n._RF.push({}, '910b1RdaIREJIyoJtdoZboX', 'returned-tile', void 0),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: types
// uuid: chunks:///_virtual/types9.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./index14.ts, ./types5.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/types9.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './index14.ts', './types5.ts'],
  function (e) {
    var t, n, i, r, o;
    return {
      setters: [
        function (e) {
          (t = e.inheritsLoose), (n = e.wrapNativeSuper);
        },
        function (e) {
          i = e.cclegacy;
        },
        null,
        function (e) {
          (r = e.DEFAULT_VITA_STASH_CAPACITY), (o = e.DEFAULT_VITA_CLICK_INTERVAL_LIMIT_MS);
        },
      ],
      execute: function () {
        e('createMainLevelNotFoundError', function (e) {
          return new s('main-level-not-found', "Main level '" + e + "' was not found.", { levelNumber: e });
        }),
          i._RF.push({}, '89aa3ySGr5IVqIpY7UrjLAu', 'types', void 0),
          e('MAIN_LEVEL_SESSION_RULES', {
            stashCapacity: r,
            maxClickIntervalMs: o,
            maxFlowerBonusPairCount: 3,
          });
        var s = e(
          'MainLevelDataError',
          (function (e) {
            function n(t, n, i) {
              var r;
              return (
                void 0 === i && (i = {}),
                ((r = e.call(this, n) || this).code = void 0),
                (r.details = void 0),
                (r.name = 'MainLevelDataError'),
                (r.code = t),
                (r.details = i),
                r
              );
            }
            return t(n, e), n;
          })(n(Error)),
        );
        i._RF.pop();
      },
    };
  },
);

System.register("chunks:///_virtual/types5.ts",["cc"],(function(e){var t;return{setters:[function(e){t=e.cclegacy}],execute:function(){t._RF.push({},"60736Pje0ZA050RNjR3S76Q","types",void 0),e("DEFAULT_VITA_STASH_CAPACITY",4),e("DEFAULT_VITA_CLICK_INTERVAL_LIMIT_MS",6e4),t._RF.pop()}}}));
// ------------------------------------------------------------------
// recovered script: hint
// uuid: chunks:///_virtual/hint.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./index90.ts, ./blocker-graph.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/hint.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './index90.ts', './blocker-graph.ts'],
  function (e) {
    var t, n, i, r;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        null,
        function (e) {
          (i = e.buildVitaBlockerGraph), (r = e.isVitaTileClickableByBlockers);
        },
      ],
      execute: function () {
        e({
          findVitaHintCandidates: a,
          hasVitaHintCandidate: function (e) {
            var t = e.state,
              n = e.stashCapacity - t.stashTiles.length;
            return !('playing' !== t.status || n < 1) && (!!s(t, n >= 2) || a(e).length > 0);
          },
          hasVitaImmediatePair: function (e) {
            return 'playing' === e.status && s(e, !0);
          },
        }),
          n._RF.push({}, 'df167TmiANA7YBfKZfh8A7m', 'hint', void 0);
        var o = new Set();
        function s(e, n) {
          for (var i = 0; i < e.remainingTiles.length; i += 1) {
            var r = e.remainingTiles[i];
            if (r && !(e.clickableTileIds.indexOf(r.id) < 0)) {
              for (var o, s = t(e.stashTiles); !(o = s()).done; )
                if (o.value.tileType === r.tileType) return !0;
              if (n)
                for (var a = 0; a < i; a += 1) {
                  var l = e.remainingTiles[a];
                  if (l && l.tileType === r.tileType && e.clickableTileIds.indexOf(l.id) >= 0) return !0;
                }
            }
          }
          return !1;
        }
        function a(e) {
          var n = e.state,
            r = e.layoutConfig,
            o = e.stashCapacity - n.stashTiles.length;
          if ('playing' !== n.status || o < 1) return [];
          var s = (function (e, t, n) {
              var r = new Map(),
                o = new Map();
              return (
                e.remainingTiles.forEach(function (e, t) {
                  r.set(e.id, e), o.set(e.id, t);
                }),
                {
                  state: e,
                  blockerGraph: i(e.remainingTiles, t),
                  tileById: r,
                  tileIndexById: o,
                  budget: n,
                  unlockSetsByTileId: new Map(),
                }
              );
            })(n, r, o),
            a = [];
          return (
            (function (e, n) {
              for (var i, r = t(e.state.remainingTiles); !(i = r()).done; ) {
                var o = i.value,
                  s = _(e.state.stashTiles, o.tileType);
                if (null !== s)
                  for (var a, c = t(u(e, o.id)); !(a = c()).done; ) {
                    var d = a.value;
                    l(e, n, [o.id], [s.id], [d]);
                  }
              }
            })(s, a),
            (function (e, n) {
              if (!(e.budget < 2))
                for (var i = e.state.remainingTiles, r = 0; r < i.length; r += 1)
                  for (var o = i[r], s = r + 1; s < i.length; s += 1) {
                    var a = i[s];
                    if (a.tileType === o.tileType)
                      for (var c, d = t(u(e, o.id)); !(c = d()).done; )
                        for (var h, p = c.value, f = t(u(e, a.id)); !(h = f()).done; ) {
                          var v = h.value;
                          l(e, n, [o.id, a.id], [], [p, v]);
                        }
                  }
            })(s, a),
            (function (e) {
              return e.filter(function (t, n) {
                return !e.some(function (e, i) {
                  return (
                    i !== n &&
                    p(e.removedTileIds, t.removedTileIds) &&
                    e.stashTileIds.every(function (e) {
                      return t.stashTileIds.indexOf(e) >= 0;
                    }) &&
                    (e.removedTileIds.size < t.removedTileIds.size || i < n)
                  );
                });
              });
            })(a)
              .sort(function (e, t) {
                return (function (e, t, n) {
                  var i = t.removedTileIds.size - n.removedTileIds.size;
                  if (0 !== i) return i;
                  var r = t.unlockTileIds.length - n.unlockTileIds.length;
                  if (0 !== r) return r;
                  for (
                    var o = [].concat(t.pairTileIds, t.unlockTileIds),
                      s = [].concat(n.pairTileIds, n.unlockTileIds),
                      a = 0;
                    a < o.length;
                    a += 1
                  ) {
                    var l = v(e, o[a]) - v(e, s[a]);
                    if (0 !== l) return l;
                  }
                  return 0;
                })(s, e, t);
              })
              .map(function (e) {
                return {
                  cost: e.removedTileIds.size,
                  boardTileIds: [].concat(e.pairTileIds, e.unlockTileIds),
                  stashTileIds: e.stashTileIds,
                };
              })
          );
        }
        function l(e, n, i, r, o) {
          for (var s, a = new Set(i), l = t(o); !(s = l()).done; )
            for (var u, c = s.value, d = t(c); !(u = d()).done; ) {
              var p = u.value;
              a.add(p);
            }
          if (
            !(a.size > e.budget) &&
            (function (e, n) {
              for (var i, r = new Map(), o = 0, s = t(e.state.stashTiles); !(i = s()).done; ) {
                var a = i.value;
                r.set(a.tileType, 1);
              }
              for (var l, u = t(n); !(l = u()).done; ) {
                var c,
                  d = f(e, l.value).tileType,
                  h = (null != (c = r.get(d)) ? c : 0) + 1;
                if (h > 2) return !1;
                2 === h && (o += 1), r.set(d, h);
              }
              return 1 === o;
            })(e, a) &&
            (function (e, n) {
              for (var i = new Set(), r = !0; r && i.size < n.size; ) {
                r = !1;
                for (var o, s = t(n); !(o = s()).done; ) {
                  var a = o.value;
                  !i.has(a) && h(e, a, i) && (i.add(a), (r = !0));
                }
              }
              return i.size === n.size;
            })(e, a)
          ) {
            for (var _, g = [], m = t(a); !(_ = m()).done; ) {
              var y = _.value;
              i.indexOf(y) < 0 && g.push(y);
            }
            g.sort(function (t, n) {
              return v(e, t) - v(e, n);
            }),
              n.push({ pairTileIds: i, stashTileIds: r, removedTileIds: a, unlockTileIds: g });
          }
        }
        function u(e, t) {
          var n = e.unlockSetsByTileId.get(t);
          return n || ((n = c(e, t, [t], e.budget - 1)), e.unlockSetsByTileId.set(t, n)), n;
        }
        function c(e, n, i, s) {
          var a = e.blockerGraph.get(n);
          if (!a || r(a)) return [o];
          if (s <= 0) return [];
          for (
            var l,
              u = [],
              h = 0,
              f =
                0 === a.left.length || 0 === a.right.length
                  ? [a.above]
                  : [[].concat(a.above, a.left), [].concat(a.above, a.right)];
            h < f.length;
            h++
          ) {
            for (var v, _ = [o], g = t(f[h]); !(v = g()).done; ) {
              var m = v.value;
              if (i.indexOf(m) >= 0) {
                _ = [];
                break;
              }
              if (0 === (_ = d(_, m, c(e, m, [].concat(i, [m]), s - 1), s)).length) break;
            }
            u.push.apply(u, _);
          }
          return (l = u).filter(function (e, t) {
            return !l.some(function (n, i) {
              return i !== t && p(n, e) && (n.size < e.size || i < t);
            });
          });
        }
        function d(e, n, i, r) {
          for (var o, s = [], a = t(e); !(o = a()).done; )
            for (var l, u = o.value, c = t(i); !(l = c()).done; ) {
              var d = l.value,
                h = new Set(u);
              h.add(n);
              for (var p, f = t(d); !(p = f()).done; ) {
                var v = p.value;
                h.add(v);
              }
              h.size <= r && s.push(h);
            }
          return s;
        }
        function h(e, t, n) {
          var i = e.blockerGraph.get(t);
          if (!i) return !0;
          var r = function (e) {
            return e.every(function (e) {
              return n.has(e);
            });
          };
          return r(i.above) && (r(i.left) || r(i.right));
        }
        function p(e, n) {
          if (e.size > n.size) return !1;
          for (var i, r = t(e); !(i = r()).done; ) {
            var o = i.value;
            if (!n.has(o)) return !1;
          }
          return !0;
        }
        function f(e, t) {
          return e.tileById.get(t);
        }
        function v(e, t) {
          return e.tileIndexById.get(t);
        }
        function _(e, t) {
          var n;
          return null !=
            (n = e.find(function (e) {
              return e.tileType === t;
            }))
            ? n
            : null;
        }
        n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: layout-view-config
// uuid: chunks:///_virtual/layout-view-config.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/layout-view-config.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      e('deriveVitaLayoutViewSpec', function (e, t) {
        var n = e.tileUnits * t.unitWidth,
          i = e.tileUnits * t.unitHeight;
        return {
          tileOccupancyWidth: n,
          tileOccupancyHeight: i,
          layoutOccupancyWidth: e.slotColumns * n,
          layoutOccupancyHeight: e.slotRows * i,
        };
      }),
        t._RF.push({}, 'ba590SxRaxCbriLOvCdX5Q3', 'layout-view-config', void 0),
        e('VITA_LAYOUT_VIEW_CONFIG', {
          unitWidth: 61,
          unitHeight: 69,
          layerOffsetX: -11,
          layerOffsetY: 14,
          maxFitScale: 1.1,
          tileVisualOverflowLeft: 9.5,
          tileVisualOverflowRight: 0,
          tileVisualOverflowBottom: 0,
          tileVisualOverflowTop: 10.5,
        }),
        t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: vita-tile-face-presentation-plan
// uuid: chunks:///_virtual/vita-tile-face-presentation-plan.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./tile-face-resource-config.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/vita-tile-face-presentation-plan.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './tile-face-resource-config.ts'],
  function (e) {
    var t, n, i, r;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        function (t) {
          (i = t.parseVitaTileFaceSpriteFrameAddress),
            (r = t.createVitaTileFaceSpriteFrameAddress),
            e('VITA_TILE_FACE_RESOURCE_COUNT', t.VITA_TILE_FACE_RESOURCE_COUNT);
        },
      ],
      execute: function () {
        function o(e) {
          for (var n, i = new Set(), r = t(e); !(n = r()).done; ) {
            var o = n.value;
            Number.isInteger(o.tileType) && o.tileType > 0 && i.add(o.tileType);
          }
          for (var s, a = [], l = t(i); !(s = l()).done; ) {
            var u = s.value;
            a.push(u);
          }
          return a.sort(d);
        }
        function s(e, t) {
          for (var n = 0; n < e.logicalTileTypes.length; n += 1) if (e.logicalTileTypes[n] === t) return n;
          return null;
        }
        function a(e, t) {
          var n,
            i = s(e, t);
          return null === i ? null : null != (n = e.faceSpriteFrameAddresses[i]) ? n : null;
        }
        function l(e, t) {
          return t.count - e.count;
        }
        function u(e, t) {
          for (var n = e.length - 1; n > 0; n -= 1) {
            var i = c(n, t),
              r = e[n];
            (e[n] = e[i]), (e[i] = r);
          }
        }
        function c(e, t) {
          var n = t(),
            i = Math.floor(n * (e + 1));
          return Math.min(e, Math.max(0, i));
        }
        function d(e, t) {
          return e - t;
        }
        e({
          createVitaTileFaceLogicalTileTypes: o,
          createVitaTileFacePresentationPlan: function (e, t) {
            return { logicalTileTypes: o(e), faceSpriteFrameAddresses: t };
          },
          createVitaTileFaceSpriteFrameAddressMap: function (e) {
            for (
              var n,
                i,
                r,
                s = null != (n = e.random) ? n : Math.random,
                a = o(e.tiles),
                c = [],
                d = new Set(),
                h = [],
                p = 0;
              p < a.length;
              p += 1
            ) {
              var f,
                v = null == (f = e.fixedFaceSpriteFrameAddressesByTileType) ? void 0 : f.get(a[p]);
              c.push(v), void 0 === v ? h.push(p) : d.add(v);
            }
            var _ = [].concat(null != (i = e.mostFrequentFaceSpriteFrameAddresses) ? i : []),
              g = [].concat(null != (r = e.leastFrequentFaceSpriteFrameAddresses) ? r : []);
            if (_.length + g.length > h.length)
              throw new Error(
                'Prioritized vita tile face count must not exceed the unfixed logical tile type count.',
              );
            var m = (function (e, n, i, r) {
              for (var o, s = new Map(), a = t(e); !(o = a()).done; ) {
                var c,
                  d = o.value;
                s.set(d.tileType, (null != (c = s.get(d.tileType)) ? c : 0) + 1);
              }
              for (var h, p = [], f = t(i); !(h = f()).done; ) {
                var v,
                  _ = h.value;
                p.push({ slot: _, count: null != (v = s.get(n[_])) ? v : 0 });
              }
              return (
                u(p, r),
                p.sort(l),
                p.map(function (e) {
                  return e.slot;
                })
              );
            })(e.tiles, a, h, s);
            u(_, s), u(g, s);
            for (var y = 0; y < _.length; y += 1) (c[m[y]] = _[y]), d.add(_[y]);
            for (var b = 0; b < g.length; b += 1) (c[m[m.length - g.length + b]] = g[b]), d.add(g[b]);
            var w = e.fallbackFaceSpriteFrameAddresses.filter(function (e) {
                return !d.has(e);
              }),
              S = 0;
            u(w, s);
            for (var k = 0, C = h; k < C.length; k++) {
              var T = C[k];
              void 0 === c[T] && S < w.length && ((c[T] = w[S]), (S += 1));
            }
            return c;
          },
          rebindVitaTileFacePresentationPlan: function (e, n) {
            for (var o, s = [], a = t(e.faceSpriteFrameAddresses); !(o = a()).done; ) {
              var l = o.value;
              if (void 0 !== l) {
                var u = i(l);
                s.push(null === u ? l : r(n, u));
              } else s.push(void 0);
            }
            return { logicalTileTypes: e.logicalTileTypes, faceSpriteFrameAddresses: s };
          },
          resolveVitaTileFaceAddress: a,
          resolveVitaTileFaceShuffleSlots: function (e, n, i) {
            for (var r, o = new Set(), a = [], l = t(i); !(r = l()).done; ) {
              var u = r.value;
              o.add(u.tileType);
            }
            for (var c, d = t(n); !(c = d()).done; ) {
              var h = c.value.tileType;
              if (!o.has(h)) {
                o.add(h);
                var p = s(e, h);
                null !== p && void 0 !== e.faceSpriteFrameAddresses[p] && a.push(p);
              }
            }
            return a;
          },
          resolveVitaTileFaceSlot: s,
          resolveVitaTileFaceType: function (e, t) {
            return i(a(e, t));
          },
          shuffleVitaTileFaceSpriteFrameAddressMap: function (e, t) {
            for (
              var n,
                i = null != (n = t.random) ? n : Math.random,
                r = new Set(t.shuffleSlots),
                o = [].concat(e),
                s = [],
                a = [],
                l = 0;
              l < e.length;
              l += 1
            )
              if (r.has(l)) {
                var c = e[l];
                void 0 !== c && (s.push(l), a.push(c));
              }
            u(a, i);
            for (var d = 0; d < s.length; d += 1) o[s[d]] = a[d];
            return o;
          },
        }),
          n._RF.push({}, 'd20a0LpHxZICJaA+s2TvvPM', 'vita-tile-face-presentation-plan', void 0),
          n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: tile-face-resource-config
// uuid: chunks:///_virtual/tile-face-resource-config.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/tile-face-resource-config.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc'],
  function (e) {
    var t, n;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
      ],
      execute: function () {
        e({
          createVitaExtraTileFaceSpriteFrameAddress: p,
          createVitaExtraTileFaceSpriteFrameAddresses: function (e) {
            for (var n, i = [], r = t(e); !(n = r()).done; ) {
              var o = n.value;
              i.push(p(o));
            }
            return i;
          },
          createVitaTileFaceSeriesSpriteFrameAddresses: d,
          createVitaTileFaceSpriteFrameAddress: c,
          createVitaTileSkinBodySpriteFrameAddressPairs: function (e) {
            var t = e.tileBodyResourceSeries;
            !(function (e) {
              if (!e.backAddressPrefix || !e.blankAddressPrefix)
                throw new Error('Vita tile body series address prefixes must not be empty.');
              if (!Number.isSafeInteger(e.resourceCount) || e.resourceCount <= 0)
                throw new Error('Vita tile body series resource count must be a positive safe integer.');
            })(t);
            for (var n = [], r = 1; r <= t.resourceCount; r += 1)
              n.push({
                blankSpriteFrameAddress: '' + t.blankAddressPrefix + r + i,
                backSpriteFrameAddress: '' + t.backAddressPrefix + r + i,
              });
            return n;
          },
          createVitaTileSkinFaceSpriteFrameAddresses: function (e) {
            return d(e.faceResourceSeries);
          },
          createVitaTileSkinResources: function (e) {
            return {
              id: e,
              faceResourceSeries: { addressPrefix: 'vita-tile-face-' + e + '-', resourceCount: s },
              tileBodyResourceSeries: {
                backAddressPrefix: 'vita-tile-back-' + e + '-',
                blankAddressPrefix: 'vita-tile-blank-' + e + '-',
                resourceCount: a,
              },
            };
          },
          isVitaExtraTileFaceResourceId: h,
          parseVitaExtraTileFaceSpriteFrameAddress: function (e) {
            if (!e || !e.startsWith(r) || !e.endsWith(i)) return null;
            var t = e.slice(r.length, e.length - i.length),
              n = Number(t);
            return String(n) === t && h(n) ? n : null;
          },
          parseVitaTileFaceSpriteFrameAddress: function (e) {
            if (!e) return null;
            var t = o.exec(e),
              n = null == t ? void 0 : t[1];
            if (!n) return null;
            var i = Number(n);
            return Number.isSafeInteger(i) && i >= 1 && i <= s ? i : null;
          },
        }),
          n._RF.push({}, 'd93deuLqgJAprjpT/4MCZ1N', 'tile-face-resource-config', void 0);
        var i = '/spriteFrame',
          r = 'vita-extra-tile-face-',
          o = /^vita-tile-face-[a-z0-9]+(?:-[a-z0-9]+)*-(\d+)\/spriteFrame$/,
          s = e('VITA_TILE_FACE_RESOURCE_COUNT', 42),
          a = e('VITA_TILE_BODY_RESOURCE_COUNT', 5),
          l = e(
            'VITA_EXTRA_TILE_FACE_RESOURCE_IDS',
            [
              101, 102, 103, 104, 105, 106, 107, 108, 109, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210,
              211, 212, 301, 302, 303, 304, 305, 306, 307, 308, 309, 310, 311, 312, 313, 401, 402, 403, 404,
              405, 406, 407, 408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 501, 502, 503, 504, 505, 506,
              507, 508, 509, 510, 511, 512, 601, 602, 603, 604, 605, 606, 607, 701, 702, 703, 704, 705, 706,
              707, 708, 709, 710, 801, 802, 803, 804, 805, 806, 807, 808, 809, 810, 901, 902, 903, 904, 905,
              906, 907, 908, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1101,
              1102, 1103, 1104, 1105, 1106, 1107, 1108, 1109, 1110, 1201, 1202, 1203, 1204, 1205, 1206, 1301,
              1302, 1303, 1304, 1305, 1306, 1401, 1402, 1403, 1404, 1405, 1406, 1407,
            ],
          ),
          u = new Set(l);
        function c(e, t) {
          return '' + e.addressPrefix + t + i;
        }
        function d(e) {
          !(function (e) {
            if (!e.addressPrefix) throw new Error('Vita tile face series address prefix must not be empty.');
            if (!Number.isSafeInteger(e.resourceCount) || e.resourceCount <= 0)
              throw new Error('Vita tile face series resource count must be a positive safe integer.');
          })(e);
          for (var t = [], n = 1; n <= e.resourceCount; n += 1) t.push(c(e, n));
          return t;
        }
        function h(e) {
          return u.has(e);
        }
        function p(e) {
          return 'vita-extra-tile-face-' + e + i;
        }
        n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: main-level-config
// uuid: chunks:///_virtual/main-level-config.ts
// deps: cc, ./main-level-thresholds.ts, ./types9.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/main-level-config.ts',
  ['cc', './main-level-thresholds.ts', './types9.ts'],
  function (e) {
    var t, n, i;
    return {
      setters: [
        function (e) {
          t = e.cclegacy;
        },
        function (e) {
          n = e.MAIN_LEVEL_LAST_GUIDE_LEVEL_NUMBER;
        },
        function (e) {
          i = e.createMainLevelNotFoundError;
        },
      ],
      execute: function () {
        e('createMainLevelsTableExtension', function (e) {
          return {
            createCatalog: function (t, r) {
              return (function (e, t, r) {
                var o,
                  s = e.rows[0],
                  a = e.count,
                  l = a - t + 1,
                  u = null != (o = null == r ? void 0 : r.merged) ? o : null;
                function c(e) {
                  return (
                    (function (e) {
                      if (
                        !(function (e) {
                          return Number.isSafeInteger(e) && e > 0;
                        })(e)
                      )
                        throw i(e);
                    })(e),
                    !!u && e <= n
                  );
                }
                function d(n) {
                  var i;
                  if (c(n)) return u;
                  var o = null != (i = null == r ? void 0 : r.separate.get(n)) ? i : e.get(n);
                  if (o) return o;
                  var s = t + ((n - a - 1) % l);
                  return e.get(s);
                }
                return {
                  getLevelConfig: d,
                  usesLaunchGuide: c,
                  getFirstLevelNumber: function () {
                    return s.levelNumber;
                  },
                  getNextLevelNumber: function (e) {
                    return d(e), c(e) ? n + 1 : e + 1;
                  },
                  getPreviousLevelNumber: function (e) {
                    return d(e), e > s.levelNumber ? e - 1 : null;
                  },
                };
              })(e, t, r);
            },
          };
        }),
          t._RF.push({}, '7f2e3lowNJJm4QI4yOW5lg1', 'main-level-config', void 0),
          t._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: main-level-thresholds
// uuid: chunks:///_virtual/main-level-thresholds.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/main-level-thresholds.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      t._RF.push({}, '7c7c6C4XadM3Lc61cOxqEmm', 'main-level-thresholds', void 0);
      var n = e('MAIN_LEVEL_LAST_GUIDE_LEVEL_NUMBER', 2);
      e('MAIN_LEVEL_STREAK_FIRST_COUNTED_LEVEL_NUMBER', n + 1), t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: flower-tile-resource-config
// uuid: chunks:///_virtual/flower-tile-resource-config.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/flower-tile-resource-config.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      e('createRandomVitaFlowerTileResourceProfile', function (e, t) {
        var o = Math.min(r, Math.max(0, Math.floor(e)));
        if (0 === o) return null;
        for (var s = i.slice(), a = s.length - 1; a > 0; a -= 1) {
          var l = Math.min(a, Math.max(0, Math.floor(t() * (a + 1)))),
            u = s[a];
          (s[a] = s[l]), (s[l] = u);
        }
        return {
          bodySpriteFrameAddressOverride: { blankSpriteFrameAddress: n, backSpriteFrameAddress: n },
          pairs: s.slice(0, o),
        };
      }),
        t._RF.push({}, 'c0786j/b35MILLiwFkWYsoE', 'flower-tile-resource-config', void 0);
      var n = e('VITA_FLOWER_TILE_BODY_SPRITE_FRAME_ADDRESS', 'vita-flower-tile-background/spriteFrame'),
        i =
          (e('VITA_FLOWER_BONUS_ELIMINATION_EFFECT_NAME', 'fx-posui-hanafuda'),
          e('VITA_FLOWER_ROBBIN_EFFECT_NAME', 'fx-flower-robbin'),
          e('VITA_FLOWER_TILE_RESOURCE_PAIRS', [o(1), o(2), o(3), o(4), o(5)])),
        r = e('VITA_FLOWER_TILE_MAX_PAIR_COUNT', i.length);
      function o(e) {
        var t = 'vita-flower-tile-face-' + (e < 10 ? '00' + e : e < 100 ? '0' + e : '' + e);
        return {
          resourceId: e,
          aFaceSpriteFrameAddress: t + '-a/spriteFrame',
          bFaceSpriteFrameAddress: t + '-b/spriteFrame',
        };
      }
      t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: vita-victory-prompt
// uuid: chunks:///_virtual/vita-victory-prompt.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./entry-config.ts, ./vita-victory-stat-rules.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/vita-victory-prompt.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './entry-config.ts', './vita-victory-stat-rules.ts'],
  function (e) {
    var t, n, i, r, o, s, a, l, u;
    return {
      setters: [
        function (e) {
          t = e.createForOfIteratorHelperLoose;
        },
        function (e) {
          n = e.cclegacy;
        },
        function (e) {
          i = e.VitaVictoryPromptTypeConfig;
        },
        function (e) {
          (r = e.isVitaVictoryScoreThresholdReached),
            (o = e.isVitaVictoryComboThresholdReached),
            (s = e.isVitaVictoryTimeThresholdReached),
            (a = e.isVitaVictoryScoreImproved),
            (l = e.isVitaVictoryComboImproved),
            (u = e.isVitaVictoryTimeImproved);
        },
      ],
      execute: function () {
        e({
          resolveVitaVictoryPromptBadgeIcon: p,
          resolveVitaVictoryPromptType: h,
          selectVitaVictoryPrompt: function (e, t) {
            return d.select(e, t);
          },
        }),
          n._RF.push({}, '24f49gkz0RJe4kKrnpdmHgR', 'vita-victory-prompt', void 0);
        var c = e(
            'VitaVictoryPromptSelector',
            (function () {
              function e() {
                this._nextIndexes = new Map();
              }
              var n = e.prototype;
              return (
                (n.select = function (e, t) {
                  var n = h(e),
                    i = this._selectCopy(n, t);
                  return { type: n, titleText: i.titleText, messageText: i.messageText, badgeIcon: p(n) };
                }),
                (n._selectCopy = function (e, n) {
                  var i,
                    r = n.getAllByType(e),
                    o = (function (e) {
                      for (var n, i = 0, r = t(e); !(n = r()).done; ) {
                        var o = n.value;
                        o.enabled && (i += Math.max(o.titleTexts.length, o.messageTexts.length));
                      }
                      return i;
                    })(r),
                    s = null != (i = this._nextIndexes.get(e)) ? i : 0;
                  return (
                    this._nextIndexes.set(e, (s + 1) % o),
                    (function (e, n) {
                      for (var i, r = n, o = t(e); !(i = o()).done; ) {
                        var s = i.value;
                        if (s.enabled) {
                          var a = Math.max(s.titleTexts.length, s.messageTexts.length);
                          if (r < a)
                            return {
                              titleText: s.titleTexts[r % s.titleTexts.length],
                              messageText: s.messageTexts[r % s.messageTexts.length],
                            };
                          r -= a;
                        }
                      }
                      throw new Error("Vita victory prompt copy index '" + n + "' is out of range.");
                    })(r, s % o)
                  );
                }),
                e
              );
            })(),
          ),
          d = e('defaultVitaVictoryPromptSelector', new c());
        function h(e) {
          var t,
            n,
            c,
            d,
            h,
            p = e.resultStats,
            f = null != (t = e.thresholds) ? t : null,
            v = null != (n = e.previousResultStats) ? n : null;
          return r(p.score, null != (c = null == f ? void 0 : f.scoreThreshold) ? c : null)
            ? i.HighScore
            : o(p.maxComboCount, null != (d = null == f ? void 0 : f.comboThreshold) ? d : null)
              ? i.HighCombo
              : s(p.elapsedMs, null != (h = null == f ? void 0 : f.timeThresholdSeconds) ? h : null)
                ? i.FastTime
                : null !== v && a(p.score, v.score)
                  ? i.ScoreImproved
                  : null !== v && l(p.maxComboCount, v.maxComboCount)
                    ? i.ComboImproved
                    : null !== v && u(p.elapsedMs, v.elapsedMs)
                      ? i.TimeImproved
                      : i.Encouragement;
        }
        function p(e) {
          switch (e) {
            case i.HighScore:
              return { badge: 'score', icon: 'good' };
            case i.HighCombo:
              return { badge: 'combo', icon: 'good' };
            case i.FastTime:
              return { badge: 'time', icon: 'good' };
            case i.ScoreImproved:
              return { badge: 'score', icon: 'arrow' };
            case i.ComboImproved:
              return { badge: 'combo', icon: 'arrow' };
            case i.TimeImproved:
              return { badge: 'time', icon: 'arrow' };
            case i.Encouragement:
              return null;
          }
        }
        n._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: entry-config
// uuid: chunks:///_virtual/entry-config.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./index19.ts, ./main-level-config.ts, ./theme-config.ts, ./binary-reader.ts, ./config-table.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/entry-config.ts',
  [
    './rollupPluginModLoBabelHelpers.js',
    'cc',
    './index19.ts',
    './main-level-config.ts',
    './theme-config.ts',
    './binary-reader.ts',
    './config-table.ts',
  ],
  function (e) {
    var t, n, i, r, o, s, a, l, u, c, d, h;
    return {
      setters: [
        function (e) {
          (t = e.inheritsLoose), (n = e.assertThisInitialized), (i = e.createForOfIteratorHelperLoose);
        },
        function (e) {
          r = e.cclegacy;
        },
        null,
        function (e) {
          o = e.createMainLevelsTableExtension;
        },
        function (e) {
          s = e.createMainLevelThemeSkinsTableExtension;
        },
        function (e) {
          (a = e.ConfigBinaryReader), (l = e.ConfigDeltaBinaryReader);
        },
        function (e) {
          (u = e.applyConfigMapDelta),
            (c = e.ConfigKeyedTable),
            (d = e.ConfigNonUniqueIndex),
            (h = e.ConfigTable);
        },
      ],
      execute: function () {
        r._RF.push({}, '9619erOdSBKv4onlMQ4pwQI', 'entry-config', void 0);
        var p = Symbol('config-extension-deferred');
        function f(e, t) {
          for (var n, r = i(Reflect.ownKeys(t)); !(n = r()).done; ) {
            var o = n.value,
              s = Object.getOwnPropertyDescriptor(t, o);
            s && Object.defineProperty(e, o, s);
          }
        }
        var v = e('JigsawLevelConfigRow', function (e, t, n, i) {
            (this.id = void 0),
              (this.name = void 0),
              (this.pictureSpriteFrameAddress = void 0),
              (this.rewards = void 0),
              (this.id = e),
              (this.name = t),
              (this.pictureSpriteFrameAddress = n),
              (this.rewards = i);
          }),
          _ = e('ApplicationSettingsConfig', function (e, t, n, i, r, o, s, a, l, u) {
            (this.mainLevel = void 0),
              (this.dailyShare = void 0),
              (this.favoriteReward = void 0),
              (this.sidebarRevisit = void 0),
              (this.addDesktopReward = void 0),
              (this.feedSubscription = void 0),
              (this.startup = void 0),
              (this.jigsaw = void 0),
              (this.limitedTimePack = void 0),
              (this.challenge = void 0),
              (this.mainLevel = e),
              (this.dailyShare = t),
              (this.favoriteReward = n),
              (this.sidebarRevisit = i),
              (this.addDesktopReward = r),
              (this.feedSubscription = o),
              (this.startup = s),
              (this.jigsaw = a),
              (this.limitedTimePack = l),
              (this.challenge = u);
          }),
          g = e('ChallengeSettingsConfig', function (e, t) {
            (this.mode = void 0),
              (this.idleDemotionPeriods = void 0),
              (this.mode = e),
              (this.idleDemotionPeriods = t);
          }),
          m = e(
            'ChallengeModeConfig',
            (function (e) {
              return (e.Classic = 'classic'), (e.League = 'league'), e;
            })({}),
          ),
          y = e('LimitedTimePackSettingsConfig', function (e, t, n, i, r, o) {
            (this.displayName = void 0),
              (this.valueText = void 0),
              (this.multiplierText = void 0),
              (this.totalPropCountLessThan = void 0),
              (this.autoOpenOnClaimable = void 0),
              (this.subsequentCyclesEnabled = void 0),
              (this.displayName = e),
              (this.valueText = t),
              (this.multiplierText = n),
              (this.totalPropCountLessThan = i),
              (this.autoOpenOnClaimable = r),
              (this.subsequentCyclesEnabled = o);
          }),
          b = e('DailyShareSettingsConfig', function (e) {
            (this.rewards = void 0), (this.rewards = e);
          }),
          w = e('FavoriteRewardSettingsConfig', function (e) {
            (this.rewards = void 0), (this.rewards = e);
          }),
          S = e('SidebarRevisitSettingsConfig', function (e) {
            (this.rewards = void 0), (this.rewards = e);
          }),
          k = e('AddDesktopRewardSettingsConfig', function (e) {
            (this.rewards = void 0), (this.rewards = e);
          }),
          C = e('FeedSubscriptionSettingsConfig', function (e, t) {
            (this.rewards = void 0), (this.prompt = void 0), (this.rewards = e), (this.prompt = t);
          }),
          T = e('FeedSubscriptionPromptSettingsConfig', function (e, t) {
            (this.intervalLevels = void 0),
              (this.maxPrompts = void 0),
              (this.intervalLevels = e),
              (this.maxPrompts = t);
          }),
          R = e('ApplicationStartupSettingsConfig', function (e) {
            (this.loading = void 0), (this.loading = e);
          }),
          I = e('StartLoadingSettingsConfig', function (e) {
            (this.minimumDurationSeconds = void 0), (this.minimumDurationSeconds = e);
          }),
          x = e('MainLevelDivineMoveSettingsConfig', function (e, t) {
            (this.cooldownSteps = void 0),
              (this.minMoveIntervalMs = void 0),
              (this.cooldownSteps = e),
              (this.minMoveIntervalMs = t);
          }),
          P = e('MainLevelSettingsConfig', function (e, t, n, i, r, o, s, a, l) {
            (this.divineMove = void 0),
              (this.progression = void 0),
              (this.stamina = void 0),
              (this.revive = void 0),
              (this.completionReward = void 0),
              (this.flowerTile = void 0),
              (this.jigsawTile = void 0),
              (this.guide = void 0),
              (this.blockedTileDimMode = void 0),
              (this.divineMove = e),
              (this.progression = t),
              (this.stamina = n),
              (this.revive = i),
              (this.completionReward = r),
              (this.flowerTile = o),
              (this.jigsawTile = s),
              (this.guide = a),
              (this.blockedTileDimMode = l);
          }),
          A = e('MainLevelProgressionSettingsConfig', function (e) {
            (this.cycleSourceStartLevelNumber = void 0), (this.cycleSourceStartLevelNumber = e);
          }),
          E = e('MainLevelStaminaSettingsConfig', function (e, t, n, i, r, o) {
            (this.mode = void 0),
              (this.limit = void 0),
              (this.recoveryIntervalMinutes = void 0),
              (this.recoveryAmount = void 0),
              (this.dailyLimit = void 0),
              (this.freeMaxLevelNumber = void 0),
              (this.mode = e),
              (this.limit = t),
              (this.recoveryIntervalMinutes = n),
              (this.recoveryAmount = i),
              (this.dailyLimit = r),
              (this.freeMaxLevelNumber = o);
          }),
          L = e('MainLevelReviveSettingsConfig', function (e) {
            (this.freeMaxLevelNumber = void 0), (this.freeMaxLevelNumber = e);
          }),
          F = e('MainLevelCompletionRewardSettingsConfig', function (e, t) {
            (this.levelInterval = void 0),
              (this.rewards = void 0),
              (this.levelInterval = e),
              (this.rewards = t);
          }),
          M = e('MainLevelFlowerTileSettingsConfig', function (e, t) {
            (this.minPairCount = void 0),
              (this.maxPairCount = void 0),
              (this.minPairCount = e),
              (this.maxPairCount = t);
          }),
          D = e('MainLevelJigsawTileSettingsConfig', function (e, t) {
            (this.minPairCount = void 0),
              (this.maxPairCount = void 0),
              (this.minPairCount = e),
              (this.maxPairCount = t);
          }),
          N = e('MainLevelGuideSettingsConfig', function (e, t, n, i, r, o, s) {
            (this.unlockBlockedTrigger = void 0),
              (this.dragReveal = void 0),
              (this.cooldownSteps = void 0),
              (this.propRewardMode = void 0),
              (this.hint = void 0),
              (this.undo = void 0),
              (this.shuffle = void 0),
              (this.unlockBlockedTrigger = e),
              (this.dragReveal = t),
              (this.cooldownSteps = n),
              (this.propRewardMode = i),
              (this.hint = r),
              (this.undo = o),
              (this.shuffle = s);
          }),
          V = e('MainLevelDragRevealGuideSettingsConfig', function (e, t, n, i, r, o, s) {
            (this.enabled = void 0),
              (this.firstEnabledLevelNumber = void 0),
              (this.perAttemptLimit = void 0),
              (this.lifetimeLimit = void 0),
              (this.durationSeconds = void 0),
              (this.requiredDragCount = void 0),
              (this.minDragDistanceUi = void 0),
              (this.enabled = e),
              (this.firstEnabledLevelNumber = t),
              (this.perAttemptLimit = n),
              (this.lifetimeLimit = i),
              (this.durationSeconds = r),
              (this.requiredDragCount = o),
              (this.minDragDistanceUi = s);
          }),
          B = e('FunctionUnlockConfigRow', function (e, t) {
            (this.id = void 0),
              (this.unlockAfterCompletedLevelNumber = void 0),
              (this.id = e),
              (this.unlockAfterCompletedLevelNumber = t);
          }),
          O = e(
            'FunctionUnlockIdConfig',
            (function (e) {
              return (
                (e.FlowerTile = 'flowerTile'),
                (e.LuckyChallenge = 'luckyChallenge'),
                (e.DailyCheckIn = 'dailyCheckIn'),
                (e.DailyShare = 'dailyShare'),
                (e.FavoriteReward = 'favoriteReward'),
                (e.OnlineLeaderboard = 'onlineLeaderboard'),
                (e.Jigsaw = 'jigsaw'),
                (e.LimitedTimePack = 'limitedTimePack'),
                (e.SidebarRevisit = 'sidebarRevisit'),
                (e.AddDesktopReward = 'addDesktopReward'),
                (e.FeedSubscription = 'feedSubscription'),
                (e.MiniGames = 'miniGames'),
                e
              );
            })({}),
          );
        function U(e) {
          var t = e.readUint32();
          switch (t) {
            case 1:
              return O.FlowerTile;
            case 2:
              return O.LuckyChallenge;
            case 3:
              return O.DailyCheckIn;
            case 4:
              return O.DailyShare;
            case 5:
              return O.FavoriteReward;
            case 6:
              return O.OnlineLeaderboard;
            case 7:
              return O.Jigsaw;
            case 8:
              return O.LimitedTimePack;
            case 9:
              return O.SidebarRevisit;
            case 10:
              return O.AddDesktopReward;
            case 11:
              return O.FeedSubscription;
            case 12:
              return O.MiniGames;
            default:
              return e.failValue('Unknown FunctionUnlockIdConfig wire id ' + String(t) + '.');
          }
        }
        var H = e('LimitedTimePackConfigRow', function (e, t, n, i, r) {
            (this.id = void 0),
              (this.rewards = void 0),
              (this.lockSeconds = void 0),
              (this.claimHours = void 0),
              (this.cooldownHours = void 0),
              (this.id = e),
              (this.rewards = t),
              (this.lockSeconds = n),
              (this.claimHours = i),
              (this.cooldownHours = r);
          }),
          z = e(
            'LimitedTimePackCycleIdConfig',
            (function (e) {
              return (e.First = 'first'), (e.Subsequent = 'subsequent'), e;
            })({}),
          );
        function W(e) {
          var t = e.readUint32();
          switch (t) {
            case 1:
              return z.First;
            case 2:
              return z.Subsequent;
            default:
              return e.failValue('Unknown LimitedTimePackCycleIdConfig wire id ' + String(t) + '.');
          }
        }
        var G = e(
            'MainLevelPropGuideRewardModeConfig',
            (function (e) {
              return (e.Grant = 'grant'), (e.FreeUse = 'free-use'), e;
            })({}),
          ),
          q = e(
            'MainLevelBlockedTileDimModeConfig',
            (function (e) {
              return (e.None = 'none'), (e.OnReject = 'on-reject'), (e.Always = 'always'), e;
            })({}),
          ),
          j = e(
            'MainLevelUnlockBlockedTriggerConfig',
            (function (e) {
              return (e.Entry = 'entry'), (e.BlockedInput = 'blocked-input'), e;
            })({}),
          ),
          K = e(
            'MainLevelStaminaModeConfig',
            (function (e) {
              return (e.Daily = 'daily'), (e.Timed = 'timed'), e;
            })({}),
          ),
          J = e(
            'MainLevelFixedTileFaceSource',
            (function (e) {
              return (e.Skin = 'skin'), (e.Extra = 'extra'), e;
            })({}),
          ),
          Y = e('MainLevelFixedTileFaceConfig', function (e, t, n) {
            (this.tileType = void 0),
              (this.source = void 0),
              (this.resourceId = void 0),
              (this.tileType = e),
              (this.source = t),
              (this.resourceId = n);
          }),
          X = e(
            'MainLevelVictoryResultMode',
            (function (e) {
              return (e.Show = 'show'), (e.Skip = 'skip'), e;
            })({}),
          );
        function Z(e) {
          var t = e.readUint32();
          switch (t) {
            case 1:
              return X.Show;
            case 2:
              return X.Skip;
            default:
              return e.failValue('Unknown MainLevelVictoryResultMode wire id ' + String(t) + '.');
          }
        }
        var Q = e(
            'VitaPropKindConfig',
            (function (e) {
              return (e.Shuffle = 'shuffle'), (e.Hint = 'hint'), (e.Undo = 'undo'), e;
            })({}),
          ),
          $ = e(
            'VitaVictoryPromptTypeConfig',
            (function (e) {
              return (
                (e.HighScore = 'high-score'),
                (e.HighCombo = 'high-combo'),
                (e.FastTime = 'fast-time'),
                (e.ScoreImproved = 'score-improved'),
                (e.ComboImproved = 'combo-improved'),
                (e.TimeImproved = 'time-improved'),
                (e.Encouragement = 'encouragement'),
                e
              );
            })({}),
          ),
          ee = e(
            'MainLevelThemeSkinKindConfig',
            (function (e) {
              return (e.Tile = 'tile'), (e.Background = 'background'), e;
            })({}),
          );
        function te(e) {
          var t = e.readUint32();
          switch (t) {
            case 1:
              return ee.Tile;
            case 2:
              return ee.Background;
            default:
              return e.failValue('Unknown MainLevelThemeSkinKindConfig wire id ' + String(t) + '.');
          }
        }
        var ne = e('VitaTileConfig', function (e, t, n, i, r) {
            (this.id = void 0),
              (this.x = void 0),
              (this.y = void 0),
              (this.z = void 0),
              (this.tileType = void 0),
              (this.id = e),
              (this.x = t),
              (this.y = n),
              (this.z = i),
              (this.tileType = r);
          }),
          ie = e('MainLevelVictoryThresholdsConfig', function (e, t, n) {
            (this.timeThresholdSeconds = void 0),
              (this.scoreThreshold = void 0),
              (this.comboThreshold = void 0),
              (this.timeThresholdSeconds = e),
              (this.scoreThreshold = t),
              (this.comboThreshold = n);
          }),
          re = e('MainLevelThemeSkinConfigRow', function (e, t, n, i) {
            (this.id = void 0),
              (this.kind = void 0),
              (this.displayName = void 0),
              (this.unlockAfterCompletedLevelNumber = void 0),
              (this.id = e),
              (this.kind = t),
              (this.displayName = n),
              (this.unlockAfterCompletedLevelNumber = i);
          }),
          oe = e(
            'LaunchGuideLevelReplaceConfig',
            (function (e) {
              return (e.Merged = 'merged'), (e.Level1 = 'level-1'), (e.Level2 = 'level-2'), e;
            })({}),
          );
        function se(e) {
          var t = e.readUint32();
          switch (t) {
            case 1:
              return oe.Merged;
            case 2:
              return oe.Level1;
            case 3:
              return oe.Level2;
            default:
              return e.failValue('Unknown LaunchGuideLevelReplaceConfig wire id ' + String(t) + '.');
          }
        }
        var ae = e('LaunchGuideLevelConfigRow', function (e, t, n, i, r, o, s, a, l, u, c, d, h) {
            (this.id = void 0),
              (this.marker = void 0),
              (this.replace = void 0),
              (this.victoryThresholds = void 0),
              (this.victoryResultMode = void 0),
              (this.introPromptIds = void 0),
              (this.coveredTileRate = void 0),
              (this.coveredTileProgressStart = void 0),
              (this.coveredTileProgressEnd = void 0),
              (this.mostFrequentExtraTileFaceIds = void 0),
              (this.leastFrequentExtraTileFaceIds = void 0),
              (this.fixedTileFaces = void 0),
              (this.tiles = void 0),
              (this.id = e),
              (this.marker = t),
              (this.replace = n),
              (this.victoryThresholds = i),
              (this.victoryResultMode = r),
              (this.introPromptIds = o),
              (this.coveredTileRate = s),
              (this.coveredTileProgressStart = a),
              (this.coveredTileProgressEnd = l),
              (this.mostFrequentExtraTileFaceIds = u),
              (this.leastFrequentExtraTileFaceIds = c),
              (this.fixedTileFaces = d),
              (this.tiles = h);
          }),
          le = e('MainLevelConfigRow', function (e, t, n, i, r, o, s, a, l, u, c) {
            (this.levelNumber = void 0),
              (this.victoryThresholds = void 0),
              (this.victoryResultMode = void 0),
              (this.introPromptIds = void 0),
              (this.coveredTileRate = void 0),
              (this.coveredTileProgressStart = void 0),
              (this.coveredTileProgressEnd = void 0),
              (this.mostFrequentExtraTileFaceIds = void 0),
              (this.leastFrequentExtraTileFaceIds = void 0),
              (this.fixedTileFaces = void 0),
              (this.tiles = void 0),
              (this.levelNumber = e),
              (this.victoryThresholds = t),
              (this.victoryResultMode = n),
              (this.introPromptIds = i),
              (this.coveredTileRate = r),
              (this.coveredTileProgressStart = o),
              (this.coveredTileProgressEnd = s),
              (this.mostFrequentExtraTileFaceIds = a),
              (this.leastFrequentExtraTileFaceIds = l),
              (this.fixedTileFaces = u),
              (this.tiles = c);
          }),
          ue = e('MainLevelIntroPromptConfigRow', function (e, t) {
            (this.id = void 0), (this.messageText = void 0), (this.id = e), (this.messageText = t);
          }),
          ce = e('VitaPropRewardConfig', function (e, t) {
            (this.kind = void 0), (this.amount = void 0), (this.kind = e), (this.amount = t);
          }),
          de = e('DailyCheckInRewardConfigRow', function (e, t) {
            (this.day = void 0), (this.rewards = void 0), (this.day = e), (this.rewards = t);
          }),
          he = e('LuckyChallengeBotNameConfigRow', function (e, t) {
            (this.id = void 0), (this.name = void 0), (this.id = e), (this.name = t);
          }),
          pe = e('LuckyChallengeInitialScoreBandConfigRow', function (e, t, n, i) {
            (this.minRank = void 0),
              (this.maxRank = void 0),
              (this.minLeavesOffset = void 0),
              (this.maxLeavesOffset = void 0),
              (this.minRank = e),
              (this.maxRank = t),
              (this.minLeavesOffset = n),
              (this.maxLeavesOffset = i);
          }),
          fe = e('LuckyChallengeRankRiseConfigRow', function (e, t, n, i) {
            (this.minRank = void 0),
              (this.maxRank = void 0),
              (this.minRise = void 0),
              (this.maxRise = void 0),
              (this.minRank = e),
              (this.maxRank = t),
              (this.minRise = n),
              (this.maxRise = i);
          }),
          ve = e('LuckyChallengeRewardTierConfigRow', function (e, t, n) {
            (this.minRank = void 0),
              (this.maxRank = void 0),
              (this.rewards = void 0),
              (this.minRank = e),
              (this.maxRank = t),
              (this.rewards = n);
          }),
          _e = e('VitaVictoryPromptCopyConfigRow', function (e, t, n, i) {
            (this.type = void 0),
              (this.titleTexts = void 0),
              (this.messageTexts = void 0),
              (this.enabled = void 0),
              (this.type = e),
              (this.titleTexts = t),
              (this.messageTexts = n),
              (this.enabled = i);
          }),
          ge = e('JigsawSettingsConfig', function (e, t, n, i) {
            (this.adPieceCount = void 0),
              (this.adDailyLimit = void 0),
              (this.autoPlaceCount = void 0),
              (this.previewDurationSeconds = void 0),
              (this.adPieceCount = e),
              (this.adDailyLimit = t),
              (this.autoPlaceCount = n),
              (this.previewDurationSeconds = i);
          }),
          me = e('MainLevelPropGuideSettingsConfig', function (e, t, n, i, r, o, s, a) {
            (this.enabled = void 0),
              (this.firstEnabledLevelNumber = void 0),
              (this.perAttemptLimit = void 0),
              (this.lifetimeLimit = void 0),
              (this.rewardAmount = void 0),
              (this.idleSeconds = void 0),
              (this.strongSeconds = void 0),
              (this.softSeconds = void 0),
              (this.enabled = e),
              (this.firstEnabledLevelNumber = t),
              (this.perAttemptLimit = n),
              (this.lifetimeLimit = i),
              (this.rewardAmount = r),
              (this.idleSeconds = o),
              (this.strongSeconds = s),
              (this.softSeconds = a);
          }),
          ye = e('MiniGameConfigRow', function (e, t, n) {
            (this.id = void 0),
              (this.name = void 0),
              (this.unlockAdCount = void 0),
              (this.id = e),
              (this.name = t),
              (this.unlockAdCount = n);
          }),
          be = e('LeagueTierConfigRow', function (e, t, n, i, r) {
            (this.id = void 0),
              (this.name = void 0),
              (this.leagueName = void 0),
              (this.promoteCount = void 0),
              (this.demoteCount = void 0),
              (this.id = e),
              (this.name = t),
              (this.leagueName = n),
              (this.promoteCount = i),
              (this.demoteCount = r);
          }),
          we = e('LeagueRewardTierConfigRow', function (e, t, n, i) {
            (this.tierId = void 0),
              (this.minRank = void 0),
              (this.maxRank = void 0),
              (this.rewards = void 0),
              (this.tierId = e),
              (this.minRank = t),
              (this.maxRank = n),
              (this.rewards = i);
          }),
          Se = e('LeagueRankRiseConfigRow', function (e, t, n, i, r) {
            (this.tierId = void 0),
              (this.minRank = void 0),
              (this.maxRank = void 0),
              (this.minRise = void 0),
              (this.maxRise = void 0),
              (this.tierId = e),
              (this.minRank = t),
              (this.maxRank = n),
              (this.minRise = i),
              (this.maxRise = r);
          });
        function ke(e) {
          for (var t = e.readLength(), n = [], i = 0; i < t; i += 1) n.push(St(e));
          return n;
        }
        function Ce(e) {
          for (var t = e.readLength(1), n = [], i = 0; i < t; i += 1) n.push(St(e));
          return n;
        }
        function Te(e) {
          return e.readNullableMarker() ? e.readVarUint32() : null;
        }
        function Re(e) {
          return e.readNullableMarker() ? e.readFloat64() : null;
        }
        function Ie(e) {
          for (var t = e.readLength(), n = [], i = 0; i < t; i += 1) n.push(e.readVarUint32());
          return n;
        }
        function xe(e) {
          for (var t = e.readLength(), n = [], i = 0; i < t; i += 1) n.push(e.readVarUint32());
          return n;
        }
        function Pe(e) {
          for (var t = e.readLength(), n = [], i = 0; i < t; i += 1) n.push(vt(e));
          return n;
        }
        function Ae(e) {
          for (var t = e.readLength(), n = [], i = 0; i < t; i += 1) n.push(_t(e));
          return n;
        }
        function Ee(e) {
          for (var t = e.readLength(), n = [], i = 0; i < t; i += 1) n.push(e.readString());
          return n;
        }
        var Le = e(
            'JigsawLevelsTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'jigsawLevels',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          Fe = {
            tableName: 'jigsawLevels',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return ht(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                case 2:
                  return e.readString();
                case 3:
                  return ke(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new v(
                e.id,
                t.has(1) ? t.get(1) : e.name,
                t.has(2) ? t.get(2) : e.pictureSpriteFrameAddress,
                t.has(3) ? t.get(3) : e.rewards,
              );
            },
          };
        function Me(e) {
          if (1 !== e.rowCount)
            throw new Error(
              'Config one table applicationSettings must contain exactly one value; received ' +
                String(e.rowCount) +
                '.',
            );
          var t = (function (e) {
            return new _(
              (function (e) {
                return new P(
                  (function (e) {
                    return new x(e.readVarUint32(), e.readVarUint32());
                  })(e),
                  (function (e) {
                    return new A(e.readVarUint32());
                  })(e),
                  (function (e) {
                    return new E(
                      (function (e) {
                        var t = e.readUint32();
                        switch (t) {
                          case 1:
                            return K.Daily;
                          case 2:
                            return K.Timed;
                          default:
                            return e.failValue(
                              'Unknown MainLevelStaminaModeConfig wire id ' + String(t) + '.',
                            );
                        }
                      })(e),
                      e.readVarUint32(),
                      e.readVarUint32(),
                      e.readVarUint32(),
                      e.readSVarInt32(),
                      e.readVarUint32(),
                    );
                  })(e),
                  (function (e) {
                    return new L(e.readVarUint32());
                  })(e),
                  (function (e) {
                    return new F(e.readVarUint32(), ke(e));
                  })(e),
                  (function (e) {
                    return new M(e.readVarUint32(), e.readVarUint32());
                  })(e),
                  (function (e) {
                    return new D(e.readVarUint32(), e.readVarUint32());
                  })(e),
                  (function (e) {
                    return new N(
                      (function (e) {
                        var t = e.readUint32();
                        switch (t) {
                          case 1:
                            return j.Entry;
                          case 2:
                            return j.BlockedInput;
                          default:
                            return e.failValue(
                              'Unknown MainLevelUnlockBlockedTriggerConfig wire id ' + String(t) + '.',
                            );
                        }
                      })(e),
                      (function (e) {
                        return new V(
                          e.readBool(),
                          e.readVarUint32(),
                          e.readVarUint32(),
                          e.readVarUint32(),
                          e.readVarUint32(),
                          e.readVarUint32(),
                          e.readFloat32(),
                        );
                      })(e),
                      e.readVarUint32(),
                      (function (e) {
                        var t = e.readUint32();
                        switch (t) {
                          case 1:
                            return G.Grant;
                          case 2:
                            return G.FreeUse;
                          default:
                            return e.failValue(
                              'Unknown MainLevelPropGuideRewardModeConfig wire id ' + String(t) + '.',
                            );
                        }
                      })(e),
                      Pt(e),
                      Pt(e),
                      Pt(e),
                    );
                  })(e),
                  (function (e) {
                    var t = e.readUint32();
                    switch (t) {
                      case 1:
                        return q.None;
                      case 2:
                        return q.OnReject;
                      case 3:
                        return q.Always;
                      default:
                        return e.failValue(
                          'Unknown MainLevelBlockedTileDimModeConfig wire id ' + String(t) + '.',
                        );
                    }
                  })(e),
                );
              })(e),
              (function (e) {
                return new b(Ce(e));
              })(e),
              (function (e) {
                return new w(Ce(e));
              })(e),
              (function (e) {
                return new S(Ce(e));
              })(e),
              (function (e) {
                return new k(ke(e));
              })(e),
              (function (e) {
                return new C(
                  ke(e),
                  (function (e) {
                    return new T(e.readVarUint32(), e.readSVarInt32());
                  })(e),
                );
              })(e),
              (function (e) {
                return new R(
                  (function (e) {
                    return new I(e.readFloat64());
                  })(e),
                );
              })(e),
              (function (e) {
                return new ge(e.readVarUint32(), e.readVarUint32(), e.readVarUint32(), e.readVarUint32());
              })(e),
              (function (e) {
                return new y(
                  e.readString(),
                  e.readString(),
                  e.readString(),
                  Te(e),
                  e.readBool(),
                  e.readBool(),
                );
              })(e),
              (function (e) {
                return new g(
                  (function (e) {
                    var t = e.readUint32();
                    switch (t) {
                      case 1:
                        return m.Classic;
                      case 2:
                        return m.League;
                      default:
                        return e.failValue('Unknown ChallengeModeConfig wire id ' + String(t) + '.');
                    }
                  })(e),
                  e.readVarUint32(),
                );
              })(e),
            );
          })(e);
          return e.assertComplete(), t;
        }
        var De = e(
            'FunctionUnlocksTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'functionUnlocks',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          Ne = {
            tableName: 'functionUnlocks',
            readKey: function (e) {
              return U(e);
            },
            readRow: function (e) {
              return pt(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return Te(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new B(e.id, t.has(1) ? t.get(1) : e.unlockAfterCompletedLevelNumber);
            },
          },
          Ve = e(
            'LimitedTimePackTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'limitedTimePack',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          Be = {
            tableName: 'limitedTimePack',
            readKey: function (e) {
              return W(e);
            },
            readRow: function (e) {
              return ft(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return ke(e);
                case 2:
                  return e.readFloat64();
                case 3:
                case 4:
                  return e.readVarUint32();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new H(
                e.id,
                t.has(1) ? t.get(1) : e.rewards,
                t.has(2) ? t.get(2) : e.lockSeconds,
                t.has(3) ? t.get(3) : e.claimHours,
                t.has(4) ? t.get(4) : e.cooldownHours,
              );
            },
          },
          Oe = e(
            'MainLevelsTable',
            (function (e) {
              function i(t, i) {
                var r;
                return (
                  (r =
                    e.call(
                      this,
                      t,
                      function (e) {
                        return e.levelNumber;
                      },
                      'mainLevels',
                    ) || this),
                  i !== p && Ue(n(r)),
                  r
                );
              }
              return t(i, e), i;
            })(c),
          );
        function Ue(e) {
          f(e, o(e));
        }
        var He = {
            tableName: 'mainLevels',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return bt(e);
            },
            keyOf: function (e) {
              return e.levelNumber;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return gt(e);
                case 2:
                  return Z(e);
                case 3:
                  return Ie(e);
                case 4:
                case 5:
                case 6:
                  return e.readSVarInt32() / 1e4;
                case 7:
                case 8:
                  return xe(e);
                case 9:
                  return Pe(e);
                case 10:
                  return Ae(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new le(
                e.levelNumber,
                t.has(1) ? t.get(1) : e.victoryThresholds,
                t.has(2) ? t.get(2) : e.victoryResultMode,
                t.has(3) ? t.get(3) : e.introPromptIds,
                t.has(4) ? t.get(4) : e.coveredTileRate,
                t.has(5) ? t.get(5) : e.coveredTileProgressStart,
                t.has(6) ? t.get(6) : e.coveredTileProgressEnd,
                t.has(7) ? t.get(7) : e.mostFrequentExtraTileFaceIds,
                t.has(8) ? t.get(8) : e.leastFrequentExtraTileFaceIds,
                t.has(9) ? t.get(9) : e.fixedTileFaces,
                t.has(10) ? t.get(10) : e.tiles,
              );
            },
          },
          ze = e(
            'LaunchGuideLevelsTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'launchGuideLevels',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          We = {
            tableName: 'launchGuideLevels',
            readKey: function (e) {
              return e.readString();
            },
            readRow: function (e) {
              return yt(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return e.readString();
                case 2:
                  return se(e);
                case 3:
                  return gt(e);
                case 4:
                  return Z(e);
                case 5:
                  return Ie(e);
                case 6:
                case 7:
                case 8:
                  return e.readSVarInt32() / 1e4;
                case 9:
                case 10:
                  return xe(e);
                case 11:
                  return Pe(e);
                case 12:
                  return Ae(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new ae(
                e.id,
                t.has(1) ? t.get(1) : e.marker,
                t.has(2) ? t.get(2) : e.replace,
                t.has(3) ? t.get(3) : e.victoryThresholds,
                t.has(4) ? t.get(4) : e.victoryResultMode,
                t.has(5) ? t.get(5) : e.introPromptIds,
                t.has(6) ? t.get(6) : e.coveredTileRate,
                t.has(7) ? t.get(7) : e.coveredTileProgressStart,
                t.has(8) ? t.get(8) : e.coveredTileProgressEnd,
                t.has(9) ? t.get(9) : e.mostFrequentExtraTileFaceIds,
                t.has(10) ? t.get(10) : e.leastFrequentExtraTileFaceIds,
                t.has(11) ? t.get(11) : e.fixedTileFaces,
                t.has(12) ? t.get(12) : e.tiles,
              );
            },
          },
          Ge = e(
            'MainLevelIntroPromptsTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'mainLevelIntroPrompts',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          qe = {
            tableName: 'mainLevelIntroPrompts',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return wt(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return e.readString();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new ue(e.id, t.has(1) ? t.get(1) : e.messageText);
            },
          },
          je = e(
            'MainLevelThemeSkinsTable',
            (function (e) {
              function i(t, i) {
                var r;
                return (
                  (r =
                    e.call(
                      this,
                      t,
                      function (e) {
                        return e.id;
                      },
                      'mainLevelThemeSkins',
                    ) || this),
                  i !== p && Ke(n(r)),
                  r
                );
              }
              return t(i, e), i;
            })(c),
          );
        function Ke(e) {
          f(e, s(e));
        }
        var Je = {
            tableName: 'mainLevelThemeSkins',
            readKey: function (e) {
              return e.readString();
            },
            readRow: function (e) {
              return mt(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return te(e);
                case 2:
                  return e.readString();
                case 3:
                  return Te(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new re(
                e.id,
                t.has(1) ? t.get(1) : e.kind,
                t.has(2) ? t.get(2) : e.displayName,
                t.has(3) ? t.get(3) : e.unlockAfterCompletedLevelNumber,
              );
            },
          },
          Ye = e(
            'DailyCheckInRewardsTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.day;
                    },
                    'dailyCheckInRewards',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          Xe = {
            tableName: 'dailyCheckInRewards',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return kt(e);
            },
            keyOf: function (e) {
              return e.day;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return ke(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new de(e.day, t.has(1) ? t.get(1) : e.rewards);
            },
          },
          Ze = e(
            'LuckyChallengeBotNamesTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'luckyChallengeBotNames',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          Qe = {
            tableName: 'luckyChallengeBotNames',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return Ct(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return e.readString();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new he(e.id, t.has(1) ? t.get(1) : e.name);
            },
          },
          $e = e(
            'LuckyChallengeInitialScoreBandsTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.minRank;
                    },
                    'luckyChallengeInitialScoreBands',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          et = {
            tableName: 'luckyChallengeInitialScoreBands',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return Tt(e);
            },
            keyOf: function (e) {
              return e.minRank;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                case 2:
                case 3:
                  return e.readVarUint32();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new pe(
                e.minRank,
                t.has(1) ? t.get(1) : e.maxRank,
                t.has(2) ? t.get(2) : e.minLeavesOffset,
                t.has(3) ? t.get(3) : e.maxLeavesOffset,
              );
            },
          },
          tt = e(
            'LuckyChallengeRankRiseRangesTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.minRank;
                    },
                    'luckyChallengeRankRiseRanges',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          nt = {
            tableName: 'luckyChallengeRankRiseRanges',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return Rt(e);
            },
            keyOf: function (e) {
              return e.minRank;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                case 2:
                case 3:
                  return e.readVarUint32();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new fe(
                e.minRank,
                t.has(1) ? t.get(1) : e.maxRank,
                t.has(2) ? t.get(2) : e.minRise,
                t.has(3) ? t.get(3) : e.maxRise,
              );
            },
          },
          it = e(
            'LuckyChallengeRewardTiersTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.minRank;
                    },
                    'luckyChallengeRewardTiers',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          rt = {
            tableName: 'luckyChallengeRewardTiers',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return It(e);
            },
            keyOf: function (e) {
              return e.minRank;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return e.readVarUint32();
                case 2:
                  return ke(e);
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new ve(e.minRank, t.has(1) ? t.get(1) : e.maxRank, t.has(2) ? t.get(2) : e.rewards);
            },
          },
          ot = e(
            'LeagueTiersTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'leagueTiers',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          st = {
            tableName: 'leagueTiers',
            readKey: function (e) {
              return e.readVarUint32();
            },
            readRow: function (e) {
              return Et(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                case 2:
                  return e.readString();
                case 3:
                case 4:
                  return e.readVarUint32();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new be(
                e.id,
                t.has(1) ? t.get(1) : e.name,
                t.has(2) ? t.get(2) : e.leagueName,
                t.has(3) ? t.get(3) : e.promoteCount,
                t.has(4) ? t.get(4) : e.demoteCount,
              );
            },
          },
          at = e(
            'LeagueRewardTiersTable',
            (function (e) {
              function n(t) {
                var n;
                return (
                  ((n = e.call(this, t) || this)._indexTierId = void 0),
                  (n._indexTierId = new d(n.rows, function (e) {
                    return e.tierId;
                  })),
                  n
                );
              }
              return (
                t(n, e),
                (n.prototype.getAllByTierId = function (e) {
                  return this._indexTierId.getAll(e);
                }),
                n
              );
            })(h),
          ),
          lt = e(
            'LeagueRankRiseRangesTable',
            (function (e) {
              function n(t) {
                var n;
                return (
                  ((n = e.call(this, t) || this)._indexTierId = void 0),
                  (n._indexTierId = new d(n.rows, function (e) {
                    return e.tierId;
                  })),
                  n
                );
              }
              return (
                t(n, e),
                (n.prototype.getAllByTierId = function (e) {
                  return this._indexTierId.getAll(e);
                }),
                n
              );
            })(h),
          ),
          ut = e(
            'VitaVictoryPromptCopiesTable',
            (function (e) {
              function n(t) {
                var n;
                return (
                  ((n = e.call(this, t) || this)._indexType = void 0),
                  (n._indexType = new d(n.rows, function (e) {
                    return e.type;
                  })),
                  n
                );
              }
              return (
                t(n, e),
                (n.prototype.getAllByType = function (e) {
                  return this._indexType.getAll(e);
                }),
                n
              );
            })(h),
          ),
          ct = e(
            'MiniGamesTable',
            (function (e) {
              function n(t) {
                return (
                  e.call(
                    this,
                    t,
                    function (e) {
                      return e.id;
                    },
                    'miniGames',
                  ) || this
                );
              }
              return t(n, e), n;
            })(c),
          ),
          dt = {
            tableName: 'miniGames',
            readKey: function (e) {
              return e.readString();
            },
            readRow: function (e) {
              return At(e);
            },
            keyOf: function (e) {
              return e.id;
            },
            readChangedField: function (e, t) {
              switch (t) {
                case 1:
                  return e.readString();
                case 2:
                  return e.readVarUint32();
                default:
                  return e.failValue('Config delta contains an invalid or primary-key field index.');
              }
            },
            rebuildRow: function (e, t) {
              return new ye(e.id, t.has(1) ? t.get(1) : e.name, t.has(2) ? t.get(2) : e.unlockAdCount);
            },
          };
        function ht(e) {
          return new v(e.readVarUint32(), e.readString(), e.readString(), ke(e));
        }
        function pt(e) {
          return new B(U(e), Te(e));
        }
        function ft(e) {
          return new H(W(e), ke(e), e.readFloat64(), e.readVarUint32(), e.readVarUint32());
        }
        function vt(e) {
          return new Y(
            e.readVarUint32(),
            (function (e) {
              var t = e.readUint32();
              switch (t) {
                case 1:
                  return J.Skin;
                case 2:
                  return J.Extra;
                default:
                  return e.failValue('Unknown MainLevelFixedTileFaceSource wire id ' + String(t) + '.');
              }
            })(e),
            e.readVarUint32(),
          );
        }
        function _t(e) {
          return new ne(
            e.readVarUint32(),
            e.readSVarInt32(),
            e.readSVarInt32(),
            e.readVarUint32(),
            e.readVarUint32(),
          );
        }
        function gt(e) {
          return new ie(Re(e), Re(e), Te(e));
        }
        function mt(e) {
          return new re(e.readString(), te(e), e.readString(), Te(e));
        }
        function yt(e) {
          return new ae(
            e.readString(),
            e.readString(),
            se(e),
            gt(e),
            Z(e),
            Ie(e),
            e.readSVarInt32() / 1e4,
            e.readSVarInt32() / 1e4,
            e.readSVarInt32() / 1e4,
            xe(e),
            xe(e),
            Pe(e),
            Ae(e),
          );
        }
        function bt(e) {
          return new le(
            e.readVarUint32(),
            gt(e),
            Z(e),
            Ie(e),
            e.readSVarInt32() / 1e4,
            e.readSVarInt32() / 1e4,
            e.readSVarInt32() / 1e4,
            xe(e),
            xe(e),
            Pe(e),
            Ae(e),
          );
        }
        function wt(e) {
          return new ue(e.readVarUint32(), e.readString());
        }
        function St(e) {
          return new ce(
            (function (e) {
              var t = e.readUint32();
              switch (t) {
                case 1:
                  return Q.Shuffle;
                case 2:
                  return Q.Hint;
                case 3:
                  return Q.Undo;
                default:
                  return e.failValue('Unknown VitaPropKindConfig wire id ' + String(t) + '.');
              }
            })(e),
            e.readVarUint32(),
          );
        }
        function kt(e) {
          return new de(e.readVarUint32(), ke(e));
        }
        function Ct(e) {
          return new he(e.readVarUint32(), e.readString());
        }
        function Tt(e) {
          return new pe(e.readVarUint32(), e.readVarUint32(), e.readVarUint32(), e.readVarUint32());
        }
        function Rt(e) {
          return new fe(e.readVarUint32(), e.readVarUint32(), e.readVarUint32(), e.readVarUint32());
        }
        function It(e) {
          return new ve(e.readVarUint32(), e.readVarUint32(), ke(e));
        }
        function xt(e) {
          return new _e(
            (function (e) {
              var t = e.readUint32();
              switch (t) {
                case 1:
                  return $.HighScore;
                case 2:
                  return $.HighCombo;
                case 3:
                  return $.FastTime;
                case 4:
                  return $.ScoreImproved;
                case 5:
                  return $.ComboImproved;
                case 6:
                  return $.TimeImproved;
                case 7:
                  return $.Encouragement;
                default:
                  return e.failValue('Unknown VitaVictoryPromptTypeConfig wire id ' + String(t) + '.');
              }
            })(e),
            Ee(e),
            Ee(e),
            e.readBool(),
          );
        }
        function Pt(e) {
          return new me(
            e.readBool(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
          );
        }
        function At(e) {
          return new ye(e.readString(), e.readString(), e.readVarUint32());
        }
        function Et(e) {
          return new be(
            e.readVarUint32(),
            e.readString(),
            e.readString(),
            e.readVarUint32(),
            e.readVarUint32(),
          );
        }
        function Lt(e) {
          return new we(e.readVarUint32(), e.readVarUint32(), e.readVarUint32(), ke(e));
        }
        function Ft(e) {
          return new Se(
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
            e.readVarUint32(),
          );
        }
        var Mt = e('EntryConfigRegistry', function (e, t, n, i, r, o, s, a, l, u, c, d, h, p, f, v, _, g) {
          (this.jigsawLevels = void 0),
            (this.applicationSettings = void 0),
            (this.functionUnlocks = void 0),
            (this.limitedTimePack = void 0),
            (this.mainLevels = void 0),
            (this.launchGuideLevels = void 0),
            (this.mainLevelIntroPrompts = void 0),
            (this.mainLevelThemeSkins = void 0),
            (this.dailyCheckInRewards = void 0),
            (this.luckyChallengeBotNames = void 0),
            (this.luckyChallengeInitialScoreBands = void 0),
            (this.luckyChallengeRankRiseRanges = void 0),
            (this.luckyChallengeRewardTiers = void 0),
            (this.leagueTiers = void 0),
            (this.leagueRewardTiers = void 0),
            (this.leagueRankRiseRanges = void 0),
            (this.vitaVictoryPromptCopies = void 0),
            (this.miniGames = void 0),
            (this.jigsawLevels = e),
            (this.applicationSettings = t),
            (this.functionUnlocks = n),
            (this.limitedTimePack = i),
            (this.mainLevels = r),
            (this.launchGuideLevels = o),
            (this.mainLevelIntroPrompts = s),
            (this.mainLevelThemeSkins = a),
            (this.dailyCheckInRewards = l),
            (this.luckyChallengeBotNames = u),
            (this.luckyChallengeInitialScoreBands = c),
            (this.luckyChallengeRankRiseRanges = d),
            (this.luckyChallengeRewardTiers = h),
            (this.leagueTiers = p),
            (this.leagueRewardTiers = f),
            (this.leagueRankRiseRanges = v),
            (this.vitaVictoryPromptCopies = _),
            (this.miniGames = g);
        });
        function Dt(e) {
          return Ue(e.mainLevels), Ke(e.mainLevelThemeSkins), e;
        }
        e('ENTRY_CONFIG_REGISTRY_DESCRIPTOR', {
          id: 'entry',
          builtAddress: 'entry-config',
          contractHash: 'a7bad903f2bea34564d3eaa91be32d0820ccba027999c8555eca1b62a7031fc9',
          dependencies: [],
          decode: function (e, t) {
            var n = new a(e, 'entry', 'a7bad903f2bea34564d3eaa91be32d0820ccba027999c8555eca1b62a7031fc9'),
              i = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(ht(e));
                return e.assertComplete(), new Le(t);
              })(n.openTable('jigsawLevels')),
              r = Me(n.openTable('applicationSettings')),
              o = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(pt(e));
                return e.assertComplete(), new De(t);
              })(n.openTable('functionUnlocks')),
              s = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(ft(e));
                return e.assertComplete(), new Ve(t);
              })(n.openTable('limitedTimePack')),
              c = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(bt(e));
                return e.assertComplete(), new Oe(t, p);
              })(n.openTable('mainLevels')),
              d = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(yt(e));
                return e.assertComplete(), new ze(t);
              })(n.openTable('launchGuideLevels')),
              h = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(wt(e));
                return e.assertComplete(), new Ge(t);
              })(n.openTable('mainLevelIntroPrompts')),
              f = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(mt(e));
                return e.assertComplete(), new je(t, p);
              })(n.openTable('mainLevelThemeSkins')),
              v = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(kt(e));
                return e.assertComplete(), new Ye(t);
              })(n.openTable('dailyCheckInRewards')),
              _ = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(Ct(e));
                return e.assertComplete(), new Ze(t);
              })(n.openTable('luckyChallengeBotNames')),
              g = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(Tt(e));
                return e.assertComplete(), new $e(t);
              })(n.openTable('luckyChallengeInitialScoreBands')),
              m = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(Rt(e));
                return e.assertComplete(), new tt(t);
              })(n.openTable('luckyChallengeRankRiseRanges')),
              y = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(It(e));
                return e.assertComplete(), new it(t);
              })(n.openTable('luckyChallengeRewardTiers')),
              b = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(Et(e));
                return e.assertComplete(), new ot(t);
              })(n.openTable('leagueTiers')),
              w = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(Lt(e));
                return e.assertComplete(), new at(t);
              })(n.openTable('leagueRewardTiers')),
              S = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(Ft(e));
                return e.assertComplete(), new lt(t);
              })(n.openTable('leagueRankRiseRanges')),
              k = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(xt(e));
                return e.assertComplete(), new ut(t);
              })(n.openTable('vitaVictoryPromptCopies')),
              C = (function (e) {
                for (var t = [], n = 0; n < e.rowCount; n += 1) t.push(At(e));
                return e.assertComplete(), new ct(t);
              })(n.openTable('miniGames'));
            n.assertAllTablesRead();
            var T = new Mt(i, r, o, s, c, d, h, f, v, _, g, m, y, b, w, S, k, C);
            if (!t) return Dt(T);
            var R = new l(
                t,
                'entry',
                'a7bad903f2bea34564d3eaa91be32d0820ccba027999c8555eca1b62a7031fc9',
                n.dataHash,
              ),
              I = R.hasTable(0)
                ? (function (e, t) {
                    return new Le(u(e, t.rows, Fe));
                  })(R.openTable(0, 'jigsawLevels'), T.jigsawLevels)
                : T.jigsawLevels,
              x = R.hasTable(1)
                ? (function (e, t) {
                    return Me(e);
                  })(R.openTable(1, 'applicationSettings'))
                : T.applicationSettings,
              P = R.hasTable(2)
                ? (function (e, t) {
                    return new De(u(e, t.rows, Ne));
                  })(R.openTable(2, 'functionUnlocks'), T.functionUnlocks)
                : T.functionUnlocks,
              A = R.hasTable(3)
                ? (function (e, t) {
                    return new Ve(u(e, t.rows, Be));
                  })(R.openTable(3, 'limitedTimePack'), T.limitedTimePack)
                : T.limitedTimePack,
              E = R.hasTable(4)
                ? (function (e, t) {
                    return new Oe(u(e, t.rows, He), p);
                  })(R.openTable(4, 'mainLevels'), T.mainLevels)
                : T.mainLevels,
              L = R.hasTable(5)
                ? (function (e, t) {
                    return new ze(u(e, t.rows, We));
                  })(R.openTable(5, 'launchGuideLevels'), T.launchGuideLevels)
                : T.launchGuideLevels,
              F = R.hasTable(6)
                ? (function (e, t) {
                    return new Ge(u(e, t.rows, qe));
                  })(R.openTable(6, 'mainLevelIntroPrompts'), T.mainLevelIntroPrompts)
                : T.mainLevelIntroPrompts,
              M = R.hasTable(7)
                ? (function (e, t) {
                    return new je(u(e, t.rows, Je), p);
                  })(R.openTable(7, 'mainLevelThemeSkins'), T.mainLevelThemeSkins)
                : T.mainLevelThemeSkins,
              D = R.hasTable(8)
                ? (function (e, t) {
                    return new Ye(u(e, t.rows, Xe));
                  })(R.openTable(8, 'dailyCheckInRewards'), T.dailyCheckInRewards)
                : T.dailyCheckInRewards,
              N = R.hasTable(9)
                ? (function (e, t) {
                    return new Ze(u(e, t.rows, Qe));
                  })(R.openTable(9, 'luckyChallengeBotNames'), T.luckyChallengeBotNames)
                : T.luckyChallengeBotNames,
              V = R.hasTable(10)
                ? (function (e, t) {
                    return new $e(u(e, t.rows, et));
                  })(R.openTable(10, 'luckyChallengeInitialScoreBands'), T.luckyChallengeInitialScoreBands)
                : T.luckyChallengeInitialScoreBands,
              B = R.hasTable(11)
                ? (function (e, t) {
                    return new tt(u(e, t.rows, nt));
                  })(R.openTable(11, 'luckyChallengeRankRiseRanges'), T.luckyChallengeRankRiseRanges)
                : T.luckyChallengeRankRiseRanges,
              O = R.hasTable(12)
                ? (function (e, t) {
                    return new it(u(e, t.rows, rt));
                  })(R.openTable(12, 'luckyChallengeRewardTiers'), T.luckyChallengeRewardTiers)
                : T.luckyChallengeRewardTiers,
              U = R.hasTable(13)
                ? (function (e, t) {
                    return new ot(u(e, t.rows, st));
                  })(R.openTable(13, 'leagueTiers'), T.leagueTiers)
                : T.leagueTiers,
              H = R.hasTable(14)
                ? (function (e, t) {
                    for (var n = [], i = 0; i < e.rowCount; i += 1) n.push(Lt(e));
                    return e.assertComplete(), new at(n);
                  })(R.openTable(14, 'leagueRewardTiers'))
                : T.leagueRewardTiers,
              z = R.hasTable(15)
                ? (function (e, t) {
                    for (var n = [], i = 0; i < e.rowCount; i += 1) n.push(Ft(e));
                    return e.assertComplete(), new lt(n);
                  })(R.openTable(15, 'leagueRankRiseRanges'))
                : T.leagueRankRiseRanges,
              W = R.hasTable(16)
                ? (function (e, t) {
                    for (var n = [], i = 0; i < e.rowCount; i += 1) n.push(xt(e));
                    return e.assertComplete(), new ut(n);
                  })(R.openTable(16, 'vitaVictoryPromptCopies'))
                : T.vitaVictoryPromptCopies,
              G = R.hasTable(17)
                ? (function (e, t) {
                    return new ct(u(e, t.rows, dt));
                  })(R.openTable(17, 'miniGames'), T.miniGames)
                : T.miniGames;
            return R.assertAllTablesRead(), Dt(new Mt(I, x, P, A, E, L, F, M, D, N, V, B, O, U, H, z, W, G));
          },
        }),
          r._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: theme-config
// uuid: chunks:///_virtual/theme-config.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./tile-face-resource-config.ts, ./vita-game-background-skin-config.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/theme-config.ts',
  [
    './rollupPluginModLoBabelHelpers.js',
    'cc',
    './tile-face-resource-config.ts',
    './vita-game-background-skin-config.ts',
  ],
  function (e) {
    var t, n, i, r, o;
    return {
      setters: [
        function (e) {
          (t = e.createForOfIteratorHelperLoose), (n = e.extends);
        },
        function (e) {
          i = e.cclegacy;
        },
        function (e) {
          r = e.createVitaTileSkinResources;
        },
        function (e) {
          o = e.createVitaGameBackgroundSkinResources;
        },
      ],
      execute: function () {
        function s(e, t) {
          var n = e.unlockAfterCompletedLevelNumber;
          return null === n || t > n;
        }
        function a(e) {
          var t = {
            id: e.id,
            displayName: e.displayName,
            unlockAfterCompletedLevelNumber: e.unlockAfterCompletedLevelNumber,
          };
          switch (e.kind) {
            case 'tile':
              return n({}, t, { kind: 'tile', resources: r(e.id) });
            case 'background':
              return n({}, t, { kind: 'background', resources: o(e.id) });
          }
        }
        e({
          createMainLevelThemeSkinsTableExtension: function (e) {
            for (var n, i = new Map(), r = [], o = [], l = [], u = t(e.rows); !(n = u()).done; ) {
              var c = a(n.value);
              i.set(c.id, c),
                'tile' === c.kind ? r.push(c) : o.push(c),
                null !== c.unlockAfterCompletedLevelNumber && l.push(c);
            }
            var d = r[0],
              h = o[0];
            function p(e) {
              var t;
              return 'string' == typeof e && null != (t = i.get(e)) ? t : null;
            }
            function f(e) {
              var t = p(e);
              return 'tile' === (null == t ? void 0 : t.kind) ? t : null;
            }
            function v(e) {
              var t = p(e);
              return 'background' === (null == t ? void 0 : t.kind) ? t : null;
            }
            return {
              tileSkins: r,
              backgroundSkins: o,
              noticeSkins: l,
              defaultTileSkin: d,
              defaultBackgroundSkin: h,
              collectNewlyUnlockedSkinIds: function (e) {
                for (var t = [], n = 0, i = l; n < i.length; n++) {
                  var r = i[n];
                  r.unlockAfterCompletedLevelNumber === e && t.push(r.id);
                }
                return t;
              },
              findSkin: p,
              requireSkin: function (e) {
                var t = p(e);
                if (!t) throw new Error("Main level theme skin '" + e + "' is not configured.");
                return t;
              },
              findTileSkin: f,
              findBackgroundSkin: v,
              resolveTileSkin: function (e, t) {
                var n = f(e);
                return n && s(n, t) ? n : d;
              },
              resolveBackgroundSkin: function (e, t) {
                var n = v(e);
                return n && s(n, t) ? n : h;
              },
            };
          },
          isMainLevelThemeSkinUnlocked: s,
        }),
          i._RF.push({}, '8b4696BNf1ESo7j2dHEvhmT', 'theme-config', void 0),
          i._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: vita-game-background-skin-config
// uuid: chunks:///_virtual/vita-game-background-skin-config.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/vita-game-background-skin-config.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      e('createVitaGameBackgroundSkinResources', function (e) {
        var t = e.slice('background-'.length);
        return {
          id: e,
          backgroundSpriteFrameAddress: 'vita-background-' + t + n,
          thumbnailSpriteFrameAddress: 'vita-background-thumb-' + t + n,
        };
      }),
        t._RF.push({}, '607a0f/lwpEh4+WCqKNx9ds', 'vita-game-background-skin-config', void 0);
      var n = '/spriteFrame';
      t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: binary-reader
// uuid: chunks:///_virtual/binary-reader.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc, ./config-registry.ts, ./binary-spec.generated.ts
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/binary-reader.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc', './config-registry.ts', './binary-spec.generated.ts'],
  function (e) {
    var t, n, i, r, o, s;
    return {
      setters: [
        function (e) {
          (t = e.inheritsLoose), (n = e.wrapNativeSuper);
        },
        function (e) {
          i = e.cclegacy;
        },
        function (e) {
          r = e.CONFIG_BINARY_FORMAT_VERSION;
        },
        function (e) {
          (o = e.CONFIG_BINARY_SPEC), (s = e.CONFIG_DELTA_BINARY_SPEC);
        },
      ],
      execute: function () {
        i._RF.push({}, '28b4a4JCE5JibHw1N9yLBsH', 'binary-reader', void 0);
        var a = o.magic,
          l = o.headerSize,
          u = o.tableDirectoryEntrySize,
          c = e(
            'ConfigBinaryError',
            (function (e) {
              function n(t, n, i) {
                var r;
                return (
                  void 0 === i && (i = {}),
                  ((r = e.call(this, n) || this).code = void 0),
                  (r.details = void 0),
                  (r.name = 'ConfigBinaryError'),
                  (r.code = t),
                  (r.details = i),
                  r
                );
              }
              return t(n, e), n;
            })(n(Error)),
          ),
          d =
            (e(
              'ConfigBinaryReader',
              (function () {
                function e(e, t, n) {
                  if (
                    ((this._bytes = void 0),
                    (this._view = void 0),
                    (this._strings = void 0),
                    (this._tables = new Map()),
                    (this._openedTables = new Set()),
                    (this.registryId = void 0),
                    (this.contractHash = void 0),
                    (this.dataHash = void 0),
                    e.byteLength < l)
                  )
                    throw new c('header-truncated', 'Config binary header is truncated.', {
                      offset: e.byteLength,
                    });
                  (this._bytes = e),
                    (this._view = new DataView(e.buffer, e.byteOffset, e.byteLength)),
                    this._assertMagic();
                  var i = this._view.getUint16(o.header.formatVersionOffset, !0);
                  if (i !== r)
                    throw new c(
                      'version-unsupported',
                      'Unsupported config binary format version ' +
                        String(i) +
                        '; expected ' +
                        String(r) +
                        '.',
                      { registryId: t, offset: o.header.formatVersionOffset },
                    );
                  if (this._view.getUint16(o.header.reservedFlagsOffset, !0) !== o.reservedFlags)
                    throw new c('flags-invalid', 'Config binary reserved flags must be zero.', {
                      registryId: t,
                      offset: o.header.reservedFlagsOffset,
                    });
                  var s = this._view.getUint32(o.header.registryIdStringIndexOffset, !0),
                    a = this._view.getUint32(o.header.contractHashStringIndexOffset, !0),
                    u = this._view.getUint32(o.header.dataHashStringIndexOffset, !0),
                    d = this._view.getUint32(o.header.stringCountOffset, !0),
                    h = this._view.getUint32(o.header.tableCountOffset, !0),
                    p = this._readStringPool(l, d);
                  if (
                    ((this._strings = p.strings),
                    (this.registryId = this._getString(s)),
                    (this.contractHash = this._getString(a)),
                    (this.dataHash = this._getString(u)),
                    this.registryId !== t)
                  )
                    throw new c(
                      'registry-mismatch',
                      "Config binary registry id '" + this.registryId + "' does not match '" + t + "'.",
                      { registryId: this.registryId, offset: o.header.registryIdStringIndexOffset },
                    );
                  if (this.contractHash !== n)
                    throw new c('contract-stale', "Config binary contract hash for '" + t + "' is stale.", {
                      registryId: t,
                      offset: o.header.contractHashStringIndexOffset,
                    });
                  this._readTableDirectory(p.nextOffset, h);
                }
                var t = e.prototype;
                return (
                  (t.openTable = function (e) {
                    var t = this._tables.get(e);
                    if (!t)
                      throw new c(
                        'table-missing',
                        "Config table '" + e + "' was not found in registry '" + this.registryId + "'.",
                        { registryId: this.registryId, table: e },
                      );
                    if (this._openedTables.has(e))
                      throw new c(
                        'table-already-opened',
                        "Config table '" + e + "' has already been opened.",
                        { registryId: this.registryId, table: e },
                      );
                    return (
                      this._openedTables.add(e),
                      new d(
                        this._bytes,
                        this._view,
                        this._strings,
                        t.rowCount,
                        t.payloadOffset,
                        t.payloadLength,
                        e,
                        this.registryId,
                      )
                    );
                  }),
                  (t.assertAllTablesRead = function () {
                    if (this._openedTables.size !== this._tables.size)
                      throw new c(
                        'tables-unexpected',
                        "Config registry '" + this.registryId + "' contains unexpected tables.",
                        { registryId: this.registryId },
                      );
                  }),
                  (t._assertMagic = function () {
                    for (var e = 0; e < a.length; e += 1)
                      if (this._bytes[e] !== a[e])
                        throw new c('magic-invalid', 'Config binary magic is invalid.', { offset: e });
                  }),
                  (t._readStringPool = function (e, t) {
                    for (var n = [], i = e, r = 0; r < t; r += 1) {
                      this._assertRange(i, o.stringPool.lengthPrefixByteLength, 'string length');
                      var s = this._view.getUint32(i, !0);
                      (i += o.stringPool.lengthPrefixByteLength),
                        this._assertRange(i, s, 'string data'),
                        n.push(h(this._bytes, i, s)),
                        (i += s);
                    }
                    return { strings: n, nextOffset: i };
                  }),
                  (t._readTableDirectory = function (e, t) {
                    var n = t * u;
                    this._assertRange(e, n, 'table directory');
                    for (var i = e + n, r = 0; r < t; r += 1) {
                      var s = e + r * u,
                        a = this._getString(
                          this._view.getUint32(s + o.tableDirectoryEntry.nameStringIndexOffset, !0),
                        ),
                        l = {
                          name: a,
                          rowCount: this._view.getUint32(s + o.tableDirectoryEntry.rowCountOffset, !0),
                          payloadOffset: this._view.getUint32(
                            s + o.tableDirectoryEntry.payloadOffsetOffset,
                            !0,
                          ),
                          payloadLength: this._view.getUint32(
                            s + o.tableDirectoryEntry.payloadLengthOffset,
                            !0,
                          ),
                        };
                      if (this._tables.has(a))
                        throw new c('table-duplicated', "Config binary table '" + a + "' is duplicated.", {
                          registryId: this.registryId,
                          table: a,
                          offset: s,
                        });
                      if (
                        (this._assertRange(l.payloadOffset, l.payloadLength, "table '" + a + "'"),
                        l.payloadOffset !== i)
                      )
                        throw new c(
                          'layout-invalid',
                          "Config binary table '" +
                            a +
                            "' payload is not contiguous with the directory order.",
                          {
                            registryId: this.registryId,
                            table: a,
                            offset: s + o.tableDirectoryEntry.payloadOffsetOffset,
                          },
                        );
                      (i += l.payloadLength), this._tables.set(a, l);
                    }
                    if (i !== this._bytes.byteLength)
                      throw new c('layout-invalid', 'Config binary contains trailing or unclaimed bytes.', {
                        registryId: this.registryId,
                        offset: i,
                      });
                  }),
                  (t._getString = function (e) {
                    var t = this._strings[e];
                    if (void 0 === t)
                      throw new c(
                        'string-index-invalid',
                        'Config binary string index ' + String(e) + ' is out of range.',
                        { offset: e },
                      );
                    return t;
                  }),
                  (t._assertRange = function (e, t, n) {
                    if (!Number.isSafeInteger(e) || !Number.isSafeInteger(t) || e < 0 || t < 0)
                      throw new c('layout-invalid', 'Config binary ' + n + ' range is invalid.', {
                        offset: e,
                      });
                    if (e > this._bytes.byteLength || t > this._bytes.byteLength - e)
                      throw new c('layout-invalid', 'Config binary ' + n + ' is truncated.', { offset: e });
                  }),
                  e
                );
              })(),
            ),
            e(
              'ConfigDeltaBinaryReader',
              (function () {
                function e(e, t, n, i) {
                  if (
                    ((this._bytes = void 0),
                    (this._view = void 0),
                    (this._strings = void 0),
                    (this._tables = new Map()),
                    (this._openedTables = new Set()),
                    (this.baseDataHash = void 0),
                    (this.resultDataHash = void 0),
                    e.byteLength < s.headerSize)
                  )
                    throw new c('header-truncated', 'Config delta binary header is truncated.', {
                      offset: e.byteLength,
                    });
                  (this._bytes = e), (this._view = new DataView(e.buffer, e.byteOffset, e.byteLength));
                  for (var r = 0; r < s.magic.length; r += 1)
                    if (e[r] !== s.magic[r])
                      throw new c('magic-invalid', 'Config delta binary magic is invalid.', { offset: r });
                  var o = this._view.getUint16(s.header.formatVersionOffset, !0);
                  if (o !== s.formatVersion)
                    throw new c(
                      'version-unsupported',
                      'Unsupported config delta binary format version ' + String(o) + '.',
                      { registryId: t, offset: s.header.formatVersionOffset },
                    );
                  if (this._view.getUint16(s.header.reservedFlagsOffset, !0) !== s.reservedFlags)
                    throw new c('flags-invalid', 'Config delta binary reserved flags must be zero.', {
                      registryId: t,
                      offset: s.header.reservedFlagsOffset,
                    });
                  var a = this._view.getUint32(s.header.stringCountOffset, !0),
                    l = this._readStringPool(s.headerSize, a);
                  this._strings = l.strings;
                  var u = this._getString(this._view.getUint32(s.header.registryIdStringIndexOffset, !0)),
                    d = this._getString(this._view.getUint32(s.header.contractHashStringIndexOffset, !0));
                  if (
                    ((this.baseDataHash = this._getString(
                      this._view.getUint32(s.header.baseDataHashStringIndexOffset, !0),
                    )),
                    (this.resultDataHash = this._getString(
                      this._view.getUint32(s.header.resultDataHashStringIndexOffset, !0),
                    )),
                    u !== t)
                  )
                    throw new c(
                      'registry-mismatch',
                      "Config delta registry id '" + u + "' does not match '" + t + "'.",
                      { registryId: u, offset: s.header.registryIdStringIndexOffset },
                    );
                  if (d !== n)
                    throw new c('contract-stale', "Config delta contract for '" + u + "' is stale.", {
                      registryId: u,
                      offset: s.header.contractHashStringIndexOffset,
                    });
                  if (this.baseDataHash !== i)
                    throw new c('base-stale', "Config delta base for '" + u + "' is stale.", {
                      registryId: u,
                      offset: s.header.baseDataHashStringIndexOffset,
                    });
                  var h = this._view.getUint32(s.header.tableCountOffset, !0);
                  this._readTableDirectory(l.nextOffset, h, u);
                }
                var t = e.prototype;
                return (
                  (t.hasTable = function (e) {
                    return this._tables.has(e);
                  }),
                  (t.openTable = function (e, t) {
                    var n = this._tables.get(e);
                    if (!n)
                      throw new c('table-missing', "Config delta table '" + t + "' was not found.", {
                        table: t,
                      });
                    if (this._openedTables.has(e))
                      throw new c(
                        'table-already-opened',
                        "Config delta table '" + t + "' was already opened.",
                        { table: t },
                      );
                    return (
                      this._openedTables.add(e),
                      new d(
                        this._bytes,
                        this._view,
                        this._strings,
                        n.itemCount,
                        n.payloadOffset,
                        n.payloadLength,
                        t,
                      )
                    );
                  }),
                  (t.assertAllTablesRead = function () {
                    if (this._openedTables.size !== this._tables.size)
                      throw new c('tables-unexpected', 'Config delta contains unexpected tables.');
                  }),
                  (t._readStringPool = function (e, t) {
                    for (var n = [], i = e, r = 0; r < t; r += 1) {
                      this._assertRange(i, o.stringPool.lengthPrefixByteLength, 'string length');
                      var s = this._view.getUint32(i, !0);
                      (i += o.stringPool.lengthPrefixByteLength),
                        this._assertRange(i, s, 'string data'),
                        n.push(h(this._bytes, i, s)),
                        (i += s);
                    }
                    return { strings: n, nextOffset: i };
                  }),
                  (t._readTableDirectory = function (e, t, n) {
                    var i = t * s.tableDirectoryEntrySize;
                    this._assertRange(e, i, 'table directory');
                    for (var r = e + i, o = -1, a = 0; a < t; a += 1) {
                      var l = e + a * s.tableDirectoryEntrySize,
                        u = this._view.getUint32(l + s.tableDirectoryEntry.tableIndexOffset, !0),
                        d = {
                          tableIndex: u,
                          itemCount: this._view.getUint32(l + s.tableDirectoryEntry.itemCountOffset, !0),
                          payloadOffset: this._view.getUint32(
                            l + s.tableDirectoryEntry.payloadOffsetOffset,
                            !0,
                          ),
                          payloadLength: this._view.getUint32(
                            l + s.tableDirectoryEntry.payloadLengthOffset,
                            !0,
                          ),
                        };
                      if (u <= o || this._tables.has(u))
                        throw new c(
                          'layout-invalid',
                          'Config delta table indices must be unique and ordered.',
                          { registryId: n, offset: l },
                        );
                      if (d.payloadOffset !== r)
                        throw new c('layout-invalid', 'Config delta table payloads must be contiguous.', {
                          registryId: n,
                          offset: l,
                        });
                      this._assertRange(d.payloadOffset, d.payloadLength, 'table payload'),
                        (o = u),
                        (r += d.payloadLength),
                        this._tables.set(u, d);
                    }
                    if (r !== this._bytes.byteLength)
                      throw new c('layout-invalid', 'Config delta contains trailing or unclaimed bytes.', {
                        registryId: n,
                        offset: r,
                      });
                  }),
                  (t._getString = function (e) {
                    var t = this._strings[e];
                    if (void 0 === t)
                      throw new c('string-index-invalid', 'Config delta string index is out of range.', {
                        offset: e,
                      });
                    return t;
                  }),
                  (t._assertRange = function (e, t, n) {
                    if (!Number.isSafeInteger(e) || !Number.isSafeInteger(t) || e < 0 || t < 0)
                      throw new c('layout-invalid', 'Config delta ' + n + ' range is invalid.', {
                        offset: e,
                      });
                    if (e > this._bytes.byteLength || t > this._bytes.byteLength - e)
                      throw new c('layout-invalid', 'Config delta ' + n + ' is truncated.', { offset: e });
                  }),
                  e
                );
              })(),
            ),
            e(
              'ConfigTableReader',
              (function () {
                function e(e, t, n, i, r, o, s, a) {
                  void 0 === a && (a = '<unknown>'),
                    (this._bytes = void 0),
                    (this._view = void 0),
                    (this._strings = void 0),
                    (this._endOffset = void 0),
                    (this._tableName = void 0),
                    (this._registryId = void 0),
                    (this._offset = void 0),
                    (this.rowCount = void 0),
                    (this._bytes = e),
                    (this._view = t),
                    (this._strings = n),
                    (this.rowCount = i),
                    (this._offset = r),
                    (this._endOffset = r + o),
                    (this._tableName = s),
                    (this._registryId = a);
                }
                var t = e.prototype;
                return (
                  (t.readBool = function () {
                    var e = this.readUint8();
                    return (
                      e > 1 &&
                        this._fail(
                          'value-invalid',
                          "Config table '" + this._tableName + "' contains an invalid boolean marker.",
                        ),
                      1 === e
                    );
                  }),
                  (t.readNullableMarker = function () {
                    return this.readBool();
                  }),
                  (t.readUint8 = function () {
                    this._assertAvailable(1);
                    var e = this._view.getUint8(this._offset);
                    return (this._offset += 1), e;
                  }),
                  (t.readInt32 = function () {
                    this._assertAvailable(4);
                    var e = this._view.getInt32(this._offset, !0);
                    return (this._offset += 4), e;
                  }),
                  (t.readUint32 = function () {
                    this._assertAvailable(4);
                    var e = this._view.getUint32(this._offset, !0);
                    return (this._offset += 4), e;
                  }),
                  (t.readVarUint32 = function () {
                    for (var e = 0, t = 1, n = 0; n < 5; n += 1) {
                      var i = this.readUint8(),
                        r = 127 & i;
                      if (
                        (4 === n &&
                          r > 15 &&
                          this._fail(
                            'value-invalid',
                            "Config table '" + this._tableName + "' contains an overflowing varuint32 value.",
                          ),
                        (e += r * t),
                        0 == (128 & i))
                      )
                        return (
                          n > 0 &&
                            0 === r &&
                            this._fail(
                              'value-invalid',
                              "Config table '" +
                                this._tableName +
                                "' contains a non-canonical varuint32 value.",
                            ),
                          e
                        );
                      t *= 128;
                    }
                    return this._fail(
                      'value-invalid',
                      "Config table '" + this._tableName + "' contains an oversized varuint32 value.",
                    );
                  }),
                  (t.readSVarInt32 = function () {
                    var e = this.readVarUint32();
                    return e % 2 == 0 ? e / 2 : -(e + 1) / 2;
                  }),
                  (t.readFloat32 = function () {
                    this._assertAvailable(4);
                    var e = this._view.getFloat32(this._offset, !0);
                    return (this._offset += 4), e;
                  }),
                  (t.readFloat64 = function () {
                    this._assertAvailable(8);
                    var e = this._view.getFloat64(this._offset, !0);
                    return (this._offset += 8), e;
                  }),
                  (t.readSafeInt = function () {
                    var e = this.readFloat64();
                    return (
                      Number.isSafeInteger(e) ||
                        this._fail(
                          'value-invalid',
                          "Config table '" + this._tableName + "' contains an invalid safe integer.",
                        ),
                      e
                    );
                  }),
                  (t.readString = function () {
                    var e = this.readUint32(),
                      t = this._strings[e];
                    return (
                      void 0 === t &&
                        this._fail(
                          'string-index-invalid',
                          "Config table '" + this._tableName + "' contains an invalid string index.",
                        ),
                      t
                    );
                  }),
                  (t.readLength = function (e) {
                    var t = this.readUint32();
                    return (
                      void 0 !== e &&
                        t !== e &&
                        this._fail(
                          'value-invalid',
                          "Config table '" +
                            this._tableName +
                            "' list length does not match the generated tuple contract.",
                        ),
                      t
                    );
                  }),
                  (t.assertComplete = function () {
                    this._offset !== this._endOffset &&
                      this._fail(
                        'payload-unconsumed',
                        "Config table '" + this._tableName + "' payload was not read completely.",
                      );
                  }),
                  (t.failValue = function (e) {
                    return this._fail('value-invalid', e);
                  }),
                  (t._assertAvailable = function (e) {
                    e > this._endOffset - this._offset &&
                      this._fail(
                        'payload-truncated',
                        "Config table '" + this._tableName + "' payload is truncated.",
                      );
                  }),
                  (t._fail = function (e, t) {
                    throw new c(e, t, {
                      registryId: this._registryId,
                      table: this._tableName,
                      offset: this._offset,
                    });
                  }),
                  e
                );
              })(),
            ));
        function h(e, t, n) {
          for (var i = [], r = t + n, o = t; o < r; ) {
            var s = e[o];
            if (((o += 1), s < 128)) i.push(s);
            else {
              var a = void 0,
                l = void 0,
                u = void 0;
              if (192 == (224 & s)) (a = 31 & s), (l = 1), (u = 128);
              else if (224 == (240 & s)) (a = 15 & s), (l = 2), (u = 2048);
              else {
                if (240 != (248 & s))
                  throw new c('value-invalid', 'Config binary contains invalid UTF-8.', { offset: o - 1 });
                (a = 7 & s), (l = 3), (u = 65536);
              }
              if (o + l > r)
                throw new c('value-invalid', 'Config binary contains truncated UTF-8.', { offset: o });
              for (var d = 0; d < l; d += 1) {
                var h = e[o];
                if (((o += 1), 128 != (192 & h)))
                  throw new c('value-invalid', 'Config binary contains invalid UTF-8 continuation data.', {
                    offset: o - 1,
                  });
                a = (a << 6) | (63 & h);
              }
              if (a < u || a > 1114111 || (a >= 55296 && a <= 57343))
                throw new c('value-invalid', 'Config binary contains invalid UTF-8 code point.', {
                  offset: o - l - 1,
                });
              if (a <= 65535) i.push(a);
              else {
                var p = a - 65536;
                i.push(55296 + (p >> 10), 56320 + (1023 & p));
              }
            }
          }
          for (var f = '', v = 0; v < i.length; v += 1024)
            f += String.fromCharCode.apply(String, i.slice(v, v + 1024));
          return f;
        }
        i._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: config-registry
// uuid: chunks:///_virtual/config-registry.ts
// deps: cc, ./binary-spec.generated.ts
// ------------------------------------------------------------------
System.register('chunks:///_virtual/config-registry.ts', ['cc', './binary-spec.generated.ts'], function (e) {
  var t, n;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
      function (e) {
        n = e.CONFIG_BINARY_SPEC;
      },
    ],
    execute: function () {
      t._RF.push({}, 'b8e40QuJDZDLYtC/xMTcSJ3', 'config-registry', void 0),
        e('CONFIG_BINARY_FORMAT_VERSION', n.formatVersion),
        t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: binary-spec.generated
// uuid: chunks:///_virtual/binary-spec.generated.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/binary-spec.generated.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      t._RF.push({}, 'b196crdWfJCh6zIkQQfwhip', 'binary-spec.generated', void 0),
        e('CONFIG_BINARY_SPEC', {
          magic: [86, 67, 70, 71],
          formatVersion: 2,
          reservedFlags: 0,
          byteOrder: 'little-endian',
          headerSize: 28,
          header: {
            magicOffset: 0,
            formatVersionOffset: 4,
            reservedFlagsOffset: 6,
            registryIdStringIndexOffset: 8,
            contractHashStringIndexOffset: 12,
            dataHashStringIndexOffset: 16,
            stringCountOffset: 20,
            tableCountOffset: 24,
          },
          stringPool: {
            lengthPrefixByteLength: 4,
            encoding: 'strict-utf8',
            ordering: 'code-unit-sorted-unique',
          },
          tableDirectoryEntrySize: 16,
          tableDirectoryEntry: {
            nameStringIndexOffset: 0,
            rowCountOffset: 4,
            payloadOffsetOffset: 8,
            payloadLengthOffset: 12,
          },
          containerLayout: [
            'header',
            'string-pool',
            'table-directory',
            'contiguous-table-payloads-in-directory-order',
            'end-of-file',
          ],
          primitiveEncodings: {
            bool: 'uint8-marker',
            int32: 'fixed32-le',
            uint32: 'fixed32-le',
            varuint32: 'unsigned-leb128',
            svarint32: 'zigzag-unsigned-leb128',
            scaledInt32: 'scaled-zigzag-unsigned-leb128',
            safeInt: 'float64-le-safe-integer',
            float32: 'ieee754-float32-le',
            float64: 'ieee754-float64-le',
            string: 'fixed32-string-pool-index',
            enum: 'fixed32-wire-id',
            listLength: 'fixed32-length',
            nullable: 'uint8-presence-marker',
            struct: 'properties-in-schema-order',
            union: 'single-fixed32-enum-id-then-active-variant-properties',
          },
        }),
        e('CONFIG_DELTA_BINARY_SPEC', {
          magic: [86, 67, 68, 76],
          formatVersion: 1,
          reservedFlags: 0,
          byteOrder: 'little-endian',
          headerSize: 32,
          header: {
            magicOffset: 0,
            formatVersionOffset: 4,
            reservedFlagsOffset: 6,
            registryIdStringIndexOffset: 8,
            contractHashStringIndexOffset: 12,
            baseDataHashStringIndexOffset: 16,
            resultDataHashStringIndexOffset: 20,
            stringCountOffset: 24,
            tableCountOffset: 28,
          },
          tableDirectoryEntrySize: 16,
          tableDirectoryEntry: {
            tableIndexOffset: 0,
            itemCountOffset: 4,
            payloadOffsetOffset: 8,
            payloadLengthOffset: 12,
          },
          mapOperation: { delete: 0, update: 1, insert: 2 },
          containerLayout: [
            'header',
            'local-string-pool',
            'changed-table-directory',
            'contiguous-delta-payloads-in-schema-table-order',
            'end-of-file',
          ],
        }),
        t._RF.pop();
    },
  };
});

// ------------------------------------------------------------------
// recovered script: config-table
// uuid: chunks:///_virtual/config-table.ts
// deps: ./rollupPluginModLoBabelHelpers.js, cc
// ------------------------------------------------------------------
System.register(
  'chunks:///_virtual/config-table.ts',
  ['./rollupPluginModLoBabelHelpers.js', 'cc'],
  function (e) {
    var t, n, i, r;
    return {
      setters: [
        function (e) {
          (t = e.createClass), (n = e.inheritsLoose), (i = e.createForOfIteratorHelperLoose);
        },
        function (e) {
          r = e.cclegacy;
        },
      ],
      execute: function () {
        e('applyConfigMapDelta', function (e, t, n) {
          for (var i = t.slice(), r = new Map(), o = 0; o < i.length; o += 1) r.set(n.keyOf(i[o]), o);
          for (var s = 0; s < e.rowCount; s += 1) {
            var a = e.readUint8();
            if (2 !== a) {
              var l = n.readKey(e),
                u = r.get(l);
              if (void 0 === u)
                return e.failValue('Config delta references a missing ' + n.tableName + ' key.');
              if (0 !== a) {
                if (1 !== a) return e.failValue('Config delta contains an unknown map operation.');
                for (var c = i[u], d = new Map(), h = e.readUint32(), p = 0; p < h; p += 1) {
                  var f = e.readUint32();
                  if (d.has(f)) return e.failValue('Config delta updates the same field more than once.');
                  d.set(f, n.readChangedField(e, f));
                }
                i[u] = n.rebuildRow(c, d);
              } else {
                i.splice(u, 1), r.delete(l);
                for (var v = u; v < i.length; v += 1) r.set(n.keyOf(i[v]), v);
              }
            } else {
              var _ = n.readRow(e),
                g = n.keyOf(_);
              if (r.has(g)) return e.failValue('Config delta inserts an existing ' + n.tableName + ' key.');
              r.set(g, i.length), i.push(_);
            }
          }
          return e.assertComplete(), i;
        }),
          r._RF.push({}, 'aa1ffm17AJPTJ2qiVelZuG4', 'config-table', void 0);
        var o = [],
          s = e(
            'ConfigTable',
            (function () {
              function e(e) {
                (this._rows = void 0), (this._rows = e.slice());
              }
              return (
                t(e, [
                  {
                    key: 'rows',
                    get: function () {
                      return this._rows;
                    },
                  },
                  {
                    key: 'count',
                    get: function () {
                      return this._rows.length;
                    },
                  },
                ]),
                e
              );
            })(),
          );
        e(
          'ConfigKeyedTable',
          (function (e) {
            function t(t, n, r) {
              var o;
              ((o = e.call(this, t) || this)._primary = new Map()),
                (o._tableName = void 0),
                (o._tableName = r);
              for (var s, a = i(o.rows); !(s = a()).done; ) {
                var l = s.value,
                  u = n(l);
                if (o._primary.has(u)) throw new Error('Duplicate ' + r + ' primary key ' + String(u) + '.');
                o._primary.set(u, l);
              }
              return o;
            }
            n(t, e);
            var r = t.prototype;
            return (
              (r.get = function (e) {
                return this._primary.get(e);
              }),
              (r.require = function (e) {
                var t = this._primary.get(e);
                if (!t) throw new Error(this._tableName + ' key ' + String(e) + ' was not found.');
                return t;
              }),
              (r.has = function (e) {
                return this._primary.has(e);
              }),
              t
            );
          })(s),
        ),
          e(
            'ConfigUniqueIndex',
            (function () {
              function e(e, t, n, r) {
                (this._rows = new Map()), (this._label = void 0), (this._label = n + ' ' + r + ' index key ');
                for (var o, s = i(e); !(o = s()).done; ) {
                  var a = o.value,
                    l = t(a);
                  if (this._rows.has(l)) throw new Error('Duplicate ' + this._label + String(l) + '.');
                  this._rows.set(l, a);
                }
              }
              var t = e.prototype;
              return (
                (t.get = function (e) {
                  return this._rows.get(e);
                }),
                (t.require = function (e) {
                  var t = this._rows.get(e);
                  if (!t) throw new Error(this._label + String(e) + ' was not found.');
                  return t;
                }),
                e
              );
            })(),
          ),
          e(
            'ConfigNonUniqueIndex',
            (function () {
              function e(e, t) {
                this._rows = new Map();
                for (var n, r = new Map(), o = i(e); !(n = o()).done; ) {
                  var s = n.value,
                    a = t(s),
                    l = r.get(a);
                  l || ((l = []), r.set(a, l)), l.push(s);
                }
                for (var u, c = i(r); !(u = c()).done; ) {
                  var d = u.value,
                    h = d[0],
                    p = d[1];
                  this._rows.set(h, p);
                }
              }
              return (
                (e.prototype.getAll = function (e) {
                  var t;
                  return null != (t = this._rows.get(e)) ? t : o;
                }),
                e
              );
            })(),
          ),
          r._RF.pop();
      },
    };
  },
);

// ------------------------------------------------------------------
// recovered script: vita-victory-stat-rules
// uuid: chunks:///_virtual/vita-victory-stat-rules.ts
// deps: cc
// ------------------------------------------------------------------
System.register('chunks:///_virtual/vita-victory-stat-rules.ts', ['cc'], function (e) {
  var t;
  return {
    setters: [
      function (e) {
        t = e.cclegacy;
      },
    ],
    execute: function () {
      function n(e) {
        return 'number' == typeof e && Number.isFinite(e);
      }
      e({
        isVitaVictoryComboImproved: function (e, t) {
          return n(e) && n(t) && e > t;
        },
        isVitaVictoryComboThresholdReached: function (e, t) {
          return n(e) && n(t) && e >= t;
        },
        isVitaVictoryScoreImproved: function (e, t) {
          return n(e) && n(t) && e > t;
        },
        isVitaVictoryScoreThresholdReached: function (e, t) {
          return n(e) && n(t) && e >= t;
        },
        isVitaVictoryTimeImproved: function (e, t) {
          return n(e) && n(t) && e < t;
        },
        isVitaVictoryTimeThresholdReached: function (e, t) {
          return n(e) && n(t) && e <= 1e3 * t;
        },
      }),
        t._RF.push({}, '3f051w5FhxBC7RhECNB/mli', 'vita-victory-stat-rules', void 0),
        t._RF.pop();
    },
  };
});
