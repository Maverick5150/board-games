/* Golf's own music: ONE copy, loaded by the solo page (golf/index.html) and by the Party TV (firestick/games/registry.js) after sound.js */
/* the music: an easy, swinging clubhouse style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle("golf"))){
  Sound.addStyle("golf",{ scales:["major","major","mixo","dorian"], bpm:[84,108], swing:0.14, sev:false, leadVol:0.1, waves:["triangle","sine","triangle"], bassKind:"walk",
    progs:[[0,3,4,0],[0,5,3,4],[0,4,5,3],[0,2,3,4],[0,3,0,4],[0,5,2,4],[0,6,3,4],[0,4,3,0]],
    bridge:[[3,4,0,0],[5,3,4,4],[2,5,3,4],[3,2,4,0]],
    rhythms:[[1,0,1,1,1,0,1,0],[1,1,0,1,0,1,1,0],[1,0,1,0,1,1,0,1],[1,0,0,1,1,0,1,1]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,1,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.06,hat:[1,0,1,0,1,0,1,0],hv:0.035},{kick:[1,0,0,1,0,0,1,0],snare:[0,0,1,0,0,1,0,1],sv:0.06,hat:[1,1,1,1,1,1,1,1],hv:0.025},{kick:[1,0,1,0,0,0,1,0],snare:[0,1,0,0,0,1,0,0],sv:0.05,hat:[0,1,0,1,0,1,0,1],hv:0.035}],
    titles:["Fairway Shuffle","Nineteenth Hole Lounge","A Low Card Wins","Pair in the Column","Out on the Back Nine","Swap and Hope","Green Felt Putt","Clubhouse Cards","Hole in Nine","The Quiet Fairway"] },
    {wave:"triangle",reg:-1});
}
