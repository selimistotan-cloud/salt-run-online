// Kapow Bazaar: shared game rules. Runs in the browser (solo) and on the server (online rooms).
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.KB = f(); })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const TAU = Math.PI * 2, rnd = Math.random, hyp = Math.hypot;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- 25 heroes ---------- */
// k: shot | lob | melee | nova | dash | jump | buff | turret | pet | mines | storm
const HEROES = [
 { id:'simra', name:'Simra', job:'Simit baker', role:'Fighter', hp:3800, spd:2.75, rl:1.5,
   atk:{k:'shot',n:1,spd:11,rng:7,dmg:620,r:.34,pierce:1,boom:1,v:'ring'}, an:'Simit Sling', ad:'Throws a hot simit that hits on the way out and again on the way back.',
   sup:{k:'shot',n:1,spd:8,rng:11,dmg:1500,r:.95,pierce:1,knock:5,brk:1,v:'bigring'}, sn:'Runaway Simit', sd:'A giant simit rolls through walls and shoves everyone aside.' },
 { id:'demli', name:'Demli', job:'Tea seller', role:'Brawler', hp:4600, spd:2.75, rl:1.7,
   atk:{k:'shot',n:6,spread:.62,spd:12,rng:4.8,dmg:330,r:.2,v:'drop'}, an:'Hot Pour', ad:'Six drops of scalding tea in a wide fan. Best up close.',
   sup:{k:'lob',rng:7,air:.7,r:2,dmg:900,pool:{r:2.1,t:5,dps:520,slow:.3},v:'kettle'}, sn:'Tea Time', sd:'Lobs a boiling kettle that leaves a scalding puddle.' },
 { id:'kilim', name:'Kilim', job:'Carpet pilot', role:'Assassin', hp:3300, spd:3.15, rl:1.4,
   atk:{k:'shot',n:1,burst:3,gap:.09,spd:14,rng:6.6,dmg:540,r:.22,v:'bolt'}, an:'Thread Darts', ad:'Three quick darts, one after another.',
   sup:{k:'dash',d:6,spd:17,dmg:1100,knock:3}, sn:'Low Flyby', sd:'Swoops forward on the carpet, hitting everyone in the way.' },
 { id:'fener', name:'Fener', job:'Lantern mage', role:'Thrower', hp:3200, spd:2.65, rl:1.8,
   atk:{k:'lob',rng:7.2,air:.65,r:1.35,dmg:850,burn:450,v:'lantern'}, an:'Lantern Toss', ad:'Throws a lantern over walls. Anyone caught keeps burning.',
   sup:{k:'lob',n:6,gap:.12,scat:2.2,rng:7.5,air:.7,r:1.4,dmg:750,burn:300,v:'lantern'}, sn:'Festival Night', sd:'Six lanterns rain down around the target.' },
 { id:'bakir', name:'Bakır', job:'Coppersmith', role:'Tank', hp:6000, spd:2.7, rl:1.4,
   atk:{k:'melee',rng:2.6,arc:1.9,dmg:1080,v:'arc'}, an:'Hammer Swing', ad:'A wide swing that hits everything in front.',
   sup:{k:'jump',rng:6.5,t:.75,r:2.2,dmg:1300,stun:.8,brk:1}, sn:'Anvil Drop', sd:'Leaps over walls and lands with a stunning crash.' },
 { id:'zehra', name:'Zehra', job:'Spice trader', role:'Control', hp:3300, spd:2.7, rl:1.6,
   atk:{k:'shot',n:3,spread:.3,spd:9,rng:6.5,dmg:480,r:.34,slow:1.2,v:'puff'}, an:'Spice Puffs', ad:'Three drifting puffs that slow whoever breathes them in.',
   sup:{k:'lob',rng:7,air:.55,r:2.6,dmg:500,pool:{r:2.8,t:5,dps:560,slow:.45},v:'sack'}, sn:'Pepper Storm', sd:'A sack of chilli bursts into a stinging, slowing cloud.' },
 { id:'pisi', name:'Pisi', job:'Bazaar cat', role:'Assassin', hp:4100, spd:3.35, rl:1.05,
   atk:{k:'melee',rng:2.1,arc:1.5,dmg:620,burst:2,gap:.13,v:'claw'}, an:'Claw Claw', ad:'Two fast swipes at very short range.',
   sup:{k:'buff',t:4,invis:1,spd:.35}, sn:'Nobody Saw Me', sd:'Vanishes and runs faster for a few seconds.' },
 { id:'marti', name:'Martı', job:'Harbour gull', role:'Sniper', hp:3000, spd:2.75, rl:1.8,
   atk:{k:'shot',n:1,spd:17,rng:10,dmg:1350,r:.22,v:'feather'}, an:'Quill Shot', ad:'One long-range feather that hits very hard.',
   sup:{k:'jump',rng:8,t:.8,r:1.8,dmg:1200,knock:4}, sn:'Dive Bomb', sd:'Flies up and dives, knocking enemies away.' },
 { id:'fistik', name:'Fıstık', job:'Baklava chef', role:'Fighter', hp:3700, spd:2.7, rl:1.6,
   atk:{k:'shot',n:2,spread:.16,burst:2,gap:.16,spd:12,rng:6.8,dmg:440,r:.26,v:'cube'}, an:'Double Layer', ad:'Two rows of crunchy baklava, one behind the other.',
   sup:{k:'lob',rng:6.5,air:.6,r:2.3,dmg:700,stun:1.3,pool:{r:2.3,t:4,dps:150,slow:.6},v:'pot'}, sn:'Syrup Trap', sd:'Sticky syrup glues enemies to the floor.' },
 { id:'kaptan', name:'Kaptan Poyraz', job:'Ferry captain', role:'Thrower', hp:3800, spd:2.65, rl:1.8,
   atk:{k:'lob',rng:8,air:.8,r:1.6,dmg:1150,v:'bomb'}, an:'Cannonball', ad:'A heavy cannonball that arcs over cover.',
   sup:{k:'lob',n:5,gap:.18,scat:1.8,rng:9,air:.8,r:1.7,dmg:900,brk:1,knock:3,v:'bomb'}, sn:'Broadside', sd:'Five cannonballs that smash walls.' },
 { id:'tilsim', name:'Tılsım', job:'Charm maker', role:'Support', hp:3400, spd:2.75, rl:1.4,
   atk:{k:'shot',n:1,spd:11,rng:7.7,dmg:1000,heal:650,r:.36,v:'eye'}, an:'Lucky Bead', ad:'Hurts enemies and heals teammates it touches.',
   sup:{k:'lob',rng:6,air:.4,r:2.6,dmg:0,heal:900,pool:{r:2.7,t:5,dps:0,heal:650},v:'eye'}, sn:'Blue Blessing', sd:'A protective circle that heals your whole team.' },
 { id:'cark', name:'Çark', job:'Clockmaker', role:'Control', hp:3100, spd:2.7, rl:1.6,
   atk:{k:'shot',n:1,spd:11,rng:9,dmg:1200,r:.32,bounce:3,v:'gear'}, an:'Bouncing Cog', ad:'A cog that ricochets off walls.',
   sup:{k:'turret',rng:4,hp:3400,t:18,atk:{k:'shot',n:1,spd:13,rng:6.5,dmg:430,r:.22,v:'gear'},every:.55}, sn:'Cuckoo Turret', sd:'Winds up a clock turret that shoots by itself.' },
 { id:'davul', name:'Davul', job:'Drummer', role:'Tank', hp:5600, spd:2.7, rl:1.6,
   atk:{k:'shot',n:3,spread:.5,spd:9,rng:4.6,dmg:520,r:.42,pierce:1,v:'wave'}, an:'Boom Wave', ad:'A wide wall of sound that passes through enemies.',
   sup:{k:'nova',r:3.6,dmg:900,stun:1.4,knock:3}, sn:'Big Beat', sd:'One huge beat stuns everyone nearby.' },
 { id:'ela', name:'Ela', job:'Archer', role:'Sniper', hp:3300, spd:2.8, rl:1.6,
   atk:{k:'shot',n:1,spd:16,rng:9.2,dmg:1150,r:.22,pierce:1,v:'arrow'}, an:'Piercing Arrow', ad:'A long arrow that goes through several enemies.',
   sup:{k:'lob',n:9,gap:.07,scat:2.4,rng:9,air:.7,r:1,dmg:520,v:'arrowdn'}, sn:'Arrow Rain', sd:'Covers an area with falling arrows.' },
 { id:'dondi', name:'Dondi', job:'Ice cream seller', role:'Control', hp:3900, spd:2.7, rl:1.5,
   atk:{k:'shot',n:2,spread:.2,spd:10,rng:6.3,dmg:560,r:.32,slow:1,v:'scoop'}, an:'Double Scoop', ad:'Two freezing scoops that slow on hit.',
   sup:{k:'shot',n:9,spread:1.2,spd:9,rng:6.5,dmg:420,r:.42,stun:1.3,pierce:1,v:'ice'}, sn:'Brain Freeze', sd:'A wave of ice that freezes enemies solid.' },
 { id:'yilan', name:'Yılan', job:'Snake charmer', role:'Fighter', hp:3300, spd:2.75, rl:1.6,
   atk:{k:'shot',n:1,spd:8.5,rng:8.5,dmg:600,burn:600,r:.3,home:3.2,v:'snake'}, an:'Hiss Missile', ad:'A snake that steers toward enemies and poisons them.',
   sup:{k:'pet',hp:4200,spd:3.1,dmg:620,t:16}, sn:'Big Cousin', sd:'Calls a huge cobra to fight beside you.' },
 { id:'cam', name:'Cam', job:'Glassblower', role:'Sniper', hp:3500, spd:2.7, rl:1.6,
   atk:{k:'shot',n:1,spd:11,rng:6.6,dmg:1050,r:.34,split:{n:6,dmg:470,rng:2.6},v:'glass'}, an:'Glass Orb', ad:'An orb that shatters into six shards.',
   sup:{k:'shot',n:20,spread:TAU,spd:11,rng:6,dmg:520,r:.24,v:'shard'}, sn:'Shatter Ring', sd:'Sends shards flying in every direction.' },
 { id:'pehlivan', name:'Pehlivan', job:'Oil wrestler', role:'Tank', hp:5900, spd:2.8, rl:1.3,
   atk:{k:'melee',rng:2.2,arc:1.6,dmg:720,burst:2,gap:.18,v:'fist'}, an:'Slap Slap', ad:'Two heavy slaps in a row.',
   sup:{k:'dash',d:7,spd:13,dmg:1300,knock:6,stun:.5,brk:1}, sn:'Human Cannon', sd:'Charges through walls and sends enemies flying.' },
 { id:'perde', name:'Perde', job:'Shadow puppeteer', role:'Assassin', hp:3300, spd:3.0, rl:1.4,
   atk:{k:'shot',n:3,spread:.22,spd:14,rng:6,dmg:440,r:.2,v:'knife'}, an:'Paper Knives', ad:'Three razor-sharp paper knives.',
   sup:{k:'jump',rng:7,t:.16,r:1.9,dmg:1000,slow:1.5}, sn:'Curtain Call', sd:'Steps through the shadows and strikes where it appears.' },
 { id:'nalbur', name:'Nalbur', job:'Hardware man', role:'Fighter', hp:3600, spd:2.7, rl:1.7,
   atk:{k:'shot',n:1,burst:6,gap:.07,jit:.09,spd:14,rng:7.2,dmg:320,r:.18,v:'nail'}, an:'Nail Gun', ad:'A rattling burst of six nails.',
   sup:{k:'mines',n:5,r:1.5,dmg:1000,t:25}, sn:'Mind Your Step', sd:'Scatters hidden traps that explode when stepped on.' },
 { id:'lale', name:'Lale', job:'Tulip gardener', role:'Support', hp:3300, spd:2.75, rl:1.6,
   atk:{k:'lob',rng:6.6,air:.55,r:1.35,dmg:920,heal:500,v:'bulb'}, an:'Bulb Bomb', ad:'Bursts into petals that hurt enemies and heal friends.',
   sup:{k:'shot',n:5,spread:.5,spd:12,rng:7.5,dmg:600,r:.38,stun:1.5,pierce:1,v:'vine'}, sn:'Root Rush', sd:'Roots race along the ground and hold enemies in place.' },
 { id:'miknatis', name:'Mıknatıs', job:'Scrap kid', role:'Control', hp:3800, spd:2.75, rl:1.6,
   atk:{k:'shot',n:1,spd:12,rng:7,dmg:1100,r:.34,knock:-3,v:'magnet'}, an:'Tug Shot', ad:'A magnet that yanks enemies toward you.',
   sup:{k:'lob',rng:7,air:.6,r:3.2,dmg:900,knock:-8,slow:1.5,v:'core'}, sn:'Junk Vortex', sd:'Drags everyone nearby into one spot.' },
 { id:'topac', name:'Topaç', job:'Spinning-top maker', role:'Brawler', hp:5300, spd:2.95, rl:1.35,
   atk:{k:'nova',r:2.3,dmg:850,v:'spin'}, an:'Whirl', ad:'Spins and hits everyone around, no aiming needed.',
   sup:{k:'buff',t:3.5,spd:.45,shield:.35,spin:{r:2,dps:1300}}, sn:'Endless Turn', sd:'Becomes a whirlwind: faster, tougher and dangerous to touch.' },
 { id:'simsek', name:'Şimşek', job:'Tram electrician', role:'Fighter', hp:3300, spd:2.8, rl:1.5,
   atk:{k:'shot',n:1,spd:15,rng:7.3,dmg:850,r:.26,chain:{r:3.4,dmg:520,n:2},v:'spark'}, an:'Live Wire', ad:'A spark that jumps to other enemies close by.',
   sup:{k:'storm',n:6,r:1.5,dmg:950,rng:9,stun:.4}, sn:'Power Cut', sd:'Lightning strikes the nearest enemies again and again.' },
 { id:'tingir', name:'Tıngır', job:'Tin robot', role:'Tank', hp:5300, spd:2.55, rl:1.5,
   atk:{k:'shot',n:1,burst:6,gap:.06,jit:.22,spd:8,rng:3.9,dmg:260,r:.36,pierce:1,v:'steam'}, an:'Steam Jet', ad:'A short, scorching blast of steam.',
   sup:{k:'buff',t:5,shield:.5,hot:700,spd:.15}, sn:'Full Boiler', sd:'Repairs itself and shrugs off half of all damage.' }
];

