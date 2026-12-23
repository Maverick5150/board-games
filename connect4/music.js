/* Connect 4's own music: ONE copy, loaded by the solo page (connect4/index.html) and by the Party TV (firestick/games/registry.js) after sound.js */
/* the music: a bright, bouncing mixolydian and dorian style with its own 10 original song titles (Sound.addStyle, sound.js) */
if (window.Sound && Sound.addStyle && !(Sound.hasStyle && Sound.hasStyle("connect4"))) {
  Sound.addStyle("connect4", { scales: ["mixo", "major", "dorian", "mixo"], bpm: [100, 126], swing: 0.18, sev: false, leadVol: 0.085, waves: ["sine", "triangle", "square"], bassKind: "walk",
    progs: [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3], [0, 2, 3, 4], [0, 3, 5, 4], [0, 6, 4, 3], [0, 4, 3, 5], [0, 5, 2, 4]],
    bridge: [[3, 4, 0, 0], [5, 3, 4, 4], [2, 5, 3, 4], [3, 4, 5, 5]],
    rhythms: [[1, 0, 1, 1, 0, 1, 1, 0], [1, 1, 0, 1, 0, 1, 0, 1], [1, 0, 0, 1, 1, 0, 1, 0], [1, 0, 1, 0, 1, 1, 0, 1]],
    chordSteps: [0, 2, 4],
    drums: [{ kick: [1, 0, 0, 0, 1, 0, 0, 1], snare: [0, 0, 1, 0, 0, 0, 1, 0], sv: 0.06, hat: [1, 0, 1, 0, 1, 0, 1, 0], hv: 0.03 }, { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 1, 0, 0, 1, 0, 0], sv: 0.06, hat: [1, 1, 1, 1, 1, 1, 1, 1], hv: 0.025 }, { kick: [1, 0, 1, 0, 0, 1, 0, 0], snare: [0, 1, 0, 0, 0, 1, 0, 1], sv: 0.055, hat: [0, 1, 0, 1, 0, 1, 0, 1], hv: 0.03 }],
    titles: ["Gravity Takes a Turn", "Seven Doors Down", "Red Light, Yellow Light", "The Diagonal Plan", "One Slot Short", "Blocked at Three", "Falling Into Place", "Pop the Bottom", "Stack and Slide", "Checkmate by Disc"] },
    { wave: "triangle", reg: -1 });
}
