/* Guess Who's own music: ONE copy, loaded by the solo page (guesswho/index.html) and by the Party TV (firestick/games/registry.js) after sound.js */
/* the music: a light, curious style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle("guesswho"))){
  Sound.addStyle("guesswho",{ scales:["major","mixo","dorian","major"], bpm:[80,104], swing:0.14, sev:false, leadVol:0.085, waves:["triangle","sine","triangle"], bassKind:"pulse",
    progs:[[0,3,4,0],[0,5,3,4],[0,4,5,3],[0,2,3,4],[0,3,5,4],[0,5,2,4],[0,4,3,0],[0,6,4,3]],
    bridge:[[3,4,0,0],[5,3,4,4],[2,5,3,4],[3,2,4,0]],
    rhythms:[[1,0,1,0,1,1,0,1],[1,1,0,1,0,1,0,0],[1,0,0,1,1,0,1,0],[1,0,1,1,0,0,1,0]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,0,0,1,0],snare:[0,0,0,0,1,0,0,0],sv:0.045,hat:[1,0,1,0,1,0,1,0],hv:0.02},{kick:[1,0,0,1,0,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.045,hat:[0,1,0,1,0,1,0,1],hv:0.022}],
    titles:["Glasses, Yes or No","Fold Down the Faces","A Hat and a Moustache","Quiet Table, Quick Guess","One Face Left","Freckles at Noon","Curls and Questions","The Last Candidate","Turn the Card Over","Is It Rosa?"] },
    {wave:"sine",reg:0});
}