/* ---------- 3 power-ups per hero, pick one ---------- */
// [name, text, changes]: a = attack, s = super, hp / spd / rl = stats, x = special effect
const POWERS = {
 simra: [['Double Batch','Throws two simits side by side, each a bit weaker.',{a:{n:2,spread:.3,dmg:400}}],['Fresh Oven','Simits burn whoever they hit.',{a:{burn:260}}],['Sesame Step','Run 45% faster for 3 seconds after your super.',{x:{after:{spd:.45,t:3}}}]],
 demli: [['Double Strength','Tea drops fly further and stay in a tighter fan.',{a:{rng:5.9,spread:.45}}],['Bottomless Pot','The boiling puddle is bigger and lasts 3 seconds longer.',{s:{pool:{r:2.7,t:8}}}],['Tea Break','Start healing much sooner after a fight.',{x:{calm:1.5}}]],
 kilim: [['Fourth Thread','Throws four darts instead of three.',{a:{burst:4,dmg:460}}],['Long Glide','Low Flyby goes further and stuns for a moment.',{s:{d:8,stun:.6}}],['Tailwind','Every knockout refills your ammo and speeds you up.',{x:{ko:{ammo:3,spd:.35,t:3}}}]],
 fener: [['Big Wick','Lanterns explode in a wider circle.',{a:{r:1.75}}],['Oil Lamp','Burning does twice the damage.',{a:{burn:900}}],['Night Light','Start every life with half your super.',{x:{sup0:.5}}]],
 bakir: [['Long Handle','The hammer reaches further.',{a:{rng:3.3}}],['Copper Skin','Take 15% less damage, always.',{x:{tank:.15}}],['Aftershock','Anvil Drop hits a wider area and stuns longer.',{s:{r:2.9,stun:1.4}}]],
 zehra: [['Red Chilli','Spice puffs also burn.',{a:{burn:240}}],['Thick Cloud','Pepper Storm covers much more ground.',{s:{pool:{r:3.6}}}],['Spice Rush','Run 25% faster below 40% health.',{x:{low:{spd:.25}}}]],
 pisi: [['Third Claw','Swipes three times instead of two.',{a:{burst:3,dmg:560}}],['Long Nap','Stay invisible for 3 more seconds.',{s:{t:7}}],['Nine Lives','Once per life, survive a knockout blow.',{x:{last:1}}]],
 marti: [['Sharp Quill','Feathers go straight through enemies.',{a:{pierce:1}}],['Sea Breeze','Reload 25% faster.',{rl:.75}],['Eagle Eye','Hits from far away do 20% more damage.',{x:{far:.2}}]],
 fistik: [['Triple Layer','Bakes a third row of baklava.',{a:{burst:3,dmg:350}}],['Extra Syrup','Syrup Trap holds enemies longer.',{s:{stun:2.1}}],['Snack Time','Heal for 18% of the damage you deal.',{x:{leech:.18}}]],
 kaptan: [['Heavy Shot','Cannonballs knock enemies back.',{a:{knock:3.5}}],['Full Broadside','Fires eight cannonballs instead of five.',{s:{n:8,scat:2.3,dmg:780}}],['Quick Fuse','Cannonballs land much sooner.',{a:{air:.5}}]],
 tilsim: [['Lucky Pair','Beads pass through friends and enemies.',{a:{pierce:1}}],['Deep Blessing','The healing circle is wider and heals more.',{s:{pool:{r:3.4,heal:850}}}],['Good Company','Slowly heals teammates standing near you.',{x:{aura:{r:3.5,heal:140}}}]],
 cark: [['Extra Bounce','Cogs bounce up to six times and fly further.',{a:{bounce:6,rng:13}}],['Overwound','The turret shoots much faster.',{s:{every:.33,hp:4000}}],['Spare Parts','The turret is far tougher and lasts longer.',{s:{hp:5600,t:28}}]],
 davul: [['Loud Drum','Boom Wave reaches further.',{a:{rng:5.7}}],['Bass Drop','Big Beat covers a bigger circle.',{s:{r:4.8}}],['Marching On','Slows do not work on you.',{x:{noslow:1},spd:1.06}]],
 ela: [['Split Arrow','Shoots two arrows at once, each a bit weaker.',{a:{n:2,spread:.14,dmg:720}}],['Steady Hand','Hits from far away do 20% more damage.',{x:{far:.2}}],['Storm of Arrows','Arrow Rain drops 14 arrows instead of nine.',{s:{n:14,scat:2.8}}]],
 dondi: [['Third Scoop','Throws three scoops instead of two.',{a:{n:3,spread:.32,dmg:440}}],['Deep Freeze','Brain Freeze lasts longer.',{s:{stun:2.1}}],['Cool Down','Take 30% less damage below 40% health.',{x:{low:{sh:.3}}}]],
 yilan: [['Strong Venom','Snake poison does 60% more damage.',{a:{burn:960}}],['Royal Cobra','Big Cousin is tougher and bites harder.',{s:{hp:6000,dmg:850}}],['Slither','Move 30% faster in tall grass and heal there.',{x:{bush:{spd:.3,heal:260}}}]],
 cam: [['Fine Crystal','The orb breaks into nine shards instead of six.',{a:{split:{n:9}}}],['Tempered Glass','The orb pierces enemies before it breaks.',{a:{pierce:1,rng:7.4}}],['Mirror Shield','Take half damage for 3 seconds after your super.',{x:{after:{sh:.5,t:3}}}]],
 pehlivan: [['Triple Slap','Slaps three times instead of two.',{a:{burst:3,dmg:560}}],['Fresh Oil','Move 12% faster and slip out of slows.',{spd:1.12,x:{noslow:1}}],['Champion','Every knockout heals you by 35%.',{x:{ko:{heal:.35}}}]],
 perde: [['Paper Storm','Throws five knives in a wider fan.',{a:{n:5,spread:.42,dmg:340}}],['Encore','Every knockout gives back 60% of your super.',{x:{ko:{sup:.6}}}],['Backstage','Curtain Call goes further and hits harder.',{s:{rng:9,dmg:1350}}]],
 nalbur: [['Long Nails','Nails go through enemies.',{a:{pierce:1,dmg:360}}],['Bulk Order','Drops eight traps instead of five.',{s:{n:8}}],['Oiled Trigger','Reload 25% faster.',{rl:.75}]],
 lale: [['Big Bloom','Bulbs burst in a wider circle.',{a:{r:1.8}}],['Nectar','Bulbs heal friends 70% more.',{a:{heal:850}}],['Deep Roots','Root Rush holds enemies longer and reaches further.',{s:{stun:2.2,rng:9}}]],
 miknatis: [['Strong Pull','Tug Shot also slows its target.',{a:{slow:1.6}}],['Scrap Armor','Take 15% less damage, always.',{x:{tank:.15}}],['Black Hole','Junk Vortex pulls from further and stuns.',{s:{r:4,stun:1,dmg:1150}}]],
 topac: [['Wide Spin','Whirl reaches further around you.',{a:{r:2.8}}],['Never Stop','Endless Turn lasts 2 seconds longer.',{s:{t:5.5}}],['Spiked Rim','Enemies close to you take back 25% of their damage.',{x:{thorn:.25}}]],
 simsek: [['High Voltage','Sparks jump to four enemies instead of two.',{a:{chain:{n:4,r:4}}}],['Static Shock','Sparks slow whoever they hit.',{a:{slow:1.2}}],['Charged Up','Your super fills 35% faster.',{x:{chg:1.35}}]],
 tingir: [['Long Pipe','Steam Jet reaches much further.',{a:{rng:5}}],['Hot Metal','Steam burns enemies.',{a:{burn:240}}],['Backup Boiler','Once per life, survive a knockout blow.',{x:{last:1}}]]
};
const merge = (b, c) => { const o = { ...b }; for (const k in c) o[k] = c[k] && typeof c[k] === 'object' ? merge(b[k] || {}, c[k]) : c[k]; return o; };
const SPECS = HEROES.map(h => POWERS[h.id].map(p => { const m = p[2]; return { ...h, hp: h.hp, spd: h.spd*(m.spd||1), rl: h.rl*(m.rl||1), atk: merge(h.atk, m.a), sup: merge(h.sup, m.s), x: m.x || {}, pn: p[0], pd: p[1] }; }));
// Feel: quicker reloads, faster shots, slightly bigger hits, and more health to balance it.
const zip = a => { if (!a) return a; const o = { ...a }; if (o.k === 'shot') { o.spd *= 1.3; o.r += .06; } if (o.k === 'lob') { o.air *= .72; o.r += .1; } if (o.k === 'melee') { o.rng += .25; o.arc += .2; } if (o.atk) o.atk = zip(o.atk); return o; };
const feel = h => { h.rl *= .7; h.hp = Math.round(h.hp*1.2/50)*50; h.atk = zip(h.atk); h.sup = zip(h.sup); return h; };
HEROES.forEach(feel); SPECS.forEach(a => a.forEach(feel));
// Easy, Normal, Hard. Enemy bots only; teammates always play at Normal.
const LV = { react: [1.5, 1.1, .55], err: [.38, .25, .11], lead: [.2, .6, .9], sup: [.6, 1.7, 2.2], load: [.55, .8, 1], toYou: [.5, .66, 1], toMates: [.7, .9, 1], fromYou: [1.25, 1.15, 1], boss: [.95, 1.2, 1.4] };
const spec = (h, p) => SPECS[h][p] || SPECS[h][0], specOf = u => spec(u.hero, u.pw|0);
const isLow = u => u.hp < u.max*.4;

