# Party Mode game plugins

A Party game in its own files, so a game builder never edits `firestick/index.html` (the TV host) or `firestick/play.html` (the phones).
The seven built-in games (Trouble, Sorry!, Monopoly, 500 Rummy, Risk, Uno, Scattergories) stay inside those two pages, unchanged.

```
firestick/games/registry.js     one line per plugin game (both pages load it)
firestick/games/<id>.js         the TV side       PartyGames.define(id, {...})
firestick/games/<id>-phone.js   the phone side    PartyGames.definePhone(id, {...})   (optional)
```

## 1. The registry line

```js
{id:"snakes", title:"Snakes and Ladders", n:"2-6", min:2, max:6, meta:"Climb and slide", colors:["red","blue","green","yellow","purple","teal"],
 files:{tv:["../snakes/boards.js","../snakes/engine.js","../snakes/brain.js","../snakes/board.js","../ui/picker.js","games/snakes.js"], phone:["games/snakes-phone.js"]}}
```
- `files` paths are relative to `firestick/`, loaded in order, each once. Put the game's own engine first: Party uses the SAME engine as the
  phone game (pure, no DOM, plain-JSON state, `snapshot(G, seat)`), so a rule fixed on the phone side is fixed in Party too.
- Optional: `colors` (seat keys in seat order; default the 10 Party colours red, blue, green, yellow, orange, purple, teal, pink, black,
  brown), `palette` (`{key: ["#hex", "Name", luxeSeat1to10]}` for seats beyond those 10, e.g. War's 16), `thumb` (tile art; default
  `../ui/art/thumb-<id>.svg`), `felt` (the phones use the felt background), `pickColors` (phones pick one of the 4 classic colours in
  the lobby, as in Trouble and Sorry!).
