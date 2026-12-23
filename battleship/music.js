/* Battleship's own music: ONE copy, loaded by the solo page (battleship/index.html) and by the Party TV (firestick/games/registry.js) after sound.js */
/* the music: a calm, low sea style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle("battleship"))){
  Sound.addStyle("battleship",{ scales:["minor","dorian","minor","mixo"], bpm:[76,100], swing:0, sev:false, leadVol:0.085, waves:["sine","triangle","sine"], bassKind:"pulse",
    progs:[[0,5,3,4],[0,3,4,0],[0,4,5,3],[0,2,5,4],[0,5,2,4],[0,3,0,4],[0,6,3,4],[0,4,3,0]],
    bridge:[[3,4,0,0],[5,3,4,4],[2,5,3,4],[3,2,4,0]],
    rhythms:[[1,0,0,1,1,0,1,0],[1,0,1,0,1,0,0,1],[1,1,0,0,1,0,1,0],[1,0,0,1,0,1,1,0]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,0,0,1,0],snare:[0,0,0,0,1,0,0,0],sv:0.05,hat:[0,0,1,0,0,0,1,0],hv:0.025},{kick:[1,0,0,1,0,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.05,hat:[1,0,1,0,1,0,1,0],hv:0.02}],
    titles:["Fog on the Grid","Call the Shot","Silent Running","Row C, Column Seven","Depth Charge Waltz","Sonar Sweep","Hit and Sink","Harbor Lights at Dusk","Salvo at Dawn","Calm Water"] },
    {wave:"sine",reg:-1});
}