/* ---------- modes and maps ---------- */
const MODES = [
 { id:'sugar',  name:'Sugar Rush',      time:150, team:3, desc:'Collect lokum from the fountain. Hold 10 as a team for 15 seconds.' },
 { id:'melon',  name:'Melon Ball',      time:150, team:3, desc:'Carry or kick the melon into the other goal. First to 2 wins.' },
 { id:'stand',  name:'Last Stall',      time:240, team:1, desc:'Ten fighters, no teams, no second chances. Break crates for power.' },
 { id:'vault',  name:'Vault Crackers',  time:150, team:3, desc:'Smash the enemy vault before they smash yours.' },
 { id:'eye',    name:'Evil Eye',        time:120, team:3, desc:'Every win raises the price on your head. Most beads at the end wins.' },
 { id:'carpet', name:'Carpet Kings',    time:150, team:3, desc:'Stand on the carpets to claim them. First to 100% wins.' },
 { id:'boss',   name:'Boss Samovar',    time:180, team:3, desc:'Team up against one enormous, furious teapot.' }
];
// Quarter maps: mirrored left-right around the last column, then top-bottom around the last row.
// # wall  b tall grass  ~ water  S spawn  O centre  Z zone  V vault  X crate  G goal
const MAPS = [
 { mode:'sugar', name:'Sweet Street', theme:'bazaar', q:['...........','.......S..S','...........','..##...bb..','..#....bb..','....##.....','bb..#...##.','bb.........','......##...','##...bb....','#....bb..#.','...#.......','...#..b....','~~....b....','~~...#....O'] },
 { mode:'sugar', name:'Rosewater Court', theme:'garden', q:['...........','.......S..S','.bb........','.bb..###...','........bb.','##......bb.','....~~.....','....~~...##','bb.........','bb...##....','....b#.....','.#..b...b..','.#......b..','....##.....','bb........O'] },
 { mode:'melon', name:'Garden Pitch', theme:'garden', q:['#######..GG','#######....','...........','...........','.bb....S..S','.bb.##.....','...........','......bb...','##....bb...','...........','...##....#.','...........','bb.....b...','bb..#..b...','....#.....O'] },
 { mode:'melon', name:'Rooftop League', theme:'night', q:['######...GG','######.....','...........','....#......','.......S..S','bb.......##','bb..##.....','...........','.......bb..','.##....bb..','...........','.....#.....','bb...#...b.','bb.......b.','..........O'] },
 { mode:'stand', name:'Lost Caravan', theme:'desert', q:['.................','.S......bb......S','...##...bb...X...','...#.............','.......#....###..','bb.....#.........','bb..X......bb....','.......bb..bb...#','..##...bb.......#','..#...........X..','......~~~........','.bb...~~~..##....','.bb..............','.S......bb...bb..','....##..bb...bb..','.X...#......#....','.........X..#....'] },
 { mode:'stand', name:'Moonlit Ruins', theme:'night', q:['.................','.S...#.......bb.S','.....#..bb...bb..','..X.....bb.......','.........X..##...','.##..bb......#...','.....bb..........','.........##....X.','.bb......#...bb..','.bb.~~.......bb..','....~~.X.........','..........bb..##.','..##......bb..#..','.S.#.............','......##....X....','.bb....#.........','.bb........##...X'] },
 { mode:'vault', name:'Harbour Bank', theme:'harbour', q:['...........','..........V','...........','.....S....S','..##.......','..#....##..','bb.........','bb...bb....','.....bb..#.','~~~......#.','~~~.##.....','...........','.##....bb..','.......bb..','bb..#......'] },
 { mode:'vault', name:'Copper Works', theme:'foundry', q:['...........','..........V','...........','##...S....S','...........','...bb..###.','...bb......','#..........','#...##...bb','.........bb','..~~.......','..~~...#...','bb.....#...','bb.........','...##.....#'] },
 { mode:'eye', name:'Rooftop Tiles', theme:'night', q:['...........','.......S..S','...........','.##...bb...','......bb...','bb......##.','bb..#......','....#......','.......bb..','.##....bb..','...........','....bb....#','....bb.....','##......#..','......#...O'] },
 { mode:'eye', name:'Dune Lookout', theme:'desert', q:['...........','.......S..S','...........','...##......','bb.....bb..','bb.....bb..','.....#.....','.##..#...#.','.........#.','....bb.....','~~..bb.....','~~......##.','...........','..#...bb...','..#...bb..O'] },
 { mode:'carpet', name:'Tiled Bathhouse', theme:'bath', q:['...........','.......S..S','...........','.##........','......##.bb','bb.......bb','bb...#.....','.....#.....','..~~.......','..~~...bb..','.......bb..','.##........','.....#.....','bb.........','bb........Z'] },
 { mode:'carpet', name:'Weavers Row', theme:'bazaar', q:['...........','.......S..S','...........','..bb..##...','..bb.......','.......#.bb','##.........','......b....','...Z..b....','...........','##.........','......##.bb','.bb........','.bb...#....','......#....'] },
 { mode:'boss', name:'The Boiler Room', theme:'foundry', q:['...........','...........','..##.......','..#....bb..','.......bb..','...........','bb..##.....','bb..#......','...........','.......#...','.##........','...........','....bb.....','....bb.....','#..........'], boss:1 },
 { mode:'boss', name:'Palace Kitchens', theme:'bath', q:['...........','...........','.....##....','bb.........','bb.........','...#....bb.','...#....bb.','...........','.~~........','.~~...##...','...........','.......bb..','.##....bb..','...........','...........'], boss:1 }
];
function buildMap(mi) {
  const m = MAPS[mi], q = m.q, n = q[0].length, W = n * 2 - 1, H = q.length * 2 - 1, g = new Uint8Array(W * H);
  const o = { W, H, g, sp0:[], sp1:[], zones:[], vaults:[], crates:[], c:[W/2, H/2], goalX:[W, 0] };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ry = y < q.length ? y : H - 1 - y, rx = x < n ? x : W - 1 - x, ch = q[ry][rx];
    if (ch === '#') g[y*W+x] = 1; else if (ch === 'b') g[y*W+x] = 2; else if (ch === '~') g[y*W+x] = 3; else if (ch === 'G') { g[y*W+x] = 4; o.goalX[0] = Math.min(o.goalX[0], x); o.goalX[1] = Math.max(o.goalX[1], x + 1); }
    const p = [x + .5, y + .5];
    if (ch === 'S') (y < H / 2 ? o.sp1 : o.sp0).push(p);
    if (ch === 'Z') o.zones.push(p);
    if (ch === 'V') o.vaults.push(p);
    if (ch === 'X') o.crates.push(p);
  }
  if (m.boss) o.sp0 = [[W/2, H-1.5], [W/2-3, H-1.5], [W/2+3, H-1.5]];
  const mid = p => Math.abs(p[0] - W/2); o.sp0.sort((a,b)=>mid(a)-mid(b)); o.sp1.sort((a,b)=>mid(a)-mid(b));
  return o;
}

/* ---------- state ---------- */
const BOT_NAMES = ['Mavi','Limon','Zıpzıp','Badem','Köfte','Pamuk','Nohut','Kestane','Boncuk','Turşu','Maydanoz','Çakıl','Poğaça','Fındık','Karpuz','Biber'];
// players: [{name,hero,skin,tm?,human}], bots fill the rest
function create(mapI, players, opt = {}) {
  const map = MAPS[mapI], mode = MODES.find(m => m.id === map.mode), M = buildMap(mapI);
  const S = { mapI, mode: mode.id, M, t: 0, left: mode.time, pre: 3, over: null, units: [], bullets: [], lobs: [], areas: [], items: [], pend: [], ev: [], nid: 1, score: [0, 0], hold: null, ball: null, storm: null, zone: M.zones.map(p => ({ x: p[0], y: p[1], own: -1 })), lvl: opt.level ?? 1, spawnT: 1, kills: [] };
  const N = mode.id === 'stand' ? 10 : mode.id === 'boss' ? Math.max(3, players.length) : 6, names = BOT_NAMES.slice().sort(() => rnd() - .5);
  const slots = []; const cnt = [0, 0];
  for (const p of players) { let tm = p.tm === 1 ? 1 : 0; if (N === 6) { if (cnt[tm] >= 3) tm = 1 - tm; cnt[tm]++; } slots.push({ ...p, tm, human: true }); }
  const used = new Set(players.map(p => p.hero));
  while (slots.length < N) {
    let h; do h = rnd() * HEROES.length | 0; while (used.has(h)); used.add(h);
    let tm = 0; if (N === 6) { tm = cnt[0] < 3 ? 0 : 1; cnt[tm]++; }
    slots.push({ name: names.pop() || 'Bot', hero: h, skin: rnd() * 3 | 0, pw: rnd() * 3 | 0, tm, human: false });
  }
  const si = [0, 0], all = M.sp0.concat(M.sp1).sort(() => rnd() - .5);
  slots.forEach((p, i) => {
    let sp, tm = p.tm;
    if (N === 10) { sp = all[i]; tm = i + 10; } else sp = (tm ? M.sp1 : M.sp0)[si[tm]++ % 3];
    const u = addUnit(S, 'hero', tm, sp[0], sp[1], HEROES[p.hero].hp);
    u.hero = p.hero; u.skin = p.skin | 0; u.pw = p.pw | 0; u.sup = specOf(u).x.sup0 || 0; u.name = p.name; u.bot = !p.human; u.hum = !!p.human; u.pid = p.pid; u.sx = sp[0]; u.sy = sp[1]; u.dir = tm === 0 ? -Math.PI/2 : tm === 1 ? Math.PI/2 : Math.atan2(M.c[1]-sp[1], M.c[0]-sp[0]);
  });
  { const side = new Set(S.units.filter(u => u.hum).map(u => u.tm)); for (const u of S.units) u.lv = side.has(u.tm) && N !== 10 ? 1 : S.lvl; }
  if (mode.id === 'vault') M.vaults.forEach(p => { addUnit(S, 'vault', p[1] < M.H/2 ? 1 : 0, p[0], p[1], 34000).rad = .9; });
  if (mode.id === 'stand') { M.crates.forEach(p => { addUnit(S, 'crate', -2, p[0], p[1], 4500).rad = .5; }); S.storm = { r: M.W * .75 }; }
  if (mode.id === 'melon') S.ball = { x: M.c[0], y: M.c[1], vx: 0, vy: 0, h: 0, cd: 0, last: 0 };
  if (mode.id === 'eye') S.items.push({ id: S.nid++, k: 'bead', x: M.c[0], y: M.c[1] });
  if (mode.id === 'boss') { const b = addUnit(S, 'boss', 1, M.c[0], 5.5, 50000*N*LV.boss[S.lvl]); b.rad = 1.15; b.spd = 1.9; b.cd = 3; b.pat = 0; b.rage = 0; b.dir = Math.PI/2; }
  return S;
}
function addUnit(S, kind, tm, x, y, hp) {
  const u = { id: S.nid++, kind, tm, x, y, dir: 0, hp, max: hp, base: hp, rad: .4, hero: 0, skin: 0, pw: 0, saved: false, name: '', mx: 0, my: 0, kx: 0, ky: 0, ammo: 3, sup: 0, dead: false, resp: 0, calm: 9, rev: 0, atkT: 0, inv: 0, slow: 0, stun: 0, burn: 0, burnD: 0, burnO: 0, shT: 0, sh: 0, spT: 0, sp: 0, hotT: 0, hot: 0, spinT: 0, spin: null, dash: null, jump: null, lok: 0, bnty: 1, cube: 0, k: 0, d: 0, dmg: 0, heal: 0, safe: 0, rank: 0, ai: { t: rnd()*.4, gx: x, gy: y, dx: 0, dy: 0, st: 1, stT: 0, react: 0 } };
  S.units.push(u); return u;
}
const byId = (S, id) => { for (const u of S.units) if (u.id === id) return u; return null; };
const cell = (S, x, y) => { const M = S.M, X = Math.floor(x), Y = Math.floor(y); return X < 0 || Y < 0 || X >= M.W || Y >= M.H ? 1 : M.g[Y*M.W+X]; };
const solid = (S, x, y) => { const c = cell(S, x, y); return c === 1 || c === 3; };
function blocked(S, x, y, r) { r *= .85; return solid(S, x-r, y-r) || solid(S, x+r, y-r) || solid(S, x-r, y+r) || solid(S, x+r, y+r); }
function move(S, u, dx, dy) {
  const r = Math.min(u.rad, .42);
  if (u.rad > .9) { u.x = clamp(u.x + dx, 1.2, S.M.W-1.2); u.y = clamp(u.y + dy, 1.2, S.M.H-1.2); return; }
  if (!blocked(S, u.x+dx, u.y, r)) u.x += dx; else if (Math.abs(dy) < .001 && dx) { for (const s of [.12, -.12]) if (!blocked(S, u.x+dx, u.y+s*3, r) && !blocked(S, u.x, u.y+s*.5, r)) { u.y += Math.sign(s)*Math.abs(dx)*.7; break; } }
  if (!blocked(S, u.x, u.y+dy, r)) u.y += dy; else if (Math.abs(dx) < .001 && dy) { for (const s of [.12, -.12]) if (!blocked(S, u.x+s*3, u.y+dy, r) && !blocked(S, u.x+s*.5, u.y, r)) { u.x += Math.sign(s)*Math.abs(dy)*.7; break; } }
}
function unstick(S, u) {
  if (!blocked(S, u.x, u.y, .4)) return;
  let b = null, bd = 1e9; const M = S.M;
  for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (!solid(S, x+.5, y+.5)) { const d = (x+.5-u.x)**2 + (y+.5-u.y)**2; if (d < bd) { bd = d; b = [x+.5, y+.5]; } }
  if (b) { u.x = b[0]; u.y = b[1]; }
}
function los(S, x0, y0, x1, y1) { const d = hyp(x1-x0, y1-y0), n = Math.ceil(d*3); for (let i = 1; i < n; i++) if (cell(S, x0+(x1-x0)*i/n, y0+(y1-y0)*i/n) === 1) return false; return true; }
function walkable(S, x0, y0, x1, y1) { const d = hyp(x1-x0, y1-y0), n = Math.ceil(d*3); for (let i = 1; i <= n; i++) if (blocked(S, x0+(x1-x0)*i/n, y0+(y1-y0)*i/n, .42)) return false; return true; }
function breakWalls(S, x, y, r) { const M = S.M; for (let Y = Math.floor(y-r); Y <= y+r; Y++) for (let X = Math.floor(x-r); X <= x+r; X++) if (X >= 0 && Y >= 0 && X < M.W && Y < M.H && (M.g[Y*M.W+X] === 1 || M.g[Y*M.W+X] === 2) && hyp(X+.5-x, Y+.5-y) < r+.3) { M.g[Y*M.W+X] = 0; S.ev.push(['w', Y*M.W+X]); } }
function visible(S, tm, u) {
  if (u.tm === tm || u.kind !== 'hero' && u.kind !== 'pet') return true;
  const hid = u.inv > 0 || cell(S, u.x, u.y) === 2; if (!hid || u.rev > 0) return true;
  for (const v of S.units) if (v.tm === tm && !v.dead && v.kind === 'hero' && hyp(v.x-u.x, v.y-u.y) < (u.inv > 0 ? 1.6 : 2.3)) return true;
  return false;
}

