/* MOTOCROSS WAR 3D - HOW THE REAL RIDERS RIDE (number 29, the CEO, 2026-12-25: "Do research on the culture of each track and each rider"). What people who watched them wrote about each man's riding, as numbers from 1 to 10 (A = 10, 5 = an average factory
   rider, 0 = nobody wrote about it: the game does not guess, he rides like any other then). Pure data, made by BG_audit/games/mxwar/culture/pack-riding.py from culture/riders/*.json (every number's sources are there): change it there.
   The eleven digits: aggression, smoothness, starts, whoops, corners, how low he stays over a jump (the scrub), how much he whips it, fitness late in a race, mud, sand, how often he falls. styleOf(name) -> the string or null; digit(s, i) -> 0..10. */
const S={
 "Chad Reed":"77698548005",
 "David Bailey":"5A568536003",
 "Aaron Plessinger":"07000007800", "Bob Hannah":"A286645A007", "Brad Lackey":"70000000000", "Brian Swink":"66756555445", "Broc Glover":"59557536003", "Chase Sexton":"77667546006", "Cooper Webb":"07000008000", 
 "Damon Bradshaw":"97888786857", "Damon Huffman":"66656556555", "Danny Chandler":"A200000000A", "Darrell Shultz":"82000000808", "David Vuillemin":"70000000000", "Donnie Hansen":"00A00000000", 
 "Doug Dubach":"67566557664", "Doug Henry":"85766556957", "Dylan Ferrandis":"80008000006", "Eli Tomac":"95566549906", "Ezra Lusk":"87777657665", "Gary Jones":"06000000000", "Goat Breker":"70000000000", 
 "Greg Albertyn":"69788658794", "Haiden Deegan":"80000000000", "James Stewart":"85786A75007", "Jason Anderson":"80000080000", "Jean-Michel Bayle":"88558547674", "Jeff Emig":"76856547678", 
 "Jeff Matiasevich":"76766575555", "Jeff Stanton":"75555537664", "Jeff Ward":"67557546705", "Jeremy McGrath":"68678867683", "Jett Lawrence":"7A789759002", "Jim Pomeroy":"80000000000", "Jim Weinert":"80000000000", 
 "Jimmy Button":"85656555557", "Jimmy Ellis":"07000000000", "John Dowd":"85676548955", "Johnny O'Mara":"07008009000", "Jorge Prado":"08800000000", "Justin Barcia":"A4000000008", "Justin Brayton":"06000000000", 
 "Ken Roczen":"87688786086", "Kent Howerton":"67000000000", "Kevin Moranz":"00700000000", "Kevin Windham":"69568446005", "Larry Ward":"66756655445", "Mark Barnett":"70000000000", "Marty Smith":"08000000000", 
 "Marty Tripes":"00000003000", "Marvin Musquin":"49008000000", "Mickael Pichon":"77768676675", "Micky Dymond":"00000070003", "Mike Alessi":"00800000000", "Mike Kiedrowski":"57667548664", 
 "Mike LaRocco":"6635653A665", "Phil Lawrence":"66756555445", "Pierre Karsmakers":"70000009000", "Rick Burgett":"00000000800", "Rick Johnson":"95657556005", "Ricky Carmichael":"9689965A003", 
 "Robbie Reynard":"59667666554", "Ron Lechien":"09008000000", "Ryan Dungey":"49668528002", "Ryan Hughes":"66656556555", "Ryan Villopoto":"86679649004", "Shane McElrath":"00700000800", 
 "Steve Lamson":"78779668664", "Tony DiStefano":"70000000000", "Trey Canard":"90000000008", "Vince Friese":"90000000000", "Weston Peick":"83000000000"
};
export {startLeg} from "./r3d-rider-gate.js";   /* (package 4: the inside leg in the first turn; race3d.js calls it as RD.startLeg) */
export const DIGITS=["aggression","smooth","starts","whoops","corners","scrub","whip","late","mud","sand","falls"];
export function styleOf(name){ return name&&S[name]||null; }
export function digit(s,i){ if(!s) return 0; const c=s.charCodeAt(i); return c===65?10:c-48; }
/* number 31 (every winner his own way, r3d-joy.js): what kind of man he is when he wins, 1 = quiet, no showboating .. 5 = a showman (0 = nobody wrote about it), and the state he comes from (a win at home) */
const W={
 "Aaron Plessinger":"4OH", "Adam Cianciarulo":"0FL", "Andrew Short":"0TX", "Benny Bloss":"2MO", "Billy Grossi":"0CA", "Blake Baggett":"0CA", "Bob Hannah":"5CA", "Brad Lackey":"0CA", "Broc Glover":"0CA", 
 "Buddy Antunez":"0CA", "Chase Sexton":"2IL", "Christian Craig":"0CA", "Chuck Sun":"0OR", "Cole Seely":"0CA", "Colt Nichols":"0OK", "Cooper Webb":"3NC", "Damon Huffman":"0CA", "Danny Chandler":"0CA", 
 "Danny LaPorte":"0CA", "Darrell Shultz":"0CA", "Davi Millsaps":"0GA", "David Bailey":"3CA", "Donnie Hansen":"0CA", "Doug Henry":"2", "Eli Tomac":"2CO", "Erik Kehoe":"0CA", "Garrett Marchbanks":"0UT", 
 "Gary Jones":"0CA", "Gary Semics":"0OH", "George Holland":"0CA", "Goat Breker":"0CA", "Guy Cooper":"0OK", "Haiden Deegan":"5CA", "Heath Voss":"0MN", "Jake Weimer":"0ID", "James Stewart":"0FL", 
 "Jason \"JT\" Thomas":"0FL", "Jean-Michel Bayle":"1", "Jeff Emig":"4MO", "Jeff Matiasevich":"4CA", "Jeff Stanton":"1MI", "Jeff Ward":"0CA", "Jeremy McGrath":"4CA", "Jett Lawrence":"5FL", "Jim Holley":"0CA", 
 "Jim Pomeroy":"0WA", "Jim Weinert":"4NY", "Jimmy Ellis":"0CT", "Joey Savatgy":"0GA", "John Dowd":"0MA", "Johnny O'Mara":"4CA", "Jorge Prado":"2", "Josh Hill":"0OR", "Justin Barcia":"0NY", "Justin Cooper":"0NY", 
 "Justin Hill":"0OR", "Keith Bowen":"0MI", "Ken Roczen":"4", "Kent Howerton":"1TX", "Kevin Windham":"0MS", "Kyle Chisholm":"0FL", "Malcolm Stewart":"0FL", "Mark Barnett":"0IL", "Marty Moates":"0CA", 
 "Marty Smith":"2CA", "Marty Tripes":"4CA", "Micky Dymond":"0CA", "Mike Alessi":"0CA", "Mike Brown":"0TN", "Mike Kiedrowski":"1CA", "Mike LaRocco":"1IN", "Mike Runyard":"0CA", "Mitchell Harrison":"0MI", 
 "Nicholas Wey":"0MI", "Phil Lawrence":"0CA", "Phil Nicoletti":"0NY", "Rex Staten":"0CA", "Rick Burgett":"0OR", "Rick Johnson":"5CA", "Ricky Carmichael":"2FL", "R.J. Hampshire":"0FL", "Ron Lechien":"0CA", 
 "Ryan Dungey":"1MN", "Ryan Villopoto":"1WA", "Shane McElrath":"0NC", "Steve Lamson":"0CA", "Steve Stackable":"0TX", "Tim Ferry":"0FL", "Tony DiStefano":"0PA", "Travis Pastrana":"5MD", "Trey Canard":"0OK", 
 "Ty Masterpool":"0TX", "Tyler Bowers":"0KY", "Vince Friese":"0MO", "Warren Reid":"0CA", "Weston Peick":"0CA", "Zach Osborne":"0VA"
};
export function manOf(name){ const w=name&&W[name]; return w?{show:w.charCodeAt(0)-48,home:w.slice(1)}:null; }
