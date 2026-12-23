/* Crazy 8s's own music: ONE copy, loaded by the solo page (crazy8s/index.html) and by the Party TV (firestick/games/registry.js) after sound.js */
/* the music: a swinging major-and-mixolydian card-room style with its own 10 original song titles (Sound.addStyle, sound.js) */
if(window.Sound&&Sound.addStyle&&!(Sound.hasStyle&&Sound.hasStyle("crazy8s"))){
  Sound.addStyle("crazy8s",{ scales:["major","mixo","major","dorian"], bpm:[100,126], swing:0.18, sev:false, leadVol:0.1, waves:["triangle","square","triangle"], bassKind:"walk",
    progs:[[0,3,4,0],[0,5,3,4],[0,4,5,3],[0,2,3,4],[0,3,0,4],[0,5,2,4],[0,6,3,4],[0,4,3,0]],
    bridge:[[3,4,0,0],[5,3,4,4],[2,5,3,4],[3,2,4,0]],
    rhythms:[[1,0,1,1,1,0,1,0],[1,1,0,1,0,1,1,0],[1,0,1,0,1,1,0,1],[1,0,0,1,1,0,1,1]],
    chordSteps:[0,2,4],
    drums:[{kick:[1,0,0,0,1,0,0,0],snare:[0,0,1,0,0,0,1,0],sv:0.07,hat:[1,0,1,0,1,0,1,0],hv:0.04},{kick:[1,0,0,1,0,0,1,0],snare:[0,0,1,0,0,1,0,1],sv:0.07,hat:[1,1,1,1,1,1,1,1],hv:0.03},{kick:[1,0,1,0,0,0,1,0],snare:[0,1,0,0,0,1,0,0],sv:0.06,hat:[0,1,0,1,0,1,0,1],hv:0.04}],
    titles:["Eights Are Wild","Name Your Suit","Last Card Lounge","Queen Skips the Line","Two to Draw, Two to Go","Follow the Suit","Green Felt Shuffle","Eight Ball in the Corner Pocket","Going Out in Style","The Dealer Calls Hearts"] },
    {wave:"triangle",reg:-1});
}