/* ---------- combat ---------- */
const air = u => !!u.jump;
function credit(S, id) { const u = byId(S, id); return u && u.own ? byId(S, u.own) : u; }
function heal(S, u, v, src) { if (u.dead || u.kind === 'vault' || v <= 0) return 0; const h = Math.min(v, u.max-u.hp); if (h > 0) { u.hp += h; if (h > 40) S.ev.push(['+', u.id, Math.round(h)]); if (src && src !== u) { src.heal += h; src.sup = Math.min(1, src.sup + h/4200); } } return h; }
function hurt(S, u, dmg, sid, isSup) {
  if (u.dead || air(u) || u.safe > 0 || S.over || dmg <= 0) return;
  if (u.shT > 0) dmg *= 1 - u.sh;
  if (u.kind === 'hero') dmg *= S.mode === 'stand' ? .42 : S.mode === 'boss' ? .72 : 1;
  const src = credit(S, sid), foe = src && src !== u && src.tm !== u.tm;
  if (foe && u.kind === 'hero' && !src.hum) dmg *= u.hum ? LV.toYou[S.lvl] : src.lv === undefined || src.lv === S.lvl ? LV.toMates[S.lvl] : 1;
  if (foe && src.hum && !u.hum) dmg *= LV.fromYou[S.lvl];
  const X = u.kind === 'hero' ? specOf(u).x : {}, Y = src && src !== u && src.kind === 'hero' ? specOf(src).x : {};
  if (X.tank) dmg *= 1-X.tank; if (X.low && X.low.sh && isLow(u)) dmg *= 1-X.low.sh;
  if (Y.far && hyp(src.x-u.x, src.y-u.y) > 5.5) dmg *= 1+Y.far;
  if (X.last && !u.saved && dmg >= u.hp) { u.saved = true; dmg = Math.max(0, u.hp-1); u.safe = 1.2; u.burn = 0; S.ev.push(['x', u.id]); }
  dmg = Math.round(dmg); u.hp -= dmg; u.calm = 0; u.rev = Math.max(u.rev, .6);
  S.ev.push(['h', u.id, dmg, sid || 0]);
  if (src && src.kind === 'hero') { src.dmg += dmg; src.sup = Math.min(1, src.sup + dmg / (isSup ? 9000 : 4400) * (u.kind === 'crate' ? .4 : 1) * (Y.chg || 1)); if (Y.leech && u.kind !== 'crate') heal(S, src, dmg*Y.leech); if (X.thorn && sid && !S.thorn && hyp(src.x-u.x, src.y-u.y) < 3.2) { S.thorn = true; hurt(S, src, dmg*X.thorn, u.id, true); S.thorn = false; } }
  if (u.hp <= 0 && !u.dead) kill(S, u, src);
}
function kill(S, u, src) {
  u.hp = 0; u.dead = true; u.d++; u.dash = u.jump = null; u.burn = 0; u.mx = u.my = 0;
  S.ev.push(['k', u.id, src ? src.id : 0, Math.round(u.x*100)/100, Math.round(u.y*100)/100]);
  if (u.kind === 'crate') { S.items.push({ id: S.nid++, k: 'cube', x: u.x, y: u.y }); }
  if (u.kind === 'vault') return finish(S, 1-u.tm);
  if (u.kind === 'boss') return finish(S, 0);
  if (u.kind !== 'hero') return;
  if (src && src !== u && src.kind === 'hero') { src.k++; const K = specOf(src).x.ko; if (K && !src.dead) { if (K.heal) heal(S, src, src.max*K.heal); if (K.ammo) src.ammo = 3; if (K.sup) src.sup = Math.min(1, src.sup+K.sup); if (K.spd) { src.spT = K.t; src.sp = K.spd; } S.ev.push(['x', src.id]); } }
  if (S.ball && S.ball.h === u.id) { S.ball.h = 0; S.ball.vx = S.ball.vy = 0; }
  const drop = (k, n) => { for (let i = 0; i < n; i++) { const a = rnd()*TAU, d = n > 1 ? .4+rnd()*.9 : 0; let x = u.x+Math.cos(a)*d, y = u.y+Math.sin(a)*d; if (solid(S, x, y)) { x = u.x; y = u.y; } S.items.push({ id: S.nid++, k, x, y }); } };
  if (S.mode === 'sugar') { drop('lokum', u.lok); u.lok = 0; }
  if (S.mode === 'eye' && src && src.tm < 2) { S.score[src.tm] += u.bnty; if (src.kind === 'hero') src.bnty = Math.min(7, src.bnty+1); u.bnty = 1; }
  if (S.mode === 'stand') {
    const alive = S.units.filter(v => v.kind === 'hero' && !v.dead); u.rank = alive.length + 1; drop('cube', 1 + (u.cube >> 1));
    if (alive.length === 1) { alive[0].rank = 1; finish(S, alive[0].tm); }
    return;
  }
  u.resp = S.mode === 'boss' ? 6 : 3;
  if (S.mode === 'boss' && !S.units.some(v => v.kind === 'hero' && !v.dead)) finish(S, 1);
}
function finish(S, w) { if (S.over) return; S.over = { win: w, t: S.t }; S.ev.push(['end', w]); }
const tough = u => u.kind === 'vault' || u.kind === 'crate' || u.kind === 'boss' || u.kind === 'turret';
function hit(S, sid, tm, u, a, mul, fx, fy, isSup) {
  if (u.tm === tm) { if (a.heal) heal(S, u, a.heal*mul, credit(S, sid)); return; }
  if (air(u) || u.safe > 0) return;
  if (!tough(u)) {
    if (a.slow && !(u.kind === 'hero' && specOf(u).x.noslow)) u.slow = Math.max(u.slow, a.slow);
    if (a.stun) { u.stun = Math.max(u.stun, a.stun); u.dash = null; if (S.ball && S.ball.h === u.id) S.ball.h = 0; }
    if (a.knock) { let dx = u.x-fx, dy = u.y-fy, d = hyp(dx, dy) || 1, k = a.knock; if (k < 0) k = -Math.min(-k, d*3.6); u.kx += dx/d*k*2.4; u.ky += dy/d*k*2.4; }
  }
  if (a.burn && u.kind !== 'vault') { u.burn = 2; u.burnD = a.burn*mul/2; u.burnO = sid; }
  if (a.dmg) hurt(S, u, a.dmg*mul, sid, isSup);
}
const mulOf = u => 1 + (u.cube||0)*.1;
function splash(S, sid, tm, x, y, r, a, mul, isSup) {
  if (a.brk) breakWalls(S, x, y, r*.8);
  for (const u of S.units.slice()) if (!u.dead && hyp(u.x-x, u.y-y) < r+u.rad*.7) hit(S, sid, tm, u, a, mul, x, y, isSup);
}
function launch(S, u, a, ang, dist, isSup) {
  const n = a.burst || (a.k === 'lob' ? a.n : 1) || 1;
  if (a.k === 'shot' || a.k === 'melee' || a.k === 'lob') { for (let i = 0; i < n; i++) S.pend.push({ t: i*(a.gap||0), u: u.id, a, ang, dist, sup: isSup, i }); return; }
  const mul = mulOf(u);
  if (a.k === 'nova') { S.ev.push(['n', r2(u.x), r2(u.y), a.r, u.id, isSup?1:0]); splash(S, u.id, u.tm, u.x, u.y, a.r, a, mul, isSup); }
  else if (a.k === 'dash') { u.dash = { vx: Math.cos(ang)*a.spd, vy: Math.sin(ang)*a.spd, t: a.d/a.spd, a, hit: [] }; u.kx = u.ky = 0; }
  else if (a.k === 'jump') { const d = Math.min(dist, a.rng); u.jump = { x0: u.x, y0: u.y, x1: clamp(u.x+Math.cos(ang)*d, .6, S.M.W-.6), y1: clamp(u.y+Math.sin(ang)*d, .6, S.M.H-.6), t: 0, T: a.t, a }; if (S.ball && S.ball.h === u.id) S.ball.h = 0; }
  else if (a.k === 'buff') { if (a.invis) { u.inv = a.t; u.rev = 0; } if (a.spd) { u.spT = a.t; u.sp = a.spd; } if (a.shield) { u.shT = a.t; u.sh = a.shield; } if (a.hot) { u.hotT = a.t; u.hot = a.hot; } if (a.spin) { u.spinT = a.t; u.spin = a.spin; } }
  else if (a.k === 'turret' || a.k === 'pet') {
    const d = a.k === 'turret' ? Math.min(dist, a.rng) : 1, t = addUnit(S, a.k, u.tm, u.x+Math.cos(ang)*d, u.y+Math.sin(ang)*d, a.hp*mul); t.own = u.id; t.life = a.t; t.a = a; t.cd = .5; t.hero = u.hero; t.skin = u.skin; unstick(S, t);
    const old = S.units.find(v => v !== t && v.own === u.id && !v.dead); if (old) kill(S, old, null);
  }
  else if (a.k === 'mines') for (let i = 0; i < a.n; i++) { const an = ang + (i-(a.n-1)/2)*.55, d = 1.4 + (i%2)*1.3; const x = u.x+Math.cos(an)*d, y = u.y+Math.sin(an)*d; if (!solid(S, x, y)) S.areas.push({ id: S.nid++, k: 'mine', x, y, r: a.r, t: a.t, arm: .7, o: u.id, tm: u.tm, a, mul }); }
  else if (a.k === 'storm') {
    const es = S.units.filter(e => !e.dead && e.tm !== u.tm && e.kind !== 'crate' && hyp(e.x-u.x, e.y-u.y) < a.rng && visible(S, u.tm, e)).sort((p, q) => hyp(p.x-u.x, p.y-u.y)-hyp(q.x-u.x, q.y-u.y));
    for (let i = 0; i < a.n; i++) { const e = es[i % Math.min(3, es.length||1)]; const x = e ? e.x+(rnd()-.5)*1.1 : u.x+(rnd()-.5)*7, y = e ? e.y+(rnd()-.5)*1.1 : u.y+(rnd()-.5)*7; S.lobs.push({ id: S.nid++, x0: x, y0: y, x1: x, y1: y, t: -i*.2, T: .5, a: { r: a.r, dmg: a.dmg, stun: a.stun, v: 'zap' }, o: u.id, tm: u.tm, mul, sup: true }); }
  }
}
const r2 = v => Math.round(v*100)/100;
function doPend(S, p) {
  const u = byId(S, p.u), a = p.a; if (!u || u.dead) return; const mul = mulOf(u);
  if (a.k === 'shot') {
    const n = a.n||1, full = a.spread === TAU;
    for (let j = 0; j < n; j++) {
      let an = p.ang + (n > 1 ? a.spread*(j/(full ? n : n-1) - .5) : 0) + (a.jit ? (rnd()-.5)*a.jit*2 : 0);
      S.bullets.push({ id: S.nid++, o: u.id, tm: u.tm, x: u.x+Math.cos(p.ang)*.35, y: u.y+Math.sin(p.ang)*.35, vx: Math.cos(an)*a.spd, vy: Math.sin(an)*a.spd, l: a.rng, a, hit: [], sup: p.sup, mul, b: a.bounce||0, hum: u.hum && !u.bot });
    }
  } else if (a.k === 'melee') {
    S.ev.push(['m', u.id, r2(p.ang), a.rng, a.arc, p.i]);
    for (const e of S.units.slice()) if (!e.dead && e.tm !== u.tm) { const dx = e.x-u.x, dy = e.y-u.y, d = hyp(dx, dy); if (d < a.rng+e.rad*.7) { let q = Math.abs(((Math.atan2(dy, dx)-p.ang+Math.PI*3)%TAU)-Math.PI); if ((q < a.arc/2 || d < .7) && los(S, u.x, u.y, e.x, e.y)) hit(S, u.id, u.tm, e, a, mul, u.x, u.y, p.sup); } }
  } else if (a.k === 'lob') {
    let tx = u.x+Math.cos(p.ang)*Math.min(p.dist, a.rng), ty = u.y+Math.sin(p.ang)*Math.min(p.dist, a.rng);
    if (a.scat && p.i) { const q = p.i*2.4, d = a.scat*Math.sqrt(p.i/(a.n||1)); tx += Math.cos(q)*d; ty += Math.sin(q)*d; }
    S.lobs.push({ id: S.nid++, x0: u.x, y0: u.y, x1: clamp(tx, .2, S.M.W-.2), y1: clamp(ty, .2, S.M.H-.2), t: 0, T: a.air, a, o: u.id, tm: u.tm, mul, sup: p.sup });
  }
}
function supNeedsAim(a) { return !(a.k === 'buff' || a.k === 'nova' || a.k === 'storm' || a.k === 'pet' || a.spread === TAU); }
const rngOf = a => a.k === 'nova' ? a.r : a.k === 'dash' ? a.d : a.k === 'mines' ? 3 : a.k === 'buff' ? 4 : a.k === 'pet' ? 6 : a.rng;
function autoAim(S, u, a, err) {
  let best = null, bs = 1e9; const R = rngOf(a), friend = a.heal && !a.dmg;
  for (const e of S.units) {
    if (e.dead || air(e) || e === u && !friend) continue;
    if (friend ? (e.tm !== u.tm || e.kind !== 'hero' || e.hp > e.max*.95) : e.tm === u.tm) continue;
    const d = hyp(e.x-u.x, e.y-u.y); if (d > R+1.2 || !visible(S, u.tm, e)) continue;
    let s = d + (e.kind === 'crate' ? 6 : 0) + (e.kind === 'vault' ? 2 : 0) + e.hp/e.max*1.5; if (a.k === 'shot' && !a.brk && !los(S, u.x, u.y, e.x, e.y)) s += 20;
    if (s < bs) { bs = s; best = e; }
  }
  if (!best) return { ang: u.dir, dist: R*.8, none: true };
  let d = hyp(best.x-u.x, best.y-u.y), T = a.k === 'shot' ? d/a.spd : a.k === 'lob' ? a.air : a.k === 'jump' ? a.t*.6 : 0;
  T *= err === undefined ? .8 : err;
  const sp = best.rspd||0, tx = best.x+best.mx*sp*T, ty = best.y+best.my*sp*T;
  return { ang: Math.atan2(ty-u.y, tx-u.x), dist: hyp(tx-u.x, ty-u.y), e: best, d };
}
// ang === null means auto-aim
function assist(S, u, a, ang, dist) {
  if (!u.hum || u.bot || a.k === 'nova') return [ang, dist];
  if (a.k === 'lob') { const x = u.x+Math.cos(ang)*Math.min(dist ?? a.rng, a.rng), y = u.y+Math.sin(ang)*Math.min(dist ?? a.rng, a.rng); let b = null, bd = 1.5; for (const e of S.units) if (!e.dead && e.tm !== u.tm && !air(e) && visible(S, u.tm, e)) { const d = hyp(e.x-x, e.y-y); if (d < bd) { bd = d; b = e; } } if (!b) return [ang, dist]; const v = (b.rspd||0)*a.air*.7, X = b.x+b.mx*v, Y = b.y+b.my*v; return [Math.atan2(Y-u.y, X-u.x), hyp(X-u.x, Y-u.y)]; }
  let b = null, bs = 1; for (const e of S.units) { if (e.dead || e.tm === u.tm || air(e) || !visible(S, u.tm, e)) continue; const d = hyp(e.x-u.x, e.y-u.y); if (d > rngOf(a)+.8) continue; const T = a.k === 'shot' ? d/a.spd*.85 : 0, X = e.x+e.mx*(e.rspd||0)*T, Y = e.y+e.my*(e.rspd||0)*T, q = Math.atan2(Y-u.y, X-u.x), off = Math.abs(((q-ang+Math.PI*3)%TAU)-Math.PI)/(.17+e.rad*.8/Math.max(1, d)); if (off < bs && (a.k !== 'shot' || los(S, u.x, u.y, e.x, e.y))) { bs = off; b = q; } }
  return [b === null ? ang : b, dist];
}
const later = (u, sup, ang, dist) => { if (u.hum && !u.bot) u.q = { sup, ang, dist, t: .4 }; return false; };
function attack(S, u, ang, dist) {
  if (!u || u.dead || S.pre > 0 || S.over || u.stun > 0 || u.dash || u.jump) return false;
  const a = specOf(u).atk;
  if (S.ball && S.ball.h === u.id) { if (ang === null) { const gy = u.tm === 0 ? .5 : S.M.H-.5; ang = Math.atan2(gy-u.y, S.M.c[0]-u.x); } kick(S, u, ang, 13); return true; }
  if (u.ammo < 1 || u.atkT > 0) return later(u, 0, ang, dist);
  u.q = null; if (ang !== null) [ang, dist] = assist(S, u, a, ang, dist);
  if (ang === null) { const q = autoAim(S, u, a); ang = q.ang; dist = q.dist; }
  u.ammo -= 1; u.atkT = .17 + ((a.burst||1)-1)*(a.gap||0); u.rev = 1.4; u.calm = Math.min(u.calm, 1); u.inv = 0; u.dir = ang; u.face = .45; u.safe = 0;
  S.ev.push(['a', u.id, 0]); launch(S, u, a, ang, dist ?? a.rng, false); return true;
}
function useSuper(S, u, ang, dist) {
  if (!u || u.dead || S.pre > 0 || S.over || u.stun > 0 || u.sup < 1 || u.dash || u.jump) return false;
  const a = specOf(u).sup;
  if (S.ball && S.ball.h === u.id) kick(S, u, ang === null ? u.dir : ang, 8);
  if (ang === null) { const q = autoAim(S, u, a); ang = q.ang; dist = q.dist; if (q.none && (a.k === 'dash' || a.k === 'jump')) dist = rngOf(a); if (q.none && a.heal) dist = 0; }
  else if (a.k === 'shot' || a.k === 'lob') [ang, dist] = assist(S, u, a, ang, dist);
  u.sup = 0; u.rev = 1.4; u.dir = ang; u.face = .5; u.safe = 0; S.ev.push(['a', u.id, 1]); launch(S, u, a, ang, dist ?? rngOf(a), true); const F = specOf(u).x.after; if (F) { if (F.spd) { u.spT = F.t; u.sp = F.spd; } if (F.sh) { u.shT = F.t; u.sh = F.sh; } S.ev.push(['x', u.id]); } return true;
}
function kick(S, u, ang, v) { const b = S.ball; b.h = 0; b.x = u.x; b.y = u.y; b.vx = Math.cos(ang)*v; b.vy = Math.sin(ang)*v; b.cd = .4; b.last = u.id; u.dir = ang; u.face = .4; u.atkT = .3; u.rev = 1; S.ev.push(['b', u.id]); }

