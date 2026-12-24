// Your requests: one list of what the Maintainer asked for, and where each thing stands now. The tab Game now shows it. This file is the only home of the list: change a line here when its state changes.
// [what you asked for, state, where it is or what is missing]. States: live, you (waits for your answer), work, next, later
export const STATES = { you: 'Waits for your answer', work: 'In work now', next: 'Not started', live: 'You can see it now', later: 'Your list for later' };
export const AS_OF = 'December 24, 4:35 PM Central';
export const ORDERS = [
  ['Ships and structures', [
    ['No More Beyond stations again, as a small ringworld', 'work', 'You chose A, the tower. The capital and the colony follow its form next.'],
    ['New middle station for No More Beyond', 'you', 'Three proposals with pictures stand in Pending Approval, first group. You can turn them in World.'],
    ['New outposts for No More Beyond', 'you', 'Three proposals with pictures stand in Pending Approval, first group. You can turn them in World.'],
    ['Second look for the models that looked like toys', 'live', '86 models have the new look, with the new cargo containers. Ships, Structures.'],
    ['The same new look for 24 more models that share parts', 'live', 'Ships, Structures, and the game. Also the wall of scales, the dock hall and the beam that ends on the shield.'],
    ['Serious guns for Receiver of Wreck, no toys', 'work', 'Golden Federation.'],
    ['No dust on the Navy tug', 'live', 'Ships, Jovian Systems Navy.'],
    ['Yards and forts: Seat of Power, Shade Tree, Market Street, Navy fort C', 'next', 'You said Yes. They must still become real models.'],
    ['Fleet Review and Sunny Side again', 'next', 'You said Maybe. They need a better version.'],
    ['A new model for the Xenoform ship that you refused (role 8)', 'next', ''],
    ['The Meridian must look like a real telescope', 'next', ''],
    ['First Nerve must grow over a large moon or over much of a planet', 'next', ''],
    ['The Crown, The Due Date, Open Question, The Long Watch and Quorum as you chose them', 'next', 'The rules are in the game. The forms are not.'],
    ['Demiurge ships bud and iris, ruins well and hanging sea', 'next', 'You said Yes. They need new names first: Pending Approval.'],
    ['A new alien faction', 'next', 'You refused all six directions. New ones must come.'],
  ]],
  ['Ship hub and crew', [
    ['Rooms that feel lived in, and people who do not frighten you', 'live', 'Game now, Ship hub. The cargo hold is one of the rooms.'],
    ['One bridge in the style of each faction, from the future and not from the 90s', 'you', 'The first three stand in Pending Approval. The other seven are in work.'],
    ['Hexagon chart of your ship: crew, stores, strong and weak points', 'live', 'Game now, Ship hub.'],
    ['Hexagon chart of what each faction thinks of the others, at a dock', 'work', 'Built. It comes into the game with the next large merge.'],
    ['Hexagon of an enemy before a fight, not exact, without food, fuel and mood', 'work', 'Built. It comes into the game with the next large merge.'],
    ['Crew that works together better with time; secrets that you order the crew to keep', 'work', 'Built. The last check is open.'],
    ['Auto depends on the captain and the crew', 'next', 'After the next large merge.'],
  ]],
  ['Trade, talks and interface', [
    ['A different way to negotiate with each faction, in one common style', 'live', 'Game now, Talks. Ten factions and the pirates.'],
    ['Each line says who speaks. Only a Reach ship talks as itself', 'live', 'Game now, Talks. Also in the tab Interface.'],
    ['The talks inside the playable game', 'next', 'The game still trades with a simple list of goods.'],
    ['Interface 3, In the place: find its faults and repair them', 'live', 'Game now, Talks, trade, map and fight. Your own direction is still open.'],
    ['Main menu: your ship, other letters, one button to go on', 'live', 'Interface, Main menu, The crossing. The other menus that you refused are gone.'],
  ]],
  ['Weapons and fights', [
    ['Violent energy weapons, like Akira', 'live', 'Combat, and in fights of single ships. New heavy sounds are made and come next.'],
    ['Beams in straight lines that break through everything and go on. No spheres, no waves', 'work', 'Late light and Heavy particle beam are ready: Combat, Energy weapons. The other four films are straight now, but their hits still get stronger. After them: the beams in a fight.'],
    ['No More Beyond throws the scales of its own hull. The rack goes to UIC', 'work', 'Combat, Scales, version c1 still shows the old one.'],
    ['Weapon films without toys. A gravity weapon never hurts its own ship', 'you', 'Three new films stand in Pending Approval and in Combat: Open bow, Gravity mine, Heart failure. The others are in work.'],
    ['Mines, anchors, tethers, jamming, gravity, plasma, fighters in real fights', 'work', 'Built. Faults from the check are in repair.'],
    ['Neven weapons: buy, smuggle, steal, later make', 'next', ''],
    ['Boarding ships with anchors and marines on the hull', 'next', 'The films exist. The rules do not.'],
    ['Weapon marks: a wreck tells who shot it. Throw out cargo and modules', 'next', ''],
    ['The launcher that comes out of the hull must not cut through it', 'next', 'Combat, Guns, version c3.'],
    ['The largest battle at a smooth speed', 'you', 'Speed test 6 waits for a run on your laptop and your desktop.'],
  ]],
  ['The living world', [
    ['Ships with names and deeds that you can follow; news that gets old; news to buy at a dock', 'work', 'Built. It comes into the game with the next large merge.'],
    ['Kill marks on Reach ships, and your own paint', 'work', 'Built. It comes into the game with the next large merge.'],
    ['20 backgrounds, food and stores, makers of modules, Sovereigns, Xenoform raids', 'work', 'Built. Faults from the check are in repair.'],
    ['Star systems, gates, salvage, hauls, rescue, pirates, war', 'live', 'Game now, Play the game.'],
    ['Pay at each dock; two words for each person; a second look at a fight', 'next', 'After the next large merge.'],
    ['One campaign from start to end', 'next', 'The texts of nine campaigns are written.'],
  ]],
  ['Direction of the game', [
    ['Limits that make the game feel like the age of sail', 'you', 'The study is finished. Six limits stand in Pending Approval, best first. Nothing goes into the game before your Yes.'],
    ['The guided tour with a rating after each event', 'next', 'The last thing before new features, as you said.'],
    ['Music at knife range must sound more serious', 'next', ''],
    ['Heavy sounds: launch, siege and laser were only Maybe', 'next', ''],
  ]],
  ['Your list for later', [
    ['Factions that do not like the paint of your ship', 'later', 'Starts when you say so.'],
    ['A new phase of war for Demiurge technology after the home world', 'later', 'Starts when you say so.'],
  ]],
];