- A plugin that SPEAKS (Motocross War's announcers) lists the shared voice among its TV files: `../mxwar/announce-lines.js`, `../mxwar/announce.js`,
  `../ui/voice.js` (it loads `ui/voice.css` itself when the captions are mounted) and `../mxwar/booth.js`. Only the TV loads them: the phones' files never
  do, so the phones are silent. The TV speaks through the Fire TV app's text-to-speech bridge (`window.AndroidTV`), else the browser's voices, else captions. The announcers are men: only a voice known to be a man's is ever used (`ui/voice.js`, and `MenVoices.kt` in the app); a TV with no man's voice shows captions.
- The tile appears after the seven built-in games. Picking it loads the TV files, then opens the lobby (QR, room code, phones join).
  A phone loads the phone files when it joins the room (its messages wait, in order, until they are in).
- Add the files to the hub's `sw.js` cache list only if the hub caches Party files (it does not today); `firestick/` has no service worker.

## 2. The TV side: `PartyGames.define(id, def)`

| `def` | |
|---|---|
| `defaults()` | the lobby settings object a new lobby starts with (official rules), e.g. `{version:"classic", over:{}}` |
| `lobby(api, cfg, el)` | draws the game's lobby box (Version, house rules, board pick...) into `el`; called again after every change |
| `versionName(cfg)` | the short name on the Start button ("Start Snakes and Ladders · 4 players · Milton Bradley 1943") |
| `restore(saved)` | optional: check a saved lobby setting (Save / Load in the lobby) before it is used |
| `start(H, cfg)` | runs the game (an `async` function is fine); an error thrown here goes back to the game picker with a toast |
| `skin` | optional `Skins.apply` / stage name (default the id) |
| `noWait` | `true`: a phone that reconnects gets only its open ask / your `onReconnect` snapshot, not "Waiting for your turn…" |

**The lobby api** (`lobby(api, cfg, el)`): `api.rules({versions, house, opts(cfg), show(houseRow, opts)})` draws the same Version cards and
rule rows as 500 Rummy / Risk / Uno (cfg = `{version, over}`; `house` rows `[key, label, "bool"|"choice", [[value,label]...], official]`,
row 4 truthy = tagged official, else "house"; `opts(cfg)` = the effective rules). Append your own rows after it (a board picker with the
big preview, "Who is the youngest?"). `api.redraw()` after a change, `api.set(cfg)` to replace the settings, `api.seated()` phones,
`api.players()` seats in play, `api.esc/attr/BG/toast/paintIcons`. Players, Computer players, Game speed, Computer skill and Save/Load
are the host's own rows: nothing to do. Style the lobby with CSS scoped by `html[data-pgame="<id>"]`.

**The host `H`** (`start(H, cfg)`), taken from what the built-in games use:

| Seats | |
|---|---|
| `H.seats` | `[{i, color, hex, seat, name, phone, cpu}]` in seat order: the phones' seats and the computers (fresh random names from names.js, robot badge via `chipHTML({cpu:true})`) |
| `H.colors`, `H.name(c)`, `H.hex(c)`, `H.seatNo(c)` | seat keys; the live name (a computer that took over a left phone gets its own name) |
| `H.isPhone(c)` / `H.isHuman(c)` / `H.isAway(c)` | a phone holds the seat now / and its player is not away (a phone that leaves mid-game: the computer plays that seat from then on) |
| `H.skill()` | "easy" / "normal" / "hard" (the lobby's Computer skill) for your AI brain |

| Time | |
|---|---|
| `H.sleep(ms)` | a pause scaled by Game speed: it waits `ms x H.pace()`, and the pace is 1.8 at Medium (0.9 Fast, 3.15 Slow), so `H.sleep(ms / 1.8)` waits `ms` at Medium like the phone game's `dl(ms)`; animation lengths: `ms * H.pace() / 1.8` (`H.speed()` "slow"/"medium"/"fast"). After a quit it never resolves, so the game loop just stops |
| `H.live()` | false once the game was quit (Back twice, New game) |

| Phones | |
|---|---|
| `await H.turn(c, st, {title, sub, timeoutMs})` | this seat's turn on its phone: sends `{t:"ask", kind:id, st}`; resolves `{id, data}` (what the phone's `api.act(id, data)` sent) or `null` = the computer plays this one (the phone timed out after 2 min: it is marked away and gets "Take over"; or it left) |
| `await H.ask(c, title, sub, options, extra)` | a plain choice: the phone shows the option buttons, no phone code needed (`options [{id,label,color}]`, `extra.dflt` = the safe default id) |
| `H.push(c, st)` / `H.pushAll(fn(c), skipColor)` | a snapshot to one phone / every phone (`{t:"pgs", st}`; `st.afk` is set for an away seat) |
| `H.wait(c, msg, turnC)`, `H.waitAll(exceptC, turnC, msg)`, `H.info(c, msg)` | "Waiting..." screens and a toast on a phone. An away seat gets no "Waiting..." (it keeps your last `H.push` snapshot with `st.afk` and its Take over). A game with its own phone view usually just `H.push`es snapshots instead |
| `H.interrupt(c)` | ends that seat's open ask now (resolves `null`) |
| `H.onReconnect(fn)` | a phone came back: re-send snapshots (its open ask is re-sent by the host) |
| `H.onView(fn(c, data))` | the phone's `api.view(data)` (taps that are not an answer: previews, "UNO!") |
| `H.onTakeOver(fn(c))`, `H.onLeave(fn(c))`, `H.onEnd(fn)` | Take over pressed / a phone left mid-game / the game is left (clean up timers) |
| `H.onRejoin(fn(c))` | optional: a phone took seat `c` back by invite (section 8); `H.name(c)` is that player's name again. Without it the host calls your `onLeave(c)`, then your `onTakeOver(c)` |
| `H.send(o)`, `H.sendTo(c, o)` | raw messages (every message carries `game: id`) |

| The TV | |
|---|---|
| `H.frame(html, hint)` | the game screen (top bar with the game and room, the TV hint bar). Mark the board `data-stage-solid` (or `.bg-frame`), text on the stage `data-stage-text` |
| `H.status(html)`, `H.hint(text)`, `H.toast(text)` | the bar's status line, the hint bar, a toast |
| `H.chipHTML(p)`, `H.markTurn(host, key)`, `H.seatStyle(hex)` | the Luxe player strip (`{color, name, meta, cpu, out, turn, badge}`) and its whose-turn ring |
| `H.css(text)` | a style sheet removed when the game ends |
| `H.back(fn(src))` | a TV Back step of your own (return a step name, or false to pass). Sheets opened with `BGUI.sheet` and the Victory screen close first by themselves; the host's own step is "press Back again to quit" |
| `H.sfx(name)`, `H.say(text)`, `H.music(style)` | `Sound.sfx`, `Sound.fromText`, `Sound.music` (register your style with `Sound.addStyle` in the game's own files) |
| `H.BG()`, `H.esc`, `H.attr`, `H.paintIcons`, `H.$` | helpers |

| Who goes first | |
|---|---|
| `H.firstResolve(n, draw, opts)` | the rule's result BEFORE the show (`BGUI.firstPlayer.resolve`; `null` without ui.js: pick it yourself) |
| `await H.first(o, firstC, dealC)` | the show, big on the TV; the phones get "You go first!" / "X goes first" (`o` = the BGUI.firstPlayer options: `mode, title, rounds, winner, players: H.fpPlayers(), result(w)`). Never draw a status, log line or ring that names the first player before it lands |

| Standings and the end | |
|---|---|
| `H.standings(fn)` | `fn()` returns rows `{name, color: hex, v: "12 pts", s: [score, tie-breakers...] (bigger first), win, at, k}`. The Victory screen (TV and phones) lists them in UNIQUE places 1 to N (up to 16): the winner, then `s`, then `at` (who got there first: a time or sequence number, smaller first), then `k` (seat order). Never two players on one place |
| `H.rank(rows)` | the same order for a live standings panel: a sorted copy, each row with `place` 1..N |
| `H.over(winnerName)` | the end: the phones' "X wins!" + Victory, the TV's Victory a moment later (New game / See the board) |

The Party save: the lobby's Save / Load keep the settings (`cfg` rides along as `pg`, per game: `party-<id>`). Party games are not
saved mid-game (the same as the built-in seven); a phone that drops reconnects to its seat and gets its view back.

## 3. The phone side: `PartyGames.definePhone(id, def)` (optional)

| `def` | |
|---|---|
| `show(st, ask, api)` | draw this phone's view of `st` (a `pgs` snapshot, `ask` null) or its turn (`ask` = the TV's ask, `st` = `ask.st`). Wrap it in an element with class `pgph` (the who-goes-first banner then leaves it on screen) |
| `reset(api)` | the game ended or the room closed |

`api`: `api.main` (the page's main box), `api.act(id, data)` answers the open turn (false if none), `api.asking()`, `api.view(data)`,
`api.take()` (Take over), `api.color()`, `api.name()`, `api.seat(c)`, `api.hex(c)`, `api.put(html)`, `api.toast(text)`, `api.optHTML(label,
attrs, color)` (a seat-coloured button), `api.afkHTML(id)` (the "computer is playing for you / Take over" line), `api.focusFirst()`,
`api.waiting(msg)`, `api.esc`, `api.BG`. Phone text >= 12 px, targets >= 44 px. Show `st.afk` with `api.afkHTML` + `api.take()`.

## 4. Checklist for a new Party game
1. The engine is the phone game's own (no copy). `snapshot(G, seat)` hides other players' private cards.
2. The registry line; `games/<id>.js` (lobby with Version + house rules, start); `games/<id>-phone.js` if the phone needs more than buttons.
3. Computers: the game's AI brain with `H.skill()`; every computer action visible and paced with `H.sleep`; hops one space at a time.
4. Who goes first with `H.firstResolve` + `H.first`; standings with `H.standings`; the end with `H.over`.
5. Test: TV 1920x1080 `?tv=1` + 2 phones (real keys on the TV, taps on the phones): lobby, start, turns, a phone reloaded mid-game,
   a phone that leaves, Back twice, Victory with places 1..N. Tests live under BG_audit; never in this folder.
6. Trying a plugin before it is listed: `PartyGames.add(line)` at run time. BG_audit/sprint/party2/pgtest-plugin.js (a tiny "Race Test"
   game injected by the test before the page's scripts) and pg_plugin.js (TV + 2 phones over the real relays) show the whole path.
   A phone's taps reach the TV a moment later: wait for the TV's state, never read it in the same instant you tapped.

## 5. Notes from the first plugin (Snakes and Ladders, games/snakes.js)
- The whole plugin is three files: the registry line, `games/snakes.js` (lobby + TV game) and `games/snakes-phone.js`. The phone gets a slim
  view built from `snapshot(G, seat)` (no board layout over the relays); the roll happens on the TV.
- Lobby extras go into the box after `api.rules(...)`: insert your section after the Version section (`el.querySelectorAll('.ps-sec')[0]`).
  The big-preview picker is `BGUI.picker` (add `../ui/picker.js` to your `files.tv`); its `refocus` puts the ring back on your row.
  Re-focus your own rows after a redraw (renderRuleBox restores only `data-k` / `data-v` buttons).
- The lobby api has the seat COUNT (`api.players()`, `api.seated()`), not the seated names: snakes.js reads the host's seat cards
  (`#players .bg-seatcard:not(.bg-seatcard--empty)`, `data-seat` + `.bg-seatcard__name`) for its "Youngest player" row, and a
  MutationObserver on `#players` redraws its box when the count or the phones change (the host redraws only its own rows then).
- Engine rule rows with a "house" flag must be flipped for `api.rules` (its row[4] means OFFICIAL). Rows whose choices depend on other
  rules: pass the rows computed for the current rules on every redraw (the lobby box is redrawn after each change).
- The host puts "Players: use your phones" back in the hint bar when an ask ends: set `H.hint(...)` again when your next step starts.
- After `H.over` the host adds New Game UNDER the hint bar: leave room for it (snakes.js shrinks the board and the log by a class on
  game over), or the TV page scrolls and the board's top is cut.
- A game save of your own works (the host saves only lobby settings): snakes.js autosaves `G` after every roll in localStorage
  ("party-snakes-live") and offers "Continue the saved game" in its lobby box when the table has the same number of seats.
- Expose test hooks on `window.__<id>` (the order of what played, counters, a resync), never test-only behaviour: the tests
  (BG_audit/sprint/party2/sn_party.js) rig dice through the engine's own `G.rig` queue.


## 6. Notes from the second plugin (Candy Land, games/candy.js)
- Registry: `{id:"candy", ..., colors:["red","blue","green","yellow"], pickColors:true, files:{tv:["../candy/engine.js","../candy/brain.js",
  "../candy/board.js","../ui/picker.js","games/candy.js"], phone:["../candy/board.js","games/candy-phone.js"]}}`. A phone may load the
  game's art file too (the cards on the phone are candy/board.js's own `cardSVG`; the phone side falls back to a swatch without it).
- A game with a real choice inside a turn ("draw two, choose one"): two `H.turn` asks in a row (`st.ask` "draw", then "pick" with the two
  cards, their exact outcomes and the best one marked). The phone shows an ask only when `api.ask.st.step` AND `.phase` match the snapshot.
- Picture of each Version in the lobby: build the board once into a detached element and cache its HTML (`preview()` in candy.js); take
  out any text that would fall under the TV floor at thumbnail size. The picker then works as for Snakes (Back closes, OK picks).
- The who-goes-first show in `layout:"peek"` hides its title: use the full layout when the title carries the rule ("The youngest player
  goes first").
- The phone keeps the line of the move BEFORE while the TV still animates the next one (the new log line would spoil it).
- While a choice plays out, keep each card's outcome text from the moment of the choice (after `apply` the engine's state has moved on).

## 7. Notes from the third plugin (War, games/war.js: 2 to 16 seats, everyone acts at once)
- Registry: `{id:"war", n:"2-16", min:2, max:16, colors:[the 10 Party colours + "lime","sky","magenta","cream","mint","coral"],
  palette:{lime:["#b6e04e","Lime",3], ...}}` (war/index.html's seats 11-16). `max` sets the room size and the lobby's computer row
  (0-14 with 2 phones); nothing in index.html / play.html changes for 16. `thumb` may point at a hero poster (`object-fit: cover` crops it).
- A simultaneous game: start one `H.turn` per person AT ONCE (each phone gets its own ask; the host keeps them apart by request id) and let
  the computers act on timers; apply each answer the moment it arrives, and play the table's events once the engine resolves. Several
  open asks are fine; `H.interrupt(c)` ends one (the Auto switch uses it).
- An "Auto" switch on the phone: `api.view({auto:true})` -> `H.onView` keeps it per seat; the TV then plays that seat like a computer
  (but the player stays a person, not "away"). Put such a switch ABOVE the main button: a Flip that appears under a finger on the way to
  the switch gets tapped instead (seen in the test). The phone re-sends the switch until the TV's snapshot confirms it, and answers an
  ask that crossed the switch by itself.
- Many phones: debounce the snapshots (`pushSoon`, 450 ms) while seats act one by one; push at once at the turn boundaries.
- A layout for 2 to 16 seats: try every column count, keep the one that gives the largest card, place the first half of the seats above a
  centre band and the rest below; the side rail's row height comes from the room left (`--rh`) and is a fixed `height`, never `min-height`
  (16 rows of 1.5rem fit 1080p with the hint bar clear). A 16-row Victory uses the host's two-column card by itself.
- A game with no first player (everyone acts at once) plays its deal as the opening show instead of `H.first` (OK skips it).
- Tests: `window.__warp` (counters, the seats' Auto map, `sync()`); rig a war by swapping cards between packets (the engine's check stays
  clean). A live game guards the TV page: quit it with Back before loading another page in a test, or the navigation waits on the prompt.

## 8. Getting back in (every Party game; the CEO, 2026-10-16: "a way to get back in ... maybe an invite from the host")
- The host does it for every game, built-in and plugin. During a game the TV's top bar has **Menu** (also the remote's Menu key):
  Resume, New game and **Invite a player back**, the seats a computer plays (the phone left, is away, or has been quiet for 25 s; or a
  computer from the start), each with **Invite**. The TV then shows the room code, a 4-digit seat code and a QR
  (`play.html?room=ABCDE&seat=1234`); the code works once, for 5 minutes. A code that was used (two phones racing: the slower hears "taken"), cancelled or ran out says so on the phone; seated, the phone drops `seat=` from its address so a reload goes straight back.
- A phone that joins a started game gets `{t:"nojoin", why:"started", rejoin:1}` and shows "The game has started. Ask the host to invite
  you back" with a seat-code field. A valid code takes the seat: a person's seat keeps its name and colour, a computer's seat takes the
  phone's name; the phone that held it (away or quiet) gets `{t:"bumped"}` ("Another phone has your seat now": never two phones on one
  seat); the TV toasts "<name> is back". A phone whose name (or stored pid) matches a seat that is open again also asks the host: a TV
  sheet "Let them back in / Not now" (Back = Not now; nobody answers in 60 s = Not now).
- What a plugin does: nothing, when its `onLeave(c)` re-reads `H.name(c)` / `H.isPhone(c)` and its `onTakeOver(c)` sets the seat's human
  flag and pushes the phone's view (Snakes, Candy Land and War do): for a seat taken back the host calls `onLeave(c)` and then
  `onTakeOver(c)`. A plugin with more to hand back registers `H.onRejoin(fn(c))` instead. Read seats live (`H.isPhone`, `H.isHuman`,
  `H.name`) rather than keeping copies.
- A reloaded phone goes straight back to its seat (it keeps the room in `bgfs_seat`, forgotten on Leave, and its name in the shared
  `bg_player_name`), and the host's `{t:"you", started:1}` keeps it off the lobby screen. Escape / Backspace / GoBack on the TV host take the
  same step as the remote's Back.
- Test hooks: `window.__fs.rejoin` (read-only: `gone`, `invites`, `asks`, `open()` = the colours the Menu lists). Tests:
  BG_audit/sprint/partyrejoin/.

## 9. Notes from the Motocross War plugin (games/mxwar.js: real lap times, the cards decide the seconds)
- The TV loads the phone game's own time model: `../mxwar/time.js` goes right after `../mxwar/race.js` in the registry line (the same ES5 file as the
  phone page, plain arithmetic, so every device gets the same bits). The War is unchanged; after each battle `Race` turns that lap's public result
  into every rider's lap time (`G.tm`, plain JSON in the race snapshot, so a saved Party race and a reloaded TV keep it).
