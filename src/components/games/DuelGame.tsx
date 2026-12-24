"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, RotateCcw, LogOut, Shield, Flame, Snowflake, Sparkles, Swords } from "lucide-react";
import { SoundBank } from "./core/sfx";
import { useSaveResult } from "@/hooks/useSaveResult";
import { round1 } from "@/lib/shared/scoring";
import type { GameOptions } from "./core/WordGame";
import { WordDeck, paceOf } from "./core/deck";
import { useGameFocus } from "@/hooks/useTypingFocus";
import { focusNoScroll } from "@/lib/client/typingFocus";
import { DuelScene, type DuelAction, type DuelSceneProps } from "./DuelScene";
import { Scene3D } from "./core3d/Scene3D";
import { ArcadeSettings, FullscreenButton } from "./ArcadeSettings";
import { useArcadePrefs } from "@/hooks/useArcadePrefs";

const loadDuel = () => import("./core3d/scenes").then((m) => m.duelScene);

/**
 * Duel engine (Wizard Duel + Spell Brawler).
 * Each beat you see action cards, each labelled with a word. Type a card's
 * word to perform it. Damage scales with how FAST and CLEAN you typed it.
 * The enemy telegraphs attacks with a word + timer — type that word to block.
 */
type ActionId = "attack" | "heavy" | "freeze" | "heal" | "block";
interface Card { id: ActionId; label: string; word: string; icon: "fire" | "frost" | "heal" | "shield" | "fist" | "spark" }
interface Foe { name: string; title: string; hp: number; color: string; atkEvery: number; atkPower: number; trait: "none" | "hasty" | "frost" | "mirror" | "boss" | "heavy" | "speed"; taunt: string }

const WIZARD_FOES: Foe[] = [
  { name: "Ember the Hasty", title: "Floor 1", hp: 90, color: "#ff7a59", atkEvery: 6.5, atkPower: 12, trait: "hasty", taunt: "Too slow, apprentice! My fire doesn't wait." },
  { name: "Frostwarden", title: "Floor 2", hp: 110, color: "#7fd8ff", atkEvery: 8, atkPower: 15, trait: "frost", taunt: "Your fingers will freeze before your spells land." },
  { name: "Mirror Mage", title: "Floor 3", hp: 120, color: "#c58cff", atkEvery: 7.5, atkPower: 15, trait: "mirror", taunt: "Every sloppy letter you cast… I send right back." },
  { name: "The Archmage", title: "Tower top", hp: 170, color: "#ffd84d", atkEvery: 6.5, atkPower: 18, trait: "boss", taunt: "Show me what the tower taught you." },
];
const BRAWL_FOES: Foe[] = [
  { name: "Lightning Lata", title: "Round 1", hp: 100, color: "#7fd8ff", atkEvery: 5.5, atkPower: 10, trait: "speed", taunt: "Blink and you'll miss my jab!" },
  { name: "Iron Imran", title: "Round 2", hp: 140, color: "#9aa4b8", atkEvery: 9, atkPower: 24, trait: "heavy", taunt: "One punch. That's all I need." },
  { name: "Grandmaster Guru", title: "Final", hp: 180, color: "#ffd84d", atkEvery: 6.5, atkPower: 18, trait: "boss", taunt: "The akhada has never seen a typist win. Prove it." },
];

/** Themed move words. Each card mixes these with general words of the right length, dealt from a no-repeat deck. */
const WIZ_WORDS = {
  attack: ["ignis", "flare", "blaze", "ember", "scorch", "pyre", "kindle", "spark", "flame", "torch", "singe", "glow", "burn", "flash", "bolt", "zap", "sear", "char"],
  heavy: ["inferno", "meteor", "firestorm", "cataclysm", "supernova", "eruption", "wildfire", "lightning", "starfall", "thunderbolt", "hellfire", "phoenix", "volcanic", "combustion"],
  freeze: ["glacies", "frost", "rime", "blizzard", "hailstone", "icicle", "glacier", "chill", "snowfall", "tundra", "frozen", "sleet", "permafrost", "flurry"],
  heal: ["remedy", "mend", "restore", "soothe", "renew", "revive", "cure", "bless", "nurture", "recover", "balm", "solace", "refresh", "rejuvenate"],
};
const BRAWL_WORDS = {
  attack: ["jab", "poke", "tap", "flick", "snap", "chop", "punch", "kick", "swat", "slap", "knee", "elbow", "cross", "hook", "strike", "swipe", "shove", "bash"],
  heavy: ["haymaker", "uppercut", "suplex", "dropkick", "piledriver", "roundhouse", "powerbomb", "bodyslam", "headbutt", "clothesline", "spinebuster", "takedown", "knockout", "backfist"],
  freeze: ["sweep", "trip", "grapple", "pin", "clinch", "tackle", "lockup", "armbar", "chokehold", "headlock", "throw", "parry", "feint", "dodge"],
  heal: ["breathe", "focus", "recover", "steady", "reset", "rest", "regroup", "stretch", "hydrate", "calm", "balance", "recharge", "revive", "shake"],
};
const ATTACK_WORDS = ["strike", "crush", "smash", "blast", "lunge", "slash", "storm", "thrust", "barrage", "quake", "volley", "ambush", "assault", "charge", "pounce", "rampage", "fury", "wrath", "onslaught", "surge", "blitz", "havoc", "pummel", "batter"];
const CARD_LEN: Record<"attack" | "heavy" | "freeze" | "heal", [number, number]> = { attack: [3, 5], heavy: [7, 11], freeze: [4, 7], heal: [4, 7] };

