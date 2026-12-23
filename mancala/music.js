/* Mancala's own music: ONE copy, loaded by the solo page (mancala/index.html) and by the Party TV (firestick/games/registry.js) after sound.js */
/* the music: a warm, rolling dorian and minor style (marimba-like sines and triangles) with its own 10 original song titles (Sound.addStyle, sound.js) */
if (window.Sound && Sound.addStyle && !(Sound.hasStyle && Sound.hasStyle("mancala"))) {
  Sound.addStyle("mancala", { scales: ["dorian", "minor", "major", "dorian"], bpm: [84, 108], swing: 0.24, sev: false, leadVol: 0.09, waves: ["sine", "triangle", "sine"], bassKind: "bounce",
    progs: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [0, 2, 3, 4], [0, 3, 5, 4], [0, 6, 4, 3], [0, 4, 3, 5], [0, 5, 2, 4]],
    bridge: [[3, 4, 0, 0], [5, 3, 4, 4], [2, 5, 3, 4], [3, 4, 5, 5]],
    rhythms: [[1, 0, 1, 0, 1, 1, 0, 1], [1, 1, 0, 1, 0, 1, 0, 0], [1, 0, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 0, 0, 1, 0]],
    chordSteps: [0, 2, 4],
    drums: [{ kick: [1, 0, 0, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], sv: 0.05, hat: [1, 0, 1, 0, 1, 0, 1, 0], hv: 0.022 }, { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], sv: 0.05, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.025 }, { kick: [1, 0, 1, 0, 0, 0, 1, 0], snare: [0, 0, 0, 1, 0, 0, 0, 1], sv: 0.05, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.018 }],
    titles: ["Seeds in the Sand", "Round the Board", "One Store Ahead", "Empty House, Full Hand", "Counter-Clockwise", "The Long Lap", "Twos and Threes", "Granary at Night", "Sowing Season", "Last Seed Home"] },
    { wave: "sine", reg: 0 });
}