/* ---------- step ---------- */
function step(S, dt) {
  if (S.pre > 0) { S.pre -= dt; return; }
  S.t += dt; if (S.over) { return; }
  S.left -= dt;
  const due = S.pend.filter(p => !((p.t -= dt) > 0)); if (due.length) { S.pend = S.pend.filter(p => p.t > 0); for (const p of due) doPend(S, p); }
  const ord = S.units.slice(); if (S.flip = !S.flip) ord.reverse(); for (const u of ord) stepUnit(S, u, dt);
  if (S.units.some(u => u.gone)) S.units = S.units.filter(u => !u.gone);
  // push units apart
  const L = S.units; for (let i = 0; i < L.length; i++) for (let j = i+1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.dead || b.dead || a.jump || b.jump) continue; const dx = b.x-a.x, dy = b.y-a.y, m = (a.rad+b.rad)*.85, d2 = dx*dx+dy*dy; if (d2 < m*m && d2 > 1e-6) { const d = Math.sqrt(d2), p = (m-d)/d/2, fa = tough(a), fb = tough(b); if (!fa) move(S, a, -dx*p*(fb?2:1), -dy*p*(fb?2:1)); if (!fb) move(S, b, dx*p*(fa?2:1), dy*p*(fa?2:1)); } }
  stepShots(S, dt); stepAreas(S, dt); stepMode(S, dt);
}
function stepUnit(S, u, dt) {
  if (u.dead) {
    if (u.kind !== 'hero') { u.gone = true; return; }
    if (u.resp > 0 && (u.resp -= dt) <= 0) { u.dead = false; u.saved = false; u.sup = Math.max(u.sup, specOf(u).x.sup0 || 0); u.hp = u.max; u.ammo = 3; u.x = u.sx; u.y = u.sy; u.safe = 2; u.stun = u.slow = u.kx = u.ky = 0; S.ev.push(['r', u.id]); }
    return;
  }
  for (const k of ['slow','stun','rev','inv','shT','spT','hotT','spinT','atkT','safe','face']) if (u[k] > 0) u[k] -= dt;
  u.calm += dt;
  if (u.burn > 0) { u.burn -= dt; u.bt = (u.bt||0)+dt; if (u.bt > .5) { u.bt = 0; hurt(S, u, u.burnD*.5, u.burnO); if (u.dead) return; } }
  if (u.hotT > 0) { u.ht = (u.ht||0)+dt; if (u.ht > .5) { u.ht = 0; heal(S, u, u.hot*.5); } }
  if (u.spinT > 0) { u.st = (u.st||0)+dt; if (u.st > .25) { u.st = 0; splash(S, u.id, u.tm, u.x, u.y, u.spin.r, { dmg: u.spin.dps*.25 }, mulOf(u), true); } }
  if (u.kind === 'hero') {
    const H = specOf(u); if (u.q) { const q = u.q; if ((q.t -= dt) < 0) u.q = null; else if (u.ammo >= 1 && !(u.atkT > 0)) attack(S, u, q.ang, q.dist); }
    if (u.ammo < 3) u.ammo = Math.min(3, u.ammo+dt/H.rl*(u.bot && u.lv === S.lvl ? LV.load[S.lvl] : 1));
    if (H.x.bush && H.x.bush.heal && cell(S, u.x, u.y) === 2) { u.bh = (u.bh||0)+dt; if (u.bh > 1) { u.bh = 0; heal(S, u, H.x.bush.heal); } }
    if (H.x.aura) { u.au = (u.au||0)+dt; if (u.au > 1) { u.au = 0; for (const m of S.units) if (m !== u && m.kind === 'hero' && m.tm === u.tm && !m.dead && hyp(m.x-u.x, m.y-u.y) < H.x.aura.r) heal(S, m, H.x.aura.heal, u); } }
    if (u.calm > (H.x.calm || 3)*(u.hum && S.lvl === 0 ? .7 : 1) && u.hp < u.max) { u.rt = (u.rt||0)+dt; if (u.rt > .8) { u.rt = 0; heal(S, u, u.max*.13); } }
    if (S.storm) { if (hyp(u.x-S.M.c[0], u.y-S.M.c[1]) > S.storm.r) { u.gt = (u.gt||0)+dt; if (u.gt > .6) { u.gt = 0; hurt(S, u, 700+S.t*6, 0); if (u.dead) return; } } }
    if (u.bot || u.auto) think(S, u, dt);
  } else if (u.kind === 'turret') { if ((u.life -= dt) < 0) return kill(S, u, null); if ((u.cd -= dt) < 0) { const q = autoAim(S, u, u.a.atk); if (!q.none) { u.cd = u.a.every; u.dir = q.ang; doPend(S, { u: u.id, a: u.a.atk, ang: q.ang, dist: q.dist, sup: true, i: 0 }); } } return; }
  else if (u.kind === 'pet') petThink(S, u, dt);
  else if (u.kind === 'boss') bossThink(S, u, dt);
  else return;
  if (u.jump) { const j = u.jump; j.t += dt; const f = Math.min(1, j.t/j.T); u.x = j.x0+(j.x1-j.x0)*f; u.y = j.y0+(j.y1-j.y0)*f; if (f >= 1) { u.jump = null; S.ev.push(['n', r2(u.x), r2(u.y), j.a.r, u.id, 1]); splash(S, u.id, u.tm, u.x, u.y, j.a.r, j.a, mulOf(u), true); if (u.kind === 'hero') unstick(S, u); } return; }
  if (u.dash) {
    const d = u.dash; d.t -= dt; const n = Math.ceil(hyp(d.vx, d.vy)*dt/.2);
    for (let i = 0; i < n; i++) { const ox = u.x, oy = u.y; if (d.a.brk) breakWalls(S, u.x+d.vx*.04, u.y+d.vy*.04, .6); move(S, u, d.vx*dt/n, d.vy*dt/n); if (hyp(u.x-ox, u.y-oy) < .01) d.t = 0;
      for (const e of S.units.slice()) if (!e.dead && e.tm !== u.tm && !d.hit.includes(e.id) && hyp(e.x-u.x, e.y-u.y) < .75+e.rad) { d.hit.push(e.id); hit(S, u.id, u.tm, e, d.a, mulOf(u), u.x-d.vx*.05, u.y-d.vy*.05, true); } }
    if (d.t <= 0) u.dash = null; return;
  }
  if (Math.abs(u.kx)+Math.abs(u.ky) > .1) { move(S, u, u.kx*dt, u.ky*dt); const f = Math.exp(-7*dt); u.kx *= f; u.ky *= f; }
  const sp = speedOf(S, u); u.rspd = sp;
  if (u.stun > 0) return;
  const m = hyp(u.mx, u.my); if (m > .08) { const f = m > 1 ? 1/m : 1; move(S, u, u.mx*f*sp*dt, u.my*f*sp*dt); if (!(u.face > 0)) u.dir = Math.atan2(u.my, u.mx); }
}
function speedOf(S, u) { let s = u.kind === 'hero' ? specOf(u).spd*1.18 : u.kind === 'pet' ? u.a.spd : u.spd||2; if (u.slow > 0) s *= .62; if (u.spT > 0) s *= 1+u.sp; if (u.kind === 'hero') { const X = specOf(u).x; if (X.low && X.low.spd && isLow(u)) s *= 1+X.low.spd; if (X.bush && cell(S, u.x, u.y) === 2) s *= 1+X.bush.spd; } if (S.ball && S.ball.h === u.id) s *= .88; return s; }
function stepShots(S, dt) {
  for (const b of S.bullets) {
    const a = b.a, v = hyp(b.vx, b.vy), n = Math.max(1, Math.ceil(v*dt/.22)), h = dt/n;
    for (let i = 0; i < n && !b.dead; i++) {
      if (a.home && !b.back) { let e = null, bd = 4.5; for (const q of S.units) if (!q.dead && q.tm !== b.tm && q.kind !== 'crate') { const d = hyp(q.x-b.x, q.y-b.y); if (d < bd && visible(S, b.tm, q)) { bd = d; e = q; } } if (e) { const want = Math.atan2(e.y-b.y, e.x-b.x), cur = Math.atan2(b.vy, b.vx); let q = ((want-cur+Math.PI*3)%TAU)-Math.PI; q = clamp(q, -a.home*h, a.home*h); b.vx = Math.cos(cur+q)*v; b.vy = Math.sin(cur+q)*v; } }
      if (b.back) { const o = byId(S, b.o); if (!o || o.dead) { b.dead = true; break; } const dx = o.x-b.x, dy = o.y-b.y, d = hyp(dx, dy); if (d < .5) { b.dead = true; break; } b.vx = dx/d*a.spd*1.1; b.vy = dy/d*a.spd*1.1; }
      const nx = b.x+b.vx*h, ny = b.y+b.vy*h;
      if (!b.back && cell(S, nx, ny) === 1) {
        if (a.brk && nx > 0 && ny > 0 && nx < S.M.W && ny < S.M.H) breakWalls(S, nx, ny, a.r);
        else if (b.b > 0) { b.b--; if (cell(S, nx, b.y) === 1) b.vx *= -1; if (cell(S, b.x, ny) === 1) b.vy *= -1; b.hit = []; S.ev.push(['p', r2(b.x), r2(b.y)]); continue; }
        else if (a.boom) { b.back = 1; b.hit = []; continue; }
        else { S.ev.push(['p', r2(b.x), r2(b.y)]); endShot(S, b); break; }
      }
      b.x = nx; b.y = ny; b.l -= v*h;
      for (const u of S.units) {
        if (u.dead || u.id === b.o || b.hit.includes(u.id) || air(u)) continue;
        if (u.tm === b.tm && !(a.heal && u.kind === 'hero' && u.hp < u.max)) continue;
        if (hyp(u.x-b.x, u.y-b.y) < a.r+u.rad+(b.hum && u.tm !== b.tm ? .1 : 0)) {
          b.hit.push(u.id); hit(S, b.o, b.tm, u, a, b.mul, b.x-b.vx*.08, b.y-b.vy*.08, b.sup);
          if (a.knock < 0) { const o = byId(S, b.o); if (o && !tough(u)) { const dx = o.x-u.x, dy = o.y-u.y, d = hyp(dx, dy)||1; u.kx = dx/d*13; u.ky = dy/d*13; } }
          if (a.chain) { let from = u, done = [u.id]; for (let c = 0; c < a.chain.n; c++) { let e = null, bd = a.chain.r; for (const q of S.units) if (!q.dead && q.tm !== b.tm && !done.includes(q.id)) { const d = hyp(q.x-from.x, q.y-from.y); if (d < bd) { bd = d; e = q; } } if (!e) break; done.push(e.id); S.ev.push(['c', from.id, e.id]); hit(S, b.o, b.tm, e, { dmg: a.chain.dmg }, b.mul, 0, 0, b.sup); from = e; } }
          if (!a.pierce) { endShot(S, b); break; }
        }
      }
      if (!b.dead && b.l <= 0 && !b.back) { if (a.boom) { b.back = 1; b.hit = []; } else endShot(S, b); }
    }
  }
  S.bullets = S.bullets.filter(b => !b.dead);
  for (const l of S.lobs) if ((l.t += dt) >= l.T) {
    l.dead = true; S.ev.push(['e', r2(l.x1), r2(l.y1), l.a.r, l.a.v, l.tm]); splash(S, l.o, l.tm, l.x1, l.y1, l.a.r, l.a, l.mul, l.sup);
    if (l.a.pool) S.areas.push({ id: S.nid++, k: l.a.pool.heal ? 'heal' : 'pool', x: l.x1, y: l.y1, r: l.a.pool.r, t: l.a.pool.t, tk: 0, o: l.o, tm: l.tm, a: l.a.pool, mul: l.mul, v: l.a.v });
  }
  S.lobs = S.lobs.filter(l => !l.dead);
}
function endShot(S, b) {
  b.dead = true; const sp = b.a.split; if (!sp) return;
  const base = Math.atan2(b.vy, b.vx), a = { k: 'shot', spd: 11, rng: sp.rng, dmg: sp.dmg, r: .22, v: 'shard' };
  for (let i = 0; i < sp.n; i++) { const an = base+(i+.5)*TAU/sp.n; S.bullets.push({ id: S.nid++, o: b.o, tm: b.tm, x: b.x-b.vx*.02, y: b.y-b.vy*.02, vx: Math.cos(an)*11, vy: Math.sin(an)*11, l: sp.rng, a, hit: b.hit.slice(-1), sup: b.sup, mul: b.mul, b: 0 }); }
}
function stepAreas(S, dt) {
  for (const z of S.areas) {
    z.t -= dt;
    if (z.k === 'mine') { z.arm -= dt; if (z.arm <= 0 && S.units.some(u => !u.dead && u.tm !== z.tm && u.kind !== 'crate' && u.kind !== 'vault' && !air(u) && hyp(u.x-z.x, u.y-z.y) < .75+u.rad)) { z.t = 0; S.ev.push(['e', r2(z.x), r2(z.y), z.r, 'bomb', z.tm]); splash(S, z.o, z.tm, z.x, z.y, z.r, { dmg: z.a.dmg, slow: 1.5 }, z.mul, true); } continue; }
    z.tk += dt; const go = z.tk > .5; if (go) z.tk = 0;
    for (const u of S.units.slice()) if (!u.dead && hyp(u.x-z.x, u.y-z.y) < z.r) { if (u.tm === z.tm) { if (go && z.a.heal) heal(S, u, z.a.heal*.5*z.mul, credit(S, z.o)); } else { if (z.a.slow && !tough(u) && !(u.kind === 'hero' && specOf(u).x.noslow)) u.slow = Math.max(u.slow, .25); if (go && z.a.dps && !air(u)) hurt(S, u, z.a.dps*.5*z.mul, z.o, true); } }
  }
  S.areas = S.areas.filter(z => z.t > 0);
}
function teamLok(S, t) { let n = 0; for (const u of S.units) if (u.tm === t) n += u.lok; return n; }
function stepMode(S, dt) {
  const heroes = S.units.filter(u => u.kind === 'hero');
  for (const it of S.items) { if (it.w > 0) { it.w -= dt; continue; } for (const u of heroes) if (!u.dead && !u.jump && hyp(u.x-it.x, u.y-it.y) < .8) { it.dead = true; if (it.k === 'lokum') u.lok++; if (it.k === 'cube') { u.cube++; u.max += 400; u.hp += 400; } if (it.k === 'bead') { u.bnty = Math.min(7, u.bnty+1); S.score[u.tm]++; } S.ev.push(['i', u.id, it.k]); break; } }
  S.items = S.items.filter(i => !i.dead);
  if (S.mode === 'sugar') {
    if ((S.spawnT -= dt) <= 0) { S.spawnT = 5.5; if (S.items.length < 12) { let x, y, n = 0; do { const a = rnd()*TAU, d = .3+rnd()*1.3; x = S.M.c[0]+Math.cos(a)*d; y = S.M.c[1]+Math.sin(a)*d; } while (solid(S, x, y) && n++ < 9); S.items.push({ id: S.nid++, k: 'lokum', x, y, w: .5 }); S.ev.push(['s', r2(x), r2(y)]); } }
    const a = teamLok(S, 0), b = teamLok(S, 1); S.score = [a, b]; const lead = a >= 10 && a > b ? 0 : b >= 10 && b > a ? 1 : -1;
    if (lead < 0) S.hold = null; else if (!S.hold || S.hold.tm !== lead) S.hold = { tm: lead, t: 15 }; else if ((S.hold.t -= dt) <= 0) return finish(S, lead);
  }
  if (S.ball) stepBall(S, dt, heroes);
  if (S.mode === 'carpet') for (const z of S.zone) { let c = [0, 0]; for (const u of heroes) if (!u.dead && Math.max(Math.abs(u.x-z.x), Math.abs(u.y-z.y)) < 1.7) c[u.tm]++; z.own = c[0] && c[1] ? 2 : c[0] ? 0 : c[1] ? 1 : -1; if (z.own === 0 || z.own === 1) { S.score[z.own] = Math.min(100, S.score[z.own]+dt*2.3/Math.sqrt(S.zone.length)); if (S.score[z.own] >= 100) return finish(S, z.own); } }
  if (S.mode === 'vault') S.score = [0, 1].map(t => { const v = S.units.find(u => u.kind === 'vault' && u.tm === t); return v ? Math.ceil(v.hp/v.max*100) : 0; });
  if (S.storm) S.storm.r = Math.max(1.5, S.M.W*.75-Math.max(0, S.t-15)*.17);
  if (S.left <= 0) {
    S.left = 0;
    if (S.mode === 'boss') return finish(S, 1);
    if (S.mode === 'stand') { const al = heroes.filter(u => !u.dead).sort((a, b) => b.hp-a.hp); al.forEach((u, i) => u.rank = i+1); return finish(S, al[0].tm); }
    finish(S, S.score[0] > S.score[1] ? 0 : S.score[1] > S.score[0] ? 1 : -1);
  }
}
function stepBall(S, dt, heroes) {
  const b = S.ball, M = S.M; b.cd -= dt; if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) { b.x = M.c[0]; b.y = M.c[1]; for (const u of heroes) { if (u.dead && u.resp > 0) u.resp = .01; else { u.x = u.sx; u.y = u.sy; u.hp = u.max; u.safe = 1; u.jump = u.dash = null; } } S.ev.push(['kick']); } return; }
  if (b.h) { const u = byId(S, b.h); if (!u || u.dead) b.h = 0; else { b.x = u.x+Math.cos(u.dir)*.5; b.y = u.y+Math.sin(u.dir)*.5; } }
  if (!b.h) {
    const f = Math.exp(-1.5*dt); b.vx *= f; b.vy *= f; const n = Math.max(1, Math.ceil(hyp(b.vx, b.vy)*dt/.2));
    for (let i = 0; i < n; i++) { const nx = b.x+b.vx*dt/n, ny = b.y+b.vy*dt/n; if (cell(S, nx, b.y) === 1) b.vx *= -.75; else b.x = nx; if (cell(S, b.x, ny) === 1) b.vy *= -.75; else b.y = ny; }
    for (const u of heroes) if (!u.dead && !u.jump && !(u.stun > 0) && hyp(u.x-b.x, u.y-b.y) < .72 && !(b.cd > 0 && b.last === u.id)) { b.h = u.id; b.last = u.id; S.ev.push(['g', u.id]); break; }
  }
  if (cell(S, b.x, b.y) === 4 && (b.y < 1 || b.y > M.H-1)) { const t = b.y < M.H/2 ? 0 : 1; S.score[t]++; S.ev.push(['goal', t, b.last]); b.h = 0; b.vx = b.vy = 0; b.wait = 2; if (S.score[t] >= 2) finish(S, t); }
}