- The TV host is authoritative: it runs the race, the clock (`MXWar.Track.setModel`, the 2D view rides the race clock) and the announcers. A phone
  never runs a model. `phoneSt` (the compact state each phone gets) carries `race.tw` (the tower rows: place, number, name, gap as text, DNF mark,
  fastest-lap mark) and `race.you` (this seat's YOU readout: place, seconds to the leader and to the rider ahead, last and best lap, why the lap
  was fast or slow, the crash rule that applies), so the phones show the same standings, gaps and YOU lines as the TV with no model of their own.
  The live rows are computed once per clock instant (one computation serves every phone's push); the host pushes on every event and on a 5 s tick while a
  race runs, never on every frame, because the relays are public MQTT.
- The TV tower lists every rider (up to 40) without scrolling: one column up to 22 riders, two columns beyond (`is-cols2`), the row height follows the room left.
- Test hooks: `window.__mxp.phoneSt(color)` returns the snapshot that phone would get; `window.__mxpLap` (ms) sets the lap length of the race clock. Tests:
  BG_audit/sprint/mxtimebuild/ (s4-party.js is the TV + 3 phones round trip).
- THE 3D RACE on the TV (mxlive, 2026-10-18): the race view adapter (`raceView`) also loads the phone game's 3D view (`../mxwar/race3d.js`, an ES
  module imported at run time; the classic scripts it rides on, `../mxwar/course.js`, `../mxwar/layouts.js`, `../mxwar/data/tracks.js`, are in the registry
  line) and draws the race over the lane wherever WebGL2 works. The 2D track stays: it keeps THE race clock (model mode: the clock, the events) and the
  3D view rides it (`V3.setModel(rc, {clock})`: every rider where the time model says, in the tower's order); it is also the fallback (no WebGL2, `?gl=0`,
  the device's Graphics = Classic 2D in the phone game's Menu, a lost GPU, a device too slow for 3D). The TV starts at the FIRE TV quality (`html[data-quality]`)
  unless the device picked one in the phone game's Menu. Over the picture the corner window moves to the top right (the hero camera keeps the person's
  rider low in the right third); a war flashes across the top; C or Play/Pause on the remote cycles the cameras. The phones stay controllers (no 3D).
  The announcers hear the 3D picture's moments (`hooks.shown`: the holeshot into turn 1, crashes, passes, lapped riders, the checkered flag). Hooks:
  `window.__mxp.rv.is3D()`, `rv.kind` ("3d" | "2d"), `window.__mxpv3` (the view). Tests: BG_audit/sprint/mxlive/tools/p5-party.js.
- A NEW 3D RACE NEVER BLOCKS THE TV LONG (mxlive review fix, 2026-10-19): the adapter builds the race's world over short tasks (`V3.prepareWorld`; the next
  race's world is built while a panel shows: `rv.prepare`), then its riders; the view compiles and first-uses its shaders while nothing draws. Meanwhile the
  race HOLDS (`rv.holding()`): the race clock does not run, the gate does not drop and no lap's cards turn; a card over the picture says "The riders roll up to
  the gate". Tests: BG_audit/sprint/mxlive/fix/.

## 10. Notes from the Egyptian War plugin (games/egyptian.js + games/egyptian-phone.js: a slap race over the network, judged fairly)
- Files: the TV plugin `games/egyptian.js` and the phone view `games/egyptian-phone.js` (registry `files.tv`: `../egyptian/engine.js`, `brain.js`, `cards.js`, then the plugin;
  `files.phone`: `../egyptian/cards.js`, then the phone view). The pure engine and the computers (Brain) are the solo game's, untouched; the plugin only drives them.
  The lobby shows all 5 Versions and every House row (the rows the Version already fixes are hidden) with a one-line description each.
