/**
 * Arcade catalog. Word games: src/components/games/defs/*; story games: src/components/games/story/stories/*.
 * `engine` decides which runtime drives it; `examLinked` games can load the
 * vocabulary + target speed of any exam ("Exam Mode").
 */
export type GameEngine = "shooter" | "runner" | "race" | "duel" | "serve" | "mystery" | "story";

export interface GameMeta {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  engine: GameEngine;
  /** Two theme colours used for the card art + in-game palette. */
  colors: [string, string];
  cast: { name: string; role: string }[];
  skills: string[];
  examLinked: boolean;
  isNew?: boolean;
  /** Rough play time shown on the card. */
  length?: string;
}

export const GAMES: GameMeta[] = [
  {
    slug: "akshar-quest",
    title: "Akshar Quest: The Stolen Syllables",
    tagline: "A sword, a lamp, and a king who stole every word.",
    description:
      "Words are vanishing from the kingdom of Akshargarh. Go down into the crypt under the library as Veera, strike skeletons by typing the word above them, cross spike floors, answer the King's riddles and decide who to trust. Five chapters and three endings that depend on your choices.",
    engine: "story",
    colors: ["#1a1430", "#ffb84d"],
    cast: [
      { name: "Veera", role: "The gatekeeper's daughter (you)" },
      { name: "Chhaya", role: "A thief without a shadow — friend or foe?" },
      { name: "Guru Bhasha", role: "Keeper of the library" },
      { name: "The Hush King", role: "He hated noise so much that he stole it" },
    ],
    skills: ["Accuracy under attack", "Sentences", "Decision making"],
    examLinked: false,
    isNew: true,
    length: "5 chapters",
  },
  {
    slug: "haunted-haveli",
    title: "The Haunted Haveli",
    tagline: "Type softly. Every mistake is a noise.",
    description:
      "Tara has one night to list everything inside Chandni Haveli before it is auctioned. The house has other plans. Search rooms by lantern light, piece together what happened to three sisters in 1931, and stay quiet — each typing mistake makes a sound, and something in the house is listening.",
    engine: "story",
    colors: ["#10172e", "#9fd0ff"],
    cast: [
      { name: "Tara", role: "Records surveyor (you)" },
      { name: "Chowkidar Bhim", role: "He will not come inside after dark" },
      { name: "The three sisters", role: "They only want to be written down" },
      { name: "The Listener", role: "It hunts by sound" },
    ],
    skills: ["Clean typing", "Reading for clues", "Staying calm"],
    examLinked: false,
    isNew: true,
    length: "4 chapters",
  },
  {
    slug: "mission-mangal",
    title: "Mission Mangal: Base Zero",
    tagline: "Five sols on Mars. Three of you. One keyboard.",
    description:
      "A dust storm has cut off India's first base on Mars. As systems officer Kavya, type commands to repair modules before they fail, choose which crisis comes first, share out oxygen and power, and keep the crew alive until the rescue window opens.",
    engine: "story",
    colors: ["#4d2a24", "#ff9a5c"],
    cast: [
      { name: "Kavya", role: "Systems officer (you)" },
      { name: "Commander Arjun", role: "Calm, stubborn, hurt" },
      { name: "Dr. Noor", role: "Botanist with one last tomato plant" },
      { name: "Vani", role: "The base computer" },
    ],
    skills: ["Prioritising", "Typing under time pressure", "Commands & numbers"],
    examLinked: false,
    isNew: true,
    length: "5 sols",
  },
  {
    slug: "dak-express",
    title: "Dak Express: The Last Letter",
    tagline: "One old van, five letters, and a road that keeps closing.",
    description:
      "Postman Ramu has one day left before retirement and five letters that never reached their owners. Drive the mountain road, type words to change lanes around rockfalls and goats, and read every letter aloud by typing it. The last one is addressed to him.",
    engine: "story",
    colors: ["#24406b", "#ffd166"],
    cast: [
      { name: "Ramu", role: "Postman for forty years (you)" },
      { name: "Motu", role: "The van. She has opinions." },
      { name: "Five strangers", role: "Each waiting for a letter" },
    ],
    skills: ["Passage typing", "Reaction speed", "Long sentences"],
    examLinked: false,
    isNew: true,
    length: "5 letters",
  },
  {
    slug: "rajya-kingdom",
    title: "Rajya: Rise of a Kingdom",
    tagline: "Type a house, then a mill, then a legend.",
    description:
      "You inherit a muddy field and forty hungry people. Type the names of buildings to raise them, write royal orders, balance grain, gold and trust through the seasons, and defend your town when raiders come. Your decisions decide what the kingdom is remembered for.",
    engine: "story",
    colors: ["#2f5d3a", "#f2c14e"],
    cast: [
      { name: "You", role: "Ruler of a field" },
      { name: "Minister Kaveri", role: "Knows every number by heart" },
      { name: "Captain Zoravar", role: "Wants a wall. Always." },
      { name: "Queen Ambika", role: "A neighbour with a big army" },
    ],
    skills: ["Planning", "Formal sentences", "Speed bursts"],
    examLinked: false,
    isNew: true,
    length: "5 seasons",
  },
  {
    slug: "rasoi-royale",
    title: "Rasoi Royale: The Royal Kitchen",
    tagline: "Chop, fry, stir, plate — one word at a time.",
    description:
      "Meher washed dishes in the palace kitchen until the head chef walked out an hour before the feast. Cook real dishes step by step, keep three pans from burning at once, and face the famous Chef Bhairav in the Maharani's final.",
    engine: "story",
    colors: ["#5a2a18", "#ff8a5c"],
    cast: [
      { name: "Meher", role: "Dishwasher turned chef (you)" },
      { name: "Dadi", role: "Cooks by smell, never by recipe" },
      { name: "Chef Bhairav", role: "The rival with golden knives" },
      { name: "Maharani Sahiba", role: "Has not smiled since the monsoon" },
    ],
    skills: ["Sequencing", "Multitasking", "Rhythm"],
    examLinked: false,
    isNew: true,
    length: "4 feasts",
  },
  {
    slug: "word-invasion",
    title: "Word Invasion",
    tagline: "Hold the orbital line against the Glyph Armada.",
    description:
      "Captain Meera commands the last orbital cannon over Earth. Alien glyph-ships dive in waves — type the word on a ship to lock on and fire. Chain kills for overdrive, grab shield and freeze drops, and survive the Armada mothership at the end of every fifth wave.",
    engine: "shooter",
    colors: ["#1b1f4b", "#7d8cff"],
    cast: [
      { name: "Captain Meera", role: "Cannon commander (you)" },
      { name: "Glyph Drones", role: "Fast, short words" },
      { name: "Armada Mothership", role: "Boss — type a full sentence to crack its core" },
    ],
    skills: ["Speed bursts", "Target switching", "Accuracy under pressure"],
    examLinked: true,
  },
  {
    slug: "zombie-survival",
    title: "Night Shift: Zombie Survival",
    tagline: "The night clerk vs. the undead — your keyboard is the only weapon.",
    description:
      "Raju was the night clerk at the district record room when the dead started walking. Barricade the doors by typing — every word fires a shot, long words are shotgun blasts, and the Clerk-Zombie boss carries files you must retype exactly to put him down.",
    engine: "shooter",
    colors: ["#14261a", "#7ddc7a"],
    cast: [
      { name: "Raju the Night Clerk", role: "You" },
      { name: "Shamblers", role: "Slow, long words" },
      { name: "Runners", role: "Fast, short words" },
      { name: "The Clerk-Zombie", role: "Boss — types back at you" },
    ],
    skills: ["Long-word stamina", "Calm under pressure"],
    examLinked: true,
  },
  {
    slug: "word-tower-defense",
    title: "Fort Akshar",
    tagline: "Defend the letter-fort across three gates.",
    description:
      "Raiders march on Fort Akshar along three paths. Type a word to strike its raider; type a tower's name to upgrade it with your coins. Balance offence and building, and hold the fort for 10 rounds against the Iron General.",
    engine: "shooter",
    colors: ["#3b2712", "#f2a93b"],
    cast: [
      { name: "Senapati Veer", role: "Fort commander (you)" },
      { name: "Raiders", role: "March down three lanes" },
      { name: "The Iron General", role: "Boss with an armoured word chain" },
    ],
    skills: ["Planning", "Word recognition"],
    examLinked: true,
  },
  {
    slug: "gravity-typer",
    title: "Gravity Typer",
    tagline: "Asteroids fall faster the longer you survive.",
    description:
      "Pilot Nova is drifting through an asteroid belt with a word-guided laser. Gravity increases every 20 seconds. Combos charge a black-hole bomb that clears the screen — use it wisely.",
    engine: "shooter",
    colors: ["#0f1a2e", "#5ad1ff"],
    cast: [
      { name: "Pilot Nova", role: "You" },
      { name: "Comets", role: "Split into two short words when hit" },
    ],
    skills: ["Rising speed", "Focus"],
    examLinked: true,
  },
  {
    slug: "type-racer",
    title: "Type Racer: Grand Prix",
    tagline: "Race four rivals with real personalities to the finish flag.",
    description:
      "Your car moves as you type the passage correctly. Rivals Turbo Tara (steady), Glitchy Gopal (fast but sloppy), Professor Pace (perfect rhythm) and the Ghost (your own best run) race beside you. Win cups across five tracks — or race any exam's passage at its required speed.",
    engine: "race",
    colors: ["#2a1035", "#ff6b9a"],
    cast: [
      { name: "Turbo Tara", role: "Steady rival" },
      { name: "Glitchy Gopal", role: "Fast starter who fades" },
      { name: "Professor Pace", role: "Never makes a mistake" },
      { name: "Your Ghost", role: "Your personal best" },
    ],
    skills: ["Sustained speed", "Passage accuracy"],
    examLinked: true,
  },
  {
    slug: "runner-rush",
    title: "Runner Rush",
    tagline: "Leap over hurdles by typing the word before you reach them.",
    description:
      "Chotu sprints through a monsoon market. Every hurdle carries a word — type it in time and he vaults over; miss and he stumbles. Collect chai for speed boosts and dodge the runaway cow.",
    engine: "runner",
    colors: ["#103a3a", "#45e0c2"],
    cast: [
      { name: "Chotu", role: "Market runner (you)" },
      { name: "Runaway Cow", role: "Chases you if you stumble twice" },
    ],
    skills: ["Reaction speed", "Look-ahead reading"],
    examLinked: true,
  },
  {
    slug: "type-runner",
    title: "Type Runner: Rooftops",
    tagline: "A platformer where every jump is a word.",
    description:
      "Leap across Old Delhi rooftops at night. Short words make small hops, long words make big jumps across gaps. Kite strings slow you down; lanterns light the way to the next district.",
    engine: "runner",
    colors: ["#1d1640", "#ffb347"],
    cast: [{ name: "Kiran", role: "Rooftop runner (you)" }],
    skills: ["Rhythm", "Word length control"],
    examLinked: true,
  },
  {
    slug: "wizard-duel",
    title: "Wizard Duel",
    tagline: "Cast spells by typing them — faster spells hit harder.",
    description:
      "Apprentice Ira challenges four wizards in the Tower of Letters. Pick a spell (fire, frost, shield, heal) and type its incantation; the faster and cleaner you type, the stronger it lands. Each wizard has a unique trick — the Mirror Mage reflects sloppy spells.",
    engine: "duel",
    colors: ["#2b1450", "#c58cff"],
    cast: [
      { name: "Apprentice Ira", role: "You" },
      { name: "Ember the Hasty", role: "Fast fire caster" },
      { name: "Frostwarden", role: "Slows your timer" },
      { name: "Mirror Mage", role: "Reflects inaccurate spells" },
      { name: "The Archmage", role: "Final boss" },
    ],
    skills: ["Accuracy", "Burst speed", "Decision making"],
    examLinked: false,
  },
  {
    slug: "spell-brawler",
    title: "Spell Brawler",
    tagline: "A street-fighter where combos are typed, not pressed.",
    description:
      "Fight through the Akhada tournament. Type short words for jabs, long words for heavy blows and full phrases for specials. Block by typing the enemy's attack word before it lands.",
    engine: "duel",
    colors: ["#3a1212", "#ff7a59"],
    cast: [
      { name: "Pehelwan Bholu", role: "You" },
      { name: "Lightning Lata", role: "Speed fighter" },
      { name: "Iron Imran", role: "Heavy hitter" },
      { name: "Grandmaster Guru", role: "Final boss" },
    ],
    skills: ["Burst typing", "Reading under pressure"],
    examLinked: false,
  },
  {
    slug: "typing-restaurant",
    title: "Dhaba Rush",
    tagline: "Run the busiest highway dhaba — type orders before customers leave.",
    description:
      "Truckers, families and a very picky food critic line up at Pappu's Dhaba. Type each order to cook it; serve combos fast for tips, upgrade your tandoor, and survive the Sunday lunch rush.",
    engine: "serve",
    colors: ["#3d2410", "#ffcf5c"],
    cast: [
      { name: "Pappu", role: "Dhaba owner (you)" },
      { name: "Trucker Tony", role: "Orders big, tips big" },
      { name: "The Food Critic", role: "Zero tolerance for typos" },
    ],
    skills: ["Accuracy", "Prioritising"],
    examLinked: true,
  },
  {
    slug: "bubble-buffet",
    title: "Bubble Buffet",
    tagline: "Pop the rising dish-bubbles before they float away.",
    description:
      "A wedding buffet gone wrong — every dish is floating off in a bubble. Type the dish name to pop it into the guest's plate. Golden bubbles double your score; thorn bubbles cost a life if you pop them.",
    engine: "serve",
    colors: ["#123047", "#7fd8ff"],
    cast: [{ name: "Caterer Kamla", role: "You" }],
    skills: ["Quick recognition", "Self-control"],
    examLinked: true,
  },
  {
    slug: "falling-feast",
    title: "Falling Feast",
    tagline: "Catch falling sweets — type to steer the plate.",
    description:
      "Mithai is raining from the sky at Diwali. Type the sweet's name to catch it before it hits the ground. Combo streaks fill the festival meter for a fireworks bonus round.",
    engine: "serve",
    colors: ["#3a1530", "#ff9ec7"],
    cast: [{ name: "Guddu", role: "Sweet catcher (you)" }],
    skills: ["Speed", "Short words"],
    examLinked: true,
  },
  {
    slug: "word-muncher",
    title: "Word Muncher",
    tagline: "Feed the hungry monster — only the right words.",
    description:
      "Munchu eats words but is a fussy eater: each round he only wants one kind (nouns, verbs, words with 'ch', exam vocabulary). Type the matching words; feeding him the wrong ones gives him a tummy ache.",
    engine: "serve",
    colors: ["#1d3a18", "#b7f36b"],
    cast: [{ name: "Munchu", role: "Picky word monster" }],
    skills: ["Reading comprehension", "Accuracy"],
    examLinked: false,
  },
  {
    slug: "typing-detective",
    title: "The Typing Detective",
    tagline: "Solve a case by typing statements, clues and the final accusation.",
    description:
      "Inspector Durga investigates a missing file at the Collectorate. Interview suspects by typing their statements, copy clues into your notebook, spot the contradiction, then name the culprit. Six cases, each with a twist.",
    engine: "mystery",
    colors: ["#1f1c17", "#e0c08a"],
    cast: [
      { name: "Inspector Durga", role: "You" },
      { name: "Clerk Sharma", role: "Suspect" },
      { name: "Peon Bansi", role: "Suspect" },
      { name: "Officer Kapoor", role: "Suspect" },
    ],
    skills: ["Passage accuracy", "Reading for detail"],
    examLinked: false,
  },
];

/** Card / share image: a real screenshot of the game (640×400 WebP). */
export const gameCover = (slug: string) => `/arcade/v1/covers/${slug}.webp`;

export const gameBySlug = (s: string) => GAMES.find((g) => g.slug === s);