/* ---------- bots ---------- */
const Q = new Int32Array(4096), DI = new Int32Array(4096);
function nextStep(S, u, tx, ty) {
  if (walkable(S, u.x, u.y, tx, ty)) { const d = hyp(tx-u.x, ty-u.y); return d < .25 ? [0, 0] : [(tx-u.x)/d, (ty-u.y)/d]; }
  const M = S.M, W = M.W, H = M.H; let gx = clamp(Math.floor(tx), 0, W-1), gy = clamp(Math.floor(ty), 0, H-1); const sx = Math.floor(u.x), sy = Math.floor(u.y), start = sy*W+sx;
  if (solid(S, gx+.5, gy+.5)) { let bd = 1e9, bx = gx, by = gy; for (let y = Math.max(0, gy-3); y <= Math.min(H-1, gy+3); y++) for (let x = Math.max(0, gx-3); x <= Math.min(W-1, gx+3); x++) if (!solid(S, x+.5, y+.5)) { const d = hyp(x-gx, y-gy); if (d < bd) { bd = d; bx = x; by = y; } } gx = bx; gy = by; }
  DI.fill(-1, 0, W*H); let h = 0, t = 0; Q[t++] = gy*W+gx; DI[gy*W+gx] = 0;
  while (h < t) { const c = Q[h++]; if (c === start) break; const x = c%W, y = (c/W)|0; for (let k = 0; k < 4; k++) { const X = x+(k===0)-(k===1), Y = y+(k===2)-(k===3); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y*W+X; if (DI[i] >= 0 || M.g[i] === 1 || M.g[i] === 3) continue; DI[i] = DI[c]+1; Q[t++] = i; } }
  if (DI[start] < 0) return [0, 0];
  // look a few cells ahead for a smooth line
  let c = start, best = null; for (let s = 0; s < 6; s++) { const x = c%W, y = (c/W)|0; let n = -1; for (let k = 0; k < 4; k++) { const X = x+(k===0)-(k===1), Y = y+(k===2)-(k===3); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y*W+X; if (DI[i] >= 0 && DI[i] < DI[c] && (n < 0 || rnd() < .4)) n = i; } if (n < 0) break; c = n; const px = c%W+.5, py = ((c/W)|0)+.5; if (!best || walkable(S, u.x, u.y, px, py)) best = [px, py]; else break; }
  if (!best) return [0, 0]; const dx = best[0]-u.x, dy = best[1]-u.y, d = hyp(dx, dy)||1; return [dx/d, dy/d];
}
function nearest(S, u, f) { let b = null, bd = 1e9; for (const e of S.units) if (!e.dead && f(e)) { const d = hyp(e.x-u.x, e.y-u.y); if (d < bd) { bd = d; b = e; } } return b; }
function goalFor(S, u) {
  const M = S.M, A = u.ai, foe = e => e.tm !== u.tm && e.kind !== 'crate' && e.kind !== 'vault' && visible(S, u.tm, e), home = [u.sx, u.sy];
  if (u.hp < u.max*.3 && S.mode !== 'boss' && !(S.ball && S.ball.h === u.id)) { const e = nearest(S, u, foe); if (e && hyp(e.x-u.x, e.y-u.y) < 7) return S.mode === 'stand' ? [clamp(u.x+(u.x-e.x)*2, 1, M.W-1), clamp(u.y+(u.y-e.y)*2, 1, M.H-1), 1] : [...home, 1]; }
  const n = u.id % 3;
  switch (S.mode) {
    case 'sugar': {
      if (S.hold && S.hold.tm === u.tm && u.lok > 0 || u.lok >= 6) return [...home, 1];
      let b = null, bd = 9; for (const i of S.items) { const d = hyp(i.x-u.x, i.y-u.y); if (d < bd) { bd = d; b = i; } } if (b) return [b.x, b.y, bd < 5 ? 1 : 0];
      const c = nearest(S, u, e => e.tm !== u.tm && e.lok >= 3); if (c) return [c.x, c.y, 0];
      return [M.c[0]+(n-1)*2.5, M.c[1]+(u.tm ? -2 : 2), 0]; }
    case 'melon': {
      const b = S.ball, gy = u.tm === 0 ? 0.4 : M.H-.4; if (b.h === u.id) return [M.c[0]+(n-1)*.6, gy, 2];
      const o = b.h && byId(S, b.h); if (o && o.tm === u.tm) return [M.c[0]+(n-1)*4, u.tm === 0 ? Math.max(4, b.y-3) : Math.min(M.H-4, b.y+3), 0];
      const mates = S.units.filter(e => e.tm === u.tm && e.kind === 'hero' && !e.dead).sort((p, q) => hyp(p.x-b.x, p.y-b.y)-hyp(q.x-b.x, q.y-b.y)); if (mates[0] === u || o) return [b.x, b.y, 1];
      return [b.x+(n-1)*3, b.y+(u.tm ? -3 : 3), 0]; }
    case 'vault': { const mine = S.units.find(e => e.kind === 'vault' && e.tm === u.tm), th = S.units.find(e => e.kind === 'vault' && e.tm !== u.tm); if (!th || !mine) return [...home, 0]; if (n === 0) { const e = nearest(S, mine, q => q.tm !== u.tm && q.kind === 'hero'); if (e && hyp(e.x-mine.x, e.y-mine.y) < 9) return [e.x, e.y, 0]; } return [th.x+(n-1)*1.6, th.y+(u.tm ? -1.6 : 1.6), 0]; }
    case 'carpet': { const z = S.zone[(n + (S.t/12|0)) % S.zone.length]; return [z.x+(n-1)*.9, z.y+((u.id%2)-.5), 1]; }
    case 'stand': {
      const d = hyp(u.x-M.c[0], u.y-M.c[1]); if (d > S.storm.r-1.5) return [M.c[0], M.c[1], 2];
      let b = null, bd = 6; for (const i of S.items) { const q = hyp(i.x-u.x, i.y-u.y); if (q < bd) { bd = q; b = i; } } if (b) return [b.x, b.y, 1];
      if (u.cube < 3 && S.t < 60) { const c = nearest(S, u, e => e.kind === 'crate' && hyp(e.x-M.c[0], e.y-M.c[1]) < S.storm.r); if (c) return [c.x, c.y, 0]; }
      const e = nearest(S, u, foe); return e ? [e.x, e.y, 0] : [M.c[0]+Math.cos(u.id)*3, M.c[1]+Math.sin(u.id)*3, 0]; }
    case 'boss': { const down = u.hp < u.max*.35, b = S.units.find(e => e.kind === 'boss'); if (!b) return [...home, 0]; if (down) return [b.x+(u.x-b.x)*2.2, b.y+(u.y-b.y)*2.2, 1]; return [b.x, b.y, 0]; }
    default: { const e = nearest(S, u, foe); if (S.items[0] && n === 1) return [S.items[0].x, S.items[0].y, 0]; return e ? [e.x, e.y, 0] : [M.c[0]+(n-1)*4, M.c[1]+(u.tm ? -2 : 2), 0]; }
  }
}
function think(S, u, dt) {
  const A = u.ai, H = specOf(u); A.stT -= dt; A.react -= dt;
  if ((A.t -= dt) <= 0) {
    A.t = .22+rnd()*.16; const g = goalFor(S, u); let [dx, dy] = nextStep(S, u, clamp(g[0], .5, S.M.W-.5), clamp(g[1], .5, S.M.H-.5));
    const want = rngOf(H.atk), wary = S.mode === 'stand' && S.t < 40 && u.cube < 4 ? -2 : 3, short = want < 3.2;
    let e = null, bd = want+wary; for (const q of S.units) if (!q.dead && q.tm !== u.tm && !air(q) && q.kind !== 'crate' && visible(S, u.tm, q)) { const d = hyp(q.x-u.x, q.y-u.y)-(q.rad-.4); if (d < bd) { bd = d; e = q; } }
    if (A.stT <= 0) { A.st = rnd() < .5 ? -1 : 1; A.stT = .6+rnd()*1.1; }
    if (e && g[2] !== 2) {
      const ex = (e.x-u.x)/(bd||1), ey = (e.y-u.y)/(bd||1), keep = short ? .9 : want*.72; let k = bd > keep+.6 ? 1 : bd < keep-.8 ? -1 : 0; if (g[2] === 1) k = 0;
      if (k === 1 && !walkable(S, u.x, u.y, e.x, e.y)) { const p = nextStep(S, u, e.x, e.y); if (!g[2]) { dx = p[0]; dy = p[1]; } }
      else { const sx = -ey*A.st, sy = ex*A.st, w = g[2] ? 1 : 0; dx = dx*w+ex*k*1.1+sx*(short ? .35 : .8); dy = dy*w+ey*k*1.1+sy*(short ? .35 : .8); const l = hyp(dx, dy)||1; dx /= l; dy /= l; if (blocked(S, u.x+dx*.5, u.y+dy*.5, .4)) { A.st *= -1; A.stT = .8; dx = -dx*.6+ex*k; dy = -dy*.6+ey*k; } }
    }
    u.mx = clamp(dx, -1, 1); u.my = clamp(dy, -1, 1); A.e = e ? e.id : 0; A.g2 = g[2];
  }
  if (u.stun > 0 || u.dash || u.jump) return;
  if (S.ball && S.ball.h === u.id) { const gy = u.tm === 0 ? .3 : S.M.H-.3, d = Math.abs(gy-u.y); if (d < 7 && los(S, u.x, u.y, S.M.c[0], gy) && rnd() < dt*3) kick(S, u, Math.atan2(gy-u.y, S.M.c[0]+(rnd()-.5)*1.5-u.x), 13); else if (u.hp < u.max*.3 && rnd() < dt*2) kick(S, u, Math.atan2(gy-u.y, S.M.c[0]-u.x), 13); return; }
  if (A.react > 0) return;
  const lvl = u.lv ?? 1, q = autoAim(S, u, H.atk, LV.lead[lvl]);
  if (u.sup >= 1) { const s = H.sup, p = autoAim(S, u, s, .8); if (!p.none && p.e && (p.e.kind !== 'crate') && p.d < rngOf(s)*.95 && (s.k !== 'shot' || s.brk || los(S, u.x, u.y, p.e.x, p.e.y)) || (s.k === 'buff' && s.hot && u.hp < u.max*.5)) { if (rnd() < dt*LV.sup[lvl]) { useSuper(S, u, p.ang, p.dist); A.react = .4; return; } } }
  if (q.none || u.ammo < 1 || q.d > rngOf(H.atk)+q.e.rad*.5) return;
  if (H.atk.k !== 'lob' && !los(S, u.x, u.y, q.e.x, q.e.y)) return;
  const err = LV.err[lvl]*(rnd()-.5)*2; attack(S, u, q.ang+err, q.dist*(1+err)); A.react = LV.react[lvl]*(.5+rnd());
}
function petThink(S, u, dt) {
  if ((u.life -= dt) < 0) return kill(S, u, null); u.cd -= dt; u.ai.t -= dt;
  const e = nearest(S, u, q => q.tm !== u.tm && q.kind !== 'crate' && visible(S, u.tm, q)); if (!e) { u.mx = u.my = 0; const o = byId(S, u.own); if (o && !o.dead && hyp(o.x-u.x, o.y-u.y) > 2) [u.mx, u.my] = nextStep(S, u, o.x, o.y); return; }
  const d = hyp(e.x-u.x, e.y-u.y); if (u.ai.t <= 0) { u.ai.t = .25; [u.mx, u.my] = d > .9+e.rad ? nextStep(S, u, e.x, e.y) : [0, 0]; }
  if (d < 1.2+e.rad && u.cd < 0) { u.cd = .8; u.dir = Math.atan2(e.y-u.y, e.x-u.x); u.face = .3; S.ev.push(['m', u.id, r2(u.dir), 1.4, 1.6, 0]); hit(S, u.id, u.tm, e, { dmg: u.a.dmg }, 1, u.x, u.y, true); }
}
function bossThink(S, u, dt) {
  u.cd -= dt; u.ai.t -= dt; const e = nearest(S, u, q => q.tm === 0 && q.kind === 'hero'); if (!e) { u.mx = u.my = 0; return; }
  const rage = u.hp < u.max*.33 ? 2 : u.hp < u.max*.66 ? 1 : 0; if (rage > u.rage) { u.rage = rage; S.ev.push(['rage', rage]); for (let i = 0; i < 2+rage; i++) { const p = addUnit(S, 'pet', 1, u.x+(i-1.5)*1.3, u.y+1.8, 1500); p.a = { spd: 2.6, dmg: 380 }; p.life = 40; p.cd = 1; p.mini = 1; p.own = 0; unstick(S, p); } }
  const d = hyp(e.x-u.x, e.y-u.y), l = d||1; if (!(u.face > 0)) { const f = d > 2.6 ? 1 : 0; u.mx = (e.x-u.x)/l*f; u.my = (e.y-u.y)/l*f; if (!f) u.dir = Math.atan2(e.y-u.y, e.x-u.x); } else u.mx = u.my = 0;
  if (u.cd > 0 || u.jump) return; const ang = Math.atan2(e.y-u.y, e.x-u.x); u.dir = ang; u.face = .7; S.ev.push(['a', u.id, 1]);
  const P = u.pat++ % 4; u.cd = 2.7-rage*.55; const big = { k: 'shot', spd: 7.5, rng: 11, r: .4, dmg: 620, v: 'drop' };
  if (d < 3.4 && P !== 2) { S.ev.push(['warn', r2(u.x), r2(u.y), 3.6, .6]); S.lobs.push({ id: S.nid++, x0: u.x, y0: u.y, x1: u.x, y1: u.y, t: 0, T: .75, a: { r: 3.6, dmg: 1150, knock: 5, v: 'slam' }, o: u.id, tm: 1, mul: 1 }); }
  else if (P === 0) launch(S, u, { ...big, n: 7+rage*2, spread: 1.3 }, ang, 11);
  else if (P === 1) launch(S, u, { ...big, n: 1, burst: 8+rage*4, gap: .1, jit: .16, spd: 9.5, dmg: 480 }, ang, 11);
  else if (P === 2) for (const h of S.units.filter(q => q.tm === 0 && !q.dead)) launch(S, u, { k: 'lob', n: 2+rage, gap: .25, scat: 1.6, air: 1.1, rng: 30, r: 1.6, dmg: 800, pool: rage > 1 ? { r: 1.4, t: 3, dps: 300 } : null, v: 'kettle' }, Math.atan2(h.y-u.y, h.x-u.x), hyp(h.x-u.x, h.y-u.y));
  else launch(S, u, { ...big, n: 16+rage*4, spread: TAU, spd: 6 }, ang, 11);
}