- SLAP FAIRNESS. The TV is the table: the moment a card is fully on the screen is T0 (`landAt`). A slap that reaches the TV later is not "slower", it only travelled
  further, so every slap is brought back to the TV's clock before anyone is compared:
  1. The TV pings every phone (a tiny `pgs` snapshot `{v:1,ping:id}`; the phone answers with `api.view({pong,pt,sid})` and does not redraw) and keeps the last 9 samples
     per phone: RTT, and the clock offset theta of the minimum-RTT sample (NTP style).
  2. PRIMARY: the phone stamps the tap with its own clock (`pt`, from the pointerdown `e.timeStamp`); the TV maps it with theta. The assumption is a symmetric path
     (the error is half the up/down difference, measured about +-3 ms on the real relays, 207-228 ms RTT, uplink ~101-111 ms).
  3. FALLBACK (no stamp, an old phone, no sample yet): `arrival - T0 - RTT/2` with the median RTT of the samples (the brief's formula; the same assumption).
  4. A tap stamped more than 60 ms BEFORE T0 (it reacted to the old card) is stale and free: no burn, no win.
  5. One record per seat per window; the phone sends its taps as ONE `{t:"slaps", v:[...]}` batch per window and the engine rejects a batch that repeats a seat.
  6. WINDOW `ARB_WINDOW_MS = 250` (`EgyptianParty.WINDOW_MS`): 130 ms human spread + 2 x 40 ms relay jitter + 40 ms margin. The first tap opens the window; when it closes
     the earliest corrected time wins (an exact tie goes clockwise from the card's player), the others are "late" (free), no pattern at all is a false slap (burn).
     The next card is held until the window is flushed plus the slowest uplink, so nobody is cut off by a fast card. Protected while the uplink difference is <= the window
     (an RTT difference up to ~500 ms); beyond that a slower line can lose a very close race. A late straggler on an emptied pile is forwarded to the engine only
     within `G.won.ms + E.LATE (400)`.
  7. Computers: `Brain.react(...)` is on the same millisecond scale (Easy ~1000, Normal ~610, Hard ~470 median) and enters the same window as one more record.
- The arbitration is a pure function (`window.EgyptianParty`, also `module.exports`): `newLink/addSample/rttOf/thetaOf/uplinkOf/tapOf/judge/order/groups/collector`.
  Tests: BG_audit/games/egyptian/party/arb.test.js (node, simulated latencies) and the real-Edge runs party-a..d.js there (TV 1920x1080 `?tv=1` + 2 phones over the public relays).
- Slap on a just-taken pile is "late" and free. A Version that has no slapping (Beggar) greys the phone's Slap and says so.
- Take over: the House row "Next player takes over" is asked as an in-view Yes/No on the phone (`H.turn` kind "takeover"), not `H.ask`, so Slap stays live while the question is open.
  Auto sends Play for you; the phone re-sends it every 2 s until the TV confirms. An away phone (`api.afkHTML`) shows Take over (`api.take()`); a Time limit rings a bell and
  the standings (places 1..N) go through `H.standings`.
- The phone's main column has fixed heights (title, last-event banner, pile line): a text that grows or wraps never moves Play or Slap under a thumb.
- Test hooks (never used by players): `window.__egyptianp` (TV: stats counters, `G`, `links`, `lands`, `slapLog`, `batchLog`, `lastBatch`, `rig(r)` (= `E._rig`), `bell(ms)`,
  `state()`, `arb`), `window.__egph` (phone: `sid`, `shows`, `slaps`, `pongs`, `slap()`, `raw(d)`), `window.__egyptianTO` (ms for the ask timeout).

## 11. Notes from the Connect 4 plugin (games/connect4.js + games/connect4-phone.js: two seats, a Brain-driven computer, Pop and Swap on a phone)
- Two seats, `colors:["red","yellow"]` (seat 0 = red, seat 1 = yellow). The TV loads `../connect4/engine.js` and `../connect4/brain.js` before the plugin (the same ES5 files as the solo page);
  the phone loads only `connect4-phone.js`, no engine. The TV is authoritative: the phone gets a compact view (`phoneSt`: its own seat, the display board, the legal columns per kind `lg:{drop,pop,swap}`,
  the last event, hold / kept / hand) and answers with one `act("move",{t:"drop"|"pop"|"swap",c})`.
- Lobby: the four Versions (Classic, PopOut, Pop 10, 5-in-a-Row) are `api.rules({versions})`, the engine's own House rows (`E.houseRows`) are `api.rules({house})` with the engine's `HDESC` line under each
  title; rows that do nothing in the chosen Version are hidden. The engine marks `1` = House in its row's index 4; `api.rules` wants the opposite (`official`), so the plugin passes `h[4]?0:1`.
  Two rows are the plugin's own, inserted after the Version section: **Expert computer** (a switch: the host's Computer skill row stops at Easy / Normal / Hard, the engine's Brain has a fourth tier) and,
  when "Who starts" is "the youngest player", **Youngest player** (cycles the seated phones; OK picks). Start's line says "custom rules" and "Expert computer" when they are on.
- Skills: Easy / Normal / Hard = the Brain's easy / medium / hard (Normal maps to medium); Expert (the plugin's switch) = expert. A computer that plays an away person's seat is never Easy (it plays Medium).
  On start the plugin times `Brain.search` against a 40 ms reference and calls `Brain.setScale` only when the machine is slower (a Fire TV stick), so the node limits and the time per move stay about the same.
  The computer's "thinking" beat (dots in the turn line, the phone's "The computer is playing.") is `H.sleep`-paced, so the host's Pace row (fast / medium / slow) works.
- Who goes first: the engine's `firstPlayer()` decides; mode `coin` (only the House rule "a coin toss") goes through `H.first({mode:"flip"})` (the shared TV show and the phones' own bar); every other rule is a banner on the board.
- Phone: select, then confirm. A tap on a column (or one of the two 56 px arrows) only moves a ghost disc over the board and tells the TV (`api.view({hv,k,m})`, the TV draws the same ghost and a column highlight); the one big
  button (Drop in column N / Pop column N / Put it back in N / Swap) is the only thing that calls `api.act`. Why: a wrong column can lose the game, and seven columns on a 390 px phone are about 49 px wide (nine in
  5-in-a-Row: 38 px), so a single tap that plays would be too easy to get wrong. A Drop | Pop | Swap row appears only when the game has pop or swap. The board has no fixed height budget: `fit()` narrows the BOARD (never the
  controls) until the big button is on the screen, so the host's 6 s "You go first" bar, the away box, a 360 x 640 phone and the PopOut mode row never push Drop under the thumb.
- Pop 10: the fill phase is Drop only, the pop phase Pop only (a keeper: the disc flies to the player's tray and the same player pops again; a non-keeper is held and the phone's Put back picks a different column).
  The phone's counter reads "N kept of 10". 5-in-a-Row: the two outer slider columns are drawn as fixed and cannot be selected on the phone.
- The result is held back until the last animation ends (`shownOver`): the top bar, the side chips and the phones never say who won before the disc lands. A draw is shared: `H.standings` rows have equal keys, then
  `at` = who started, then `k`. A Victory row says "Connected four", "Kept N", "Draw" or "Best line N".
- Getting back in (section 8) needs nothing more than `onLeave` / `onTakeOver` / `onReconnect` re-reading `H.isHuman` / `H.isPhone`; a reloaded phone gets the whole view at once (`H.pushAll` on reconnect), and a
  new phone that takes a seat with a seat code is the same.
- Deviations: no felt colour and no thumb field in the registry (the default `ui/art/thumb-connect4.svg` is used; `ui/art/hero-connect4.svg` is a poster that nothing loads yet); `H.music("rummy500")` is the closest of
  the existing styles (a Connect 4 style of its own is a follow-up for sound.js); the two own lobby rows above; select-then-confirm instead of one-tap.
- Test hooks (never used by players): `window.__c4p` (TV: counters, `G`, `rig(r)` = `E._setBoard`, `state()` busy / thinking / hover, `thinkMs`, `scale`), `window.__c4ph` (phone: `shows`, `last`, `sent`, `pick(c)`,
  `mode(m)`, `confirm()`, `state()`), `window.__c4TO` (ms for the ask timeout, to test away / Take over). Tests: BG_audit/games/connect4/party/ (party-a.js, party-b.js, party-c.js; real Edge, TV 1920x1080 `?tv=1`
  + 2 phones 390x844 over the public relays).

## 12. Notes from the Mancala plugin (games/mancala.js + games/mancala-phone.js: two seats, the board sown seed by seed from the engine's events, select-then-confirm with a landing preview)
- Files: the TV plugin `games/mancala.js` (829 lines) and the phone view `games/mancala-phone.js`. Registry `files.tv`: `../mancala/engine.js`, `../mancala/brain.js`, then the plugin; `files.phone`: the phone view only (no engine, no brain on the phone).
  The pure engine and the computer (Brain) are the solo game's, untouched. **brain.js must be listed on its own**: engine.js only `document.write`s brain.js while the page is still loading, and the registry loads files dynamically, so a plugin that lists only engine.js has no computer.
- Two seats, `colors:["blue","yellow"]`. Lobby: the two Versions (Kalah, Oware) are `api.rules({versions})`, the engine's House rows (`E.houseRows`) are `api.rules({house})` with `E.HDESC` under each title; rows that do nothing in the chosen Version
  are hidden (Oware has no board-size rows, Kalah no grand slam). The engine marks `1` = House in a row's index 4, `api.rules` wants `official`, so the plugin passes `h[4]?0:1`. The plugin adds three of its own rows: **Expert computer** (the host's skill row stops at Hard),
  **Youngest player** (only when "Who starts" is the youngest) and **Saved game** (below). Skills: Easy / Normal / Hard = easy / medium / hard; Expert = expert; a computer that plays an away person's seat is never Easy.
- THE FLAT BOARD AND EACH PHONE'S VIEW. The engine's board `G.b` has `2P+2` cells in sowing order: seat 0's houses `0..P-1`, seat 0's store `P`, seat 1's houses `P+1..2P`, seat 1's store `2P+1` (the opposite of cell `i` is `2P-i`). On the TV, seat 0 is the bottom row and sows left to right,
  seat 1 the top row and sows right to left, each store at its row's end. A phone draws **its own** side along the bottom (left to right = the sowing way), the other side along the top, its store at the right end, theirs at the left end: the TV's board turned for that seat.
  Every cell carries its flat index (`data-i`), so the tests compare each phone with the engine cell by cell. `MancalaParty.layout(P, view)` is the one place that knows the orientation.