export function DuelGame({ variant, options, onExit }: { variant: "wizard" | "brawler"; options: GameOptions; onExit: () => void }) {
  const foes = variant === "wizard" ? WIZARD_FOES : BRAWL_FOES;
  const bank = variant === "wizard" ? WIZ_WORDS : BRAWL_WORDS;
  // >1 = more time / fewer attacks. Pace multiplies on top of difficulty (exam mode stays neutral).
  const diff = (options.difficulty === "easy" ? 1.3 : options.difficulty === "hard" ? 0.78 : 1) * (options.mode === "exam" ? 1 : paceOf(options.pace).spawn);
  // One deck per card type: themed words + general words of the same length band (no repeats until the deck is dealt).
  const decks = useMemo(() => {
    const general = options.words.filter((w) => !/\s/.test(w));
    const mk = (themed: string[], [a, b]: [number, number]) =>
      new WordDeck(options.mode === "exam" ? general.filter((w) => w.length >= a && w.length <= b) : [...themed, ...general.filter((w) => w.length >= a && w.length <= b)]);
    return {
      attack: mk(bank.attack, CARD_LEN.attack),
      heavy: mk(bank.heavy, CARD_LEN.heavy),
      freeze: mk(bank.freeze, CARD_LEN.freeze),
      heal: mk(bank.heal, CARD_LEN.heal),
      foe: new WordDeck(options.mode === "exam" ? general.filter((w) => w.length >= 5 && w.length <= 8) : [...ATTACK_WORDS, ...general.filter((w) => w.length >= 5 && w.length <= 8)]),
    };
  }, [bank, options.mode, options.words]);
  const sfx = useRef(new SoundBank());
  const [prefs] = useArcadePrefs();
  const [stage, setStage] = useState(0);
  const [foeHp, setFoeHp] = useState(foes[0].hp);
  const [hp, setHp] = useState(100);
  const [cards, setCards] = useState<Card[]>([]);
  const [lock, setLock] = useState<{ word: string; typed: number; start: number; errors: number; id: ActionId } | null>(null);
  const [incoming, setIncoming] = useState<{ word: string; t: number; max: number } | null>(null);
  const [shield, setShield] = useState(0);
  const [frozen, setFrozen] = useState(0);
  const [log, setLog] = useState<{ id: number; text: string; who: "you" | "foe" }[]>([]);
  const [phase, setPhase] = useState<"intro" | "fight" | "won-round" | "won" | "lost">("intro");
  const [action, setAction] = useState<{ kind: DuelAction; id: number } | null>(null);
  const act = (kind: DuelAction) => setAction({ kind, id: performance.now() });
  const stats = useRef({ chars: 0, typed: 0, errors: 0, start: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useGameFocus({ rootRef, inputRef, playing: phase === "fight" });
  const save = useSaveResult();
  const foe = foes[Math.min(stage, foes.length - 1)];
  const logId = useRef(0);
  const say = (text: string, who: "you" | "foe") => setLog((l) => [{ id: ++logId.current, text, who }, ...l].slice(0, 5));

  useEffect(() => void sfx.current.applyPrefs(), [prefs]);
  useEffect(() => { const s = sfx.current; return () => s.dispose(); }, []);
  useEffect(() => sfx.current.intensity(0.55 + (incoming ? 0.25 : 0) + (hp < 35 ? 0.2 : 0)), [incoming, hp]);

  const dealCards = useCallback(() => {
    // Every card needs a different first letter (typing the first letter picks the card).
    const used = new Set<string>(incoming ? [incoming.word[0]] : []);
    const deal = (k: keyof typeof CARD_LEN) => {
      const w = decks[k].next((x) => !used.has(x[0])) ?? decks[k].next() ?? "type";
      used.add(w[0]!);
      return w;
    };
    const next: Card[] = [
      { id: "attack", label: variant === "wizard" ? "Fire bolt" : "Jab", word: deal("attack"), icon: variant === "wizard" ? "fire" : "fist" },
      { id: "heavy", label: variant === "wizard" ? "Inferno" : "Heavy blow", word: deal("heavy"), icon: "spark" },
      { id: "freeze", label: variant === "wizard" ? "Frost lock" : "Sweep", word: deal("freeze"), icon: "frost" },
      { id: "heal", label: variant === "wizard" ? "Heal" : "Recover", word: deal("heal"), icon: "heal" },
    ];
    setCards(next);
  }, [decks, incoming, variant]);

  const begin = () => {
    setPhase("fight");
    sfx.current.playMusic("battle");
    sfx.current.ambience(variant === "wizard" ? "fire" : "market", 0.6);
    stats.current.start = stats.current.start || performance.now();
    setFoeHp(foe.hp);
    setIncoming(null);
    dealCards();
    say(foe.taunt, "foe");
    setTimeout(() => focusNoScroll(inputRef.current), 30);
  };

  const finish = useCallback(
    async (won: boolean) => {
      setPhase(won ? "won" : "lost");
      sfx.current.music?.stop();
      sfx.current.play(won ? "win" : "lose");
      const secs = Math.max(1, (performance.now() - stats.current.start) / 1000);
      const s = stats.current;
      if (s.chars > 20) {
        await save(
          { wpm: round1(s.chars / 5 / (secs / 60)), rawWpm: round1(s.typed / 5 / (secs / 60)), accuracy: s.typed ? round1(((s.typed - s.errors) / s.typed) * 100) : 100, consistency: 0, correctChars: s.chars, errorChars: s.errors, totalKeystrokes: s.typed, errorKeystrokes: s.errors, backspaces: 0, elapsedSec: secs, typed: "", text: "", samples: [], problemKeys: {}, confusions: {} },
          { kind: "game", mode: variant === "wizard" ? "wizard-duel" : "spell-brawler", language: options.hindi ? "hindi" : "english" },
        );
      }
    },
    [save, variant, options.hindi],
  );

  // enemy clock
  useEffect(() => {
    if (phase !== "fight") return;
    const id = setInterval(() => {
      setFrozen((f) => Math.max(0, f - 0.1));
      setShield((sh) => Math.max(0, sh - 0.1));
      setIncoming((inc) => {
        if (frozen > 0) return inc;
        if (!inc) {
          if (Math.random() < 0.1 / (foe.atkEvery * diff / 6)) {
            const used = new Set(cards.map((c) => c.word[0]));
            const word = decks.foe.next((w) => !used.has(w[0])) ?? "strike";
            const window = (foe.trait === "frost" ? 3.4 : foe.trait === "speed" ? 3 : 4.4) * diff + word.length * 0.18;
            return { word, t: window, max: window };
          }
          return inc;
        }
        const t = inc.t - 0.1;
        if (t <= 0) {
          const dmg = Math.round(foe.atkPower * (shield > 0 ? 0.25 : 1));
          setHp((h) => {
            const nh = h - dmg;
            if (nh <= 0) setTimeout(() => finish(false), 50);
            return nh;
          });
          sfx.current.play("hit");
          setAction({ kind: "foe", id: performance.now() });
          say(`${foe.name} hits you for ${dmg}${shield > 0 ? " (shielded)" : ""}!`, "foe");
          return null;
        }
        return { ...inc, t };
      });
    }, 100);
    return () => clearInterval(id);
  }, [phase, foe, diff, frozen, shield, cards, finish, decks]);

  const perform = (id: ActionId, timeSec: number, errors: number, word: string) => {
    const speed = (word.length / 5 / Math.max(0.25, timeSec)) * 60; // wpm for this word
    const clean = errors === 0;
    const quality = Math.min(1.8, Math.max(0.4, speed / 40)) * (clean ? 1.15 : Math.max(0.4, 1 - errors * 0.2));
    if (foe.trait === "mirror" && !clean && id !== "heal" && id !== "block") {
      const back = Math.round(10 + errors * 4);
      setHp((h) => Math.max(0, h - back));
      say(`Mirror Mage reflects your sloppy spell — ${back} damage to you!`, "foe");
      sfx.current.play("hit");
      return;
    }
    if (id === "block") {
      act("block");
      setIncoming(null);
      sfx.current.play("shield");
      say(`Blocked "${word}"!${clean ? " Perfect parry — counter hit!" : ""}`, "you");
      if (clean) dealDamage(Math.round(8 * quality), "attack");
      return;
    }
    if (id === "heal") {
      act("heal");
      const amt = Math.round(14 * quality);
      setHp((h) => Math.min(100, h + amt));
      setShield(variant === "wizard" ? 0 : 3);
      say(`You recover ${amt} HP.`, "you");
      sfx.current.play("heal");
      return;
    }
    if (id === "freeze") {
      act("freeze");
      setFrozen(2.5 * quality);
      setIncoming(null);
      dealDamage(Math.round(6 * quality), null);
      say(variant === "wizard" ? "Frost lock! The enemy is frozen." : "Sweep! They're on the ground.", "you");
      sfx.current.play("spell");
      return;
    }
    const base = id === "heavy" ? 26 : 11;
    dealDamage(Math.round(base * quality * (foe.trait === "heavy" && id === "attack" ? 0.7 : 1)), id === "heavy" ? "heavy" : "attack");
  };

  const dealDamage = (d: number, kind: DuelAction | null) => {
    if (kind) act(kind);
    sfx.current.play(variant === "wizard" ? (kind === "heavy" ? "boom" : "spell") : "hit");
    say(`You deal ${d} damage.`, "you");
    setFoeHp((f) => {
      const nf = f - d;
      if (nf <= 0) {
        setTimeout(() => {
          if (stage >= foes.length - 1) finish(true);
          else {
            setPhase("won-round");
            sfx.current.play("win");
          }
        }, 80);
      }
      return Math.max(0, nf);
    });
  };

  const onChar = (ch: string) => {
    if (phase !== "fight") return;
    const st = stats.current;
    st.typed++;
    let cur = lock;
    if (!cur) {
      if (incoming && incoming.word[0] === ch) cur = { word: incoming.word, typed: 0, start: performance.now(), errors: 0, id: "block" };
      else {
        const c = cards.find((k) => k.word[0] === ch);
        if (c) cur = { word: c.word, typed: 0, start: performance.now(), errors: 0, id: c.id };
      }
    }
    if (!cur || cur.word[cur.typed] !== ch) {
      st.errors++;
      sfx.current.play("miss");
      if (cur) setLock({ ...cur, errors: cur.errors + 1 });
      return;
    }
    st.chars++;
    sfx.current.play("type");
    const n = { ...cur, typed: cur.typed + 1 };
    if (n.typed >= n.word.length) {
      setLock(null);
      perform(n.id, (performance.now() - n.start) / 1000, n.errors, n.word);
      if (n.id !== "block") dealCards();
    } else setLock(n);
  };

  const scene: DuelSceneProps = {
    variant, stage, foeColor: foe.color, action, incoming: incoming ? 1 - incoming.t / incoming.max : null,
    frozen: frozen > 0, shielded: shield > 0, youDown: hp <= 0, foeDown: foeHp <= 0,
  };

  const ICONS = { fire: Flame, frost: Snowflake, heal: Heart, shield: Shield, fist: Swords, spark: Sparkles };

  return (
    <div ref={rootRef} className={`th-duel th-duel-${variant}`} onMouseDown={(e) => { e.preventDefault(); focusNoScroll(inputRef.current); }}>
      <div className="th-duel-top">
        <span className="th-badge">{foe.title}</span>
        <span className="th-game-hud-actions">
          <ArcadeSettings />
          <FullscreenButton target={rootRef} />
          <button className="th-icon-btn" onClick={onExit} aria-label="Quit"><LogOut size={18} /></button>
        </span>
      </div>
      <div className="th-duel-arena">
        <Scene3D key={variant} load={loadDuel} live={scene}>
          <DuelScene {...scene} />
        </Scene3D>
        <div className="th-duel-hud">
          <div className="th-fighter is-you">
            <Bar label="You" value={hp} max={100} color="#45e0c2" />
            {shield > 0 && <span className="th-duel-status">Guarded</span>}
          </div>
          <div className="th-duel-mid">
            {incoming ? (
              <div className="th-duel-incoming" aria-live="assertive">
                <span className="th-small">Incoming! Type to block</span>
                <strong className={lock?.id === "block" ? "is-locked" : ""}>
                  <span className="th-typed">{lock?.id === "block" ? incoming.word.slice(0, lock.typed) : ""}</span>
                  {lock?.id === "block" ? incoming.word.slice(lock.typed) : incoming.word}
                </strong>
                <span className="th-duel-timer"><span style={{ transform: `scaleX(${incoming.t / incoming.max})` }} /></span>
              </div>
            ) : frozen > 0 ? (
              <div className="th-duel-incoming is-calm">{foe.name.split(" ")[0]} is {variant === "wizard" ? "frozen" : "down"}! Strike now.</div>
            ) : (
              <div className="th-duel-incoming is-calm">Choose your move</div>
            )}
          </div>
          <div className="th-fighter is-foe">
            <Bar label={foe.name} value={foeHp} max={foe.hp} color={foe.color} />
            {frozen > 0 && <span className="th-duel-status">{variant === "wizard" ? "Frozen" : "Grounded"}</span>}
          </div>
        </div>
      </div>
      <div className="th-duel-cards" role="list">
        {cards.map((c) => {
          const I = ICONS[c.icon];
          const active = lock && lock.id === c.id;
          return (
            <div key={c.id} role="listitem" className={`th-duel-card${active ? " is-locked" : ""}`}>
              <I size={18} aria-hidden="true" />
              <span className="th-small th-muted">{c.label}</span>
              <strong className={options.hindi ? "th-hindi" : ""}>
                <span className="th-typed">{active ? c.word.slice(0, lock!.typed) : ""}</span>
                {active ? c.word.slice(lock!.typed) : c.word}
              </strong>
            </div>
          );
        })}
      </div>
      <ul className="th-duel-log" aria-live="polite">
        {log.map((l) => <li key={l.id} className={`is-${l.who}`}>{l.text}</li>)}
      </ul>
      <input
        ref={inputRef}
        className="th-game-input"
        aria-label="Type a move"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onInput={(e) => {
          for (const ch of e.currentTarget.value) if (ch !== " ") onChar(ch);
          e.currentTarget.value = "";
        }}
        onKeyDown={(e) => { if (e.key === "Escape") setLock(null); }}
      />
      {phase !== "fight" && (
        <div className="th-game-overlay">
          <div className="th-game-card">
            {phase === "intro" && (
              <>
                <p className="th-game-speaker" style={{ color: foe.color }}>{foe.name}</p>
                <p className="th-game-line">{foe.taunt}</p>
                <p className="th-small th-muted">Type a card’s word to use it — faster and cleaner means stronger. When an attack word appears in the middle, type it before the bar empties to block.</p>
                <div className="th-game-card-actions"><button className="th-btn th-btn-primary th-btn-lg" autoFocus onClick={begin}>Fight!</button></div>
              </>
            )}
            {phase === "won-round" && (
              <>
                <p className="th-game-line">{foe.name} is defeated!</p>
                <div className="th-game-card-actions">
                  <button className="th-btn th-btn-primary th-btn-lg" autoFocus onClick={() => { setStage((s) => s + 1); setHp((h) => Math.min(100, h + 35)); setPhase("intro"); setLog([]); }}>
                    Next opponent
                  </button>
                </div>
              </>
            )}
            {(phase === "won" || phase === "lost") && (
              <>
                <h2>{phase === "won" ? (variant === "wizard" ? "You are the new Archmage!" : "Akhada champion!") : "Defeated…"}</h2>
                <p className="th-muted">Typed {stats.current.chars} clean characters with {stats.current.typed ? Math.round(((stats.current.typed - stats.current.errors) / stats.current.typed) * 100) : 100}% accuracy.</p>
                <div className="th-game-card-actions">
                  <button className="th-btn th-btn-primary" autoFocus onClick={() => { setStage(0); setHp(100); setPhase("intro"); setLog([]); stats.current = { chars: 0, typed: 0, errors: 0, start: 0 }; }}><RotateCcw size={16} aria-hidden="true" /> Play again</button>
                  <button className="th-btn" onClick={onExit}>Back to games</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div className="th-duel-bar">
      <span className="th-small"><strong>{label}</strong> {Math.max(0, Math.round(value))}/{max}</span>
      <span className="th-duel-bar-track"><span style={{ width: `${Math.max(0, (value / max) * 100)}%`, background: color }} /></span>
    </div>
  );
}