/* ---------- network snapshots ---------- */
const KINDS = ['hero','turret','pet','vault','crate','boss'], VIS = []; for (const h of HEROES) for (const a of [h.atk, h.sup, h.sup.atk]) if (a && a.v && !VIS.includes(a.v)) VIS.push(a.v); VIS.push('shard', 'zap', 'slam');
const R = v => Math.round(v*50);
function snap(S) {
  const o = { t: Math.round(S.t*1000), p: Math.max(0, r2(S.pre)), l: Math.round(S.left*10)/10, s: S.score.map(v => Math.round(v)) };
  o.u = S.units.map(u => [u.id, KINDS.indexOf(u.kind), u.tm, R(u.x), R(u.y), Math.round(u.dir*100), Math.round(u.hp), Math.round(u.max), Math.round(u.ammo*20), Math.round(u.sup*50), (u.inv>0?1:0)|(u.shT>0?2:0)|(u.stun>0?4:0)|(u.slow>0?8:0)|(u.burn>0?16:0)|(u.safe>0?32:0)|(u.spinT>0?64:0)|(u.dead?128:0)|(u.spT>0?256:0)|(u.rev>0?512:0)|(u.mini?1024:0)|(u.dash?2048:0), u.jump ? Math.round(u.jump.t/u.jump.T*100) : -1, Math.round(Math.max(0, u.resp)*10), S.mode === 'sugar' ? u.lok : S.mode === 'eye' ? u.bnty : u.cube, u.hero, u.skin, u.pw]);
  o.b = S.bullets.map(b => [b.id, R(b.x), R(b.y), Math.round(Math.atan2(b.vy, b.vx)*50), VIS.indexOf(b.a.v), b.tm, Math.round(b.a.r*50), b.o]);
  o.o = S.lobs.map(l => [l.id, R(l.x0), R(l.y0), R(l.x1), R(l.y1), Math.round(l.t*100), Math.round(l.T*100), VIS.indexOf(l.a.v), l.tm, R(l.a.r)]);
  o.z = S.areas.map(z => [z.id, z.k === 'mine' ? 0 : z.k === 'heal' ? 1 : 2, R(z.x), R(z.y), R(z.r), Math.round(z.t*10), z.tm, VIS.indexOf(z.v||'')]);
  o.i = S.items.map(i => [i.id, i.k === 'lokum' ? 0 : i.k === 'cube' ? 1 : 2, R(i.x), R(i.y)]);
  if (S.ball) o.B = [R(S.ball.x), R(S.ball.y), S.ball.h]; if (S.storm) o.S = r2(S.storm.r); if (S.hold) o.h = [S.hold.tm, Math.ceil(S.hold.t)];
  if (S.zone.length) o.Z = S.zone.map(z => z.own);
  return o;
}
function unsnap(o, S) { // writes into a plain client state S (created with view())
  const f = v => v/50; S.t = o.t/1000; S.pre = o.p; S.left = o.l; S.score = o.s;
  S.units = o.u.map(a => { const F = a[10]; return { id: a[0], kind: KINDS[a[1]], tm: a[2], x: f(a[3]), y: f(a[4]), dir: a[5]/100, hp: a[6], max: a[7], ammo: a[8]/20, sup: a[9]/50, inv: F&1, shT: F&2, stun: F&4, slow: F&8, burn: F&16, safe: F&32, spinT: F&64, dead: !!(F&128), spT: F&256, rev: F&512, mini: F&1024, dash: F&2048 ? {} : null, jump: a[11] >= 0 ? { t: a[11]/100, T: 1 } : null, resp: a[12]/10, lok: a[13], bnty: a[13], cube: a[13], hero: a[14], skin: a[15], pw: a[16], rad: KINDS[a[1]] === 'boss' ? 1.15 : KINDS[a[1]] === 'vault' ? .9 : .4, name: (S.names[a[0]]||{}).name || '', mx: 0, my: 0 }; });
  S.bullets = o.b.map(a => ({ id: a[0], x: f(a[1]), y: f(a[2]), an: a[3]/50, a: { v: VIS[a[4]], r: a[6]/50 }, tm: a[5], o: a[7] }));
  S.lobs = o.o.map(a => ({ id: a[0], x0: f(a[1]), y0: f(a[2]), x1: f(a[3]), y1: f(a[4]), t: a[5]/100, T: a[6]/100, a: { v: VIS[a[7]], r: f(a[9]) }, tm: a[8] }));
  S.areas = o.z.map(a => ({ id: a[0], k: ['mine','heal','pool'][a[1]], x: f(a[2]), y: f(a[3]), r: f(a[4]), t: a[5]/10, tm: a[6], v: VIS[a[7]] }));
  S.items = o.i.map(a => ({ id: a[0], k: ['lokum','cube','bead'][a[1]], x: f(a[2]), y: f(a[3]) }));
  S.ball = o.B ? { x: f(o.B[0]), y: f(o.B[1]), h: o.B[2] } : null; S.storm = o.S ? { r: o.S } : null; S.hold = o.h ? { tm: o.h[0], t: o.h[1] } : null;
  if (o.Z) S.zone.forEach((z, i) => z.own = o.Z[i]); return S;
}
function view(mapI, names) { const M = buildMap(mapI); return { mapI, mode: MAPS[mapI].mode, M, t: 0, left: 0, pre: 3, over: null, units: [], bullets: [], lobs: [], areas: [], items: [], ev: [], score: [0, 0], hold: null, ball: null, storm: null, names, zone: M.zones.map(p => ({ x: p[0], y: p[1], own: -1 })) }; }

return { HEROES, POWERS, spec, specOf, MODES, MAPS, VIS, create, step, attack, useSuper, snap, unsnap, view, visible, cell, solid, move, speedOf, autoAim, rngOf, supNeedsAim, byId, buildMap, los, blocked, clamp, TAU };
});