- SELECT, THEN CONFIRM. A tap on one of your non-empty houses (or one of the two 56 px arrows) only selects it: the house lights up with its seeds and the **landing cell** is marked, the box under the title says where the last seed lands ("Lands in your store: go again", "Captures 6 seeds",
  "Grand slam: captures nothing", "Lands in their house 3"), and the TV lights the same house and says the same in the third person (`api.view({hv,k})`). A second tap on another house moves the selection; only the one big **Sow N seeds** button calls `api.act("move",{t:"sow",p})`.
  Empty houses, the opponent's houses and (Oware) houses the engine does not allow are not selectable; the phone whose turn it is not has everything disabled. The phone has no rules of its own: every view carries `lg:{sow:[houses],swap}` and `pv:{house:{n,la,k,g,x,t}}` (seeds, landing cell, kind, gain, extra turn, text),
  computed on the TV by `MancalaParty.preview(G,s,p)` (it plays the move on a copy with the engine's own `E.play/E.after`), so Kalah, Oware and every House rule give the same answer on the TV and the phone and the phone never drifts from the engine. The pie-rule **Swap** is a separate big control shown only when
  the engine offers it (`lg.swap`: Kalah, pie rule on, the second player's first turn): first tap arms it ("Tap again to swap sides", Sow disabled, disarms by itself after 4 s), the second plays `act("move",{t:"swap"})`. `fit()` narrows the BOARD (never the controls) until Sow is on the screen
  (a 360 x 640 phone, the host's "You go first" bar). With 8 houses a side (Kalah's biggest) a phone narrower than 420 px lets the board bleed to the screen edges (`.mkph-bd.is-wide`, negative side margins) so every house stays at least 44 px wide (44.6 px at 360, 48.3 at 390); `fit()` clears its own inline margins when it grows the board back.
- EVENT-DRIVEN SOWING. `E.apply` runs first, then the TV replays the events on its own display board `DB`: `MancalaParty.stepsFor(DB, events, P)` turns `sow / capture / forfeit / extra / swap / sweep / win / draw` into steps (`lift`, `drop`, `take`, `forfeit`, `extra`, `swap`, `sweep`, ...) and `applyStep` changes `DB` for each,
  while the plugin animates it: the hand (a chip with the seeds still in it) lifts the seeds, hops along the sow path (WAAPI, pace-scaled, long sows hop faster), every drop pulses the house count, a capture flies the seeds to the store, "goes again" is a banner, a grand slam says "takes nothing", the swap flips the two sides,
  the end sweeps the leftover seeds to the store(s). At the end `DB` is compared with `G.b` (`stats.mismatch`, must stay 0). Nothing the animation shows is computed from rules: only from events. The result (the top bar, the chips, the log's win line, the phones) is held back until the last seed has landed (`shownOver`).
  The two pure parts (helpers + steps) are exported on `window.MancalaParty` and `module.exports` (before the browser guard), so a solo page can reuse the board-drawing logic and node can test them: `BG_audit/games/mancala/party/helpers.test.js` checks previews and replays against the engine over hundreds of random games.
- The computer runs on the TV only (`Brain.decide/think/react`, the "thinking" dots are `H.sleep`-paced, `calibrate()` times `Brain.search` against a 30 ms reference and calls `Brain.setScale` on a slow machine). The phone of an away human shows "The computer is playing for you" (`api.afkHTML`).
- Getting back in (section 8): `onReconnect` / `onTakeOver` / `onLeave` re-read `H.isHuman / isPhone` and re-push the view; a reloaded phone gets the whole view and its live ask back (a selection that was not sown is forgotten: selections belong to one `step` = ply:cur:epoch:askSeq).
  **Autosave, done by the plugin**: the host-level "Resume saved game" was reverted at the time, so the plugin saves `{v:1,G,t}` itself under the localStorage key `party-mancala-live` at the start of a game and after every move, and clears it when the game is over. The lobby shows a **Saved game** section
  ("Continue the saved game": version, players, score, move number, how long ago) only when a valid save exists (`E.check` clean); switching it on (`cfg.resume`) restores the board with its own Version and rules; the phones take its two seats in order (their names replace the saved ones), a seat without a phone is a computer.
- Pitfalls: (1) list brain.js (above); (2) the phone of the NEXT player must not look active during the animation, so the view carries `busy` and `again && !busy`; (3) the engine's `G.log` already has the "wins" line when the animation starts: filter `k:"win"/"draw"` until `shownOver`; (4) the pie rule's swap exchanges the two halves of the flat board,
  stores included: `applyStep` does the same; (5) the host's Victory screen covers the phone view, so tests of a phone's board after the end read the last view it received (`__mkph.last.b`); (6) `H.status` says "is sowing" while `busy`, not "pick a house on your phone"; (7) `E._setBoard` (the test rig) resets the move counters, so a rigged board is a new position, not a continuation.
- Look: accent `#c97d5a` (terracotta), `--accent-bright:#e6b394`, `--accent-deep:#3d1f12` (CIEDE2000 to the nearest shipped accent: uno `#ff5e4e` 13.16; the bright variant is 12.38 from risk `#ea9a4a`; the deep one 43.65 from uno). Art: `ui/art/thumb-mancala.svg` (320x240) and `ui/art/hero-mancala.svg` (1920x1080).
  The registry's `thumb` is the hero (as War and Egyptian War do); the default `thumb-mancala.svg` is for the solo page / hub tile. `H.music("rummy500")` is the closest of the existing styles.
- Test hooks (never used by players): `window.__mkp` (TV: counters `sows/drops/captures/extras/forfeits/swaps/sweeps/phoneMoves/cpuMoves/mismatch/rejected/saves/...`, `G`, `domBoard()`, `rig({b,cur,first,mc})` = `E._setBoard`, `state()`, `thinkMs`, `scale`), `window.__mkph` (phone: `shows`, `last`, `sent`, `pick(p)`, `confirm()`, `swap()`, `state()`),
  `window.__mkTO` (ms for the ask timeout, to test away / Take over). Tests: BG_audit/games/mancala/party/ (`helpers.test.js` in node; `party-a.js` smoke, `party-b.js` Oware + computer + forfeit + Swap, `party-c.js` reconnect / saved game / layout / 8 houses; real Edge, TV 1920x1080 `?tv=1` + 2 phones 390x844 over the public relays),
  every one through `.dev/run-one.ps1`.

## 13. Notes from the Crazy 8s plugin (games/crazy8s.js + games/crazy8s-phone.js + crazy8s/cards.js: two to eight seats, HIDDEN HANDS, a suit pick, a deal between rounds)
- Files: the TV plugin `games/crazy8s.js`, the phone view `games/crazy8s-phone.js`, and the card drawing `crazy8s/cards.js` (`window.Crazy8s.Cards`: `faceHTML / backHTML / tableCard / setFace / pipText / suitHTML / injectCSS`; sprite ids `c8-*`, class prefix `c8f`; one file for the TV, the phone and a future solo page).
  Registry `files.tv`: `../crazy8s/engine.js`, `../crazy8s/brain.js` (listed on its own, see section 12), `../crazy8s/cards.js`, then the plugin; `files.phone`: `../crazy8s/cards.js` and the phone view (no engine, no brain on the phone). Seats 2 to 8, `colors:` the eight seat colours in order. `felt:true`.
- Lobby: the two Versions (Classic, Power) are `api.rules({versions})`, the engine's House rows `E.houseRows` are `api.rules({house})` with `E.HDESC` under each title (`h[4]?0:1`, as in sections 11 and 12); the plugin adds **Expert computer** (the host's skill row stops at Hard) and a **Saved game** section.
  Who deals and who starts is the engine's (`firstPlayer`, `dealSeq`); the first dealer is shown with the shared `H.first` banner when the rules say so, otherwise a banner on the table.
- HIDDEN HANDS, THE POINT OF THIS PLUGIN. The TV never draws a hand's faces during a round: the table shows the discard pile (top card big, the NAMED suit after an 8), the stock with its count, and for every seat a fan of backs and a count badge. Each phone gets `phoneSt(c)` = `Crazy8sParty.viewFor(E.snapshot(G, seat), extras)`:
  the engine's own per-seat snapshot (its hand, the pile's top, the suit in force, counts, `lg` = what the engine allows right now, `fx` = what each rank does in this Version) and nothing else (no stock order, no other hand, no `hx`). `helpers.test.js` swaps every other hand and the stock under a view over 420 random games and checks the view for that seat does not change.
  The phone has no rules: the playable cards are `lg.pl`, an 8 in `lg.pl` means "ask for the suit", and the TV re-validates every move with `E.apply` (a wrong or old move is rejected, never played). The only place a hand is shown on the TV is the round-over screen (every hand face up with its points), by design.
  **It is hidden in the UI, not cryptographically**: Party Mode's relay is public MQTT and every phone's client sees every `pgs` message addressed to any pid. A cheater with developer tools could read another phone's hand. Fine for a living-room game; do not reuse this for anything with money in it.
- SELECT, THEN CONFIRM (as in sections 11 and 12). A tap on a lit card lifts it and the box above the hand says what it does ("Maya misses a turn", "the suit becomes Hearts", "your last card: play it and go out"); an 8 shows four big suit buttons (symbol + word + letter, never colour alone) BEFORE anything is played; the one big **Play** button, in a fixed
  place, is the only thing that sends `act("move",{t:"play",c,x?})`. When nothing can be played the same button becomes **Draw** ("Nothing to play: you must draw"); when the engine allows a voluntary Draw or Pass next to a playable card it is a second, small button that needs two taps (it arms for 4 s). The hand is a sideways row, sorted suit then rank,
  each card at least 44 px wide (it scrolls with 20+ cards); `fit()` shrinks the table above it, never the controls, so Play is on the screen on a 360 x 640 phone and with the host's bars. The dealer who must name the starter 8's suit gets the same four buttons and a Name button, and the dealer of the next round gets **Deal** (or presses OK on the TV).
- THE ANIMATION IS EVENT-DRIVEN. `E.apply` runs first, then `Crazy8sParty.stepsFor(pub, events)` turns `play / suit / last / reverse / skip / pend / penalty / draw / reshuffle / pass / roundover / deal / start / name / turn` into steps and `applyStep` changes the TV's public copy `pub`;
  `doStep` animates each (card flies from its seat's fan to the pile and flips, the suit banner after an 8, the penalty cues, the reshuffle, the "Last card!" cue). `verify()` compares `pub` with `publicOf(G)` after every move (`stats.mismatch` must stay 0). Phones are only told AFTER the TV has finished showing the move (`commit()`), so no phone knows before the table does.
  The round-1 deal events are not returned by `E.newGame`, so `inferStart` rebuilds them (tested against the real deal events of the later rounds).
- BETWEEN ROUNDS: a round ends with `ph:"between"`; the TV shows the round-over screen (every hand face up, its points, the match scores and the target); the dealer for the next round (`G.nx`) presses Deal on its phone or OK on the TV (a computer deals itself after a beat); a won match shows `H.standings`/`H.over`.
  HAND-SIZE: a hand can reach 20+ cards (Power's draws, a penalty chain), so the TV fan caps what it draws (badge shows the true count) and the phone scrolls.
- The computer runs on the TV only (`Brain.decide/think/react`, `H.sleep`-paced); `calibrate()` times one Expert decision against a 400 ms reference and calls `Brain.setScale` only on a slow machine (a Fire TV stick).
- Getting back in (section 8): `onReconnect / onTakeOver / onLeave` re-read `H.isHuman / isPhone` and re-push; a phone that reconnects mid-turn gets its OWN hand and its live ask back (selections belong to one `step`, a selection that was not sent is forgotten). Autosave is the plugin's own (`party-crazy8s-live`, `{v:1,G,...}`), written after every move, cleared when the match is over; the lobby's **Saved game** section appears only when `E.check` finds the save clean and the seat count matches.
- Look: accent `#d6455d` (a crimson, against the felt green), `--accent-bright:#f2909f`, `--accent-text:#ea7d90`, `--accent-deep:#4a0e1b`, `--accent-ink:#12040a`, `--accent-paper:#7d2a3b`. CIEDE2000 to the nearest shipped accent: accent vs uno `#ff5e4e` 14.66; bright vs candy `#ffc8cc` 13.45; text vs party `#f26ab6` 12.18; deep vs mancala 41.12. Art: `ui/art/thumb-crazy8s.svg` (320x240) and `ui/art/hero-crazy8s.svg` (1920x1080); the registry `thumb` is the hero.
- Pitfalls: (1) list brain.js on its own (section 12); (2) the engine zeroes `pend` at round end, so `applyStep` must too; (3) the engine's round-1 events are not returned; (4) never draw `G.hands` on the TV outside the round-over screen; (5) the phone's playable set comes from the engine (`lg.pl`), never from its own suit / rank test (Power's Two, Jack and Queen rules are the engine's); (6) after `roundover` the host's Victory screen covers the phones, so tests read `__c8ph.last`.
- Test hooks (never used by players): `window.__c8p` (TV: counters, `G`, `E`, `rig({h,pile,stock,sx,cur,dir,pend,dn,tot,ph,dealer,nx})` = `E._rig`, `state()`, `phoneSt(c)`, `pub()`, `geo()`, `mismatch`, `saves`, `scale`), `window.__c8ph` (phone: `shows`, `last`, `sent`, `pick(c)`, `suit(x)`, `confirm()`, `second()`, `state()`), `window.__c8TO` (ms for the ask timeout).
  Tests: BG_audit/games/crazy8s/party/ (`helpers.test.js` in node; `party-a.js` smoke (picker, hidden hands, select-then-confirm, 8 + suit picker, forced draw), `party-b.js` Power with 4 seats, a round, the reveal, the deal button, the match end, `party-b2.js` Classic 2 seats vs one Normal computer, away + Take over, the match end, `party-c.js` reload mid-turn, Leave, seat code, `party-c2.js` TV reload + Continue the saved game, `party-c3.js` 8 seats on the TV, 22-card hands on 390 x 844 and 360 x 640 phones; real Edge, TV 1920x1080 `?tv=1` + 2 phones 390x844 over the public relays). Lesson from `party-c2`: save-and-reload tests must wait until a person is asked AND nothing changed for a few seconds (a phone move still in flight over the relay lands after the save was read)., every one through `.dev/run-one.ps1`.

## 14. Notes from the Checkers plugin (games/checkers.js + games/checkers-phone.js: two seats, three Versions, a path entered square by square on a phone, a board that turns for the Dark seat, hops replayed from the engine's events)
- Files: the TV plugin `games/checkers.js`, the phone view `games/checkers-phone.js`. Registry `files.tv`: `../checkers/engine.js`, `../checkers/brain.js` (listed on its own, see section 12), then the plugin; `files.phone`: the phone view only (no engine, no brain on the phone). Registry line after the crazy8s one: `{id:"checkers", title:"Checkers", n:"2", min:2, max:2, meta:"Jump, crown, win", thumb:"../ui/art/hero-checkers.svg", colors:["blue","orange"], ...}`. Exactly two seats, so `colors` has two entries.
- Lobby: the three Versions (English, Russian, Brazilian) are `api.rules({versions})`; the engine's House rows `E.houseRows` are `api.rules({house})` with `E.HDESC` under each title (`h[4]?0:1`, as in sections 11 to 13). The plugin adds **Expert computer**, a **Youngest player** row (only when "Who starts" is "The youngest player": it picks one of the seated phones; computers have no age) and a **Saved game** section. Who moves first and which colour: in English the seat that starts is Dark (Red, moves down), in Russian and Brazilian it is Light (White / Black pieces for the other side); "The colour that moves first" (House) swaps that. A coin toss goes through `H.first`; the other starters get a banner on the table.
- THE BOARD, ONE DRAWING FOR EVERYTHING. The engine is a flat 32-square board (`G.b[sq]`, 1 Light man, 2 Dark man, 3 Light king, 4 Dark king; the printed number is `sq + 1`; geometry `E.geometry(o)` gives each square's `x`, `y`). The TV always draws Light at the bottom (no turning); English shows the standard numbers 1 to 32 (faint, in the top-left of each dark square, pieces are shifted so a number is never hidden), Russian and Brazilian show only the letters a to h and the ranks 1 to 8. Kings carry a crown mark (never colour alone). `pieceSVG(code)` is one inline SVG used by the TV, by the phone, by the player chips and by the art; the Dark side is Red in English, Black in the other two (`html.ck-black`).
- PER-PHONE ORIENTATION BY COLOUR. Each phone draws the board from its OWN colour: a Light seat sees Light at the bottom, a Dark seat sees the board turned 180 degrees (a Light seat draws square `(x, y)` in column `x`, row `7 - y` from the top; a Dark seat in column `7 - x`, row `y`; so `sq` is drawn where `31 - sq` is in the other view), so a player's pieces are always at the bottom and move "up". The cells carry `data-sq`, so taps are the engine's squares whatever the turn; `CheckersPhone.cellOf` is the one mapping. The test reads where every square is drawn from the DOM and compares it with `geometry()` for both seats, after every rig and after a reload.
- THE PHONE HAS NO RULES AND ENTERS A PATH ONE SQUARE AT A TIME. The TV puts the engine's legal paths into the view (`lg:[{p, j, t, n, k}]` = path, is a jump, text, pieces taken, crowns) plus `mj` (a jump is compulsory), `cj` (a jump exists), `mx` (the most any path takes) and `lesser` (squares of pieces that could capture but not the most; Brazilian's majority rule). `CheckersPhone` (pure, exported on `window.CheckersPhone` and `module.exports`) is the input state machine `{path, hist}`: `tap(L, S, sq)` selects a movable piece, extends the path with `E.nextSquares` semantics, switches to another movable piece, or backs up one step when the selected piece or the last landing square is tapped again; `undo` (the "Undo step" button), `cancel`, `complete`. A leg with only one continuation is added by the page itself (a forced chain), and every square that can come next is lit (a dashed ring when it is a jump); the pieces the move would take get a cross. With a compulsory capture only the pieces that can capture are selectable and the box says so; in Brazilian a piece that could only take fewer than the most says "You must take the most pieces (N)". Nothing is played until the ONE big Move button ("Move 22x15x8", "Move d6:f8:h6") is pressed: it is the only thing that sends `act("move", {path})`. While a path is being built the phone sends `api.view({hv:path})` so the TV lights the same piece and path (hover). The TV re-validates every move with `E.apply`; a refused one comes back as `rej` ("That move was refused" + the engine's own words) and the phone is asked again. Bars: Undo, Cancel and Move sit in a sticky bar (`position:sticky; bottom`), the squares are at least 44 px (45 px at 360 wide: the board bleeds to the screen edges), text at least 12 px; on a short phone (`max-height:720px`) the header and the bar get slimmer, and at 360 x 640 the page still scrolls a little (the board alone is 360 px).
- EVENT-DRIVEN HOPS. `E.apply` runs first, then the TV replays the events on its own display board `DB`: `CheckersParty.stepsFor(DB, events)` turns `move / capture / king / win / draw / over` into steps `lift`, `hop` (one per leg of the path, a flying king's whole run is ONE hop), `capture` (the jumped piece vanishes as its leg lands, not at the end), `king` (the crown flourish, in the middle of a Russian capture too, then the king hops on), `win`, `draw`, `over`; `applyStep` changes `DB` the same way. The pieces are absolutely positioned `div.ck-pc` moved with WAAPI transforms (pace-scaled). At the end `DB` is compared with `G.b` (`stats.mismatch`, must stay 0). Nothing the animation shows is computed from rules. The "must capture" cue (the lit pieces and the line "X must capture: a jump is compulsory") is raised from the legal view, not from the animation. Phones are told AFTER the TV finished (`busy`).
- The computer runs on the TV only (`Brain.decide/think/react`, the thinking dots are `H.sleep`-paced); `calibrate()` times `Brain.search` (40,000 nodes) against a 50 ms reference and calls `Brain.setScale` only on a slow machine. An away human is played by the same code and the phone shows "The computer is playing for you" (`api.afkHTML`).
- Getting back in (section 8): `onReconnect / onTakeOver / onLeave` re-read `H.isHuman / isPhone` and re-push; a reloaded phone gets the whole view and its live ask back (a path that was selected but not sent is forgotten: selections belong to one `step` = ply:cur:epoch:askSeq). Autosave is the plugin's own, localStorage `party-checkers-live` = `{v:1, G, t}` after every move, cleared when the game ends; the lobby's **Saved game** section ("Continue the saved game": Version, players, pieces, move number, how long ago) appears only when `E.check` finds the save clean; switching it on restores the board, colours and rules, the phones take the two seats in order, a seat with no phone is a computer, and the banner says "The saved game continues".
- Look: accent `#9a9330` (olive brass), `--accent-bright:#c9c15a`, `--accent-text:#b9b248`, `--accent-deep:#2a2608`, `--accent-ink:#14130a`, `--accent-paper:#5c5a1c`, `--accent-glow:rgba(154,147,48,.3)`. CIEDE2000 to the nearest accent in the repo: accent vs the hub gold `#e7ca90` 19.93 (and `#c8d4a4` 21.38, `#f5e52e` 23.22); bright vs `#e7ca90` 11.17; text vs `#e7ca90` 13.48; deep vs mancala 43.51; ink vs crazy8s 45.25; paper vs mancala 33.96. Art: `ui/art/thumb-checkers.svg` (320x240) and `ui/art/hero-checkers.svg` (1920x1080); the registry's `thumb` is the hero. There are no icons and no `checkers/index.html` from this stage (the solo page and the hub tile come from another stage). `H.music("rummy500")`.
- Pitfalls: (1) list brain.js on its own (section 12); (2) the TV's piece boxes must be sized from the 8 x 8 grid cell (a percentage padding was once taken of the wrong box and the pieces came out 156 px wide); (3) a number in a square and a piece compete: English pieces are shifted away from the corner on purpose; (4) `E._setBoard` (the test rig) recomputes `G.lost` from the pieces missing against 12, so "took N" is absolute after a rig: compare before and after; a rigged man standing on its own crown row has no move and ends the game by "blocked"; (5) after a rig the mover's phone may still hold the OLD ask for a moment: wait until `__ckph.last.b` equals the rigged board before tapping (`rigW` in `party/common.js`); (6) the host's Victory card is fixed text ("Victory", "X wins the game"): a draw reads "Victory / Nobody wins the game." with the rows "Draw (blocked) ..."; the reason in plain words is under "See the board"; (7) `newGame` options must come from `E.versionOpts(version, house)`, not `{version}` alone (Russian's flying kings and backward jumps are set there); (8) the 360 x 640 phone scrolls a little.
- Test hooks (never used by players): `window.__ckp` (TV: counters `hops/captures/kings/moves/phoneMoves/cpuMoves/awayMoves/mismatch/rejected/saves/reconnects/takes/leaves`, `rejMsgs`, `stepLog` (the steps of the last move), `G`, `E`, `rig({b,cur})` = `E._setBoard`, `state()`, `domBoard()`, `thinkMs`, `scale`), `window.__ckph` (phone: `tap(sq)`, `undo()`, `cancel()`, `confirm()`, `state()`, `board()`, `last`, `sent`, `hv`, `sendRaw(path)` = sends a path the page would never build, to see the TV refuse it), `window.__ckTO` (ms for the ask timeout, to test away / Take over). Tests: BG_audit/games/checkers/party/ (`helpers.test.js` in node: hundreds of random games of the three Versions, every path the state machine completes is legal, every legal move can be entered, the animation steps replay to the engine's board; `party-a.js` smoke (English: lobby, taps, compulsory capture, multi-jump, king, win), `party-b.js` Russian and Brazilian, `party-b2.js` House options and a draw, `party-b3.js` a whole game against a computer, `party-c.js` layout, reload mid-turn, leave and seat code, `party-c2.js` TV reload and the saved game; real Edge, TV 1920x1080 `?tv=1` + 2 phones 390x844, scale 1, over the public relays; every one through `.dev/run-one.ps1`).

## 15. Notes from the Yahtzee plugin (games/yahtzee.js + games/yahtzee-phone.js: two to eight seats, a turn of several moves, dice held on the phone, one shared scorecard, Yahtzee and Yatzy)
- Files: the TV plugin `games/yahtzee.js` (it also holds the pure helpers, exported as `window.YahtzeeParty` and `module.exports`), the phone view `games/yahtzee-phone.js` (the pure input state machine, exported as `window.YahtzeePhone` and `module.exports`). Registry `files.tv`: `../yahtzee/engine.js`, `../yahtzee/brain.js` (listed on its own: the registry loads files dynamically, so the engine's own `document.write` of brain.js never runs; the engine finds `table.js` next to brain.js from `document.currentScript`, which works for a dynamic script too), then the plugin; `files.phone`: the phone view only. Registry line after the checkers one: `{id:"yahtzee", title:"Yahtzee", n:"2-8", min:2, max:8, meta:"Roll, hold, score", thumb:"../ui/art/hero-yahtzee.svg", colors:[8 seat colours], ...}`. No `felt:true`: the table has its own teal felt (`--felt`).
- Lobby: the two Versions (Yahtzee, Yatzy) are `api.rules({versions})`; the engine's House rows `E.houseRows(version)` are `api.rules({house})` with `E.HDESC` under each title (Yahtzee: who goes first, a second Yahtzee, Yahtzee bonus, upper bonus, rolls per turn; Yatzy: who goes first, upper bonus, rolls per turn). Our own rows: **Expert computer** (a switch, `#yzpExpert`: every computer plays Expert whatever the host's Computer skill row says; Expert is the solved-game table (about 1 MB, `Brain.preload()` starts it when the game starts and the first computer turn waits for it, 4.5 s at most); in Yatzy there is no table and Expert plays like Hard) and a **Saved game** section (`#yzpResume`, see below). Who goes first: the default is a roll-off (`H.first` in dice mode with five dice); the other starters are the engine's.
- THE TURN HAS SEVERAL MOVES, ONE ASK EACH. A turn is up to three rolls and then a box. Each move is one `H.turn` to the one phone: `{t:"roll", keep:[0,3]}` (the positions of the dice to keep; the first roll keeps nothing) or `{t:"score", c:"fullhouse"}`. `G.turns` in the engine counts ROLLS, not scored turns: the plugin keeps its own `stats.scores` (boxes written) and tests must use that. Everything is public (every die, every box, every total), so there is no per-seat hiding: the phone's view is the engine's `E.snapshot(G, seat)` through `YahtzeeParty.viewFor` (dice, rolls left, the kept positions `kp`, the potential list `bx` with points and a `why` for a box the Joker rule forbids, every player's total) and the TV pushes it after each move has finished animating.
- HOLDS ARE LOCAL TO THE PHONE. Tap a die to hold it (it lifts, gets a ring and the word HELD, never colour alone); the held positions become `keep` when Roll is pressed. The phone also tells the TV what it is doing with `api.view({h, c, k, q})` (held dice, the box picked, ...), so the TV shows the same held dice and a gold ring round the picked box before anything is sent (`__yzp.previews`). After a roll the dice that were kept stay held; all five held = nothing to roll and the big button becomes "Pick a box to score" (off). A reload or a reconnect in the middle of a turn forgets the holds that were not sent: they come back as the dice held at the last roll (`holdsFor(view)` = the TV's `kp`). This is on purpose and tested (`party-c.js`).
- SELECT, THEN CONFIRM. The phone's own scorecard lists its boxes with the points each would score now; tap one to pick it, the one big button then says "Score 25 in Full House" (a zero says "Score 0 in Ones" and shows a warning line), Cancel puts it back, only the big button sends the score. A box the Joker rule forbids is not a button: it is dimmed with the reason. The controls (dice, big button, Cancel) are in a sticky block so they stay on the screen while the card scrolls. Sizes: text >= 12 px, targets >= 44 px, dice >= 54 px and five across at 360 px (57 px measured at 360 x 640, 63 px at 390).
- THE TV TABLE. Left: the turn banner, the five big pip dice (inline SVG, `YahtzeeParty.dieSVG`; held ones raised, ringed and labelled HELD; the roll count under them), the plain-words log (`lineFor`); right: ONE shared scorecard, a column per player (`--cw` 9 rem at 2 to 3 seats down to 5.8 rem at 8; names longer than about 10 letters ellipsise with a title), a row per box, upper subtotal, upper bonus, Yahtzee bonus and total; the player on turn has the lit column with faint point previews. After a move the engine's EVENTS are replayed on a public display state (`YahtzeeParty.stepsFor` / `applyStep`): `roll` (only the dice that were rolled tumble), `score` (the box pulses and shows its points), `yahtzee`, `yahtzeeBonus`, `upperBonus`, `joker`, `over`. Afterwards the display is compared with the engine (`stats.mismatch`, must stay 0; `cardDiff` in the tests compares every box). The end screen (`#yzOver`) lists the standings with shared places ("1=", ties share a place) and some facts (`factsFor`); it is on for about 5.4 s / pace, then the host's Victory card covers it. The host's Victory card numbers its rows 1 to n itself, so a tie is said in words in the row's text ("204 points · tied 1st").
- Getting back in (section 8): `onReconnect / onTakeOver / onLeave` re-read `H.isHuman / isPhone` and re-push; a reloaded phone gets the whole view and its live ask back (holds reset as above). A quiet or absent seat is played by `E.defaultMove` (`plain:true`); a computer seat is the Brain on the TV (`Brain.decide`, its moves spaced with `H.sleep` so the table can be followed). Autosave is the plugin's own: localStorage `party-yahtzee-live` = `{v:1, G, t}` after every move, cleared when the game ends; the lobby's **Saved game** section appears only when `E.check` finds the save clean ("Continue the saved game": Version, round, players, best score, how long ago; with a different number of seats it only says "A saved game waits for N players" and has no switch). Switched on, it restores the card, dice, roll count, round and player; the phones take the seats in the saved order (join in the same order as before), a seat with no phone is a computer; the TV says "Saved game" instead of a roll-off.
- Look: accent `#1ea0c4` (cerulean), `--accent-bright:#61c8e3`, `--accent-text:#4cb8da`, `--accent-deep:#06222e`, `--accent-ink:#04141b`, `--accent-paper:#1f5d78`; felt `#0c3b4a` / `#1a6179`, gold `#ffe28a`, ivory dice `#f4ecd4`. CIEDE2000 to the nearest accent in the repo: accent vs sorry `#5c9cff` 16.67 (mancala `#c97d5a`, crazy8s `#d6455d`, checkers `#9a9330` are further); bright vs rummy500 12.95; text vs egyptian 16.17; deep vs connect4 43.03; ink vs connect4 46.90; paper vs connect4 28.40. Art: `ui/art/thumb-yahtzee.svg` (320x240) and `ui/art/hero-yahtzee.svg` (1920x1080); the registry's `thumb` is the hero. There are no icons and no `yahtzee/index.html` from this stage (the solo page and the hub tile come from another stage).
- Pitfalls: (1) list brain.js on its own; (2) `G.turns` counts rolls, not turns; (3) `E._rig(G, {dice, rolled, turn, round, first, card, yb, rs})`: a `card` entry REPLACES that seat's whole card with just the named boxes, `rs` sets the dice generator's state (found offline: `findRs` in `party/common.js`), and after a rig the mover's phone may still hold the old ask for a moment (wait until `__yzph.last.dice` equals the rigged dice); (4) the host's Victory card numbers rows 1 to n, so shared places are said in words; (5) the end overlay is on for 5.4 s / pace, so a test must read it at once and must not shrink it with `__yzSpeed`; (6) the phone's sticky block must sit below play.html's own sticky top bar: `--yzbar` is the measured height of `.bg-topbar`, set in `fit()`; (7) the turn banner's `.bg-token` must not be hit by a `span` rule (`.yzt-turn div > span`); (8) the pure phone function `clearPick` was once called `cancel` and clashed with the DOM handler of the same name; (9) the phone's Roll button is the only thing that sends holds: a die tapped on a phone that is not asked does nothing.
- Test hooks (never used by players): `window.__yzp` (TV: counters `rolls/tumbles/scores/zeros/jokers/yahtzees/bonuses/uppers/phoneMoves/cpuMoves/awayMoves/mismatch/rejected/errors/saves/reconnects/takes/leaves/previews/pushes`, `G`, `E`, `rig(opts)` = `E._rig`, `state()`, `phoneSt(c)`, `pub()`, `cardText()`, `thinkMs`, `sent` (the moves the phones sent), `finished`, `resumed`), `window.__yzph` (phone: `tap(i)` toggles a hold, `box(c)` picks a box, `confirm()` presses the big button, `cancel()`, `state()` = `{asking, holds, keep, pick, step, sent, mode}`, `last`, `sent`, `views`), `window.__yzSpeed` (a factor on every pause and animation; tests only, 1 = the player's Game speed), `window.__yzTO` (ms for the ask timeout, to test away / Take over). Tests: BG_audit/games/yahtzee/party/ (`helpers.test.js` in node: 512 random games of both Versions with random House rows and 1 to 8 seats, every move by the phone state machine or the computers is legal, the display steps replay to the engine's state, 24 million checks; `party-a.js` smoke (lobby, real taps, holds, Cancel, zero warning, Joker, bonuses, a rigged Yahtzee), `party-b.js` Yatzy and House rows with two computers to the end, `party-b2.js` eight seats with Expert computers and the layout at 1920x1080, `party-c.js` phone layout at 390x844 and 360x640, reload mid-turn, leave and seat code, `party-c2.js` TV reload and the saved game; real Edge, TV 1920x1080 `?tv=1` + 2 phones 390x844, scale 1, over the public relays; every one through `.dev/run-one.ps1`).
