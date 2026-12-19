document.addEventListener('DOMContentLoaded', () => {
    const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? ''
        : 'https://artifact-display.onrender.com';

    // ===== Constants from the Yao Guang / Elation reference =====
    const ELATION_BASE = 7535;        // Level 80 fixed Elation base value
    const SKILL_ZONE_RATIO = 0.20;    // Skill Zone: 20% of Yao Guang's Elation to teammates
    const ULT_RES_PEN = 20;           // Ultimate: +20% All-Type RES PEN (percent)
    const ELATION_SKILL_VULN = 16;    // Elation Skill: +16% vulnerability (percent)
    const GREAT_BOON_MULT = 0.20;     // Talent: Great Boon = 20% Elation DMG per trigger
    const SPD_THRESHOLD = 120;        // Yao Guang trace SPD threshold
    const SPD_EXCESS_CAP = 200;       // Yao Guang trace max excess SPD counted
    const YG_TRACE_CRIT_DMG = 60;     // Yao Guang trace: +60% CRIT DMG (permanent, self)
    const PUNCHLINE_SLOPE = 5;        // Punchline / Certified Banger multiplier = 1 + (stacks × 5) / (stacks + 240)
    const PUNCHLINE_OFFSET = 240;
    const DEFAULT_BANGER_STACKS = 0;  // Battle start has no Certified Banger stacks (Techniques can grant some)
    const DEFAULT_AHA_PUNCHLINE = 0;  // Battle start has no Punchline (Techniques can set a fixed amount)
    const DEFAULT_CURRENT_PUNCHLINE = 0;
    const DEFAULT_FERVOR = 0;         // Aventurine starts with 0 Fervor (Technique grants +2)

    // ===== Character registry (new characters go here) =====
    const CHARACTER_DEFS = {
        yaoguang: {
            key: 'yaoguang',
            displayName: 'Yao Guang',
            aliases: ['Yao Guang', 'Yaoguang'],
            baseStats: { level: 80, spd: 101, critRate: 5, critDmg: 50, atk: 465, def: 654 },
            traceCritDmgAuto: YG_TRACE_CRIT_DMG,
            abilities: {
                basic: { label: 'Basic ATK' },
                skill: { label: 'Elation Skill', elationSkill: true },
                ult: { label: 'Ultimate (no damage)' }
            }
        },
        silverwolf: {
            key: 'silverwolf',
            displayName: 'Silver Wolf LV.999',
            aliases: ['Silver Wolf LV.999', 'Silver Wolf Lv.999', 'Silver Wolf LV 999', 'Silver Wolf Lv 999'],
            baseStats: { level: 80, spd: 110, critRate: 5, critDmg: 50, atk: 388, def: 654 },
            traceStats: { spd: 9, critRate: 18.7 },
            abilities: {
                basic: { label: 'Basic ATK (One Punch!)' },
                skill: { label: 'Skill (Trigger Happy)' },
                enhancedBasic: { label: 'Enhanced Basic (Godmode)' },
                elation: { label: 'Elation Skill (Honkai-DMG Demo)', elationSkill: true },
                ult: { label: 'Ultimate (no damage)' }
            }
        },
        sparxie: {
            key: 'sparxie',
            displayName: 'Sparxie',
            aliases: ['Sparxie'],
            baseStats: { level: 80, spd: 107, critRate: 5, critDmg: 50, atk: 640, def: 460 },
            traceStats: { critRate: 12, critDmg: 13.3 },
            abilities: {
                basic: { label: 'Basic ATK' },
                enhancedBasic: { label: 'Enhanced Basic (after Skill)' },
                elation: { label: 'Elation Skill', elationSkill: true },
                ult: { label: 'Ultimate' }
            }
        },
        pearl: {
            key: 'pearl',
            displayName: 'Pearl',
            aliases: ['Pearl'],
            baseStats: { level: 80, spd: 99, critRate: 5, critDmg: 50, atk: 466, def: 728 },
            traceStats: { spd: 9, defPct: 22.5 },
            abilities: {
                basic: { label: 'Basic ATK' },
                enhancedBasic: { label: 'Enhanced Basic (Deep Learning)' },
                elation: { label: 'Elation Skill (no damage)', elationSkill: true },
                ult: { label: 'Ultimate (no damage)' }
            }
        },
        aventurine: {
            key: 'aventurine',
            displayName: 'Aventurine • Waveflair',
            aliases: ['Aventurine • Waveflair', 'Aventurine Waveflair', 'Aventurine •Waveflair', 'AventurineWaveflair'],
            baseStats: { level: 80, spd: 107, critRate: 5, critDmg: 50, atk: 485, def: 606 },
            traceStats: { spd: 9, critRate: 18.7 },
            traceCritDmgAuto: 48,
            abilities: {
                basic: { label: 'Basic ATK (Dead Center, the Torrent Hits)' },
                skill: { label: 'Skill (Kill Shot, the Sands Boil)' },
                elation: { label: 'Elation Skill (Cheers! To Summer\'s Blaze)', elationSkill: true },
                elationAllIn: { label: 'Elation Skill (All In! To Summer\'s Blaze)', elationSkill: true },
                ult: { label: 'Ultimate (Grand Slam, Crest That High Tide)' }
            }
        },
        evanescia: {
            key: 'evanescia',
            displayName: 'Evanescia',
            aliases: ['Evanescia'],
            baseStats: { level: 80, spd: 104, critRate: 5, critDmg: 50, atk: 737, def: 460 },
            traceStats: { spd: 5, critRate: 14.7 },
            traceCritRateAuto: 30,
            abilities: {
                basic: { label: 'Basic ATK (Syllabus: Pop Quiz)' },
                skill: { label: 'Skill (Discipline: Final Verdict)' },
                elation: { label: 'Elation Skill (Scarlet: Elation or Execution)', elationSkill: true },
                ult: { label: 'Ultimate (Swordsong: Absolution Denied)' }
            }
        },
        elationmc: {
            key: 'elationmc',
            displayName: 'Trailblazer • Elation',
            aliases: ['Trailblazer • Elation', 'Trailblazer: Elation', 'Trailblazer (Elation)', 'Trailblazer Elation', 'Elation Trailblazer'],
            baseStats: { level: 80, spd: 106, critRate: 5, critDmg: 50, atk: 465, def: 630 },
            traceStats: { atkPct: 28, critRate: 12, critDmg: 13.3 },
            traceCritRateAuto: 15,
            abilities: {
                basic: { label: 'Basic ATK (Make Some Noise)' },
                skill: { label: 'Skill (Let the Storm Rage On)' },
                elation: { label: 'Elation Skill (I Said "Elation," Did I Stutter?)', elationSkill: true },
                ult: { label: 'Ultimate (May the Trailblaze Fly You Starward)' }
            }
        },
        aeonaha: {
            key: 'aeonaha',
            displayName: 'Aeon ★ Aha',
            aliases: ['Aeon ★ Aha', 'Aeon Aha', 'Aeon ★Aha', 'Aeon★ Aha', 'Aeon★Aha'],
            baseStats: { level: 80, spd: 94, critRate: 5, critDmg: 50, atk: 679, def: 509 },
            traceStats: { spd: 5, critRate: 12, critDmg: 37.3 },
            abilities: {
                basic: { label: 'Basic ATK (Starfrost, Showtime!)' },
                skill: { label: 'Skill (This Emanator Was Certified by Aha™)' },
                ult: { label: 'Ultimate (Aha! Let There Be Laughter)' },
                elation: { label: 'Elation Skill (Yes Aha At Full Moon)', elationSkill: true }
            }
        },
        himekonova: {
            key: 'himekonova',
            displayName: 'Himeko • Nova',
            aliases: ['Himeko • Nova', 'Himeko Nova', 'Himeko•Nova', 'Himeko• Nova'],
            nonElation: true,
            path: 'Erudition',
            maxEnergy: 150,
            baseStats: { level: 80, spd: 98, critRate: 5, critDmg: 50, atk: 756, def: 485, hp: 1125 },
            traceStats: { atkPct: 28 },
            traceCritRateAuto: 12,
            setupNotes: 'Basic ATK: 100% ATK (Lv6). Assist Skill (self): 200% ATK AoE + 4 × 32% random hits. Ultimate full sequence: 6 × 32% AoE + 3 × 20% AoE + 9 × 30% random + 3 × 80% Final Hit (up to 762% to one target, Lv10). Skill: no damage; all allies +20% DMG while Navigator\'s Semaphore is active. Talent: self +20% All-Type RES PEN and +80% CRIT DMG (applied automatically). Traces: +12% CRIT Rate (auto), A6 gives 3 Source Energy at Ultimate start and +30% random-hit DMG at 3+ Source Energy. E1 extra Assist Skill instance; E2 Ultimate/Assist DMG ×1.3 and 2 Assist Skill uses; E4 Talent RES PEN applies to all allies and self +10% more; E6 +20% Fire RES PEN and extra Source Energy effects. Companion Protocol: Verdict/Decimation effects are not counted (they need specific Trailblaze Companion allies).'
        },
        cyrene: {
            key: 'cyrene',
            displayName: 'Cyrene',
            aliases: ['Cyrene'],
            nonElation: true,
            path: 'Remembrance',
            usesHp: true,
            maxEnergy: 0,
            baseStats: { level: 80, spd: 101, critRate: 5, critDmg: 50, atk: 446, def: 582, hp: 1397 },
            traceStats: { hpPct: 10, spd: 9 },
            traceCritDmgAuto: 37.3,
            setupNotes: 'Max HP scaling. Basic ATK: 50% Max HP (Lv6). Enhanced Basic: 30% main + 30% AoE. Skill: no damage; deploys a Zone that adds 24% True DMG to every ally damage instance. Memosprite Skill (Demiurge): Minuet deals 60% of Demiurge Max HP AoE + 1 bounce per different teammate (3 assumed; up to 6), plus Ode to Ego. Demiurge Max HP = 124% of Cyrene Max HP while on field. Talent: all allies +20% DMG while Cyrene is on field; A6 gives all allies another +20% DMG at SPD 180+ and gives Cyrene/Demiurge +2% Ice RES PEN per SPD over 180 (max 60 excess). Ultimate: no damage; summons Demiurge, gives Cyrene/Demiurge +50% CRIT Rate, activates all allies\' Ultimates. Ode to All Lives gives the Main Character (non-Chrysos Heir) +40% DMG for 2 turns (toggle). E2 raises Zone True DMG up to +24% more (included at max).'
        },
        danhengpt: {
            key: 'danhengpt',
            displayName: 'Dan Heng • Permansor Terrae',
            aliases: ['Dan Heng • Permansor Terrae', 'Dan Heng Permansor Terrae', 'Dan Heng•Permansor Terrae', 'Permansor Terrae'],
            nonElation: true,
            path: 'Preservation',
            maxEnergy: 135,
            baseStats: { level: 80, spd: 97, critRate: 5, critDmg: 50, atk: 582, def: 776, hp: 1047 },
            traceStats: { atkPct: 28, defPct: 22.5, spd: 5 },
            setupNotes: 'Basic ATK: 100% ATK. Skill: no damage; shields all allies and designates one ally as Bondmate. Ultimate: 300% ATK AoE, shields all allies, and enhances Souldragon for 2 actions (follow-up 80% of DHPT ATK + 80% of Bondmate ATK; 4 actions and double Bondmate additional DMG at E2). Talent: Souldragon acts at 165 SPD, cleanses and shields. A2: Bondmate gains flat ATK equal to 15% of DHPT ATK (toggle). A4: 40% action advance at battle start. E1: Bondmate +18% All-Type RES PEN (applied automatically). E6: enemies take +20% DMG, Bondmate ignores 12% DEF, and Bondmate deals 330% ATK Additional DMG when DHPT uses Ultimate (additional DMG noted, not added).'
        },
        cerydra: {
            key: 'cerydra',
            displayName: 'Cerydra',
            aliases: ['Cerydra'],
            nonElation: true,
            path: 'Harmony',
            maxEnergy: 130,
            baseStats: { level: 80, spd: 99, critRate: 5, critDmg: 50, atk: 620, def: 485, hp: 1358 },
            traceStats: { atkPct: 18, hpPct: 10 },
            setupNotes: 'Basic ATK: 100% ATK. Skill: no damage; grants Military Merit and Charge; at 6 Charge it becomes Peerage. Ultimate: 240% ATK AoE (E4 adds +240% multiplier) and gives 2 Charge. Talent: Military Merit holder gains flat ATK equal to 24% of Cerydra ATK, and after the holder attacks Cerydra deals 60% ATK Additional Wind DMG (up to 20 times; counted on this card). Peerage: holder gets +72% CRIT DMG for Skill DMG, +10% All-Type RES PEN, and Coup de Main (their Skill is copied and used again — the Main Character\'s Skill damage is doubled if Skill is used, per the toggle). Traces: A2 CRIT DMG from ATK over 2000 (+18% per 100, max +360%), A4 +100% CRIT Rate (both auto). E1: holder ignores 16% DEF (20% more on Peerage Skill), E2: holder +40% DMG and Cerydra +160% DMG, E6: holder and Cerydra +20% All-Type RES PEN. The Main Character receives these buffs when the Cerydra toggle is on.'
        },
        phainon: {
            key: 'phainon',
            displayName: 'Phainon',
            aliases: ['Phainon'],
            nonElation: true,
            path: 'Destruction',
            maxEnergy: 0,
            baseStats: { level: 80, spd: 94, critRate: 5, critDmg: 50, atk: 582, def: 703, hp: 1436 },
            traceStats: { spd: 5 },
            traceCritRateAuto: 12,
            traceCritDmgAuto: 37.3,
            setupNotes: 'Basic ATK: 100% ATK (Lv6). Skill: 300% main + 120% adjacent (Lv10), gains 2 Coreflame. Enhanced Basic (Khaslana): 250% main + 75% adjacent (Lv6) and +2 Scourge. Enhanced Skill I: 40% AoE + 4 × 30% random hits, multiplied by (1 + 20% per Soulscorch stack); 5 stacks assumed at E4, 1 stack otherwise. Enhanced Skill II: with 4 Scourge, 16 × 45% random + 450% distributed = 1170% total (Lv10); E6 adds True DMG equal to 36% of that attack. Ultimate: no transformation damage; final hit deals 960% ATK divided among enemies (Lv10). Buffs treated as active: A6 +100% ATK (2 stacks), A4 +45% DMG, Talent +30% CRIT DMG (targeted by teammate). During Khaslana (enhanced abilities and Ultimate): Talent gives +80% ATK. E1 adds +50% CRIT DMG; E2 adds +20% Physical RES PEN during Khaslana. Traces: +12% CRIT Rate and +37.3% CRIT DMG (auto).'
        },
        anaxa: {
            key: 'anaxa',
            displayName: 'Anaxa',
            aliases: ['Anaxa'],
            nonElation: true,
            path: 'Erudition',
            maxEnergy: 140,
            baseStats: { level: 80, spd: 97, critRate: 5, critDmg: 50, atk: 756, def: 557, hp: 970 },
            traceStats: {},
            traceCritRateAuto: 12,
            setupNotes: 'Basic ATK: 100% ATK. Skill: 5 × 70% = 350% ATK (Lv10), doubled to 700% because the Talent is always considered active (Qualitative Disclosure: target has 5+ Weakness types, so one extra Skill instance is auto-cast). Also +20% DMG per attackable enemy on field (5 enemies = +100% assumed). Ultimate: 160% ATK AoE. Talent: +30% DMG against Qualitative Disclosure targets and extra Skill after Basic/Skill (always active). Traces: A2 +10 Energy on Basic; A4: with 1 Erudition, Anaxa +140% CRIT DMG; with 2+ Erudition, all allies +50% DMG (applied automatically by team Erudition count; E6 enables both); A6: 4% DEF ignore per distinct Weakness type (7 types = 28% assumed, applied to Anaxa); minor +12% CRIT Rate (auto). E1: Skill hits reduce enemy DEF by 16% for 2 turns (applied to team as DEF ignore); E2: enemies get -20% All-Type RES (applied to team); E4: +60% ATK from 2 Skill-use stacks (applied); E6: Anaxa damage ×1.3 and both A4 effects apply.'
        },
        theherta: {
            key: 'theherta',
            displayName: 'The Herta',
            aliases: ['The Herta', 'TheHerta'],
            nonElation: true,
            path: 'Erudition',
            maxEnergy: 220,
            baseStats: { level: 80, spd: 99, critRate: 5, critDmg: 50, atk: 679, def: 485, hp: 1164 },
            traceStats: { atkPct: 18, spd: 5 },
            setupNotes: 'Basic ATK: 100% ATK. Skill: 3 × 70% = 210% to main target and adjacent targets. Enhanced Skill (Hear Me Out): 3 × 80% = 240% to main/adjacent, then 40% AoE with Interpretation bonus added to the final AoE hit (assumes 42 stacks: 40% + 42 × 16% = 712% on main target, 40% + 42 × 8% = 376% on others with 2+ Erudition; uses 8%/4% with fewer). A2 gives +50% Ice DMG at 42 primary stacks (applied to Enhanced Skill). Ultimate: 200% ATK AoE + up to 99% from 99 Answer stacks (299% used); grants +80% ATK for 3 turns (applied automatically) and 1 Inspiration. Talent: Interpretation debuff, 8% primary / 4% others per stack (doubled with 2+ Erudition). Traces: A4 with 2+ Erudition gives all allies +80% CRIT DMG (toggle; needs 2+ Erudition in team); +18% ATK and +5 SPD. E1 counts adjacent stacks and resets to 15; E2 +1 Inspiration and 35% action advance; E4 Erudition allies +12% SPD; E6 +20% Ice RES PEN (auto) and Ultimate multiplier bonus (+140/250/400% at 3/2/1 enemies, noted not added).'
        },
        sparkle: {
            key: 'sparkle',
            displayName: 'Sparkle',
            aliases: ['Sparkle'],
            nonElation: true,
            path: 'Harmony',
            maxEnergy: 110,
            baseStats: { level: 80, spd: 101, critRate: 5, critDmg: 50, atk: 523, def: 485, hp: 1397 },
            traceStats: { hpPct: 28 },
            traceCritDmgAuto: 24,
            setupNotes: 'Basic ATK: 100% ATK. Skill: no damage; Main Character gains CRIT DMG +24% of Sparkle CRIT DMG + 45% for 2 turns (Lv10; E6 adds +30% of Sparkle CRIT DMG) and 50% action advance. Ultimate: no damage; recovers 6 SP and gives all allies Cipher for 3 turns (talent DMG taken bonus per stack increases by +6%). Talent: enemies take +4% DMG per stack, 3 stacks; with Cipher +6% more per stack → +30% total (toggle). Traces: A6 Nocturne gives all allies +45% ATK (auto) and the Skill-buff holder +10% All-Type RES PEN (applied). E1: Cipher allies +40% ATK (auto when Ultimate toggle is on); E2: each Talent stack reduces enemy DEF by 10% (30% at 3 stacks, auto when Ultimate toggle is on); E4 +1 SP recovery and +1 max SP. +24% CRIT DMG trace (auto).'
        },
        sunday: {
            key: 'sunday',
            displayName: 'Sunday',
            aliases: ['Sunday'],
            nonElation: true,
            path: 'Harmony',
            maxEnergy: 130,
            baseStats: { level: 80, spd: 96, critRate: 5, critDmg: 50, atk: 640, def: 533, hp: 1241 },
            traceStats: { defPct: 12.5 },
            traceCritDmgAuto: 37.3,
            setupNotes: 'Basic ATK: 100% ATK. Skill: no damage; Main Character gains +30% DMG for 2 turns (+50% more if the target has a summon → +80%, noted), immediate action, and Talent +20% CRIT Rate for 3 turns (E6: up to 3 stacks = +60% CRIT Rate and +1 turn, applied). Ultimate: no damage; Main Character becomes Beatified for 3 turns: CRIT DMG +30% of Sunday CRIT DMG + 12% (Lv10) and 20% Energy restore (at least 40). Traces: A2 min 40 Energy restore; A4 +25 Energy at battle start; A6 cleanses 1 debuff. E1: Skill target ignores 16% DEF for 2 turns (summon 40%, applied to Main Character). E2: Beatified deals +30% DMG (applied when Ultimate toggle is on). E6: CRIT Rate above 100% converts to CRIT DMG (not applied). +37.3% CRIT DMG trace (auto).'
        },
        huohuo: {
            key: 'huohuo',
            displayName: 'Huohuo',
            aliases: ['Huohuo', 'HuoHuo', 'Huo Huo'],
            nonElation: true,
            path: 'Abundance',
            usesHp: true,
            maxEnergy: 140,
            baseStats: { level: 80, spd: 98, critRate: 5, critDmg: 50, atk: 601, def: 509, hp: 1358 },
            traceStats: { hpPct: 28, spd: 5 },
            setupNotes: 'Basic ATK: 50% Max HP (Lv6; 55% at E5). Skill: no damage/heal only. Ultimate: no damage; all allies except Huohuo gain +40% ATK for 2 turns (Lv10) and restore 20% of their Max Energy; A4 adds +24% ATK for allies with 160+ Max Energy (total +64%, applied automatically). Talent: Divine Provision heals allies when their turn starts or they use Ultimate. Traces: A2 battle start 30 Energy and Divine Provision for 2 turns; A4 CC RES +35% and extra ATK buff; A6 +1 Energy when Talent heals. E1: all allies +12% SPD while Divine Provision is active (not damage); E6: healed allies deal +50% DMG for 2 turns (toggle, auto at E6).'
        }
    };

    // ===== Light Cone database (Elation Path) =====
    // Effect types:
    //  - toggle: conditional buff; turn it on when its condition is met
    //  - stacks: conditional buff scaled by a stack count
    //  - auto: always active on the wearer (for example team-count scaling)
    //  - elationSkillOnly: active only when the selected ability is an Elation Skill
    // Unconditional stats are already in the roster total stats (or the Elation field) and are not added again.
    // scope: self = wearer, team = all allies, main = Main Character, enemy = enemy debuff
    const LC_STORAGE_KEY = 'hsr_damage_lc_v1';
    const LIGHT_CONE_DEFS = {
        elationBrimming: {
            name: 'Elation Brimming With Blessings', rarity: 5,
            uncond: [{ label: 'ATK', values: [20, 25, 30, 35, 40], unit: '%' }],
            effects: [
                { id: 'target', type: 'toggle', scope: 'main', stat: 'elation', label: 'Used Skill or Ultimate on the Main Character — target gains Elation +{v}% for 2 turns', values: [12, 15, 18, 21, 24] }
            ],
            notes: []
        },
        uponFirstEcho: {
            name: 'Upon the First Echo of "Aha"', rarity: 5,
            uncond: [{ label: 'Base SPD', values: [12, 14, 16, 18, 20], unit: '' }],
            effects: [
                { id: 'proc', type: 'toggle', scope: 'team', stat: 'defIgnore', label: 'Wearer used Skill on another ally — all allies ignore {v}% of enemy DEF for the rest of battle (does not stack)', values: [16, 18, 20, 22, 24] }
            ],
            notes: ['Also gives the wearer 10–18 Punchline once every other turn (not added to Elation).']
        },
        summerSurf: {
            name: 'Summer Rides the Surf', rarity: 5,
            uncond: [{ label: 'CRIT Rate', values: [18, 21, 24, 27, 30], unit: '%' }],
            effects: [
                { id: 'uptrend', type: 'toggle', scope: 'self', stat: 'elation', label: 'Uptrend active (used a different Elation Skill) — Elation +{v}%', values: [40, 55, 70, 85, 100] }
            ],
            notes: ['Elation Skill gives Updraft: SPD +24–40%. Recovers 1 Skill Point at wave start and every 3 Elation Skills. The SPD buff is not applied to SPD-based traces.']
        },
        untilFlowers: {
            name: 'Until the Flowers Bloom Again', rarity: 5,
            uncond: [{ label: 'CRIT DMG', values: [60, 75, 90, 105, 120], unit: '%' }],
            effects: [
                { id: 'vuln', type: 'toggle', scope: 'enemy', stat: 'vuln', label: 'Wearer used Elation Skill — all enemies take +{v}% DMG for 2 turns (does not stack)', values: [15, 18.75, 22.5, 26.25, 30] }
            ],
            notes: ['Energy Regeneration Rate +10–16% (not a damage stat here).']
        },
        cosmicCity: {
            name: 'Welcome to the Cosmic City', rarity: 5,
            uncond: [{ label: 'SPD', values: [18, 21, 24, 27, 30], unit: '%' }],
            effects: [
                { id: 'defIgn', type: 'auto', scope: 'self', stat: 'defIgnoreElation', label: 'Elation DMG from wearer ignores {v}% of enemy DEF', values: [20, 24, 28, 32, 36] }
            ],
            notes: ['Ultimate used on the wearer alone gives 20–40 Punchline (not added to Elation).']
        },
        colorsTomorrow: {
            name: 'Colors for Tomorrow', rarity: 5,
            uncond: [{ label: 'DEF', values: [48, 60, 72, 84, 96], unit: '%' }],
            effects: [
                { id: 'vuln', type: 'toggle', scope: 'enemy', stat: 'vuln', label: 'Wearer used Elation Skill on all allies — all enemies take +{v}% DMG for 3 turns', values: [22, 28, 33, 39, 44] }
            ],
            notes: ['Restores 10 Energy to the wearer and heals allies for 10–20% of the wearer\'s DEF.']
        },
        whenSee: {
            name: 'When She Decided to See', rarity: 5,
            uncond: [{ label: 'SPD', values: [18, 21, 24, 27, 30], unit: '%' }],
            effects: [
                { id: 'fortune', type: 'toggle', scope: 'team', stat: 'critRate', stat2: 'critDmg', label: 'Great Fortune active (entered battle or used Ultimate on an ally) — all allies CRIT Rate +{v}% and CRIT DMG +{v2}% for 3 turns', values: [10, 11, 12, 13, 14], values2: [30, 37.5, 45, 52.5, 60] }
            ],
            notes: ['Wearer Energy Regeneration Rate +12–20% while Great Fortune is active. Restores 15 Energy at wave start.']
        },
        dazzled: {
            name: 'Dazzled by a Flowery World', rarity: 5,
            uncond: [{ label: 'CRIT DMG', values: [48, 56, 64, 72, 80], unit: '%' }],
            effects: [
                { id: 'spStacks', type: 'stacks', max: 4, scope: 'self', stat: 'defIgnoreElation', label: 'Skill Points spent by wearer — Elation DMG ignores +{v}% enemy DEF per stack (max 4)', values: [5, 6, 7, 8, 9] },
                { id: 'promo', type: 'toggle', scope: 'team', stat: 'elation', label: 'Stream Promo active (4+ Skill Points spent in one turn) — all allies Elation +{v}%', values: [20, 24, 28, 32, 36] }
            ],
            notes: ['Max Skill Points +1 per Elation character in the team (max +3).']
        },
        worldEnd: {
            name: 'See You at the World\'s End!', rarity: 4,
            uncond: [],
            effects: [
                { id: 'teamCount', type: 'teamCount', scope: 'self', stat: 'critDmg', label: 'CRIT DMG +{v}% for each Elation character in the team', values: [6, 7, 8, 9, 10] },
                { id: 'aha', type: 'toggle', scope: 'self', stat: 'critDmg', label: 'Aeon ★ Aha is on the field — CRIT DMG +{v}%', values: [12, 14, 16, 18, 20] }
            ],
            notes: []
        },
        tomorrowTogether: {
            name: 'Tomorrow, Together', rarity: 4,
            uncond: [{ label: 'CRIT DMG', values: [12, 15, 18, 21, 24], unit: '%' }],
            effects: [
                { id: 'ult', type: 'toggle', scope: 'team', stat: 'elation', label: 'Wearer used Ultimate — all allies Elation +{v}% for 1 turn', values: [8, 9, 10, 11, 12] }
            ],
            notes: []
        },
        littleGetaway: {
            name: 'A Little Getaway', rarity: 4,
            uncond: [{ label: 'Elation', values: [20, 25, 30, 35, 40], unit: '%', stat: 'elation' }],
            effects: [
                { id: 'skillDef', type: 'elationSkillOnly', scope: 'self', stat: 'defIgnoreElation', label: 'During the wearer\'s Elation Skill — ignores {v}% of enemy DEF', values: [8, 10, 12, 14, 16] }
            ],
            notes: []
        },
        todaysLuck: {
            name: 'Today\'s Good Luck', rarity: 4,
            uncond: [{ label: 'CRIT Rate', values: [12, 14, 16, 18, 20], unit: '%' }],
            effects: [
                { id: 'stacks', type: 'stacks', max: 2, scope: 'self', stat: 'elation', label: 'Used Elation Skill — Elation +{v}% per stack (max 2)', values: [12, 14, 16, 18, 20] }
            ],
            notes: []
        },
        mushy: {
            name: 'Mushy Shroomy\'s Adventures', rarity: 4,
            uncond: [{ label: 'Elation', values: [12, 14, 16, 18, 20], unit: '%', stat: 'elation' }],
            effects: [
                { id: 'vuln', type: 'toggle', scope: 'enemy', stat: 'elationVuln', label: 'Wearer used Elation Skill — all enemies take +{v}% more Elation DMG for 2 turns', values: [6, 7, 8, 9, 10] }
            ],
            notes: []
        },
        lingeringTear: {
            name: 'Lingering Tear', rarity: 3,
            uncond: [],
            effects: [
                { id: 'punch', type: 'toggle', scope: 'self', stat: 'critDmg', label: 'Holding 10+ Punchline — CRIT DMG +{v}%', values: [20, 25, 30, 35, 40] }
            ],
            notes: []
        },
        sneering: {
            name: 'Sneering', rarity: 3,
            uncond: [],
            effects: [
                { id: 'aha', type: 'toggle', scope: 'self', stat: 'elation', label: 'During an Aha Instant — Elation +{v}%', values: [16, 20, 24, 28, 32] }
            ],
            notes: []
        }
    };

    const LC_CUSTOM_FIELDS = [
        { id: 'selfDmgBonus', label: 'Self DMG dealt (%)' },
        { id: 'teamDmgBonus', label: 'All allies DMG dealt (%)' },
        { id: 'mainDmgBonus', label: 'Main Character DMG dealt (%)' },
        { id: 'selfElation', label: 'Self Elation (%)' },
        { id: 'teamElation', label: 'All allies Elation (%)' },
        { id: 'mainElation', label: 'Main Character Elation (%)' },
        { id: 'selfCritRate', label: 'Self CRIT Rate (%)' },
        { id: 'teamCritRate', label: 'All allies CRIT Rate (%)' },
        { id: 'selfCritDmg', label: 'Self CRIT DMG (%)' },
        { id: 'teamCritDmg', label: 'All allies CRIT DMG (%)' },
        { id: 'selfDefIgnore', label: 'Self DEF ignore (%)' },
        { id: 'enemyVuln', label: 'Enemy DMG taken (%)' },
        { id: 'enemyElationVuln', label: 'Enemy Elation DMG taken (%)' }
    ];

    function loadLcStates() {
        try {
            const parsed = JSON.parse(localStorage.getItem(LC_STORAGE_KEY) || '{}');
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) { return {}; }
    }
    function saveLcStates() {
        try { localStorage.setItem(LC_STORAGE_KEY, JSON.stringify(lcStates)); } catch (e) { }
    }
    let lcStates = loadLcStates();

    function lcRange(values) {
        if (!Array.isArray(values) || values.length === 0) return '';
        const first = values[0];
        const last = values[values.length - 1];
        return first === last ? fmtPct(first) : `${fmtPct(first)}–${fmtPct(last)}`;
    }
    function lcValueAt(eff, sup) {
        return eff.values ? eff.values[clamp(sup, 1, 5) - 1] : 0;
    }
    function findLcDefByName(name) {
        const norm = normalizeName(name);
        if (!norm) return null;
        for (const key of Object.keys(LIGHT_CONE_DEFS)) {
            if (normalizeName(LIGHT_CONE_DEFS[key].name) === norm) return { key, def: LIGHT_CONE_DEFS[key] };
        }
        return null;
    }
    function getEquippedLcName(char) {
        const equip = char && (char.equipment || char.equip || char.light_cone || char.light_cone_data);
        if (!equip) return '';
        if (typeof equip === 'string') return equip;
        return equip.name || equip.title || '';
    }
    function getLcState(key) {
        const char = findCharacterInRoster(key);
        const equipName = getEquippedLcName(char);
        let state = lcStates[key];
        if (!state || typeof state !== 'object') {
            const match = findLcDefByName(equipName);
            state = { lc: match ? match.key : 'none', sup: 1, toggles: {}, stacks: {}, custom: {} };
            lcStates[key] = state;
        }
        if (!state.toggles || typeof state.toggles !== 'object') state.toggles = {};
        if (!state.stacks || typeof state.stacks !== 'object') state.stacks = {};
        if (!state.custom || typeof state.custom !== 'object') state.custom = {};
        state.sup = clamp(Number(state.sup) || 1, 1, 5);
        if (!state.lc) state.lc = 'none';
        return state;
    }
    function buildLcOptions(selected) {
        let html = `<option value="none" ${selected === 'none' ? 'selected' : ''}>— None / not counted —</option>`;
        [5, 4, 3].forEach(rarity => {
            const keys = Object.keys(LIGHT_CONE_DEFS).filter(k => LIGHT_CONE_DEFS[k].rarity === rarity);
            if (!keys.length) return;
            html += `<optgroup label="${rarity}★ Elation Light Cones">` + keys.map(k =>
                `<option value="${k}" ${selected === k ? 'selected' : ''}>${escapeHtml(LIGHT_CONE_DEFS[k].name)}</option>`
            ).join('') + '</optgroup>';
        });
        html += `<option value="custom" ${selected === 'custom' ? 'selected' : ''}>Custom / other Light Cone (manual effects)</option>`;
        return html;
    }
    function charUsesElationSkill(char) {
        if (!char) return false;
        const def = matchCharacterDef(char);
        if (!def) return false;
        const slot = team.find(s => s.rosterIdx >= 0 && roster[s.rosterIdx] === char);
        if (!slot) return false;
        const ab = def.abilities && def.abilities[slot.ability];
        return !!(ab && ab.elationSkill);
    }

    function renderLcSection(key) {
        const host = document.querySelector(`.char-lc-section[data-key="${key}"]`);
        if (!host) return;
        const state = getLcState(key);
        const char = findCharacterInRoster(key);
        const equipName = getEquippedLcName(char);
        const lcDef = LIGHT_CONE_DEFS[state.lc] || null;
        const sup = clamp(Number(state.sup) || 1, 1, 5);
        const elationCount = team.filter(s => {
            const c = s.rosterIdx >= 0 && roster[s.rosterIdx] ? roster[s.rosterIdx] : null;
            return !!(c && matchCharacterDef(c));
        }).length;

        let html = `<div class="calc-subhead-row lc-head"><div class="calc-subhead">Light Cone — Conditional Effects</div></div>`;
        html += `<p class="calc-hint">Unconditional stats (ATK, DEF, SPD, CRIT, Elation) are already in your stats or Elation field if you loaded them — they are not added again. Conditional effects are triggered automatically by the simulated actions. Enemy debuffs affect the whole team. Single-target ally buffs go to the Main Character.</p>`;
        html += `<div class="calc-grid lc-grid">`;
        html += `<div class="calc-field"><label for="lcSelect_${key}">Light Cone</label><select id="lcSelect_${key}" class="calc-select lc-select" data-key="${key}">${buildLcOptions(state.lc)}</select></div>`;
        if (lcDef) {
            html += `<div class="calc-field"><label for="lcSup_${key}">Superimposition</label><select id="lcSup_${key}" class="calc-select lc-sup" data-key="${key}">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${sup === n ? 'selected' : ''}>S${n}</option>`).join('')}</select></div>`;
        }
        html += `</div>`;
        if (equipName) {
            const match = findLcDefByName(equipName);
            if (state.lc === 'none' && !match) {
                html += `<p class="calc-hint lc-equip-note">Equipped in roster: ${escapeHtml(equipName)}. It is not an Elation Light Cone (or not in the list), so its passive is not active on this Path. Only its base stats apply.</p>`;
            } else {
                html += `<p class="calc-hint lc-equip-note">Equipped in roster: ${escapeHtml(equipName)}.</p>`;
            }
        }
        if (lcDef) {
            if (lcDef.uncond && lcDef.uncond.length) {
                const list = lcDef.uncond.map(u => `${escapeHtml(u.label)} +${lcRange(u.values)}${u.unit || ''}`).join(', ');
                const hasElation = lcDef.uncond.some(u => u.stat === 'elation');
                const elationHint = hasElation
                    ? (key === 'yaoguang' ? ' Enter its Elation in the Light Cone Elation field.' : ' Enter its Elation in the Elation field.')
                    : '';
                html += `<p class="calc-hint lc-uncond">Unconditional: ${list}. Base stats are already included if you loaded stats from the roster.${elationHint}</p>`;
            }
            if (lcDef.effects && lcDef.effects.length) {
                html += `<div class="lc-effects">`;
                lcDef.effects.forEach(eff => {
                    const v = lcValueAt(eff, sup);
                    const v2 = eff.values2 ? eff.values2[sup - 1] : 0;
                    const label = eff.label.replace('{v}', fmtPct(v)).replace('{v2}', fmtPct(v2));
                    if (eff.type === 'toggle') {
                        html += `<p class="calc-hint lc-auto">Automatic in cycle mode: ${escapeHtml(label)}</p>`;
                    } else if (eff.type === 'stacks') {
                        html += `<p class="calc-hint lc-auto">Automatic in cycle mode: ${escapeHtml(label)}</p>`;
                    } else if (eff.type === 'auto') {
                        html += `<p class="calc-hint lc-auto">Automatic: ${escapeHtml(label)}</p>`;
                    } else if (eff.type === 'elationSkillOnly') {
                        html += `<p class="calc-hint lc-auto">Automatic (skill-use requirement ignored): ${escapeHtml(label)}</p>`;
                    } else if (eff.type === 'teamCount') {
                        html += `<p class="calc-hint lc-auto">Automatic: ${escapeHtml(label)} = +${fmtPct(v * elationCount)}% (${elationCount} Elation characters in the team)</p>`;
                    }
                });
                html += `</div>`;
            }
            if (lcDef.notes && lcDef.notes.length) {
                lcDef.notes.forEach(n => { html += `<p class="calc-hint lc-note">Note: ${escapeHtml(n)}</p>`; });
            }
        } else if (state.lc === 'custom') {
            html += `<p class="calc-hint">Enter the active conditional effects of any Light Cone. Base stats belong in the Stats fields above. Single-target buffs go to the Main Character.</p>`;
            html += `<div class="calc-grid lc-custom-grid">` + LC_CUSTOM_FIELDS.map(f => {
                const val = state.custom && state.custom[f.id] !== undefined ? state.custom[f.id] : 0;
                return `<div class="calc-field"><label for="lcCustom_${key}_${f.id}">${escapeHtml(f.label)}</label><input type="number" id="lcCustom_${key}_${f.id}" class="lc-custom-input" data-key="${key}" data-lc-custom="${f.id}" min="0" step="0.1" value="${val}"></div>`;
            }).join('') + `</div>`;
        }
        host.innerHTML = html;

        const select = host.querySelector('.lc-select');
        if (select) select.addEventListener('change', (e) => {
            state.lc = e.currentTarget.value;
            state.toggles = {};
            state.stacks = {};
            saveLcStates();
            renderLcSection(key);
            onConfigChange();
        });
        const supSelect = host.querySelector('.lc-sup');
        if (supSelect) supSelect.addEventListener('change', (e) => {
            state.sup = clamp(Number(e.currentTarget.value) || 1, 1, 5);
            saveLcStates();
            renderLcSection(key);
            onConfigChange();
        });
        host.querySelectorAll('.lc-custom-input').forEach(inp => {
            const update = (e) => {
                state.custom[e.currentTarget.dataset.lcCustom] = parseFloat(e.currentTarget.value) || 0;
                saveLcStates();
                onConfigChange();
            };
            inp.addEventListener('input', update);
            inp.addEventListener('change', update);
        });
    }
    function renderAllLcSections() {
        Object.keys(CHARACTER_DEFS).forEach(key => renderLcSection(key));
    }

    function buildLcContext(entries, dynLc) {
        const lcEntries = entries.filter(e => e.def && !e.def.nonElation);
        const elationCount = lcEntries.length;
        const mainEntry = entries.find(e => e.isMain && e.def);
        const mainKey = mainEntry ? mainEntry.def.key : null;
        const ctx = {
            perChar: {},
            team: { elation: 0, critRate: 0, critDmg: 0, defIgnore: 0, dmgBonus: 0 },
            main: { elation: 0, critRate: 0, critDmg: 0, defIgnoreElation: 0, dmgBonus: 0 },
            enemy: { vuln: 0, elationVuln: 0 },
            mainKey,
            hasSingleTarget: false
        };
        const addStat = (per, scope, stat, val) => {
            if (!val) return;
            if (scope === 'self') {
                if (stat === 'defIgnore') { per.defIgnoreElation += val; per.defIgnoreNormal += val; }
                else if (per[stat] !== undefined) per[stat] += val;
            } else if (scope === 'team') {
                if (stat === 'defIgnore') ctx.team.defIgnore += val;
                else if (ctx.team[stat] !== undefined) ctx.team[stat] += val;
            } else if (scope === 'main') {
                ctx.hasSingleTarget = true;
                if (ctx.main[stat] !== undefined) ctx.main[stat] += val;
            } else if (scope === 'enemy') {
                if (ctx.enemy[stat] !== undefined) ctx.enemy[stat] += val;
            }
        };
        lcEntries.forEach(entry => {
            const key = entry.def.key;
            const state = lcStates[key] || {};
            const per = { lcName: '', elation: 0, critRate: 0, critDmg: 0, defIgnoreElation: 0, defIgnoreNormal: 0, dmgBonus: 0, notes: [] };
            ctx.perChar[key] = per;
            if (state.lc === 'custom') {
                per.lcName = 'Custom Light Cone';
                const c = state.custom || {};
                const num = (f) => Math.max(0, parseFloat(c[f]) || 0);
                addStat(per, 'self', 'dmgBonus', num('selfDmgBonus'));
                addStat(per, 'self', 'elation', num('selfElation'));
                addStat(per, 'self', 'critRate', num('selfCritRate'));
                addStat(per, 'self', 'critDmg', num('selfCritDmg'));
                addStat(per, 'self', 'defIgnore', num('selfDefIgnore'));
                addStat(per, 'team', 'dmgBonus', num('teamDmgBonus'));
                addStat(per, 'team', 'elation', num('teamElation'));
                addStat(per, 'team', 'critRate', num('teamCritRate'));
                addStat(per, 'team', 'critDmg', num('teamCritDmg'));
                addStat(per, 'main', 'dmgBonus', num('mainDmgBonus'));
                addStat(per, 'main', 'elation', num('mainElation'));
                addStat(per, 'enemy', 'vuln', num('enemyVuln'));
                addStat(per, 'enemy', 'elationVuln', num('enemyElationVuln'));
                per.notes.push('Custom Light Cone effects are applied.');
                return;
            }
            const lcDef = LIGHT_CONE_DEFS[state.lc];
            if (!lcDef) return;
            per.lcName = lcDef.name;
            const sup = clamp(Number(state.sup) || 1, 1, 5);
            let conditionalApplied = false;
            lcDef.effects.forEach(eff => {
                let v = 0, v2 = 0;
                if (eff.type === 'auto') {
                    v = eff.values[sup - 1];
                } else if (eff.type === 'elationSkillOnly') {
                    v = eff.values[sup - 1];
                    if (dynLc && dynLc.isElationSkill === false) v = 0;
                } else if (eff.type === 'teamCount') {
                    v = eff.values[sup - 1] * elationCount;
                } else if (eff.type === 'stacks') {
                    let n;
                    if (dynLc && dynLc.stacks && dynLc.stacks[key] && dynLc.stacks[key][eff.id] !== undefined) {
                        n = clamp(dynLc.stacks[key][eff.id], 0, eff.max || 1);
                    } else {
                        const raw = state.stacks && state.stacks[eff.id];
                        n = (raw === undefined || raw === null || raw === '')
                            ? (eff.max || 1)
                            : clamp(parseInt(raw, 10) || 0, 0, eff.max || 1);
                    }
                    v = eff.values[sup - 1] * n;
                } else if (eff.type === 'toggle') {
                    const isOn = dynLc && dynLc.activeSet
                        ? dynLc.activeSet.has(`${key}:${eff.id}`)
                        : !(state.toggles && state.toggles[eff.id] === false);
                    if (isOn) {
                        v = eff.values[sup - 1];
                        if (eff.values2) v2 = eff.values2[sup - 1];
                    }
                }
                if (!v && !v2) return;
                if (eff.type === 'toggle' || eff.type === 'stacks') conditionalApplied = true;
                addStat(per, eff.scope, eff.stat, v);
                if (eff.stat2) addStat(per, eff.scope, eff.stat2, v2);
            });
            if (conditionalApplied) per.notes.push(`Light Cone ${lcDef.name}: conditional effects are included.`);
            if (lcDef.notes && lcDef.notes.length) {
                lcDef.notes.forEach(n => per.notes.push(`Light Cone ${lcDef.name}: ${n}`));
            }
        });
        return ctx;
    }

    const CHAR_PREFIX = { yaoguang: 'yg', silverwolf: 'sw', sparxie: 'sp', pearl: 'pe', aventurine: 'av', evanescia: 'ev', elationmc: 'mc', aeonaha: 'ah', himekonova: 'hn', cyrene: 'cy', danhengpt: 'dh', cerydra: 'cd', phainon: 'ph', anaxa: 'an', theherta: 'th', sparkle: 'sk', sunday: 'su', huohuo: 'hu' };
    const CHAR_STAT_IDS = {
        yaoguang: { level: 'ygLevel', eidolon: 'ygEidolon', spd: 'ygSpd', critRate: 'ygCritRate', critDmg: 'ygCritDmg', atk: 'ygAtk', energyRegen: 'ygEnergyRegen', source: 'ygStatSource' },
        silverwolf: { level: 'swLevel', eidolon: 'swEidolon', spd: 'swSpd', critRate: 'swCritRate', critDmg: 'swCritDmg', atk: 'swAtk', energyRegen: 'swEnergyRegen', source: 'swStatSource' },
        sparxie: { level: 'spLevel', eidolon: 'spEidolon', spd: 'spSpd', critRate: 'spCritRate', critDmg: 'spCritDmg', atk: 'spAtk', energyRegen: 'spEnergyRegen', source: 'spStatSource' },
        pearl: { level: 'peLevel', eidolon: 'peEidolon', spd: 'peSpd', critRate: 'peCritRate', critDmg: 'peCritDmg', def: 'peDef', energyRegen: 'peEnergyRegen', source: 'peStatSource' },
        aventurine: { level: 'avLevel', eidolon: 'avEidolon', spd: 'avSpd', critRate: 'avCritRate', critDmg: 'avCritDmg', atk: 'avAtk', energyRegen: 'avEnergyRegen', source: 'avStatSource' },
        evanescia: { level: 'evLevel', eidolon: 'evEidolon', spd: 'evSpd', critRate: 'evCritRate', critDmg: 'evCritDmg', atk: 'evAtk', energyRegen: 'evEnergyRegen', source: 'evStatSource' },
        elationmc: { level: 'mcLevel', eidolon: 'mcEidolon', spd: 'mcSpd', critRate: 'mcCritRate', critDmg: 'mcCritDmg', atk: 'mcAtk', energyRegen: 'mcEnergyRegen', source: 'mcStatSource' },
        aeonaha: { level: 'ahLevel', eidolon: 'ahEidolon', spd: 'ahSpd', critRate: 'ahCritRate', critDmg: 'ahCritDmg', atk: 'ahAtk', energyRegen: 'ahEnergyRegen', source: 'ahStatSource' },
        himekonova: { level: 'hnLevel', eidolon: 'hnEidolon', spd: 'hnSpd', critRate: 'hnCritRate', critDmg: 'hnCritDmg', atk: 'hnAtk', energyRegen: 'hnEnergyRegen', source: 'hnStatSource' },
        cyrene: { level: 'cyLevel', eidolon: 'cyEidolon', spd: 'cySpd', critRate: 'cyCritRate', critDmg: 'cyCritDmg', atk: 'cyAtk', hp: 'cyHp', energyRegen: 'cyEnergyRegen', source: 'cyStatSource' },
        danhengpt: { level: 'dhLevel', eidolon: 'dhEidolon', spd: 'dhSpd', critRate: 'dhCritRate', critDmg: 'dhCritDmg', atk: 'dhAtk', energyRegen: 'dhEnergyRegen', source: 'dhStatSource' },
        cerydra: { level: 'cdLevel', eidolon: 'cdEidolon', spd: 'cdSpd', critRate: 'cdCritRate', critDmg: 'cdCritDmg', atk: 'cdAtk', energyRegen: 'cdEnergyRegen', source: 'cdStatSource' },
        phainon: { level: 'phLevel', eidolon: 'phEidolon', spd: 'phSpd', critRate: 'phCritRate', critDmg: 'phCritDmg', atk: 'phAtk', energyRegen: 'phEnergyRegen', source: 'phStatSource' },
        anaxa: { level: 'anLevel', eidolon: 'anEidolon', spd: 'anSpd', critRate: 'anCritRate', critDmg: 'anCritDmg', atk: 'anAtk', energyRegen: 'anEnergyRegen', source: 'anStatSource' },
        theherta: { level: 'thLevel', eidolon: 'thEidolon', spd: 'thSpd', critRate: 'thCritRate', critDmg: 'thCritDmg', atk: 'thAtk', energyRegen: 'thEnergyRegen', source: 'thStatSource' },
        sparkle: { level: 'skLevel', eidolon: 'skEidolon', spd: 'skSpd', critRate: 'skCritRate', critDmg: 'skCritDmg', atk: 'skAtk', energyRegen: 'skEnergyRegen', source: 'skStatSource' },
        sunday: { level: 'suLevel', eidolon: 'suEidolon', spd: 'suSpd', critRate: 'suCritRate', critDmg: 'suCritDmg', atk: 'suAtk', energyRegen: 'suEnergyRegen', source: 'suStatSource' },
        huohuo: { level: 'huLevel', eidolon: 'huEidolon', spd: 'huSpd', critRate: 'huCritRate', critDmg: 'huCritDmg', atk: 'huAtk', hp: 'huHp', energyRegen: 'huEnergyRegen', source: 'huStatSource' }
    };

    const $ = (id) => document.getElementById(id);

    // DOM references
    const teamSlotsEl = $('teamSlots');
    const teamStatusEl = $('teamStatus');
    const calcBtn = $('calcBtn');
    const resultsSection = $('resultsSection');
    const resultsSummary = $('resultsSummary');
    const resultsGrid = $('resultsGrid');
    const rosterNotice = $('rosterNotice');

    let roster = [];
    let hasCalculated = false;
    let team = loadTeamState();

    // ===== Small helpers =====
    function normalizeName(value) {
        return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    function getCharName(char) {
        return (char && (char.name || char.avatar_name)) || 'Unknown';
    }

    function escapeHtml(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function parseNum(value) {
        if (typeof value === 'number') return value;
        if (value === null || value === undefined) return NaN;
        const m = String(value).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
        return m ? parseFloat(m[0]) : NaN;
    }

    function readNum(id, fallback = 0) {
        const node = $(id);
        if (!node) return fallback;
        const n = parseFloat(node.value);
        return Number.isFinite(n) ? n : fallback;
    }

    function readChecked(id) {
        const node = $(id);
        return !!(node && node.checked);
    }

    function setVal(id, value) {
        const node = $(id);
        if (node) node.value = value;
    }

    function fmtInt(value) {
        if (!Number.isFinite(value)) return '0';
        return Math.round(value).toLocaleString('en-US');
    }

    function fmtPct(value) {
        if (!Number.isFinite(value)) return '0';
        return String(Number(value.toFixed(2)));
    }

    function clamp(v, lo, hi) {
        return Math.min(Math.max(v, lo), hi);
    }

    // ===== Team state (saved in localStorage) =====
    function loadTeamState() {
        const punchlineOf = (s) => {
            if (!s || s.currentPunchline === null || s.currentPunchline === undefined || s.currentPunchline === '') {
                return DEFAULT_CURRENT_PUNCHLINE;
            }
            const n = Number(s.currentPunchline);
            return Number.isFinite(n) ? Math.max(0, n) : DEFAULT_CURRENT_PUNCHLINE;
        };
        const fervorOf = (s) => {
            if (!s || s.fervor === null || s.fervor === undefined || s.fervor === '') return DEFAULT_FERVOR;
            const n = Number(s.fervor);
            return Number.isFinite(n) ? Math.max(0, n) : DEFAULT_FERVOR;
        };
        const blank = () => Array.from({ length: 4 }, (_, i) => ({ rosterIdx: -1, ability: 'skill', currentPunchline: DEFAULT_CURRENT_PUNCHLINE, fervor: DEFAULT_FERVOR, main: i === 0 }));
        try {
            const saved = JSON.parse(localStorage.getItem('hsr_damage_team') || 'null');
            if (Array.isArray(saved) && saved.length === 4) {
                const loaded = saved.map(s => ({
                    rosterIdx: Number.isInteger(s && s.rosterIdx) ? s.rosterIdx : -1,
                    ability: ['basic', 'skill', 'elation', 'elationAllIn', 'enhancedBasic', 'ult'].includes(s && s.ability) ? s.ability : 'skill',
                    currentPunchline: punchlineOf(s),
                    fervor: fervorOf(s),
                    main: !!(s && s.main)
                }));
                if (!loaded.some(s => s.main)) {
                    const firstFilled = loaded.findIndex(s => s.rosterIdx >= 0);
                    loaded[firstFilled >= 0 ? firstFilled : 0].main = true;
                }
                return loaded;
            }
        } catch (e) { }
        return blank();
    }

    function saveTeamState() {
        try {
            localStorage.setItem('hsr_damage_team', JSON.stringify(team));
        } catch (e) { }
    }

    // ===== Roster loading =====
    function getActiveHsrProfile() {
        try {
            const profiles = JSON.parse(localStorage.getItem('hsr_user_profiles') || '[]');
            const activeId = localStorage.getItem('hsr_active_profile_id');
            if (Array.isArray(profiles)) {
                if (activeId) {
                    const found = profiles.find(p => p.id === activeId);
                    if (found) return found;
                }
                if (profiles.length > 0) return profiles[0];
            }
        } catch (e) { }
        return null;
    }

    function readRosterCache() {
        try {
            const profile = getActiveHsrProfile();
            const uid = (profile && profile.uid) || localStorage.getItem('hsr_uid') || '';
            const keys = [];
            if (uid) keys.push(`hsr_roster_cache_${uid}`);
            keys.push('hsr_roster_cache');
            for (const key of keys) {
                const raw = localStorage.getItem(key);
                if (!raw) continue;
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.characters) && parsed.characters.length > 0) return parsed;
            }
        } catch (e) { }
        return null;
    }

    function writeRosterCache(cache) {
        try {
            const serialized = JSON.stringify(Object.assign({}, cache, { savedAt: Date.now() }));
            if (cache.uid) localStorage.setItem(`hsr_roster_cache_${cache.uid}`, serialized);
            localStorage.setItem('hsr_roster_cache', serialized);
        } catch (e) {
            console.warn('Could not save roster cache:', e);
        }
    }

    async function fetchRosterFromApi() {
        const profile = getActiveHsrProfile();
        const uid = (profile && profile.uid) || localStorage.getItem('hsr_uid') || '';
        if (!uid) return null;
        const ltoken = (profile && profile.ltoken) || localStorage.getItem('hsr_ltoken') || '';
        const ltuid = (profile && profile.ltuid) || localStorage.getItem('hsr_ltuid') || '';
        try {
            if (ltoken && ltuid) {
                const res = await fetch(`${API_BASE}/api/hoyolab/roster`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ uid, ltoken, ltuid })
                });
                const data = await res.json();
                if (data.retcode !== 0) throw new Error(data.message || 'HoYoLAB roster fetch failed');
                const characters = (data.data && (data.data.avatar_list || data.data.avatars || data.data.list)) || [];
                return { uid, source: 'hoyolab', characters };
            }
            const res = await fetch(`${API_BASE}/api/mihomo/${uid}`);
            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || 'Showcase fetch failed');
            return { uid, source: 'showcase', characters: data.characters || [] };
        } catch (e) {
            console.warn('Roster fetch failed:', e);
            return null;
        }
    }

    function showRosterNotice(html, isError) {
        rosterNotice.innerHTML = html;
        rosterNotice.classList.remove('hidden');
        rosterNotice.style.borderColor = isError ? 'rgba(255, 77, 79, 0.5)' : 'var(--primary)';
        rosterNotice.style.color = isError ? '#ff8a8c' : 'var(--text)';
    }

    function hideRosterNotice() {
        rosterNotice.classList.add('hidden');
    }

    // ===== Character definitions =====
    function matchCharacterDef(char) {
        const norm = normalizeName(getCharName(char));
        if (!norm) return null;
        for (const key of Object.keys(CHARACTER_DEFS)) {
            const def = CHARACTER_DEFS[key];
            if (def.aliases.some(a => normalizeName(a) === norm)) return def;
        }
        return null;
    }

    function getPortraitUrl(char) {
        const raw = char.icon || char.preview || char.portrait || char.image || char.avatar_icon || '';
        if (!raw) return '';
        if (raw.startsWith('http')) return raw;
        return `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/${raw}`;
    }

    function findCharacterInRoster(key) {
        return roster.find(c => {
            const def = matchCharacterDef(c);
            return def && def.key === key;
        }) || null;
    }

    // ===== Roster stat extraction =====
    function parseStatEntry(value, isPercent) {
        if (value === null || value === undefined) return undefined;
        if (typeof value === 'object') {
            if (typeof value.display === 'string' && value.display.includes('%')) return parseNum(value.display);
            if (typeof value.display === 'number') {
                return isPercent && value.display <= 5 ? value.display * 100 : value.display;
            }
            value = value.value !== undefined ? value.value : value.val;
        }
        if (typeof value === 'string' && value.includes('%')) return parseNum(value);
        const n = parseNum(value);
        if (!Number.isFinite(n)) return undefined;
        if (isPercent) return n <= 5 ? n * 100 : n;
        return n;
    }

    function readTotalStats(char) {
        const objSources = [char.attributes, char.stats].filter(o => o && typeof o === 'object' && !Array.isArray(o));
        for (const obj of objSources) {
            let spd, critRate, critDmg, atk, def, hp, energyRegen;
            for (const k of Object.keys(obj)) {
                const rawKey = k.toLowerCase();
                const key = rawKey.replace(/[^a-z0-9]/g, '');
                if (key === 'spd' || key === 'speed') spd = parseStatEntry(obj[k], false);
                else if (key === 'critrate' || key === 'cr') critRate = parseStatEntry(obj[k], true);
                else if (key === 'critdmg' || key === 'critdamage' || key === 'cd') critDmg = parseStatEntry(obj[k], true);
                else if (key === 'energyregenerationrate' || key === 'energyregenrate' || key === 'err') energyRegen = parseStatEntry(obj[k], true);
                else if ((key === 'atk' || key === 'attack') && !rawKey.includes('%')) atk = parseStatEntry(obj[k], false);
                else if ((key === 'def' || key === 'defense') && !rawKey.includes('%')) def = parseStatEntry(obj[k], false);
                else if ((key === 'hp' || key === 'maxhp' || key === 'health') && !rawKey.includes('%')) hp = parseStatEntry(obj[k], false);
            }
            if ([spd, critRate, critDmg, atk, def, hp, energyRegen].some(v => v !== undefined)) {
                return { spd, critRate, critDmg, atk, def, hp, energyRegen };
            }
        }
        if (Array.isArray(char.properties) && char.properties.length > 0) {
            let spd, critRate, critDmg, atk, def, hp, energyRegen;
            for (const p of char.properties) {
                const rawName = p.name || p.property_name || (typeof p.property_type === 'string' ? p.property_type : '');
                const key = normalizeName(rawName);
                if (!key) continue;
                const val = p.value !== undefined ? p.value : (p.display !== undefined ? p.display : p.val);
                if (key === 'spd' || key === 'speed') spd = parseStatEntry(val, false);
                else if (key === 'critrate') critRate = parseStatEntry(val, true);
                else if (key === 'critdmg' || key === 'critdamage') critDmg = parseStatEntry(val, true);
                else if (key === 'energyregenerationrate' || key === 'energyregenrate' || key === 'err') energyRegen = parseStatEntry(val, true);
                else if ((key === 'atk' || key === 'attack') && !String(rawName).includes('%')) atk = parseStatEntry(val, false);
                else if ((key === 'def' || key === 'defense') && !String(rawName).includes('%')) def = parseStatEntry(val, false);
                else if ((key === 'hp' || key === 'maxhp' || key === 'health') && !String(rawName).includes('%')) hp = parseStatEntry(val, false);
            }
            if ([spd, critRate, critDmg, atk, def, hp, energyRegen].some(v => v !== undefined)) {
                return { spd, critRate, critDmg, atk, def, hp, energyRegen };
            }
        }
        return null;
    }

    function sumRelicStats(char) {
        const out = { spd: 0, critRate: 0, critDmg: 0, atkFlat: 0, atkPct: 0, defFlat: 0, defPct: 0, hpFlat: 0, hpPct: 0, energyRegen: 0 };
        const allRelics = [...(char.relics || []), ...(char.ornaments || [])];
        const addProp = (name, val) => {
            const rawName = String(name || '');
            const key = normalizeName(rawName);
            const n = parseNum(val);
            if (!key || !Number.isFinite(n)) return;
            if (key === 'spd' || key === 'speed') out.spd += n;
            else if (key.includes('critrate')) out.critRate += n;
            else if (key.includes('critdmg') || key.includes('critdamage')) out.critDmg += n;
            else if (key === 'energyregenerationrate' || key === 'energyregenrate') out.energyRegen += n;
            else if (key === 'atk' || key === 'attack') {
                if (rawName.includes('%')) out.atkPct += n;
                else out.atkFlat += n;
            } else if (key === 'def' || key === 'defense') {
                if (rawName.includes('%')) out.defPct += n;
                else out.defFlat += n;
            } else if (key === 'hp' || key === 'maxhp' || key === 'health') {
                if (rawName.includes('%')) out.hpPct += n;
                else out.hpFlat += n;
            }
        };
        allRelics.forEach(r => {
            if (!r) return;
            const main = r.main_property || r.main_affix;
            if (main) addProp(main.name || main.property_name, main.value !== undefined ? main.value : main.display);
            const subs = r.properties || r.sub_affix || [];
            subs.forEach(p => addProp(p.name || p.property_name, p.value !== undefined ? p.value : p.display));
        });
        return out;
    }

    function extractCharacterStats(char, def) {
        const base = def.baseStats || { level: 80, spd: 100, critRate: 5, critDmg: 50, atk: 0, def: 0 };
        const trace = def.traceStats || {};
        const level = Number(char.level) || base.level;
        const eidolon = clamp(Number(char.rank !== undefined ? char.rank : (char.eidolon || 0)) || 0, 0, 6);
        const relic = sumRelicStats(char);
        const fallback = {
            spd: base.spd + (trace.spd || 0) + relic.spd,
            critRate: base.critRate + (trace.critRate || 0) + relic.critRate,
            critDmg: base.critDmg + (trace.critDmg || 0) + relic.critDmg,
            atk: base.atk * (1 + ((trace.atkPct || 0) + relic.atkPct) / 100) + relic.atkFlat,
            def: base.def * (1 + ((trace.defPct || 0) + relic.defPct) / 100) + relic.defFlat,
            hp: (base.hp || 0) * (1 + ((trace.hpPct || 0) + relic.hpPct) / 100) + relic.hpFlat,
            energyRegen: 100 + relic.energyRegen
        };
        const traceAuto = def.traceCritDmgAuto || 0;
        const traceRateAuto = def.traceCritRateAuto || 0;
        let traceNote = '';
        if (traceAuto) traceNote += ` The +${traceAuto}% CRIT DMG trace is added automatically in the formula.`;
        if (traceRateAuto) traceNote += ` The +${traceRateAuto}% CRIT Rate trace is added automatically in the formula.`;

        const total = readTotalStats(char);
        const hasTotal = total && [total.spd, total.critRate, total.critDmg, total.atk, total.def, total.hp, total.energyRegen].some(v => v !== undefined);
        if (hasTotal) {
            const totalCritDmg = total.critDmg !== undefined ? total.critDmg : fallback.critDmg;
            return {
                level,
                eidolon,
                spd: total.spd !== undefined ? total.spd : fallback.spd,
                critRate: total.critRate !== undefined ? Math.max(0, total.critRate - traceRateAuto) : fallback.critRate,
                critDmg: Math.max(0, totalCritDmg - traceAuto),
                atk: total.atk !== undefined ? total.atk : fallback.atk,
                def: total.def !== undefined ? total.def : fallback.def,
                hp: total.hp !== undefined ? total.hp : fallback.hp,
                energyRegen: total.energyRegen !== undefined ? total.energyRegen : fallback.energyRegen,
                sourceNote: 'Pre-filled from your roster total stats.' + traceNote + ' You can edit every value.'
            };
        }

        const hasRelic = relic.spd > 0 || relic.critRate > 0 || relic.critDmg > 0 || relic.atkFlat > 0 || relic.atkPct > 0 || relic.defFlat > 0 || relic.defPct > 0 || relic.hpFlat > 0 || relic.hpPct > 0 || relic.energyRegen > 0;
        return {
            level,
            eidolon,
            spd: fallback.spd,
            critRate: fallback.critRate,
            critDmg: fallback.critDmg,
            atk: fallback.atk,
            def: fallback.def,
            hp: fallback.hp,
            energyRegen: fallback.energyRegen,
            sourceNote: (hasRelic
                ? 'Pre-filled from base stats, traces and equipped relic stats. Light Cone stats are not included, so edit ATK or DEF if needed.'
                : 'Pre-filled from base stats and traces only (no Light Cone or relics). Edit any value if needed.') + traceNote
        };
    }

    function prefillCharacter(key) {
        const def = CHARACTER_DEFS[key];
        const ids = CHAR_STAT_IDS[key];
        const sourceEl = ids && ids.source ? $(ids.source) : null;
        if (!def || !ids) return;
        const char = findCharacterInRoster(key);
        if (!char) {
            if (sourceEl) sourceEl.textContent = `${def.displayName} was not found in your roster. Enter the stats manually or pick this character in a team slot.`;
            return;
        }
        const extracted = extractCharacterStats(char, def);
        setVal(ids.level, extracted.level);
        setVal(ids.eidolon, String(extracted.eidolon));
        setVal(ids.spd, fmtPct(extracted.spd));
        setVal(ids.critRate, fmtPct(extracted.critRate));
        setVal(ids.critDmg, fmtPct(extracted.critDmg));
        if (ids.atk) setVal(ids.atk, String(Math.round(extracted.atk)));
        if (ids.def) setVal(ids.def, String(Math.round(extracted.def)));
        if (ids.hp) setVal(ids.hp, String(Math.round(extracted.hp)));
        if (ids.energyRegen) setVal(ids.energyRegen, fmtPct(extracted.energyRegen));
        if (key === 'yaoguang') {
            const mm = $('ygMerrymaking');
            if (mm) mm.value = extracted.eidolon >= 6 ? '25' : '0';
        }
        if (sourceEl) sourceEl.textContent = extracted.sourceNote;
    }

    // ===== Team slot UI =====
    function buildAbilityOptions(def, current) {
        const abilities = (def && def.abilities) ? def.abilities : {
            basic: { label: 'Basic ATK' },
            skill: { label: 'Skill' },
            ult: { label: 'Ultimate' }
        };
        return Object.keys(abilities).map(k =>
            `<option value="${k}" ${k === current ? 'selected' : ''}>${escapeHtml(abilities[k].label)}</option>`
        ).join('');
    }

    function renderTeamSlots() {
        if (!teamSlotsEl) return;
        teamSlotsEl.innerHTML = team.map((slot, i) => {
            const char = slot.rosterIdx >= 0 && roster[slot.rosterIdx] ? roster[slot.rosterIdx] : null;
            const def = char ? matchCharacterDef(char) : null;
            const portrait = char ? getPortraitUrl(char) : '';
            const name = char ? getCharName(char) : '';
            const warningHtml = char && !def ? '<div class="slot-warn">Not yet in the system</div>' : '';
            const slotAbilities = (def && def.abilities) ? def.abilities : { basic: {}, skill: {}, ult: {} };
            const defaultAbility = Object.keys(slotAbilities)[0] || 'basic';
            const selectedAbility = slotAbilities[slot.ability] ? slot.ability : defaultAbility;
            return `
                <div class="team-slot" data-slot="${i}">
                    <div class="slot-label">Slot ${i + 1}</div>
                    <div class="slot-portrait">
                        ${portrait ? `<img src="${escapeHtml(portrait)}" alt="${escapeHtml(name)}" onerror="this.style.display='none'">` : '<div class="slot-empty">?</div>'}
                    </div>
                    <select class="calc-select slot-char-select" data-slot="${i}">
                        <option value="-1">— Select character —</option>
                        ${roster.map((c, idx) => `<option value="${idx}" ${idx === slot.rosterIdx ? 'selected' : ''}>${escapeHtml(getCharName(c))}</option>`).join('')}
                    </select>
                    ${name ? `<div class="slot-name">${escapeHtml(name)}</div>` : ''}
                    ${warningHtml}
                    <div class="slot-policy">Auto turns · 150 AV first cycle</div>
                    <button type="button" class="slot-main-btn${slot.main ? ' active' : ''}" data-slot="${i}" ${char ? '' : 'disabled'}>${slot.main ? '★ Main Character' : 'Set as Main Character'}</button>
                    <div class="slot-damage" id="slotDamage${i}"></div>
                </div>
            `;
        }).join('');

        teamSlotsEl.querySelectorAll('.slot-char-select').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const i = Number(e.currentTarget.dataset.slot);
                team[i].rosterIdx = Number(e.currentTarget.value);
                saveTeamState();
                renderTeamSlots();
                onConfigChange();
            });
        });

        teamSlotsEl.querySelectorAll('.slot-main-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const i = Number(e.currentTarget.dataset.slot);
                if (team[i].rosterIdx < 0) return;
                team.forEach((s, idx) => { s.main = idx === i; });
                saveTeamState();
                renderTeamSlots();
                onConfigChange();
            });
        });

        renderAllLcSections();
        updateTeamBuffVisibility();
    }

    // Show Elation setup only for selected Elation characters.
    function updateTeamBuffVisibility() {
        const selected = new Set();
        team.forEach(slot => {
            const char = slot.rosterIdx >= 0 && roster[slot.rosterIdx] ? roster[slot.rosterIdx] : null;
            const def = char ? matchCharacterDef(char) : null;
            if (def) selected.add(def.key);
        });
        document.querySelectorAll('.char-setup-card').forEach(section => {
            section.classList.toggle('hidden', !selected.has(section.dataset.setupKey));
        });
    }

    // ===== Inputs =====
    // Battle start values follow the game: no manual buffs or stacks.
    function getTeamSettings() {
        return {
            bangerStacks: 0,
            ahaPunchline: 0,
            currentPunchline: 0,
            avFervor: 0,
            ygUltResPen: false,
            ygSkillVuln: false,
            ygZone: false,
            greatBoon: false,
            skillSp: false,
            sparxieA6: true,
            avCritDmg: false,
            evVuln: false,
            mcUlt: false,
            mcSkillVuln: false,
            ahaFaces: false,
            ahaCritDmg: false,
            ahaEmanator: false,
            hnSkill: false,
            cyZone: false,
            cyOde: false,
            dhBond: false,
            cdTalent: false,
            hertaCritDmg: true,
            sparkleSkill: false,
            sparkleUlt: false,
            sundaySkill: false,
            sundayUlt: false,
            huohuoUlt: false,
            huohuoE6: false
        };
    }

    function getEnemySettings() {
        return {
            level: Math.max(1, readNum('enemyLevel', 80)),
            baseRes: readNum('enemyBaseRes', 0),
            extraDefIgnore: readNum('enemyExtraDefIgnore', 0),
            extraVuln: readNum('enemyExtraVuln', 0),
            extraResPen: readNum('enemyExtraResPen', 0),
            dmgReduction: readNum('enemyDmgReduction', 0)
        };
    }

    function getCharSettings(key) {
        const def = CHARACTER_DEFS[key];
        const p = CHAR_PREFIX[key];
        const base = def.baseStats;
        return {
            level: readNum(`${p}Level`, 80),
            eidolon: clamp(Math.round(readNum(`${p}Eidolon`, 0)), 0, 6),
            spd: readNum(`${p}Spd`, base.spd),
            critRate: readNum(`${p}CritRate`, 5),
            critDmg: readNum(`${p}CritDmg`, 50),
            atk: readNum(`${p}Atk`, base.atk),
            def: readNum(`${p}Def`, base.def),
            hp: readNum(`${p}Hp`, base.hp || 0),
            energyRegen: Math.max(0, readNum(`${p}EnergyRegen`, 100)),
            elation: readNum(`${p}Elation`, 100),
            baseElation: readNum('ygBaseElation', 100),
            relicElation: readNum('ygRelicElation', 0),
            lcElation: readNum('ygLcElation', 0),
            merrymaking: readNum('ygMerrymaking', 0),
            mmr: clamp(readNum('swMmr', 0), 0, 300),
            engagement: clamp(Math.round(readNum('spEngagement', 0)), 0, 20)
        };
    }

    // ===== Elation damage engine =====
    // Punchline / Certified Banger zone: higher stacks give a higher multiplier
    function computePunchlineZone(stacks) {
        const s = Math.max(0, stacks || 0);
        return 1 + (s * PUNCHLINE_SLOPE) / (s + PUNCHLINE_OFFSET);
    }

    function computeZones(critRatePct, critDmgTotal, enemy, vulnerabilityPct, resPenPct, defIgnorePct, level) {
        // CRIT zone (average / expected damage)
        const cr = clamp(critRatePct / 100, 0, 1);
        const critMult = 1 + cr * (critDmgTotal / 100);
        // Vulnerability (additive within its own zone)
        const vulnMult = 1 + vulnerabilityPct / 100;
        // DEF zone
        const atkTerm = 200 + Math.max(1, level) * 10;
        const defIgn = clamp(defIgnorePct / 100, 0, 1);
        const targetTerm = (200 + enemy.level * 10) * (1 - defIgn);
        const defMult = atkTerm / (atkTerm + targetTerm);
        // RES PEN zone and DMG reduction zone
        const resPen = Math.max(0, resPenPct);
        const enemyRes = clamp(((Number(enemy.baseRes) || 0) - resPen) / 100, -1, 1);
        const resMult = enemyRes >= 0 ? 1 - enemyRes : 1 - enemyRes * 0.5;
        const dmgRedMult = 1 - clamp(enemy.dmgReduction / 100, 0, 1);
        return {
            critRate: cr * 100, critDmgTotal, critMult, vulnMult,
            defIgnore: defIgn * 100, defMult, enemyRes: enemyRes * 100, resPen,
            resPenMult: resMult, dmgRedMult
        };
    }

    function computeTeamContext(entries, cfgs, teamCfg, enemy, lcCtx, dyn) {
        dyn = dyn || {};
        const has = (k) => entries.some(e => e.def.key === k);
        const eid = (k) => (has(k) ? cfgs[k].eidolon : 0);
        const elationCount = entries.filter(e => e.def && !e.def.nonElation).length;
        const eruditionCount = entries.filter(e => e.def && e.def.path === 'Erudition').length;
        const mainKey = lcCtx.mainKey;
        const charCtx = {};
        const ahaAscended = has('aeonaha') && teamCfg.ahaFaces;
        const mcUltActive = has('elationmc') && teamCfg.mcUlt;
        const mcUltAllAllies = mcUltActive && ahaAscended;
        const mcUltAllCritDmg = mcUltAllAllies ? (50 + (eid('aeonaha') >= 2 ? 30 : 20)) : 0;
        const mcUltMainCritDmg = mcUltActive && !mcUltAllAllies ? 50 : 0;
        const critDmgTeam = ((has('sparxie') && teamCfg.sparxieA6)
            ? Math.min(teamCfg.currentPunchline * 8, 80)
            : 0)
            + lcCtx.team.critDmg
            + (has('aventurine') && teamCfg.avCritDmg ? 48 : 0)
            + (has('aeonaha') && teamCfg.ahaCritDmg ? 40 : 0)
            + (has('theherta') && teamCfg.hertaCritDmg && eruditionCount >= 2 ? 80 : 0)
            + mcUltAllCritDmg;
        const critRateTeam = lcCtx.team.critRate;
        const merrymakingTeam = ((has('pearl') && eid('pearl') >= 2) ? 15 : 0)
            + ((has('aeonaha') && eid('aeonaha') >= 1) ? 15 : 0);

        // New non-Elation support buffs
        const hnSkillDmg = (has('himekonova') && teamCfg.hnSkill) ? 20 : 0;
        const cyreneCfg = has('cyrene') ? cfgs.cyrene : null;
        const cyTalentDmg = has('cyrene') ? (20 + (cyreneCfg.spd >= 180 ? 20 : 0)) : 0;
        const cyZoneMult = (has('cyrene') && teamCfg.cyZone) ? (24 + (eid('cyrene') >= 2 ? 24 : 0)) : 0;
        const odeTargets = Array.isArray(dyn.odeTargets) ? dyn.odeTargets : null;
        const cyOdeDmg = (has('cyrene') && teamCfg.cyOde) ? 40 : 0;
        const odeMain = odeTargets ? !!mainKey && odeTargets.includes(mainKey) : (!!mainKey && mainKey !== 'cyrene');
        const odeOtherDmgBonus = (cyOdeDmg && odeTargets) ? cyOdeDmg : 0;
        const dhBondActive = has('danhengpt') && teamCfg.dhBond;
        const dhBondFlatAtk = (dhBondActive && mainKey && mainKey !== 'danhengpt') ? 0.15 * cfgs.danhengpt.atk : 0;
        const dhE6 = dhBondActive && mainKey && mainKey !== 'danhengpt' && eid('danhengpt') >= 6;
        const cdActive = has('cerydra') && teamCfg.cdTalent;
        const cdMainActive = cdActive && mainKey && mainKey !== 'cerydra';
        const cdFlatAtk = cdMainActive ? 0.24 * cfgs.cerydra.atk : 0;
        const anaxaPresent = has('anaxa');
        const anaxaA4Team = (anaxaPresent && (eruditionCount >= 2 || eid('anaxa') >= 6)) ? 50 : 0;
        const anaxaA4SelfCrit = (anaxaPresent && (eruditionCount < 2 || eid('anaxa') >= 6)) ? 140 : 0;
        const sparklePresent = has('sparkle');
        const sparkleSkillActive = sparklePresent && teamCfg.sparkleSkill;
        const sparkleUltActive = sparklePresent && teamCfg.sparkleUlt;
        const sundayPresent = has('sunday');
        const sundaySkillActive = sundayPresent && teamCfg.sundaySkill;
        const sundayUltActive = sundayPresent && teamCfg.sundayUlt;
        const sundayTechActive = sundayPresent && teamCfg.sundayTechDmg;
        const huohuoPresent = has('huohuo');
        const huohuoUltActive = huohuoPresent && teamCfg.huohuoUlt;
        const huohuoE6Active = huohuoPresent && teamCfg.huohuoE6 && eid('huohuo') >= 6;

        let teamDmgBonus = hnSkillDmg + cyTalentDmg + anaxaA4Team + (huohuoE6Active ? 50 : 0);
        let mainDmgBonus = odeMain ? cyOdeDmg : 0;
        let mainCritDmg = 0;
        let mainCritRate = 0;
        let mainResPen = 0;
        let mainDefIgnore = 0;
        let mainDefIgnoreSkill = 0;
        let mainSkillCritDmg = 0;
        let mainAtkFlat = dhBondFlatAtk + cdFlatAtk;
        const teamAtkPct = (sparklePresent ? 45 : 0) + ((sparkleUltActive && sparklePresent && eid('sparkle') >= 1) ? 40 : 0);
        if (cdMainActive) {
            mainResPen += 10 + (eid('cerydra') >= 6 ? 20 : 0);
            mainDefIgnore += eid('cerydra') >= 1 ? 16 : 0;
            mainDefIgnoreSkill += eid('cerydra') >= 1 ? 20 : 0;
            mainSkillCritDmg += 72;
            if (eid('cerydra') >= 2) mainDmgBonus += 40;
        }
        if (dhBondActive && mainKey && mainKey !== 'danhengpt') {
            if (eid('danhengpt') >= 1) mainResPen += 18;
            if (dhE6) mainDefIgnore += 12;
        }
        if (sparkleSkillActive && mainKey) {
            const sparkleCritBase = cfgs.sparkle.critDmg + 24 + critDmgTeam + ((lcCtx.perChar && lcCtx.perChar.sparkle && lcCtx.perChar.sparkle.critDmg) || 0);
            mainCritDmg += 0.24 * sparkleCritBase + 45 + (eid('sparkle') >= 6 ? 0.30 * sparkleCritBase : 0);
            mainResPen += 10;
        }
        if (sundayTechActive && mainKey) {
            mainDmgBonus += 50;
        }
        if (sundaySkillActive && mainKey) {
            mainDmgBonus += 30;
            mainCritRate += eid('sunday') >= 6 ? 60 : 20;
            if (eid('sunday') >= 1) mainDefIgnore += 16;
        }
        if (sundayUltActive && mainKey) {
            const sundayCritBase = cfgs.sunday.critDmg + 37.3 + critDmgTeam + ((lcCtx.perChar && lcCtx.perChar.sunday && lcCtx.perChar.sunday.critDmg) || 0);
            mainCritDmg += 0.30 * sundayCritBase + 12;
            if (eid('sunday') >= 2) mainDmgBonus += 30;
        }

        // Step 1: own Elation for each character (before team buffs)
        entries.forEach(e => {
            const key = e.def.key;
            const cfg = cfgs[key];
            const parts = [];
            if (key === 'yaoguang') {
                const spdBonus = cfg.spd >= SPD_THRESHOLD
                    ? 0.30 + Math.min(Math.max(cfg.spd - SPD_THRESHOLD, 0), SPD_EXCESS_CAP) * 0.01
                    : 0;
                const value = cfg.baseElation * (1 + spdBonus) * (1 + cfg.relicElation / 100) * (1 + cfg.lcElation / 100);
                parts.push({ label: 'Base Elation', value: `${fmtPct(cfg.baseElation)}%` });
                parts.push({ label: `SPD bonus (SPD ${fmtPct(cfg.spd)})`, value: `+${fmtPct(spdBonus * 100)}%` });
                parts.push({ label: 'Relic Elation', value: `+${fmtPct(cfg.relicElation)}%` });
                parts.push({ label: 'Light Cone Elation', value: `+${fmtPct(cfg.lcElation)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts, spdBonus };
            } else if (key === 'silverwolf') {
                const spdTrace = cfg.spd >= 160 ? 50 + Math.min(Math.max(cfg.spd - 160, 0), 100) * 2 : 0;
                const value = cfg.elation + 10 + spdTrace;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: 'Minor traces', value: '+10%' });
                parts.push({ label: 'SPD trace A2 (SPD 160+)', value: `+${fmtPct(spdTrace)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
            } else if (key === 'sparxie') {
                const atkTrace = Math.min(Math.floor(Math.max(cfg.atk - 2000, 0) / 100) * 5, 80);
                const e4 = cfg.eidolon >= 4 ? 36 : 0;
                const value = cfg.elation + 28 + atkTrace + e4;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: 'Minor traces', value: '+28%' });
                parts.push({ label: `ATK trace A2 (ATK ${fmtInt(cfg.atk)})`, value: `+${fmtPct(atkTrace)}%` });
                if (e4) parts.push({ label: 'E4 Elation buff', value: '+36%' });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
            } else if (key === 'pearl') {
                const defTrace = cfg.def >= 2400 ? 32 + Math.min(Math.floor((cfg.def - 2400) / 100), 36) * 3 : 0;
                const value = cfg.elation + 10 + defTrace;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: 'Minor traces', value: '+10%' });
                parts.push({ label: `DEF trace A2 (DEF ${fmtInt(cfg.def)})`, value: `+${fmtPct(defTrace)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
            } else if (key === 'aventurine') {
                const spdTrace = cfg.spd >= 140 ? 30 + Math.min(Math.max(cfg.spd - 140, 0), 200) : 0;
                const a4Self = elationCount >= 2 ? 80 : 0;
                const value = cfg.elation + 10 + spdTrace + a4Self;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: 'Minor traces', value: '+10%' });
                parts.push({ label: `SPD trace A2 (SPD ${fmtPct(cfg.spd)})`, value: `+${fmtPct(spdTrace)}%` });
                if (a4Self) parts.push({ label: 'A4 Revel in Raging Tides', value: `+${a4Self}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
            } else if (key === 'evanescia') {
                const lcSelf = (lcCtx.perChar && lcCtx.perChar[key]) || {};
                const e2Crit = cfg.eidolon >= 2 ? 36 : 0;
                const mainCrit = (lcCtx.mainKey === key) ? (lcCtx.main.critDmg || 0) : 0;
                const mcUltMainCrit = (lcCtx.mainKey === key) ? mcUltMainCritDmg : 0;
                const selfCritDmg = cfg.critDmg + e2Crit + (lcSelf.critDmg || 0) + critDmgTeam + mainCrit + mcUltMainCrit;
                const talentElation = 0.20 * selfCritDmg;
                const value = cfg.elation + 18 + talentElation;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: 'Minor traces', value: '+18%' });
                parts.push({ label: `Talent (20% of CRIT DMG ${fmtPct(selfCritDmg)}%)`, value: `+${fmtPct(talentElation)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts, talentElation };
            } else if (key === 'elationmc') {
                const atkTrace = Math.min(Math.floor(Math.max(cfg.atk - 1000, 0) / 200) * 10, 60);
                const value = cfg.elation + atkTrace;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: `ATK trace A2 (ATK ${fmtInt(cfg.atk)})`, value: `+${fmtPct(atkTrace)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
            } else if (key === 'aeonaha') {
                const spdTrace = cfg.spd >= 150 ? 150 : (cfg.spd >= 125 ? 120 : 0);
                const value = cfg.elation + spdTrace;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: `SPD trace A6 (SPD ${fmtPct(cfg.spd)})`, value: `+${fmtPct(spdTrace)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
            } else {
                charCtx[key] = { def: e.def, cfg, elation: 0, elationParts: [] };
            }
        });

        if (has('aventurine') && elationCount >= 2) {
            Object.keys(charCtx).forEach(key => {
                charCtx[key].elation += 20;
                charCtx[key].elationParts.push({ label: 'Aventurine A4 (all allies)', value: '+20%' });
            });
        }

        // Trailblazer Technique: We Are So Back! (+20% Elation to all allies, 3 turns each)
        const techElationByKey = dyn.techElationByKey || {};
        Object.keys(charCtx).forEach(key => {
            const bonus = Number(techElationByKey[key]) || 0;
            if (bonus) {
                charCtx[key].elation += bonus;
                charCtx[key].elationParts.push({ label: 'Elation Trailblazer Technique (We Are So Back!)', value: `+${fmtPct(bonus)}%` });
            }
        });

        // Step 1b: own Light Cone conditional Elation buffs
        Object.keys(charCtx).forEach(key => {
            const lcPer = lcCtx && lcCtx.perChar ? lcCtx.perChar[key] : null;
            if (lcPer && lcPer.elation) {
                charCtx[key].elation += lcPer.elation;
                charCtx[key].elationParts.push({ label: `Light Cone: ${lcPer.lcName}`, value: `+${fmtPct(lcPer.elation)}%` });
            }
        });

        // Step 2: Pearl E1 team Elation
        let pearlE1 = 0;
        if (has('pearl') && eid('pearl') >= 1) {
            pearlE1 = elationCount >= 4 ? 60 : elationCount === 3 ? 20 : elationCount === 2 ? 10 : 0;
        }
        if (pearlE1 > 0) {
            Object.keys(charCtx).forEach(key => {
                charCtx[key].elation += pearlE1;
                charCtx[key].elationParts.push({ label: 'Pearl E1 (all allies)', value: `+${pearlE1}%` });
            });
        }

        // Step 3: Yao Guang Skill Zone to teammates (not herself)
        let ygZoneBuff = 0;
        if (has('yaoguang') && teamCfg.ygZone) {
            ygZoneBuff = SKILL_ZONE_RATIO * charCtx.yaoguang.elation;
            Object.keys(charCtx).forEach(key => {
                if (key === 'yaoguang') return;
                charCtx[key].elation += ygZoneBuff;
                charCtx[key].elationParts.push({ label: 'Yao Guang Skill Zone', value: `+${fmtPct(ygZoneBuff)}%` });
            });
        }

        // Step 3b: Light Cone team and Main Character Elation buffs
        Object.keys(charCtx).forEach(key => {
            if (lcCtx.team.elation) {
                charCtx[key].elation += lcCtx.team.elation;
                charCtx[key].elationParts.push({ label: 'Light Cone team buff', value: `+${fmtPct(lcCtx.team.elation)}%` });
            }
            if (lcCtx.main.elation && key === lcCtx.mainKey) {
                charCtx[key].elation += lcCtx.main.elation;
                charCtx[key].elationParts.push({ label: 'Light Cone (Main Character)', value: `+${fmtPct(lcCtx.main.elation)}%` });
            }
            if (key === lcCtx.mainKey) {
                if (has('elationmc') && eid('elationmc') >= 2 && teamCfg.mcUlt) {
                    charCtx[key].elation += 12;
                    charCtx[key].elationParts.push({ label: 'Elation Trailblazer E2 Ultimate', value: '+12%' });
                }
                if (has('aeonaha') && teamCfg.ahaEmanator && key !== 'aeonaha') {
                    charCtx[key].elation += 20;
                    charCtx[key].elationParts.push({ label: 'Aeon Aha — Emanator of Elation', value: '+20%' });
                }
            }
        });

        // Step 4: team-wide damage buffs
        const vulnerability = enemy.extraVuln
            + (has('yaoguang') && teamCfg.ygSkillVuln ? ELATION_SKILL_VULN : 0)
            + (has('silverwolf') && eid('silverwolf') >= 1 ? 20 : 0)
            + (has('evanescia') && teamCfg.evVuln ? 12 : 0)
            + (has('elationmc') && eid('elationmc') >= 4 && teamCfg.mcSkillVuln ? 10 : 0)
            + (sparkleUltActive ? 30 : 0)
            + (dhE6 ? 20 : 0)
            + lcCtx.enemy.vuln;
        const sparxieE1 = (has('sparxie') && eid('sparxie') >= 1)
            ? Math.min(teamCfg.currentPunchline * 1.5, 15)
            : 0;
        const resPenBase = enemy.extraResPen
            + (has('yaoguang') && teamCfg.ygUltResPen ? ULT_RES_PEN : 0)
            + (has('silverwolf') && eid('silverwolf') >= 6 ? 20 : 0)
            + (has('pearl') && eid('pearl') >= 6 ? 20 : 0)
            + sparxieE1
            + (has('himekonova') && eid('himekonova') >= 4 ? 20 : 0)
            + (anaxaPresent && eid('anaxa') >= 2 ? 20 : 0);
        const avE4DefIgnore = (has('aventurine') && eid('aventurine') >= 4) ? 18 : 0;
        const anaxaE1Def = (anaxaPresent && eid('anaxa') >= 1) ? 16 : 0;
        const sparkleE2Def = (sparkleUltActive && eid('sparkle') >= 2) ? 30 : 0;
        const defIgnoreElation = enemy.extraDefIgnore + (has('yaoguang') && eid('yaoguang') >= 1 ? 20 : 0) + lcCtx.team.defIgnore + avE4DefIgnore + anaxaE1Def + sparkleE2Def;
        const defIgnoreNormal = enemy.extraDefIgnore + lcCtx.team.defIgnore + avE4DefIgnore + anaxaE1Def + sparkleE2Def;
        const elationVulnerability = lcCtx.enemy.elationVuln;

        return {
            charCtx,
            vulnerability,
            resPenBase,
            defIgnoreElation,
            defIgnoreNormal,
            merrymakingTeam,
            critDmgTeam,
            critRateTeam,
            elationVulnerability,
            lcCtx,
            ygZoneBuff,
            bangerStacks: teamCfg.bangerStacks,
            ahaPunchline: teamCfg.ahaPunchline,
            currentPunchline: teamCfg.currentPunchline,
            hasYg: has('yaoguang'),
            ygElation: has('yaoguang') ? charCtx.yaoguang.elation : 0,
            greatBoon: has('yaoguang') && teamCfg.greatBoon,
            skillSp: teamCfg.skillSp,
            elationCount,
            avFervor: teamCfg.avFervor,
            mcUlt: mcUltActive,
            mcUltAllAllies,
            mcUltMainCritDmg,
            mcUltAllCritDmg,
            ahaFaces: has('aeonaha') && teamCfg.ahaFaces,
            ahaAscended,
            ahaEidolon: has('aeonaha') ? eid('aeonaha') : 0,
            mainKey,
            eruditionCount,
            teamDmgBonus,
            mainDmgBonus,
            mainCritDmg,
            mainCritRate,
            mainResPen,
            mainDefIgnore,
            mainDefIgnoreSkill,
            mainSkillCritDmg,
            mainAtkFlat,
            teamAtkPct,
            coupDeMain: cdMainActive,
            cdActive,
            cyZoneMult,
            odeOtherDmgBonus,
            odeTargets,
            inAhaInstant: !!dyn.inAhaInstant,
            anaxaTalent: anaxaPresent,
            anaxaA4SelfCrit,
            huohuoUltActive,
            huohuoE6Active,
            hertaTechAtk: has('theherta') && teamCfg.hertaTechAtk,
            hertaUltAtk: has('theherta') && teamCfg.hertaUltAtk
        };
    }

    function getTriggeredElationSkill(key, cfg, ability, ctx) {
        const fixedPunchline = 20;
        const zoneFor = (p) => computePunchlineZone(p);
        switch (key) {
            case 'yaoguang':
                return { multiplier: 1.00, zoneMult: zoneFor(fixedPunchline) };
            case 'silverwolf': {
                const p = cfg.eidolon >= 4 ? fixedPunchline * 5 : fixedPunchline;
                return { multiplier: 5.40, zoneMult: zoneFor(p) };
            }
            case 'sparxie': {
                let m = 5.50;
                if (cfg.eidolon >= 6) m += 0.25 * Math.min(fixedPunchline, 40);
                return { multiplier: m, zoneMult: zoneFor(fixedPunchline) };
            }
            case 'pearl':
                return { multiplier: 0, zoneMult: 1, noDamage: true };
            case 'aventurine': {
                if (ability === 'elationAllIn') {
                    const fervorCap = cfg.eidolon >= 2 ? 50 : 30;
                    const fervor = clamp(ctx.avFervor || 0, 0, fervorCap);
                    return { multiplier: 0.60 + 1.80 + 0.21 * fervor, zoneMult: zoneFor(fixedPunchline) };
                }
                return { multiplier: 2.40, zoneMult: zoneFor(fixedPunchline) };
            }
            case 'evanescia':
                return { multiplier: 1.10, zoneMult: zoneFor(fixedPunchline) };
            case 'elationmc':
                return { multiplier: 2.20, zoneMult: zoneFor(fixedPunchline) };
            case 'aeonaha':
                return { multiplier: 0.60, zoneMult: zoneFor(fixedPunchline) };
            default:
                return null;
        }
    }

    function calculateCharacter(entry, cfg, ctx, enemy) {
        const key = entry.def.key;
        const def = entry.def;
        const ability = entry.ability;
        const abilityLabel = (def.abilities && def.abilities[ability] && def.abilities[ability].label) || ability;
        const level = cfg.level || 80;
        const elation = ctx.charCtx[key].elation;
        const notes = [];
        const instances = [];
        let noDamage = false;
        let isAttack = true;

        // Light Cone conditional effects for this character and the Main Character
        const lcPer = (ctx.lcCtx && ctx.lcCtx.perChar && ctx.lcCtx.perChar[key]) || {};
        const lcMain = (ctx.lcCtx && ctx.lcCtx.mainKey === key) ? ctx.lcCtx.main : {};
        const mainTarget = ctx.lcCtx && ctx.lcCtx.mainKey === key;
        let dmgBonus = (lcPer.dmgBonus || 0) + ((ctx.lcCtx && ctx.lcCtx.team.dmgBonus) || 0) + (lcMain.dmgBonus || 0)
            + (ctx.teamDmgBonus || 0) + (mainTarget ? (ctx.mainDmgBonus || 0) : 0)
            + (!mainTarget && ctx.odeOtherDmgBonus && ctx.odeTargets && ctx.odeTargets.includes(key) ? ctx.odeOtherDmgBonus : 0);
        const transformed = key === 'phainon' && ['enhancedBasic', 'enhancedSkill1', 'enhancedSkill2', 'ult'].includes(ability);
        if (key === 'phainon') dmgBonus += 45;
        if (key === 'cerydra' && cfg.eidolon >= 2) dmgBonus += 160;
        if (key === 'theherta' && ability === 'enhancedSkill') dmgBonus += 50;
        if (key === 'anaxa') {
            // Talent is always considered active: target is in Qualitative Disclosure (+30% DMG)
            if (ability === 'skill') dmgBonus += 100 + 30;
            else if (ability === 'basic') dmgBonus += 30;
        }
        const dmgBonusMult = 1 + dmgBonus / 100;

        // ATK after team and self ATK% buffs (ATK% applies to base ATK) and flat ATK buffs
        let atkPct = ctx.teamAtkPct || 0;
        if (ctx.huohuoUltActive && key !== 'huohuo') atkPct += 40 + ((def.maxEnergy || 0) >= 160 ? 24 : 0);
        if (key === 'phainon') atkPct += 100 + (transformed ? 80 : 0);
        if (key === 'anaxa' && cfg.eidolon >= 4) atkPct += 60;
        if (key === 'theherta') atkPct += (ctx.hertaUltAtk ? 80 : 0) + (ctx.hertaTechAtk ? 60 : 0);
        const flatAtk = mainTarget ? (ctx.mainAtkFlat || 0) : 0;
        const effectiveAtk = cfg.atk + (def.baseStats.atk || 0) * (atkPct / 100) + flatAtk;

        // CRIT stats: build stats + permanent traces + team buffs + Light Cone + Silver Wolf Hidden MMR
        let critRateUsed = cfg.critRate
            + (def.traceCritRateAuto || 0)
            + (lcPer.critRate || 0)
            + (ctx.critRateTeam || 0)
            + (lcMain.critRate || 0)
            + (key === 'aeonaha' && ctx.ahaFaces ? (cfg.eidolon >= 2 ? 20 : 12) : 0)
            + (mainTarget ? (ctx.mainCritRate || 0) : 0)
            + (key === 'cerydra' ? 100 : 0)
            + (key === 'cyrene' ? 50 : 0);
        const cerydraA2CritDmg = key === 'cerydra' ? Math.min(Math.floor(Math.max(cfg.atk - 2000, 0) / 100) * 18, 360) : 0;
        let critDmgTotal = cfg.critDmg
            + (def.traceCritDmgAuto || 0)
            + ctx.critDmgTeam
            + (lcPer.critDmg || 0)
            + (lcMain.critDmg || 0)
            + (key === 'sparxie' && cfg.eidolon >= 2 ? 40 : 0)
            + (key === 'evanescia' && cfg.eidolon >= 2 ? 36 : 0)
            + (mainTarget ? (ctx.mcUltMainCritDmg || 0) + (ctx.mainCritDmg || 0) : 0)
            + ((mainTarget && ability === 'skill') ? (ctx.mainSkillCritDmg || 0) : 0)
            + (key === 'elationmc' && cfg.eidolon >= 6 ? 100 : 0)
            + (key === 'himekonova' ? 80 : 0)
            + cerydraA2CritDmg
            + (key === 'phainon' ? (30 + (cfg.eidolon >= 1 ? 50 : 0)) : 0)
            + (key === 'anaxa' ? (ctx.anaxaA4SelfCrit || 0) : 0);
        if (key === 'silverwolf') {
            const mmr = cfg.mmr || 0;
            const rateNeeded = Math.max(0, 100 - critRateUsed);
            const rateFromMmr = Math.min(mmr * 0.40, rateNeeded);
            critRateUsed += rateFromMmr;
            const ptsForRate = rateFromMmr > 0 ? rateFromMmr / 0.40 : 0;
            const remainingPts = Math.max(0, mmr - ptsForRate);
            critDmgTotal += remainingPts * 0.80;
        }

        const resPen = ctx.resPenBase
            + (key === 'sparxie' && cfg.eidolon >= 6 ? 20 : 0)
            + (key === 'aventurine' && cfg.eidolon >= 1 ? 24 : 0)
            + (key === 'evanescia' && cfg.eidolon >= 1 ? 20 : 0)
            + (mainTarget ? (ctx.mainResPen || 0) : 0)
            + (key === 'himekonova' ? (cfg.eidolon >= 4 ? 30 : 20) + (cfg.eidolon >= 6 ? 20 : 0) : 0)
            + (key === 'cyrene' && cfg.spd >= 180 ? 2 * Math.min(cfg.spd - 180, 60) : 0)
            + (key === 'cerydra' && ctx.cdActive && cfg.eidolon >= 6 ? 20 : 0)
            + (key === 'theherta' && cfg.eidolon >= 6 ? 20 : 0)
            + (key === 'phainon' && transformed && cfg.eidolon >= 2 ? 20 : 0);
        let merrymaking = ctx.merrymakingTeam + (key === 'yaoguang' ? cfg.merrymaking : 0);
        if (key === 'aventurine' && cfg.eidolon >= 6) merrymaking += 25;
        if (key === 'evanescia' && cfg.eidolon >= 6) merrymaking += 15 + Math.floor(Math.min(ctx.bangerStacks, 1000) / 100) * 2;

        const mainDefIgnore = (mainTarget ? (ctx.mainDefIgnore || 0) : 0)
            + ((mainTarget && ability === 'skill') ? (ctx.mainDefIgnoreSkill || 0) : 0);
        const selfDefIgnoreElation = (lcPer.defIgnoreElation || 0) + (lcMain.defIgnoreElation || 0)
            + (key === 'evanescia' && cfg.eidolon >= 4 ? 15 : 0)
            + (key === 'aeonaha' && ctx.ahaFaces ? (cfg.eidolon >= 2 ? 60 : 30) : 0)
            + mainDefIgnore;
        const selfDefIgnoreNormal = (lcPer.defIgnoreNormal || 0)
            + (key === 'evanescia' && cfg.eidolon >= 4 ? 15 : 0)
            + (key === 'aeonaha' && ctx.ahaFaces ? (cfg.eidolon >= 2 ? 60 : 30) : 0)
            + mainDefIgnore
            + (key === 'anaxa' ? 28 : 0);
        const elationZones = computeZones(critRateUsed, critDmgTotal, enemy,
            ctx.vulnerability + (ctx.elationVulnerability || 0), resPen,
            ctx.defIgnoreElation + selfDefIgnoreElation, level);
        const normalZones = computeZones(critRateUsed, critDmgTotal, enemy,
            ctx.vulnerability, resPen, ctx.defIgnoreNormal + selfDefIgnoreNormal, level);

        const cbMult = computePunchlineZone(ctx.bangerStacks);
        let pocketLabel = 'Certified Banger';
        let pocketStacks = ctx.bangerStacks;
        let pocketMult = cbMult;

        let outgoingMult = 1;
        if (key === 'anaxa' && cfg.eidolon >= 6) outgoingMult *= 1.3;
        if (key === 'himekonova' && cfg.eidolon >= 2 && (ability === 'ult' || ability === 'assist')) outgoingMult *= 1.3;
        const addElation = (label, multiplier, opts = {}) => {
            const el = opts.elation !== undefined ? opts.elation : elation;
            const zoneMult = opts.zoneMult !== undefined ? opts.zoneMult : pocketMult;
            const mm = opts.merrymaking !== undefined ? opts.merrymaking : merrymaking;
            const base = multiplier * ELATION_BASE * (1 + el / 100);
            const dmg = base * (1 + mm / 100) * zoneMult * dmgBonusMult * outgoingMult
                * elationZones.vulnMult * elationZones.critMult * elationZones.defMult
                * elationZones.resPenMult * elationZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'elation', dmg, elationUsed: el });
        };
        const addAtk = (label, multiplier) => {
            const base = multiplier * effectiveAtk;
            const dmg = base * dmgBonusMult * outgoingMult * normalZones.vulnMult * normalZones.critMult * normalZones.defMult
                * normalZones.resPenMult * normalZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'atk', dmg });
        };
        const addDef = (label, multiplier) => {
            const base = multiplier * cfg.def;
            const dmg = base * dmgBonusMult * outgoingMult * normalZones.vulnMult * normalZones.critMult * normalZones.defMult
                * normalZones.resPenMult * normalZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'def', dmg });
        };
        const addHp = (label, multiplier, hpOverride) => {
            const hp = hpOverride !== undefined ? hpOverride : (cfg.hp || 0);
            const base = multiplier * hp;
            const dmg = base * dmgBonusMult * outgoingMult * normalZones.vulnMult * normalZones.critMult * normalZones.defMult
                * normalZones.resPenMult * normalZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'hp', dmg });
        };

        if (key === 'yaoguang') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Main target', 0.90);
                addAtk('Basic ATK — Adjacent target 1', 0.30);
                addAtk('Basic ATK — Adjacent target 2', 0.30);
                notes.push('Basic ATK uses ATK, not Elation DMG. Great Boon, Merrymaking, the Certified Banger zone and the E1 DEF ignore do not apply to Basic ATK itself.');
            } else if (ability === 'skill') {
                addElation('Elation Skill — AoE', 0.50);
                addElation('Elation Skill — 5 random hits (10% each)', 0.50);
                notes.push(`Elation Skill uses ${fmtPct(ctx.bangerStacks)} Certified Banger stacks.`);
            } else {
                noDamage = true;
                isAttack = false;
                notes.push(`Ultimate deals no damage. It grants 5 Punchline, gives all allies +20% All-Type RES PEN for 3 turns, and triggers Aha Instant (fixed ${cfg.eidolon >= 1 ? 40 : 20} Punchline counted${cfg.eidolon >= 1 ? ' at E1' : ''}).`);
            }
        } else if (key === 'silverwolf') {
            if (ability === 'techTopLoot') {
                addElation('Technique — Top Loot Box (90%, 99 Certified Banger)', 0.90, { zoneMult: computePunchlineZone(99) });
                notes.push('Technique This? Absolute Meta!: Funky Munch Bean triggers 1 Top Loot Box at wave start with a fixed 99 Certified Banger.');
            } else if (ability === 'basic') {
                addAtk('Basic ATK — One Punch!', 1.00);
                addElation('Talent — Certified Banger Elation DMG', 0.40);
                notes.push('Basic ATK deals ATK DMG to 1 target. While holding Certified Banger, it also deals 40% Imaginary Elation DMG.');
            } else if (ability === 'skill') {
                addAtk('Skill — Trigger Happy', 1.60);
                addElation('Talent — Certified Banger Elation DMG', 0.40);
                notes.push('Skill deals AoE ATK DMG, gains 5 Punchline, and while holding Certified Banger also deals 40% Imaginary Elation DMG.');
            } else if (ability === 'enhancedBasic') {
                if (cfg.eidolon >= 6) merrymaking += 50;
                const mmrFactor = 1 + 0.15 * Math.min(Math.floor((cfg.mmr || 0) / 60), 2);
                addElation(`Enhanced Basic — 100 bounces (240% × ${mmrFactor.toFixed(2)})`, 2.40 * mmrFactor);
                addElation(`Enhanced Basic — Final Hit (100% × ${mmrFactor.toFixed(2)})`, 1.00 * mmrFactor);
                for (let i = 1; i <= 3; i++) {
                    addElation(`Top Loot Box ${i} — 90% Elation DMG`, 0.90);
                }
                notes.push('Enhanced Basic ATK needs the Godmode Player state (after Ultimate). While holding Certified Banger, its ability DMG becomes Elation DMG at the same multiplier. +15% per 60 Hidden MMR (max 2 stacks) is applied to the bounce and Final Hit.');
                notes.push('Top Loot Box triggers 3 times during Enhanced Basic (90% Elation DMG each). Random Big Flipping Sword True DMG is not counted.');
                if (cfg.eidolon >= 6) notes.push('E6: Elation DMG during Enhanced Basic is merrymade by +50% (included in the Merrymaking value).');
            } else if (ability === 'elation') {
                let pStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                if (ctx.inAhaInstant) {
                    if (cfg.eidolon >= 4) {
                        pocketLabel = 'Punchline (E4 ×5)';
                        pStacks = ctx.ahaPunchline * 5;
                    } else {
                        pocketLabel = 'Punchline';
                    }
                } else {
                    pocketLabel = 'Certified Banger';
                }
                pocketStacks = pStacks;
                pocketMult = computePunchlineZone(pStacks);
                addElation('Elation Skill — Honkai-DMG Demo (6 × 90%)', 5.40);
                notes.push('Honkai-DMG Demo is the enhanced Elation Skill used in Godmode Player. It uses Punchline from the Aha Instant.' + (cfg.eidolon >= 4 ? ' E4: Punchline is counted ×5.' : ''));
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate deals no direct damage. It enters Godmode Player, grants Enhanced Basic ATK and Enhanced Elation Skill, and deploys a Zone: when an ally inside the Zone consumes SP, Top Loot Box can trigger for 90% Elation DMG (chance 100% → 20% → 4% → 0.8%).');
            }
        } else if (key === 'sparxie') {
            if (ability === 'techStrike') {
                addAtk('Technique — Content Monetization (50% ATK)', 0.50);
                notes.push('Technique Content Monetization: entering combat deals 50% ATK Fire DMG to all enemies and recovers 2 SP.');
            } else if (ability === 'basic') {
                addAtk('Basic ATK — Cat Got Your Flametongue?', 1.00);
                notes.push('Basic ATK deals 100% ATK Fire DMG to 1 target.');
            } else if (ability === 'enhancedBasic') {
                const eng = cfg.engagement || 0;
                addAtk('Enhanced Basic — Main target', 1.00 + 0.20 * eng);
                addAtk('Enhanced Basic — Adjacent target 1', 0.50 + 0.10 * eng);
                addAtk('Enhanced Basic — Adjacent target 2', 0.50 + 0.10 * eng);
                addElation('Talent — Main target Elation DMG', 0.40);
                addElation('Talent — Adjacent target 1 Elation DMG', 0.20);
                addElation('Talent — Adjacent target 2 Elation DMG', 0.20);
                if (eng > 0) addElation(`Talent — Extra Elation instances ×${eng} (20% each)`, 0.20 * eng);
                notes.push(`Enhanced Basic ATK requires Skill first. Normal ATK multipliers include +20% main / +10% adjacent per Engagement Farming stack (${eng} stacks). Talent deals 40% main + 20% adjacent + 20% per Engagement Farming stack Fire Elation DMG while holding Certified Banger.`);
            } else if (ability === 'elation') {
                pocketLabel = ctx.inAhaInstant ? 'Punchline' : 'Certified Banger';
                pocketStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                pocketMult = computePunchlineZone(pocketStacks);
                addElation('Elation Skill — AoE', 0.50);
                addElation('Elation Skill — 20 random hits (25% each)', 5.00);
                if (cfg.eidolon >= 6) {
                    const extra = Math.min(Math.floor(ctx.ahaPunchline), 40);
                    if (extra > 0) addElation(`E6 — Extra Elation instances ×${extra} (25% each)`, 0.25 * extra);
                    notes.push('E6 adds 1 extra 25% Elation DMG instance per Punchline taken into account (max 40).');
                }
                notes.push('Elation Skill uses Punchline from the Aha Instant and grants 2 Thrill.');
            } else {
                const ultMult = 0.6 * (elation / 100) + 0.50;
                addAtk(`Ultimate — ATK portion (0.6 × Elation + 50% = ${fmtPct(ultMult * 100)}%)`, ultMult);
                addElation('Ultimate — Talent Elation DMG', 0.48);
                notes.push(`Ultimate normal DMG scales with ATK and Elation: multiplier = 0.6 × Elation + 50% (Elation ${fmtPct(elation)}%). Talent adds 48% Fire Elation DMG to all enemies while holding Certified Banger. Gains 8 Punchline with 3+ Elation characters (A4).`);
            }
        } else if (key === 'pearl') {
            if (ability === 'basic') {
                addDef('Basic ATK — Brushstroke: Trace the Severed Stream', 0.90);
                notes.push('Basic ATK deals Ice DMG equal to 90% of Pearl\'s DEF to 1 target.');
            } else if (ability === 'enhancedBasic') {
                addDef('Enhanced Basic — AoE (DEF scaling)', 1.00);
                const rider = cfg.eidolon >= 3 ? 0.1625 : 0.15;
                addElation('Enhanced Basic — Certified Banger Elation DMG', rider);
                if (cfg.eidolon >= 6) {
                    const otherElations = Object.keys(ctx.charCtx)
                        .filter(k => k !== 'pearl')
                        .map(k => ctx.charCtx[k].elation);
                    const archElation = otherElations.length ? Math.max(...otherElations) : elation;
                    addElation('E6 — 240% Elation DMG (Aesthetic Archetype stats)', 2.40, { elation: archElation });
                    notes.push('E6 adds 240% Ice Elation DMG after Pearl\'s Enhanced Basic, calculated from the Aesthetic Archetype\'s stats. Assumes the ally with the highest Elation is the Archetype.');
                }
                notes.push(`Enhanced Basic ATK is available during Deep Learning (Ultimate or Technique). It deals 100% DEF Ice DMG, heals allies, and while holding Certified Banger also deals ${fmtPct(rider * 100)}% Ice Elation DMG.`);
                notes.push('The Ultimate\'s 60% Elation DMG rider on the Aesthetic Archetype\'s attacks is not added to this card.');
            } else if (ability === 'elation') {
                noDamage = true;
                isAttack = false;
                const grantPct = cfg.eidolon >= 4 ? 80 : 40;
                notes.push(`Elation Skill deals no direct damage. After all allies use their next attack, they deal extra Elation DMG of their own Type equal to ${grantPct}% with 4+ Elation characters${cfg.eidolon >= 4 ? ' (E4 doubles it)' : ''}. This extra hit is not added to the other cards.`);
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate deals no damage. It gains 20 Certified Banger and applies Deep Learning to the Aesthetic Archetype (another ally): action advance 10/15/30%, and with 4+ Elation characters an extra turn with 30 Certified Banger and 60 Punchline. The Archetype\'s enhanced attacks deal +60% Ice Elation DMG based on the Archetype\'s stats (3 charges).');
            }
        } else if (key === 'aventurine') {
            const fervorCap = cfg.eidolon >= 2 ? 50 : 30;
            const fervor = clamp(ctx.avFervor || 0, 0, fervorCap);
            if (ability === 'techStrike') {
                addAtk('Technique — Make Waves in Still Waters (100% ATK)', 1.00);
                notes.push('Technique Make Waves in Still Waters: entering combat deals 100% ATK Quantum DMG to all enemies and grants 2 Fervor + 20 Certified Banger.');
            } else if (ability === 'basic') {
                addAtk('Basic ATK — Dead Center, the Torrent Hits', 1.00);
                notes.push('Basic ATK deals 100% ATK Quantum DMG to 1 target in 4 hits.');
            } else if (ability === 'skill') {
                addAtk('Skill — Kill Shot, the Sands Boil', 2.40);
                addElation('Talent — Certified Banger Elation DMG', 0.40);
                notes.push('Skill deals 240% ATK AoE, gains 4 Punchline and 4 Fervor. While holding Certified Banger it also deals 40% Quantum Elation DMG (Lv10).');
            } else if (ability === 'elation') {
                pocketLabel = ctx.inAhaInstant ? 'Punchline' : 'Certified Banger';
                pocketStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                pocketMult = computePunchlineZone(pocketStacks);
                addElation('Elation Skill — Cheers! To Summer\'s Blaze AoE', 0.60);
                addElation('Elation Skill — 10 random hits (18% each)', 1.80);
                notes.push('Cheers! To Summer\'s Blaze is used in Aha Instant with Punchline. It deals 60% AoE + 10 random hits of 18% (Lv10).');
            } else if (ability === 'elationAllIn') {
                pocketLabel = ctx.inAhaInstant ? 'Punchline' : 'Certified Banger';
                pocketStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                pocketMult = computePunchlineZone(pocketStacks);
                addElation('All In! — AoE', 0.60);
                addElation('All In! — 10 random hits (18% each)', 1.80);
                if (fervor > 0) addElation(`All In! — Fervor consumed ×${fmtPct(fervor)} (21% each)`, 0.21 * fervor);
                notes.push(`All In! To Summer's Blaze consumes all Fervor (${fmtPct(fervor)}/${fervorCap}) and adds 1 instance of 21% Elation DMG per Fervor point (Lv10). Fervor is set in the team slot.`);
            } else {
                addAtk('Ultimate — Grand Slam, Crest That High Tide', 4.00);
                addElation('Talent — Certified Banger Elation DMG', 0.72);
                notes.push('Ultimate deals 400% ATK AoE and, while holding Certified Banger, 72% Quantum Elation DMG (Lv10). It gains 6 Punchline and 8 Fervor and gives +30% SPD for 4 turns (the SPD buff is not applied to the SPD trace).');
            }
            if (cfg.eidolon >= 4) notes.push('E4: all allies ignore 18% of enemy DEF (applied automatically at E4).');
            notes.push('A6 gives Aventurine himself +48% CRIT DMG permanently (applied automatically). The team buff gives all allies, including Aventurine, another +48% CRIT DMG.');
            notes.push('Fervor: gains 1 after a teammate attacks (2 after own attacks via trace), cap 30 (50 at E2). At 10 Fervor (E1: 10/20/30; E2: also 40/50) it triggers a free Cheers! with fixed 20 Punchline (not added to this card).');
        } else if (key === 'evanescia') {
            if (ability === 'techStrike') {
                addAtk('Technique — Petalfall: Floral Reminiscence (100% ATK)', 1.00);
                notes.push('Technique Petalfall: Floral Reminiscence: entering combat deals 100% ATK Physical DMG to all enemies and grants 20 Certified Banger.');
            } else if (ability === 'basic') {
                addAtk('Basic ATK — Syllabus: Pop Quiz', 1.00);
                notes.push('Basic ATK deals 100% ATK Physical DMG to 1 target.');
            } else if (ability === 'skill') {
                addAtk('Skill — Main target', 3.00);
                addElation('Talent — Certified Banger Elation DMG', 0.16);
                notes.push('Skill deals 300% ATK to the main target and 150% to adjacent targets (Lv10), and gains 10 Punchline. Only the main target is counted here. While holding Certified Banger it deals an extra 16% Physical Elation DMG to targets hit.');
            } else if (ability === 'elation') {
                pocketLabel = ctx.inAhaInstant ? 'Punchline' : 'Certified Banger';
                pocketStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                pocketMult = computePunchlineZone(pocketStacks);
                addElation('Elation Skill — Scarlet: Elation or Execution', 1.10);
                notes.push('Elation Skill deals 110% Physical Elation DMG to all enemies (Lv10) and gains 5 Certified Banger.');
                if (cfg.eidolon >= 1) notes.push('E1: Master Fox follow-up triggers 1 extra Elation Skill, and Elation Skill grants +10 Certified Banger.');
            } else {
                addAtk('Ultimate — AoE', 1.60);
                addAtk('Ultimate — 5 random hits (120% each)', 6.00);
                const ultBanger = Math.max(ctx.bangerStacks, 480);
                const ultMult = computePunchlineZone(ultBanger);
                addElation('Ultimate — Talent Elation DMG to all enemies', 0.24, { zoneMult: ultMult });
                addElation('Ultimate — Talent Elation DMG to random targets', 0.28, { zoneMult: ultMult });
                notes.push(`Ultimate deals 160% ATK AoE + 5 × 120% ATK (Lv10). While holding Certified Banger it deals extra 24% Elation DMG to all enemies and 28% to random targets, using Certified Banger stacks of at least 480 (${fmtPct(ultBanger)} used).`);
                if (cfg.eidolon >= 6) notes.push('E6: first Ultimate after entering battle restores 120 Energy; every 4 more Ultimates trigger again.');
            }
            notes.push(`Talent: Evanescia gains Elation equal to 20% of her CRIT DMG (+${fmtPct(ctx.charCtx.evanescia.talentElation || 0)}% included). Master Fox follow-up (100% ATK + 25% Elation DMG at Lv10) triggers after 240 accumulated Energy; it is not added to this card.`);
            notes.push('A6 Best All Blooms: when a teammate\'s Certified Banger ends, Evanescia converts 50% of it into her own Certified Banger (not added to this card).');
        } else if (key === 'elationmc') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Make Some Noise', 1.00);
                notes.push('Basic ATK deals 100% ATK Lightning DMG to 1 target.');
            } else if (ability === 'skill') {
                addAtk('Skill — Let the Storm Rage On', 0.60);
                addElation('Talent — Certified Banger Elation DMG', 0.30);
                notes.push('Skill deals 60% ATK AoE (Lv10) and gains 20 Certified Banger. While holding Certified Banger it also deals 30% Lightning Elation DMG to all enemies, using the highest Certified Banger among allies.');
            } else if (ability === 'elation') {
                pocketLabel = ctx.inAhaInstant ? 'Punchline' : 'Certified Banger';
                pocketStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                pocketMult = computePunchlineZone(pocketStacks);
                addElation('Elation Skill — 8 random hits (20% each)', 1.60);
                addElation('Elation Skill — Final distributed hit', 0.60);
                notes.push('Elation Skill deals 8 random hits of 20% plus a final 60% hit split evenly among all enemies (Lv10).');
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate (Lv10) gives one ally +50% CRIT DMG for 3 turns and triggers their Elation Skill once using a fixed 20 Punchline. The triggered Elation Skill is added to the Main Character\'s card if they have one. Gains 5 Punchline. With Aeon ★ Aha Faces of Elation active, the CRIT DMG buff becomes +70% (+80% at Aha E2) for all allies, and if the target is Aeon ★ Aha, the Trailblazer\'s own Elation Skill also triggers with ×3 multiplier (×4 at Aha E2) using Party Trick.');
                if (cfg.eidolon >= 2) notes.push('E2: Ultimate also gives the Main Character +12% Elation for 2 turns.');
            }
            if (cfg.eidolon >= 4) notes.push('E4: using Elation Skill makes enemies take +10% DMG for 2 turns (Team Buffs toggle).');
            if (cfg.eidolon >= 6) notes.push('E6: using Elation Skill gives this unit +100% CRIT DMG for 3 turns (applied automatically at E6).');
            notes.push('Trace On Cloud Nine: Elation +10% per 200 ATK over 1000 (max +60%), applied automatically.');
            notes.push('Certified Banger is shared by the team. The Skill\'s extra Elation DMG uses the highest Certified Banger among allies (the team Certified Banger input).');
        } else if (key === 'aeonaha') {
            if (ability === 'basic') {
                addElation('Basic ATK — Starfrost, Showtime!', 0.50);
                notes.push('Basic ATK deals 50% (Lv6) Quantum Elation DMG to 1 target and always uses Certified Banger stacks.');
            } else if (ability === 'skill') {
                addElation('Skill — Follow-up ATK (This Emanator Was Certified by Aha™)', 0.50);
                notes.push('Skill grants one ally (not Aha) the Emanator of Elation state (+20% Elation at Lv10; applied to the Main Character when its toggle is on, unless Aha is the Main Character) and deals 50% Quantum Elation DMG to all enemies as a follow-up attack, using Certified Banger.');
                notes.push('A2: the follow-up attack also deals 20% Elation DMG of the Emanator\'s Type and recovers 1 Skill Point (not added here).');
            } else if (ability === 'elation') {
                pocketLabel = ctx.inAhaInstant ? 'Punchline' : 'Certified Banger';
                pocketStacks = ctx.inAhaInstant ? ctx.ahaPunchline : ctx.bangerStacks;
                pocketMult = computePunchlineZone(pocketStacks);
                addElation('Elation Skill — Yes Aha At Full Moon (AoE)', 0.60);
                notes.push(`Elation Skill deals 60% Quantum Elation DMG to all enemies (Lv10) at the end of Aha Instant, plus True DMG equal to ${cfg.eidolon >= 4 ? 25 : 20}% of all non-True DMG dealt by allies during that Aha Instant, split evenly (True DMG is not added to this card).`);
            } else {
                addElation('Ultimate — Aha! Let There Be Laughter (AoE)', 2.00);
                addElation('Ultimate — 5 random hits (60% each)', 3.00);
                notes.push('Ultimate costs 8 Wishpower, deals 200% Elation DMG to all enemies plus 5 hits of 60% (Lv10), advances Aha by 20% and grants Faces of Elation for 3 turns. It always uses Certified Banger.');
            }
            notes.push('Talent: after allies\' Punchline reaches 40 for the first time, all allies gain +40% CRIT DMG for 3 turns (Team Buffs toggle). During Faces of Elation, Aha gains +12% CRIT Rate and ignores 30% DEF (E2: +20% CRIT Rate and 60% DEF ignore).');
            notes.push('A6 A Box of Everything: Elation +120% at 125 SPD or +150% at 150 SPD (applied automatically). E1 gives all allies +15% Elation Merrymaking when Aha is in the team (applied automatically).');
            if (cfg.eidolon >= 2) notes.push('E2: enhances Path of Elation Ascension effects for all Elation allies (Trailblazer: Ultimate CRIT DMG +30% instead of +20%, triggered Elation Skill multiplier +300% instead of +200%).');
            if (cfg.eidolon >= 4) notes.push('E4: Elation Skill True DMG multiplier +25% of original; when Aha deals Elation DMG, an additional 100% of teammates\' cumulative Certified Banger is counted (not added to this card).');
            if (cfg.eidolon >= 6) notes.push('E6: enemies always carry Elation Debt of at least 20% of Max HP; after the first Ultimate, Aha advances by 100% and gains 100 Punchline (not applied here).');
        } else if (key === 'himekonova') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Enkindle the First Lodestar', 1.00);
                notes.push('Basic ATK deals 100% ATK Fire DMG to 1 target (Lv6).');
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. It gains Navigator\'s Semaphore for 3 turns: all allies deal +20% DMG (Team Buffs toggle), and it recovers all Assist Skill uses.');
            } else if (ability === 'assist') {
                addAtk('Assist Skill — AoE (Himeko • Nova use)', 2.00);
                addAtk('Assist Skill — 4 random hits (32% each)', 1.28);
                notes.push('Assist Skill used by Himeko • Nova: 200% ATK Fire AoE + 4 × 32% ATK random hits (Lv10). When another ally uses it: 160% AoE + 3 × 24%. A6: her own Assist Skill does not consume uses; A4 gives Trailblaze Companions an extra Ultimate turn. E1 adds 1 extra DMG instance.');
            } else {
                addAtk('Ultimate — Hyperluminal Particle Beam + Orbital Annihilation Pulse (AoE)', 2.52);
                addAtk('Ultimate — 9 random hits (30% each)', 2.70);
                addAtk('Ultimate — Final Hit (3 × 80%)', 2.40);
                notes.push('Ultimate full sequence (Lv10): 6 Hyperluminal Particle Beams (6 × 32% AoE), 3 Orbital Annihilation Pulses (3 × 20% AoE + 9 × 30% random) and Final Hit (3 × 80%) = up to 762% to one target. A6 gives 3 Source Energy at Ultimate start and +30% random-hit DMG when Source Energy is 3+ (not added). E2: Ultimate DMG ×1.3 (included).');
            }
            if (cfg.eidolon >= 4) notes.push('E4: Talent +20% All-Type RES PEN now applies to all allies, and Himeko • Nova gets +30% instead (applied automatically).');
            if (cfg.eidolon >= 6) notes.push('E6: +20% Fire RES PEN (included), Source Energy cap 6, Assist Skill DMG +75%, and extra Source Energy effects (not all added).');
            notes.push('Talent: while on field, Himeko • Nova gets +20% All-Type RES PEN and +80% CRIT DMG (applied automatically). Companion Protocol: Verdict/Decimation effects are not counted (they need specific Trailblaze Companion allies).');
        } else if (key === 'cyrene') {
            if (ability === 'basic') {
                addHp('Basic ATK — Lo, Hope Takes Flight! (Max HP)', 0.50);
                notes.push('Basic ATK deals Ice DMG equal to 50% of Cyrene\'s Max HP to 1 target (Lv6).');
            } else if (ability === 'enhancedBasic') {
                addHp('Enhanced Basic — Main target (Max HP)', 0.30);
                addHp('Enhanced Basic — All enemies (Max HP)', 0.30);
                notes.push('Enhanced Basic ATK (after first Ultimate) deals 30% Max HP to the designated enemy, then 30% Max HP to all enemies (Lv6).');
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. It deploys a Zone for 2 turns (permanent after the first Ultimate) that makes every ally damage instance deal +24% True DMG (Team Buffs toggle).');
            } else if (ability === 'memo') {
                const demHp = (cfg.hp || 0) * 1.24;
                addHp('Memosprite Skill — Minuet of Blooms and Plumes (AoE)', 0.60, demHp);
                addHp('Ode to Ego bounces (3 teammates × 60%)', 1.80, demHp);
                notes.push('Demiurge Max HP = 124% of Cyrene Max HP while on field (+24% Talent, Lv6). Minuet deals 60% of Demiurge Max HP AoE plus 1 bounce of 60% per different teammate that gave Cyrene Recollection (3 assumed; up to 6 bounces). E1 adds 12 bounces, E3 raises to Lv7 (66%), E4 raises bounce multiplier during battle.');
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate deals no damage. It summons Demiurge (Max HP = 100% of Cyrene Max HP), enters Ripples of Past Reverie, gives Cyrene and Demiurge +50% CRIT Rate (included), makes the Skill Zone permanent, and makes all allies\' Ultimates immediately available.');
            }
            notes.push('Talent: all allies deal +20% DMG while Cyrene is on the field; A6 adds another +20% DMG at SPD 180+ and gives Cyrene/Demiurge +2% Ice RES PEN per SPD over 180 (max +120%, included). Skill Zone adds 24% True DMG of every ally damage instance (+24% more at E2, included at max).');
            notes.push('Memosprite Skill Ode to All Lives gives a non-Chrysos Heir ally (Main Character) +40% DMG for 2 turns (Team Buffs toggle). Target-specific Ode buffs for other Chrysos Heirs are not counted.');
            if (cfg.eidolon >= 6) notes.push('E6: first Ultimate advances all allies by 100%; Ode to Ego triggers enemy -20% DEF and 24% ally action advance (not added).');
        } else if (key === 'danhengpt') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Aegis Vitae', 1.00);
                notes.push('Basic ATK deals 100% ATK Physical DMG to 1 target (Lv6).');
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. It designates one ally as Bondmate and gives all allies a Shield equal to 20% of DHPT\'s ATK + 400 for 3 turns. Bondmate gains flat ATK equal to 15% of DHPT\'s ATK (A2, Team Buffs toggle).');
            } else {
                addAtk('Ultimate — A Dragon\'s Zenith Knows No Rue (AoE)', 3.00);
                notes.push('Ultimate deals 300% ATK Physical DMG to all enemies (Lv10), shields all allies, and enhances Souldragon for 2 actions. Enhanced Souldragon follow-up deals 80% DHPT ATK + 80% Bondmate ATK (+40% Bondmate ATK single-target from A6); not added to this card. E2: 4 actions and doubled Bondmate Additional DMG.');
            }
            notes.push('Talent: Souldragon (165 SPD) acts to cleanse 1 debuff and shield all allies. A4: 40% action advance at battle start; Bondmate attacks advance Souldragon by 15%.');
            if (cfg.eidolon >= 1) notes.push('E1: Bondmate gets +18% All-Type RES PEN for 3 turns (applied automatically).');
            if (cfg.eidolon >= 6) notes.push('E6: while Bondmate is on field, all enemies take +20% DMG and Bondmate ignores 12% DEF (both applied automatically); Bondmate also deals 330% ATK Additional DMG when DHPT uses Ultimate (not added).');
        } else if (key === 'cerydra') {
            if (ability === 'basic') {
                addAtk('Basic ATK — King\'s Castling', 1.00);
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. It grants Military Merit and 1 Charge; at 6 Charge it becomes Peerage. With the Cerydra toggle on, the Main Character has Peerage: +24% of Cerydra\'s ATK as flat ATK, +10% All-Type RES PEN, +72% CRIT DMG for Skill DMG, 16% (+20% for Skill at E1) DEF ignore, and Coup de Main duplicates their Skill (Skill damage doubled).');
            } else {
                const ultMult = 2.40 + (cfg.eidolon >= 4 ? 2.40 : 0);
                addAtk('Ultimate — Scholar\'s Mate (AoE)', ultMult);
                notes.push('Ultimate deals 240% ATK Wind DMG to all enemies (Lv10) and grants 2 Charge' + (cfg.eidolon >= 4 ? '; E4 adds +240% multiplier (included)' : '') + '.');
            }
            if (ctx.cdActive) addAtk('Talent — Additional Wind DMG after Military Merit holder attacks (60%)', 0.60);
            notes.push('Talent: the Military Merit holder gains flat ATK equal to 24% of Cerydra\'s ATK (Team Buffs toggle). After the holder attacks, Cerydra deals 60% ATK Additional Wind DMG (up to 20 times; counted above). A2 gives CRIT DMG equal to +18% per 100 ATK over 2000 (max +360%, applied) and A4 gives +100% CRIT Rate (applied).');
            if (cfg.eidolon >= 2) notes.push('E2: Military Merit holder +40% DMG (applied to Main Character) and Cerydra +160% DMG (applied).');
            if (cfg.eidolon >= 6) notes.push('E6: Military Merit holder and Cerydra get +20% All-Type RES PEN (applied), and additional-damage multiplier +300% (not applied).');
        } else if (key === 'phainon') {
            if (ability === 'techStrike') {
                addAtk('Technique — Beginning of the End (200% ATK)', 2.00);
                notes.push('Technique Beginning of the End: entering combat restores 25 Energy to allies, grants 2 Scourge + 1 SP, and deals 200% ATK Physical DMG to all enemies.');
            } else if (ability === 'basic') {
                addAtk('Basic ATK — Stride to Deliverance', 1.00);
            } else if (ability === 'skill') {
                addAtk('Skill — Main target', 3.00);
                addAtk('Skill — Adjacent target 1', 1.20);
                addAtk('Skill — Adjacent target 2', 1.20);
                notes.push('Skill deals 300% ATK to the main target and 120% to adjacent targets (Lv10).');
            } else if (ability === 'enhancedBasic') {
                addAtk('Enhanced Basic — Main target', 2.50);
                addAtk('Enhanced Basic — Adjacent target 1', 0.75);
                addAtk('Enhanced Basic — Adjacent target 2', 0.75);
                notes.push('Khaslana Enhanced Basic deals 250% ATK main + 75% adjacent (Lv6) and gains +2 Scourge.');
            } else if (ability === 'enhancedSkill1') {
                const stacks = cfg.eidolon >= 4 ? 5 : 1;
                const factor = 1 + 0.20 * stacks;
                addAtk(`Enhanced Skill I — AoE (40% × ${factor.toFixed(1)})`, 0.40 * factor);
                addAtk(`Enhanced Skill I — 4 random hits (30% × ${factor.toFixed(1)} each)`, 1.20 * factor);
                notes.push(`Khaslana Enhanced Skill I deals 40% ATK AoE + 4 × 30% random hits (Lv10), multiplied by (1 + 20% per Soulscorch stack). Assumes ${stacks} stack${stacks > 1 ? 's' : ''}${cfg.eidolon >= 4 ? ' (E4 gives +4 stacks)' : ''}.`);
            } else if (ability === 'enhancedSkill2') {
                const before = instances.length;
                addAtk('Enhanced Skill II — 16 random hits (45% each)', 7.20);
                addAtk('Enhanced Skill II — Distributed hit (450%, 4 Scourge)', 4.50);
                notes.push('Khaslana Enhanced Skill II consumes up to 4 Scourge: 4 hits of 45% per Scourge, plus 450% ATK divided among enemies when 4 Scourge is consumed (Lv10 total 1170%).');
                if (cfg.eidolon >= 6) {
                    const skillDmg = instances.slice(before).reduce((s, i) => s + (Number.isFinite(i.dmg) ? i.dmg : 0), 0);
                    instances.push({ label: 'E6 — True DMG (36% of Enhanced Skill II damage)', multiplier: 0.36, type: 'true', dmg: skillDmg * 0.36 });
                }
            } else {
                addAtk('Ultimate — Final hit (960% divided among enemies)', 9.60);
                notes.push('Ultimate has no transformation damage. At the end of the last extra turn, the final hit deals 960% ATK divided among all enemies (Lv10). Buffs during Khaslana (ATK +80%, A6, A4, E2 RES PEN) are applied to this card.');
            }
            notes.push('Buffs treated as active: A6 +100% ATK (2 stacks), A4 +45% DMG, Talent +30% CRIT DMG when targeted by a teammate (all included). During Khaslana (Enhanced Basic/Skill and Ultimate): +80% ATK from Talent (included).');
            if (cfg.eidolon >= 1) notes.push('E1: +50% CRIT DMG when using Ultimate (included).');
            if (cfg.eidolon >= 2) notes.push('E2: +20% Physical RES PEN while Khaslana (included during Enhanced abilities and Ultimate).');
        } else if (key === 'anaxa') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Pain, Brews Truth', 1.00);
                addAtk('Talent — Extra Skill instance (5 × 70%)', 3.50);
                notes.push('Basic ATK deals 100% ATK Wind DMG (Lv6). The Talent is considered active: the target is in Qualitative Disclosure (+30% DMG), so Anaxa auto-casts one extra Skill instance (counted).');
            } else if (ability === 'skill') {
                addAtk('Skill — 5 hits (70% each)', 3.50);
                addAtk('Talent — Extra Skill instance (5 × 70%) — Skill used twice', 3.50);
                notes.push('Skill deals 5 × 70% = 350% ATK (Lv10), doubled to 700% because the Talent is considered active (Qualitative Disclosure: target has 5+ Weakness types, so one extra Skill instance is auto-cast). +20% DMG per attackable enemy on field (5 enemies = +100% included) and +30% DMG vs Qualitative Disclosure — both in DMG Bonus.');
            } else {
                addAtk('Ultimate — Sprouting Life Sculpts Earth (AoE)', 1.60);
                notes.push('Ultimate deals 160% ATK Wind DMG to all enemies (Lv10) and implants all 7 Weakness types (Sublimation) until the start of the target\'s turn; targets without Control RES are unable to act.');
            }
            notes.push('Talent: each hit implants 1 random Weakness the target lacks; targets with 5+ Weakness types become Qualitative Disclosure and take +30% DMG. Considered always active, so Basic/Skill also trigger one extra Skill instance.');
            notes.push('A4: 1 Erudition → Anaxa +140% CRIT DMG; 2+ Erudition → all allies +50% DMG (applied automatically by team Erudition count; E6 enables both). A6: 4% DEF ignore per distinct Weakness type (7 types = 28% assumed, applied).');
            if (cfg.eidolon >= 1) notes.push('E1: Skill hits reduce enemy DEF by 16% for 2 turns (applied to the team as DEF ignore).');
            if (cfg.eidolon >= 2) notes.push('E2: enemies get -20% All-Type RES (applied to the team).');
            if (cfg.eidolon >= 4) notes.push('E4: Skill gives +30% ATK for 2 turns, 2 stacks (+60%, applied).');
            if (cfg.eidolon >= 6) notes.push('E6: Anaxa\'s DMG becomes 130% (included) and both A4 effects apply.');
        } else if (key === 'theherta') {
            const erud = (ctx.eruditionCount || 0) >= 2;
            if (ability === 'basic') {
                addAtk('Basic ATK — Did You Get It', 1.00);
            } else if (ability === 'skill') {
                addAtk('Skill — Main target (3 × 70%)', 2.10);
                addAtk('Skill — Adjacent target 1 (3 × 70%)', 2.10);
                addAtk('Skill — Adjacent target 2 (3 × 70%)', 2.10);
                notes.push('Skill deals 3 × 70% ATK Ice DMG to the main target and adjacent targets (Lv10) and inflicts Interpretation.');
            } else if (ability === 'enhancedSkill') {
                const stacks = 42;
                const mainBonus = 0.40 + stacks * (erud ? 0.16 : 0.08);
                const otherBonus = 0.40 + stacks * (erud ? 0.08 : 0.04);
                addAtk('Enhanced Skill — Main target hits (3 × 80%)', 2.40);
                addAtk(`Enhanced Skill — Final AoE on main target (40% + 42 × ${erud ? 16 : 8}%)`, mainBonus);
                addAtk('Enhanced Skill — Final AoE on other targets (2 × 40% + 42 stacks)', otherBonus * 2);
                notes.push(`Enhanced Skill (Hear Me Out) deals 3 × 80% to main/adjacent targets and a final 40% AoE hit (Lv10). Assumes 42 Interpretation stacks: final hit gets +8% per stack on the primary target (${erud ? 'doubled with 2+ Erudition' : 'no Erudition bonus'}) and +4% on other targets. A2 gives +50% Ice DMG at 42 stacks (included).`);
            } else {
                addAtk('Ultimate — Told Ya! Magic Happens (AoE, 200% + 99% Answers)', 2.99);
                notes.push('Ultimate deals 200% ATK Ice DMG to all enemies (Lv10) plus +1% per Answer stack (up to 99 stacks = +99%, included), grants +80% ATK for 3 turns (applied automatically), advances her action and gives 1 Inspiration. E6 adds +140% / +250% / +400% Ultimate multiplier at 3 / 2 / 1 enemies (not added).');
            }
            notes.push('Talent: enemies get Interpretation stacks (8% primary / 4% others per stack, doubled with 2+ Erudition). A4: 2+ Erudition gives all allies +80% CRIT DMG (toggle; needs 2+ Erudition in team).');
            if (cfg.eidolon >= 6) notes.push('E6: +20% Ice RES PEN (applied automatically).');
            notes.push('E1 counts adjacent Interpretation stacks; E2 adds Inspiration and 35% action advance; E4 gives Erudition allies +12% SPD (not damage).');
        } else if (key === 'sparkle') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Monodrama', 1.00);
                notes.push('Basic ATK deals 100% ATK Quantum DMG (Lv6).');
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. The Main Character gains CRIT DMG +24% of Sparkle\'s CRIT DMG + 45% for 2 turns (Lv10; E6 adds +30% of Sparkle CRIT DMG) and 50% action advance (Team Buffs toggle).');
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate deals no damage. It recovers 6 SP and gives all allies Cipher for 3 turns, making the Talent DMG taken bonus +6% more per stack (included via toggle).');
            }
            notes.push('Talent: enemies take +4% DMG per stack (max 3); with Cipher +6% more per stack → +30% total (toggle; included in Vulnerability).');
            notes.push('A6 Nocturne gives all allies +45% ATK (applied automatically) and the Skill-buff holder +10% All-Type RES PEN (applied). E1: Cipher allies +40% ATK (applied when Ultimate toggle is on). E2: each Talent stack reduces enemy DEF by 10% (30% at 3 stacks, applied when Ultimate toggle is on). +24% CRIT DMG trace (auto).');
        } else if (key === 'sunday') {
            if (ability === 'basic') {
                addAtk('Basic ATK — Gleaming Admonition', 1.00);
                notes.push('Basic ATK deals 100% ATK Imaginary DMG (Lv6).');
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. The Main Character gains +30% DMG for 2 turns (+50% more if the target has a summon → +80%, noted), forward action, +20% CRIT Rate for 3 turns (+60% at E6) and E1 16% DEF ignore — all applied via Team Buffs toggles.');
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate deals no damage. The Main Character becomes Beatified for 3 turns: CRIT DMG +30% of Sunday\'s CRIT DMG + 12% (Lv10), 20% Energy restore (at least 40), and at E2 +30% DMG — applied via Team Buffs toggles.');
            }
            notes.push('Talent: Skill target gains +20% CRIT Rate for 3 turns (applied; E6 stacks to 3 → +60% and converts CRIT Rate above 100% to CRIT DMG, conversion not applied). Traces: A2 min 40 Energy restore; A4 +25 Energy at battle start; A6 cleanses 1 debuff. +37.3% CRIT DMG trace (auto).');
        } else if (key === 'huohuo') {
            if (ability === 'basic') {
                addHp('Basic ATK — Banner: Stormcaller (Max HP)', 0.50);
                notes.push('Basic ATK deals Wind DMG equal to 50% of Huohuo\'s Max HP (Lv6; 55% at E5).');
            } else if (ability === 'skill') {
                noDamage = true;
                isAttack = false;
                notes.push('Skill deals no damage. It dispels 1 debuff and heals the target and adjacent allies; it also grants Divine Provision for 3 turns.');
            } else {
                noDamage = true;
                isAttack = false;
                notes.push('Ultimate deals no damage. All allies except Huohuo gain +40% ATK for 2 turns (Lv10) and restore 20% of their Max Energy; A4 adds +24% ATK for allies with 160+ Max Energy (applied via Team Buffs toggle).');
            }
            notes.push('Talent: Divine Provision heals allies when their turn starts or they use Ultimate. Traces: A4 gives CC RES +35% and the extra ATK buff; A6 restores 1 Energy when Talent heals. E1 gives all allies +12% SPD while Divine Provision is active (not damage).');
            if (cfg.eidolon >= 6) notes.push('E6: healed allies deal +50% DMG for 2 turns (Team Buffs toggle, applied at E6).');
        }

        // Cerydra Coup de Main: the Main Character's Skill is copied and used again
        if (mainTarget && ctx.coupDeMain && ability === 'skill' && instances.length > 0) {
            const copies = instances.map(inst => Object.assign({}, inst, { label: inst.label + ' (Coup de Main — Skill used twice)' }));
            instances.push(...copies);
            notes.push('Cerydra Coup de Main: the Main Character\'s Skill is copied and used a second time (Skill damage doubled).');
        }

        // Elation Trailblazer Ultimate: trigger the Main Character's Elation Skill once (fixed 20 Punchline)
        if (mainTarget && ctx.mcUlt && key === 'elationmc' && ability === 'ult') {
            const extra = getTriggeredElationSkill(key, cfg, ability, ctx);
            if (extra && extra.multiplier > 0) {
                addElation('Extra Elation Skill (Elation Trailblazer Ultimate — 20 Punchline)', extra.multiplier, { zoneMult: extra.zoneMult });
                noDamage = false;
                isAttack = true;
                notes.push('Elation Trailblazer Ultimate triggers the Main Character\'s Elation Skill once with a fixed 20 Punchline.');
            } else if (extra && extra.noDamage) {
                notes.push('Elation Trailblazer Ultimate triggers the Main Character\'s Elation Skill, but it deals no damage.');
            }
        }
        // Aeon ★ Aha special: when the Ultimate targets Aha during Faces of Elation, the Trailblazer's own Elation Skill triggers first
        if (key === 'elationmc' && ctx.mcUlt && ctx.lcCtx.mainKey === 'aeonaha' && ctx.ahaAscended) {
            const factor = (ctx.ahaEidolon >= 2) ? 4 : 3;
            addElation(`Extra Elation Skill (Ultimate on Aeon ★ Aha — Party Trick ×${factor})`, 2.20 * factor, { zoneMult: computePunchlineZone(ctx.bangerStacks) });
            noDamage = false;
            isAttack = true;
            notes.push(`Ultimate targets Aeon ★ Aha during Faces of Elation: the Trailblazer's own Elation Skill triggers first with ×${factor} multiplier, using Party Trick (Certified Banger) stacks.`);
        }

        // Yao Guang Talent: Great Boon (triggers after any ally attack while she holds Certified Banger)
        if (ctx.greatBoon && isAttack) {
            const triggers = 1 + (ctx.skillSp ? 1 : 0);
            const gbElation = Math.max(elation, ctx.ygElation || 0);
            for (let t = 1; t <= triggers; t++) {
                addElation(`Great Boon ${t} (Yao Guang talent)`, GREAT_BOON_MULT, {
                    elation: gbElation,
                    zoneMult: cbMult,
                    merrymaking
                });
            }
            notes.push(`Great Boon: Yao Guang's talent adds ${triggers} instance${triggers > 1 ? 's' : ''} of 20% Elation DMG using max(attacker, Yao Guang) Elation.`);
        }

        // Cyrene Skill Zone: every ally damage instance deals extra True DMG (24%, up to 48% at E2)
        if (ctx.cyZoneMult && instances.length > 0) {
            const preTotal = instances.reduce((sum, i) => sum + (Number.isFinite(i.dmg) ? i.dmg : 0), 0);
            if (preTotal > 0) {
                instances.push({ label: `Cyrene Skill Zone — True DMG (${fmtPct(ctx.cyZoneMult)}% of damage)`, multiplier: ctx.cyZoneMult / 100, type: 'true', dmg: preTotal * ctx.cyZoneMult / 100 });
                notes.push(`Cyrene Skill Zone adds ${fmtPct(ctx.cyZoneMult)}% True DMG of every ally damage instance.`);
            }
        }

        const total = instances.reduce((sum, i) => sum + (Number.isFinite(i.dmg) ? i.dmg : 0), 0);
        const hasElation = instances.some(i => i.type === 'elation');
        const hasAtk = instances.some(i => i.type === 'atk');
        const hasDef = instances.some(i => i.type === 'def');
        const hasHp = instances.some(i => i.type === 'hp');

        return {
            key,
            charName: entry.name,
            defName: def.displayName,
            ability,
            abilityLabel,
            total,
            instances,
            breakdown: {
                noDamage,
                hasElation,
                hasAtk,
                hasDef,
                hasHp,
                elation,
                elationParts: ctx.charCtx[key].elationParts,
                atk: effectiveAtk,
                hp: cfg.hp || 0,
                def: cfg.def,
                critRate: elationZones.critRate,
                critDmgTotal: elationZones.critDmgTotal,
                critMult: elationZones.critMult,
                vuln: ctx.vulnerability,
                enemyRes: elationZones.enemyRes,
                defMultElation: elationZones.defMult,
                defIgnoreElation: elationZones.defIgnore,
                defMultNormal: normalZones.defMult,
                defIgnoreNormal: normalZones.defIgnore,
                resPen: elationZones.resPen,
                resPenMult: elationZones.resPenMult,
                dmgRedMult: elationZones.dmgRedMult,
                merrymaking,
                dmgBonus,
                elationVulnerability: ctx.elationVulnerability || 0,
                pocketLabel,
                pocketStacks,
                pocketMult,
                notes: notes.concat(lcPer.notes || [])
            }
        };
    }

    // ===== Cycle simulation (Cycle 0 = 150 Action Value from battle start) =====
    const SIM_DURATION = 150;
    const SIM_START_SP = 3;
    const SIM_ENEMY_SPD = 200;
    const SIM_ENEMY_ATK_RATIO = 0.10;
    const SIM_BASE_HP = 1200;
    const SIM_CYRENE_CHARGE_NEEDED = 8;
    const SIM_PHAINON_COREFLAME_NEEDED = 4;
    const MAX_ENERGY = {
        yaoguang: 130, silverwolf: 110, sparxie: 130, pearl: 130, aventurine: 110,
        evanescia: 130, elationmc: 130, aeonaha: 140,
        himekonova: 150, cyrene: 0, danhengpt: 135, cerydra: 130, phainon: 0,
        anaxa: 140, theherta: 220, sparkle: 110, sunday: 130, huohuo: 140
    };
    const SIM_ELATION_ABILITY = {
        yaoguang: 'skill', silverwolf: 'elation', sparxie: 'elation', pearl: 'elation',
        aventurine: 'elationAllIn', evanescia: 'elation', elationmc: 'elation', aeonaha: 'elation'
    };
    const SIM_SUPPORT_PRIORITY = ['cerydra', 'sunday', 'sparkle', 'cyrene', 'danhengpt', 'himekonova', 'huohuo', 'elationmc', 'aeonaha'];

    function simHasBuff(state, id, targetKey) {
        return state.buffs.some(b => b.id === id && (!targetKey || !b.targetKey || b.targetKey === targetKey));
    }
    function simGainEnergy(state, key, amount, cfgs) {
        const maxEnergy = state.maxEnergy[key];
        if (maxEnergy > 0) {
            let regenRate = cfgs[key] ? cfgs[key].energyRegen : 100;
            const lc = lcStates[key];
            if (lc && lc.lc === 'whenSee' && simHasBuff(state, `lc:${key}:fortune`)) {
                const superimposition = clamp(Number(lc.sup) || 1, 1, 5);
                regenRate += LIGHT_CONE_DEFS.whenSee.effects[0].values[superimposition - 1];
            }
            state.energy[key] = Math.min(maxEnergy, state.energy[key] + amount * regenRate / 100);
        }
    }
    function simAddBuff(state, id, opts) {
        opts = opts || {};
        const targetKey = opts.targetKey || null;
        const existing = state.buffs.find(b => b.id === id && (b.targetKey || null) === targetKey);
        if (existing) {
            existing.turns = opts.turns;
            existing.tickKey = opts.tickKey;
            return existing;
        }
        const buff = { id, tickKey: opts.tickKey, turns: opts.turns, targetKey };
        state.buffs.push(buff);
        return buff;
    }
    function simSyncState(state, ahaWas) {
        state.odeTargets = Array.from(new Set(state.buffs.filter(b => b.id === 'cyOde').map(b => b.targetKey).filter(Boolean)));
        const ahaNow = simHasBuff(state, 'ahaInstant');
        if (ahaWas && !ahaNow) state.ahaInstantUsed.clear();
    }
    function simTickBuffsStart(state, key) {
        state.buffs.forEach(b => {
            if (b.tickKey === key && Number.isFinite(b.turns)) b.turns -= 1;
        });
    }
    function simRemoveExpiredBuffs(state) {
        const ahaWas = simHasBuff(state, 'ahaInstant');
        state.buffs = state.buffs.filter(b => !Number.isFinite(b.turns) || b.turns > 0);
        simSyncState(state, ahaWas);
    }
    function simEffectiveSpd(key, state, cfgs, entries) {
        let spd = cfgs[key].spd || 100;
        let spdPct = simHasBuff(state, 'avSpd', key) ? 30 : 0;
        if (entries) {
            const huohuo = entries.find(e => e.def.key === 'huohuo');
            if (huohuo && cfgs.huohuo.eidolon >= 1 && simHasBuff(state, 'divineProvision')) spdPct += 12;
            const herta = entries.find(e => e.def.key === 'theherta');
            const self = entries.find(e => e.def.key === key);
            if (herta && cfgs.theherta.eidolon >= 4 && self && self.def.path === 'Erudition') spdPct += 12;
        }
        spd *= 1 + spdPct / 100;
        if (simHasBuff(state, 'cdVici', key)) spd += 20;
        return spd;
    }
    // When SPD changes, keep the remaining distance and rescale remaining AV (old SPD / new SPD).
    function simSyncSpeeds(state, entries, cfgs) {
        entries.forEach(e => {
            const k = e.def.key;
            const newSpd = simEffectiveSpd(k, state, cfgs, entries);
            const oldSpd = state.spd[k];
            if (Number.isFinite(oldSpd) && oldSpd > 0 && Math.abs(newSpd - oldSpd) > 1e-9 && state.av[k] !== undefined) {
                state.av[k] = state.av[k] * oldSpd / newSpd;
            }
            state.spd[k] = newSpd;
        });
    }
    function simAbilityLabel(key, ability) {
        const def = CHARACTER_DEFS[key];
        const ab = def && def.abilities && def.abilities[ability];
        if (ab && ab.label) return ab.label;
        const map = {
            basic: 'Basic ATK',
            skill: 'Skill',
            ult: 'Ultimate',
            memo: 'Memosprite Skill (Demiurge)',
            assist: 'Assist Skill',
            enhancedSkill: 'Enhanced Skill',
            enhancedSkill1: 'Enhanced Skill I',
            enhancedSkill2: 'Enhanced Skill II',
            enhancedBasic: 'Enhanced Basic',
            techStrike: 'Technique Attack',
            techTopLoot: 'Technique — Top Loot Box'
        };
        return map[ability] || ability;
    }
    function simAnyAllyLowHp(state, entries) {
        return entries.some(e => {
            const k = e.def.key;
            return state.maxHp[k] > 0 && state.hp[k] / state.maxHp[k] < 0.5;
        });
    }
    function simHandlePunchline(state, entries) {
        if (state.punchline >= 40 && entries.some(e => e.def.key === 'aeonaha') && !simHasBuff(state, 'ahaCritDmg')) {
            simAddBuff(state, 'ahaCritDmg', { tickKey: 'aeonaha', turns: 3 });
        }
        if (state.punchline >= 10) {
            entries.forEach(e => {
                const k = e.def.key;
                const st = lcStates[k];
                if (st && st.lc === 'lingeringTear' && !simHasBuff(state, `lc:${k}:punch`)) {
                    simAddBuff(state, `lc:${k}:punch`, { tickKey: k, turns: Infinity });
                }
            });
        }
    }
    function simTriggerLcActions(state, entries, key, ability, spentSp, cfgs) {
        const st = lcStates[key];
        if (!st || !st.lc || st.lc === 'none' || st.lc === 'custom') return;
        const lcKey = st.lc;
        const elationAb = ability === 'elation' || ability === 'elationAllIn' || (key === 'yaoguang' && ability === 'skill');
        const rules = {
            elationBrimming: { target: { kinds: ['skill', 'elation', 'elationAllIn', 'ult'], turns: 2 } },
            uponFirstEcho: { proc: { kinds: ['skill', 'elation', 'elationAllIn'], turns: Infinity } },
            summerSurf: { uptrend: { elation: true, turns: Infinity } },
            untilFlowers: { vuln: { elation: true, turns: 2 } },
            colorsTomorrow: { vuln: { elation: true, turns: 3 } },
            tomorrowTogether: { ult: { kinds: ['ult'], turns: 1 } },
            mushy: { vuln: { elation: true, turns: 2 } }
        };
        const defRules = rules[lcKey] || {};
        Object.keys(defRules).forEach(effId => {
            const r = defRules[effId];
            const trigger = r.proc || r;
            const ok = (trigger.elation && elationAb) || (trigger.kinds && trigger.kinds.includes(ability));
            if (ok) simAddBuff(state, `lc:${key}:${effId}`, { tickKey: key, turns: r.turns });
        });
        if (lcKey === 'colorsTomorrow' && elationAb) simGainEnergy(state, key, 10, cfgs);
        if (!state.lcStacks[key]) state.lcStacks[key] = {};
        if (lcKey === 'todaysLuck' && elationAb) {
            const cur = state.lcStacks[key].stacks || 0;
            if (cur < 2) state.lcStacks[key].stacks = cur + 1;
        }
        if (lcKey === 'dazzled' && spentSp > 0) {
            const cur = state.lcStacks[key].spStacks || 0;
            state.lcStacks[key].spStacks = Math.min(4, cur + spentSp);
        }
    }
    function simBuildDynamicLc(state, entries, key, ability) {
        const activeSet = new Set();
        state.buffs.forEach(b => {
            if (typeof b.id === 'string' && b.id.indexOf('lc:') === 0) {
                const parts = b.id.split(':');
                if (parts.length >= 3) activeSet.add(`${parts[1]}:${parts[2]}`);
            }
        });
        if (simHasBuff(state, 'ahaInstant')) {
            entries.forEach(e => {
                const st = lcStates[e.def.key];
                if (st && st.lc === 'sneering') activeSet.add(`${e.def.key}:aha`);
            });
        }
        const stacks = {};
        entries.forEach(e => {
            const k = e.def.key;
            const st = lcStates[k];
            if (st && (st.lc === 'todaysLuck' || st.lc === 'dazzled')) {
                stacks[k] = Object.assign({}, state.lcStacks[k] || {});
            }
        });
        const elationAb = ability === 'elation' || ability === 'elationAllIn' || (key === 'yaoguang' && ability === 'skill');
        return { activeSet, stacks, isElationSkill: elationAb };
    }
    function simSetPunchline(state, value, entries) {
        state.punchline = Math.max(0, value);
        simHandlePunchline(state, entries);
    }
    function simUpdateCerydra(state) {
        if (state.resources.cerydra && state.resources.cerydra.charge >= 6) {
            simAddBuff(state, 'cdPeerage', { tickKey: 'cerydra', turns: Infinity });
        }
    }
    function simAddCyreneCharge(state, n) {
        const r = state.resources.cyrene;
        if (!r || r.ultUses >= 2) return;
        r.charge += n;
        if (r.charge >= SIM_CYRENE_CHARGE_NEEDED) {
            r.charge -= SIM_CYRENE_CHARGE_NEEDED;
            r.ultUses = 2;
        }
    }
    function simPickOdeTarget(state, entries, lcCtx) {
        const has = (k) => entries.some(e => e.def.key === k);
        const targets = new Set(state.odeTargets);
        const mainKey = lcCtx.mainKey;
        if (mainKey && mainKey !== 'cyrene' && !targets.has(mainKey)) return mainKey;
        const order = SIM_SUPPORT_PRIORITY.concat(entries.map(e => e.def.key));
        for (const k of order) {
            if (k === 'cyrene' || targets.has(k) || !has(k)) continue;
            return k;
        }
        return null;
    }

    function simBuildTeamCfg(state, baseCfg, entries, cfgs, lcCtx) {
        const has = (k) => entries.some(e => e.def.key === k);
        const mainKey = lcCtx.mainKey;
        const tc = Object.assign({}, baseCfg);
        const on = (id, target) => simHasBuff(state, id, target);
        tc.bangerStacks = state.banger;
        tc.ahaPunchline = simHasBuff(state, 'ahaInstant') ? state.ahaInstantPunchline : state.punchline;
        tc.currentPunchline = state.punchline;
        tc.avFervor = state.fervor;
        tc.ygUltResPen = on('ygUltResPen');
        tc.ygSkillVuln = on('ygSkillVuln');
        tc.ygZone = on('ygZone');
        tc.greatBoon = has('yaoguang') && state.banger > 0;
        tc.skillSp = state.spentSp > 0;
        tc.sparxieA6 = has('sparxie');
        tc.avCritDmg = on('avCritDmg');
        tc.evVuln = on('evVuln');
        tc.mcUlt = on('mcUlt', mainKey || undefined);
        tc.mcSkillVuln = on('mcSkillVuln');
        tc.ahaEmanator = on('ahaEmanator', mainKey || undefined) && mainKey !== 'aeonaha';
        tc.ahaFaces = on('ahaFaces');
        tc.ahaCritDmg = on('ahaCritDmg');
        tc.hnSkill = on('hnSkill');
        tc.cyZone = on('cyZone');
        tc.cyOde = state.odeTargets.length > 0;
        tc.dhBond = on('dhBond', mainKey || undefined);
        tc.cdTalent = on('cdPeerage');
        tc.hertaCritDmg = has('theherta');
        tc.sparkleSkill = on('sparkleSkill', mainKey || undefined);
        tc.sparkleUlt = on('sparkleUlt');
        tc.sundaySkill = on('sundaySkill', mainKey || undefined);
        tc.sundayUlt = on('sundayUlt', mainKey || undefined);
        tc.sundayTechDmg = on('sundayTech', mainKey || undefined);
        tc.hertaTechAtk = on('thTechAtk');
        tc.hertaUltAtk = on('thUltAtk');
        tc.huohuoUlt = on('huohuoUlt');
        tc.huohuoE6 = state.buffs.some(b => b.id === 'huohuoE6');
        return tc;
    }

    function simComputeEvent(ctxObj, key, ability, spentSp) {
        const { entries, cfgs, enemy, lcCtx, baseTeamCfg, state } = ctxObj;
        if (key === 'sparxie') cfgs.sparxie.engagement = state.engagement;
        const savedSpent = state.spentSp;
        state.spentSp = spentSp;
        const tc = simBuildTeamCfg(state, baseTeamCfg, entries, cfgs, lcCtx);
        const eventLcCtx = buildLcContext(entries, simBuildDynamicLc(state, entries, key, ability));
        const techElationByKey = {};
        entries.forEach(e => {
            if (simHasBuff(state, 'mcTechElation', e.def.key)) techElationByKey[e.def.key] = 20;
        });
        const ctx = computeTeamContext(entries, cfgs, tc, enemy, eventLcCtx, {
            odeTargets: state.odeTargets,
            inAhaInstant: simHasBuff(state, 'ahaInstant'),
            techElationByKey
        });
        state.spentSp = savedSpent;
        const entry = entries.find(e => e.def.key === key);
        return calculateCharacter(Object.assign({}, entry, { ability }), cfgs[key], ctx, enemy);
    }

    function simRecord(state, key, time, ability, label, result, source) {
        const dmg = result && Number.isFinite(result.total) ? result.total : 0;
        state.damageByChar[key] = (state.damageByChar[key] || 0) + dmg;
        state.eventsByChar[key].push({
            time: Math.round(time * 10) / 10,
            ability,
            label,
            source: source || 'turn',
            dmg,
            noDamage: result ? !!result.breakdown.noDamage : true,
            instances: result ? result.instances : [],
            breakdown: result ? result.breakdown : null
        });
    }

    function simChooseAction(key, state, cfg, entries, lcCtx) {
        const sp = state.sp;
        const mainKey = lcCtx.mainKey;
        const basic = { ability: 'basic', spCost: 0, spGain: 1, energy: 20 };
        const skill = (ab) => ({ ability: ab || 'skill', spCost: 1, spGain: 0, energy: 30 });
        const enhancedBasic = { ability: 'enhancedBasic', spCost: 0, spGain: 0, energy: 20 };

        if (simHasBuff(state, 'ahaInstant') && key !== 'yaoguang' && key !== 'pearl' && SIM_ELATION_ABILITY[key] && !state.ahaInstantUsed.has(key)) {
            return { ability: SIM_ELATION_ABILITY[key], spCost: 0, spGain: 0, energy: 30, ahaInstant: true };
        }

        switch (key) {
            case 'yaoguang':
                return (!simHasBuff(state, 'ygSkillVuln') && sp >= 1) ? skill() : basic;
            case 'silverwolf':
                if (state.flags.silverwolf.godmodeTurns > 0) return enhancedBasic;
                return sp >= 1 ? skill() : basic;
            case 'sparxie':
                if (state.engagement < 20 && sp >= 1) return skill('elation');
                if (state.flags.sparxie.skillUsed) return enhancedBasic;
                return basic;
            case 'pearl':
                if (simAnyAllyLowHp(state, entries) && sp >= 1) return skill('elation');
                if (state.flags.pearl.deepLearningTurns > 0) return enhancedBasic;
                return basic;
            case 'aventurine':
                return sp >= 1 ? skill() : basic;
            case 'evanescia':
                return sp >= 1 ? skill() : basic;
            case 'elationmc':
                return (sp >= 2) ? skill() : basic;
            case 'aeonaha':
                return (!simHasBuff(state, 'ahaEmanator', mainKey || undefined) && sp >= 1) ? skill() : basic;
            case 'himekonova':
                return (!simHasBuff(state, 'hnSkill') && sp >= 2) ? skill() : basic;
            case 'cyrene':
                if (!simHasBuff(state, 'cyZone') && sp >= 2) return skill();
                if (state.flags.cyrene.ultUsed) return enhancedBasic;
                return basic;
            case 'danhengpt':
                return (!simHasBuff(state, 'dhBond', mainKey || undefined) && sp >= 2) ? skill() : basic;
            case 'cerydra':
                return (!simHasBuff(state, 'cdPeerage') && sp >= 1) ? skill() : basic;
            case 'phainon':
                if (!state.transformed.phainon) {
                    return sp >= 1 ? { ability: 'skill', spCost: 1, spGain: 0, energy: 0 } : { ability: 'basic', spCost: 0, spGain: 1, energy: 0 };
                }
                if ((state.resources.phainon.scourge || 0) >= 4) return { ability: 'enhancedSkill2', spCost: 0, spGain: 0, energy: 0 };
                return { ability: 'enhancedBasic', spCost: 0, spGain: 0, energy: 0 };
            case 'anaxa':
                return sp >= 1 ? skill() : basic;
            case 'theherta':
                if (state.resources.theherta.interpretation >= 42) return { ability: 'enhancedSkill', spCost: 0, spGain: 0, energy: 20 };
                return sp >= 1 ? skill() : basic;
            case 'sparkle':
                return (!simHasBuff(state, 'sparkleSkill', mainKey || undefined) && sp >= 2) ? skill() : basic;
            case 'sunday':
                return (!simHasBuff(state, 'sundaySkill', mainKey || undefined) && sp >= 2) ? skill() : basic;
            case 'huohuo':
                return (simAnyAllyLowHp(state, entries) && sp >= 2) ? skill() : basic;
            default:
                return sp >= 1 ? skill() : basic;
        }
    }

    function simApplyActionEffects(key, choice, state, entries, cfgs, lcCtx) {
        const ability = choice.ability;
        const mainKey = lcCtx.mainKey;
        const cfg = cfgs[key];
        if (key === 'yaoguang' && ability === 'skill') {
            simAddBuff(state, 'ygSkillVuln', { tickKey: 'yaoguang', turns: 2 });
            simAddBuff(state, 'ygZone', { tickKey: 'yaoguang', turns: 2 });
        } else if (key === 'silverwolf') {
            if (ability === 'skill') simSetPunchline(state, state.punchline + 5, entries);
        } else if (key === 'sparxie') {
            if (ability === 'elation') {
                state.engagement = Math.min(20, state.engagement + 4);
                state.flags.sparxie.skillUsed = true;
            }
        } else if (key === 'aventurine') {
            if (ability === 'skill') {
                state.fervor = Math.min(cfg.eidolon >= 2 ? 50 : 30, state.fervor + 4);
                simSetPunchline(state, state.punchline + 4, entries);
            }
        } else if (key === 'evanescia') {
            if (ability === 'skill') {
                state.banger = Math.min(9999, state.banger + 10);
                simSetPunchline(state, state.punchline + 10, entries);
            } else if (ability === 'elation') {
                state.banger = Math.min(9999, state.banger + 5);
            }
        } else if (key === 'elationmc') {
            if (ability === 'skill') state.banger = Math.min(9999, state.banger + 20);
            else if (ability === 'elation' && cfg.eidolon >= 4) simAddBuff(state, 'mcSkillVuln', { tickKey: 'elationmc', turns: 2 });
        } else if (key === 'aeonaha') {
            if (ability === 'skill') simAddBuff(state, 'ahaEmanator', { tickKey: 'aeonaha', turns: Infinity, targetKey: mainKey || undefined });
        } else if (key === 'himekonova') {
            if (ability === 'skill') {
                simAddBuff(state, 'hnSkill', { tickKey: 'himekonova', turns: 3 });
                state.resources.himekonova.assistUses = 2;
            }
        } else if (key === 'cyrene') {
            if (ability === 'skill' && !simHasBuff(state, 'cyZone')) simAddBuff(state, 'cyZone', { tickKey: 'cyrene', turns: 2 });
        } else if (key === 'danhengpt') {
            if (ability === 'skill' && mainKey && mainKey !== 'danhengpt') {
                simAddBuff(state, 'dhBond', { tickKey: mainKey, turns: 3, targetKey: mainKey });
            }
        } else if (key === 'cerydra') {
            if (ability === 'skill') {
                state.resources.cerydra.charge += 3;
                simUpdateCerydra(state);
                // Vici trace: Skill gives +20 SPD to Cerydra and the Military Merit holder for 3 turns.
                simAddBuff(state, 'cdVici', { tickKey: 'cerydra', turns: 3, targetKey: 'cerydra' });
                if (mainKey && mainKey !== 'cerydra') {
                    simAddBuff(state, 'cdVici', { tickKey: mainKey, turns: 3, targetKey: mainKey });
                }
            }
        } else if (key === 'phainon') {
            if (ability === 'skill') state.resources.phainon.coreflame += 2;
            else if (ability === 'basic') state.resources.phainon.coreflame += 1;
            else if (ability === 'enhancedBasic') state.resources.phainon.scourge = (state.resources.phainon.scourge || 0) + 2;
            else if (ability === 'enhancedSkill1') state.resources.phainon.scourge = (state.resources.phainon.scourge || 0) + 1;
            else if (ability === 'enhancedSkill2') state.resources.phainon.scourge = Math.max(0, (state.resources.phainon.scourge || 0) - 4);
        } else if (key === 'theherta') {
            if (ability === 'skill') state.resources.theherta.interpretation += 25;
            else if (ability === 'basic') state.resources.theherta.interpretation += 5;
            else if (ability === 'enhancedSkill') state.resources.theherta.interpretation = Math.max(0, state.resources.theherta.interpretation - 42);
        } else if (key === 'sparkle') {
            if (ability === 'skill' && mainKey && mainKey !== 'sparkle') {
                simAddBuff(state, 'sparkleSkill', { tickKey: mainKey, turns: 2, targetKey: mainKey });
                if (state.av[mainKey] !== undefined) state.av[mainKey] = Math.max(0, state.av[mainKey] * 0.5);
            }
        } else if (key === 'sunday') {
            if (ability === 'skill' && mainKey && mainKey !== 'sunday') {
                simAddBuff(state, 'sundaySkill', { tickKey: mainKey, turns: 2, targetKey: mainKey });
                if (state.av[mainKey] !== undefined) state.av[mainKey] = 0;
                // Technique The Glorious Mysteries: first ability on an ally gives that ally +50% DMG for 2 turns.
                if (state.flags.sunday && state.flags.sunday.techReady) {
                    state.flags.sunday.techReady = false;
                    simAddBuff(state, 'sundayTech', { tickKey: mainKey, turns: 2, targetKey: mainKey });
                }
            }
        } else if (key === 'huohuo') {
            if (ability === 'skill') {
                simAddBuff(state, 'divineProvision', { tickKey: 'huohuo', turns: 3 });
                let lowestKey = null;
                let lowRatio = Infinity;
                entries.forEach(e => {
                    const k = e.def.key;
                    const r = state.hp[k] / state.maxHp[k];
                    if (r < lowRatio) { lowRatio = r; lowestKey = k; }
                });
                if (lowestKey) state.hp[lowestKey] = Math.min(state.maxHp[lowestKey], state.hp[lowestKey] + state.maxHp[lowestKey] * 0.6);
            }
        }
    }

    function simTriggerAssist(key, result, ctxObj) {
        const { state, entries, cfgs, lcCtx } = ctxObj;
        if (key === 'himekonova') return;
        if (!state.resources.himekonova || state.resources.himekonova.assistUses <= 0) return;
        if (!entries.some(e => e.def.key === 'himekonova')) return;
        if (!result || result.breakdown.noDamage || !result.instances || result.instances.length === 0) return;
        state.resources.himekonova.assistUses -= 1;
        const ares = simComputeEvent(ctxObj, 'himekonova', 'assist', 0);
        simRecord(state, 'himekonova', state.time, 'assist', simAbilityLabel('himekonova', 'assist'), ares, 'follow-up');
    }

    function simEnemyTurn(state, entries, cfgs) {
        const has = (k) => entries.some(e => e.def.key === k);
        let targetKey = null;
        let lowRatio = Infinity;
        entries.forEach(e => {
            const k = e.def.key;
            const r = state.hp[k] / state.maxHp[k];
            if (r < lowRatio) { lowRatio = r; targetKey = k; }
        });
        if (targetKey) {
            const dmg = Math.max(1, state.maxHp[targetKey] * SIM_ENEMY_ATK_RATIO);
            state.hp[targetKey] = Math.max(1, state.hp[targetKey] - dmg);
            if (state.maxEnergy[targetKey] > 0) {
                simGainEnergy(state, targetKey, 5, cfgs);
            }
        }
        if (has('aventurine')) simAddBuff(state, 'avCritDmg', { tickKey: 'aventurine', turns: 3 });
        if (has('evanescia')) simAddBuff(state, 'evVuln', { tickKey: 'evanescia', turns: 3 });
        state.enemyActions = (state.enemyActions || 0) + 1;
    }

    function simFireUlt(key, ctxObj) {
        const { state, entries, cfgs, lcCtx } = ctxObj;
        const mainKey = lcCtx.mainKey;
        const cfg = cfgs[key];
        let restoreEvanesciaE6Energy = false;
        switch (key) {
            case 'yaoguang':
                simAddBuff(state, 'ygUltResPen', { tickKey: 'yaoguang', turns: 3 });
                simAddBuff(state, 'ahaInstant', { tickKey: 'yaoguang', turns: 1 });
                state.ahaInstantPunchline = cfg.eidolon >= 1 ? 40 : 20;
                state.ahaInstantUsed.clear();
                break;
            case 'silverwolf':
                state.flags.silverwolf.godmodeTurns = 3;
                break;
            case 'pearl':
                state.flags.pearl.deepLearningTurns = Math.max(state.flags.pearl.deepLearningTurns || 0, 3);
                break;
            case 'aventurine':
                simAddBuff(state, 'avSpd', { tickKey: 'aventurine', turns: 4, targetKey: 'aventurine' });
                state.fervor += 8;
                simSetPunchline(state, state.punchline + 6, entries);
                break;
            case 'evanescia':
                if (cfg.eidolon >= 6 && !state.flags.evanescia.e6Used) {
                    state.flags.evanescia.e6Used = true;
                    restoreEvanesciaE6Energy = true;
                }
                break;
            case 'elationmc':
                simAddBuff(state, 'mcUlt', { tickKey: mainKey || 'elationmc', turns: 3, targetKey: mainKey || undefined });
                simSetPunchline(state, state.punchline + 5, entries);
                break;
            case 'aeonaha':
                simAddBuff(state, 'ahaFaces', { tickKey: 'aeonaha', turns: 3 });
                break;
            case 'himekonova':
                state.resources.himekonova.assistUses = 2;
                break;
            case 'cerydra':
                state.resources.cerydra.charge += 2;
                simUpdateCerydra(state);
                break;
            case 'sparkle':
                state.sp = Math.min(state.maxSp, state.sp + 6 + (cfg.eidolon >= 4 ? 1 : 0));
                simAddBuff(state, 'sparkleUlt', { tickKey: 'sparkle', turns: 3 });
                break;
            case 'sunday':
                simAddBuff(state, 'sundayUlt', { tickKey: mainKey || 'sunday', turns: 3, targetKey: mainKey || undefined });
                if (mainKey && mainKey !== 'sunday') {
                    if (state.maxEnergy[mainKey] > 0) {
                        simGainEnergy(state, mainKey, Math.max(40, 0.2 * state.maxEnergy[mainKey]), cfgs);
                    }
                    if (state.flags.sunday && state.flags.sunday.techReady) {
                        state.flags.sunday.techReady = false;
                        simAddBuff(state, 'sundayTech', { tickKey: mainKey, turns: 2, targetKey: mainKey });
                    }
                }
                break;
            case 'huohuo':
                simAddBuff(state, 'huohuoUlt', { tickKey: 'huohuo', turns: 2 });
                entries.forEach(e => {
                    const k = e.def.key;
                    if (k !== 'huohuo' && state.maxEnergy[k] > 0) {
                        simGainEnergy(state, k, 0.2 * state.maxEnergy[k], cfgs);
                    }
                });
                if (cfg.eidolon >= 6) {
                    entries.forEach(e => simAddBuff(state, 'huohuoE6', { tickKey: e.def.key, turns: 2, targetKey: e.def.key }));
                }
                break;
            default:
                break;
        }
        simTriggerLcActions(state, entries, key, 'ult', 0, cfgs);
        const res = simComputeEvent(ctxObj, key, 'ult', 0);
        simRecord(state, key, state.time, 'ult', simAbilityLabel(key, 'ult'), res, 'ultimate');
        if (key === 'theherta') simAddBuff(state, 'thUltAtk', { tickKey: 'theherta', turns: 3 });
        state.energy[key] = Math.min(state.maxEnergy[key], 5);
        if (restoreEvanesciaE6Energy) simGainEnergy(state, key, 120, cfgs);
    }

    function simFireCyreneUlt(ctxObj) {
        const { state, entries, lcCtx } = ctxObj;
        const r = state.resources.cyrene;
        if (!r || r.ultUses <= 0) return;
        r.ultUses -= 1;
        const target = simPickOdeTarget(state, entries, lcCtx);
        if (target) simAddBuff(state, 'cyOde', { tickKey: target, turns: 2, targetKey: target });
        simSyncState(state);
        if (!r.ultUsed) {
            r.ultUsed = true;
            state.flags.cyrene.ultUsed = true;
            simAddBuff(state, 'cyZone', { tickKey: 'cyrene', turns: Infinity });
            if (state.av.__demiurge === undefined) state.av.__demiurge = 30;
            entries.forEach(e => {
                const k = e.def.key;
                if (k !== 'cyrene' && state.maxEnergy[k] > 0) state.energy[k] = state.maxEnergy[k];
            });
        }
        const res = simComputeEvent(ctxObj, 'cyrene', 'ult', 0);
        simRecord(state, 'cyrene', state.time, 'ult', 'Ultimate — Ode to All Lives', res, 'ultimate');
    }

    function simFirePhainonUlt(ctxObj) {
        const { state } = ctxObj;
        state.transformed.phainon = true;
        state.resources.phainon.coreflame = 0;
        const res = simComputeEvent(ctxObj, 'phainon', 'ult', 0);
        simRecord(state, 'phainon', state.time, 'ult', simAbilityLabel('phainon', 'ult'), res, 'ultimate');
    }

    function simProcessUltimates(ctxObj) {
        const { state, entries } = ctxObj;
        let guard = 0;
        while (guard++ < 30) {
            let fired = false;
            for (const e of entries) {
                const key = e.def.key;
                const maxEn = state.maxEnergy[key];
                if (maxEn > 0 && state.energy[key] >= maxEn - 1e-6) {
                    simFireUlt(key, ctxObj);
                    fired = true;
                    break;
                }
                if (key === 'cyrene' && state.resources.cyrene && state.resources.cyrene.ultUses > 0) {
                    simFireCyreneUlt(ctxObj);
                    fired = true;
                    break;
                }
                if (key === 'phainon' && !state.transformed.phainon && state.resources.phainon.coreflame >= SIM_PHAINON_COREFLAME_NEEDED) {
                    simFirePhainonUlt(ctxObj);
                    fired = true;
                    break;
                }
            }
            if (!fired) break;
        }
    }

    function simRunAhaInstant(ctxObj, punchline, source) {
        const { state, entries, cfgs } = ctxObj;
        state.ahaInstantPunchline = punchline;
        state.ahaInstantUsed.clear();
        simAddBuff(state, 'ahaInstant', { tickKey: 'aeonaha', turns: Infinity });
        entries.forEach(e => {
            const k = e.def.key;
            const ab = SIM_ELATION_ABILITY[k];
            if (!ab) return;
            const res = simComputeEvent(ctxObj, k, ab, 0);
            simRecord(state, k, state.time, ab, simAbilityLabel(k, ab), res, source || 'Aha Instant');
            if (state.maxEnergy[k] > 0) {
                simGainEnergy(state, k, 30, cfgs);
            }
        });
        state.buffs = state.buffs.filter(b => b.id !== 'ahaInstant');
        simSyncState(state, true);
    }

    function simApplyTechniques(ctxObj) {
        const { state, entries, cfgs, lcCtx } = ctxObj;
        const mainKey = lcCtx.mainKey;
        const has = (k) => entries.some(e => e.def.key === k);
        const techNotes = [];
        let dimensionOwner = null;
        const addEnergy = (k, n) => {
            simGainEnergy(state, k, n, cfgs);
        };
        const castForLog = (key, ability, label) => {
            addEnergy(key, 30);
            const res = simComputeEvent(ctxObj, key, ability, 0);
            simRecord(state, key, 0, ability, label, res, 'Technique');
        };
        entries.forEach(e => {
            const key = e.def.key;
            const isDimension = key === 'cyrene' || key === 'aeonaha';
            if (isDimension) {
                if (dimensionOwner) {
                    techNotes.push(`${e.def.displayName}: Dimension Technique skipped (${dimensionOwner} already uses a Dimension effect).`);
                    return;
                }
                dimensionOwner = e.def.displayName;
            }
            switch (key) {
                case 'yaoguang':
                    simApplyActionEffects('yaoguang', { ability: 'skill' }, state, entries, cfgs, lcCtx);
                    simTriggerLcActions(state, entries, 'yaoguang', 'skill', 0, cfgs);
                    castForLog('yaoguang', 'skill', 'Technique — Untethered Glimmer Sails Far (auto Skill)');
                    techNotes.push('Yao Guang Technique: automatically triggers her Skill once at battle start (no SP cost).');
                    break;
                case 'silverwolf': {
                    const res = simComputeEvent(ctxObj, 'silverwolf', 'techTopLoot', 0);
                    simRecord(state, 'silverwolf', 0, 'techTopLoot', 'Technique — This? Absolute Meta! (Top Loot Box, 99 Certified Banger)', res, 'Technique');
                    techNotes.push('Silver Wolf LV.999 Technique: 1 Top Loot Box at wave start with a fixed 99 Certified Banger.');
                    break;
                }
                case 'sparxie':
                    state.sp = Math.min(state.maxSp, state.sp + 2);
                    simTriggerLcActions(state, entries, 'sparxie', 'techStrike', 0, cfgs);
                    {
                        const res = simComputeEvent(ctxObj, 'sparxie', 'techStrike', 0);
                        simRecord(state, 'sparxie', 0, 'techStrike', 'Technique — Content Monetization (50% ATK)', res, 'Technique');
                    }
                    techNotes.push('Sparxie Technique: entering combat deals 50% ATK Fire DMG and recovers 2 SP.');
                    break;
                case 'pearl':
                    state.banger = Math.min(9999, state.banger + 20);
                    techNotes.push('Pearl Technique: gains 20 Certified Banger and applies Deep Learning (2 turns) at battle start.');
                    break;
                case 'aventurine':
                    state.fervor = Math.min(cfgs.aventurine.eidolon >= 2 ? 50 : 30, state.fervor + 2);
                    state.banger = Math.min(9999, state.banger + 20);
                    simTriggerLcActions(state, entries, 'aventurine', 'techStrike', 0, cfgs);
                    {
                        const res = simComputeEvent(ctxObj, 'aventurine', 'techStrike', 0);
                        simRecord(state, 'aventurine', 0, 'techStrike', 'Technique — Make Waves in Still Waters (100% ATK)', res, 'Technique');
                    }
                    techNotes.push('Aventurine • Waveflair Technique: entering combat deals 100% ATK DMG and grants 2 Fervor + 20 Certified Banger.');
                    break;
                case 'evanescia':
                    state.banger = Math.min(9999, state.banger + 20);
                    simTriggerLcActions(state, entries, 'evanescia', 'techStrike', 0, cfgs);
                    {
                        const res = simComputeEvent(ctxObj, 'evanescia', 'techStrike', 0);
                        simRecord(state, 'evanescia', 0, 'techStrike', 'Technique — Petalfall: Floral Reminiscence (100% ATK)', res, 'Technique');
                    }
                    techNotes.push('Evanescia Technique: entering combat deals 100% ATK DMG and grants 20 Certified Banger.');
                    break;
                case 'elationmc':
                    entries.forEach(x => simAddBuff(state, 'mcTechElation', { tickKey: x.def.key, turns: 3, targetKey: x.def.key }));
                    techNotes.push('Elation Trailblazer Technique: Irrepressible Laughter (+20% Elation to all allies for 3 turns; high-chance roll assumed).');
                    break;
                case 'aeonaha':
                    simRunAhaInstant(ctxObj, 20, 'Technique');
                    state.banger = Math.max(state.banger, 20);
                    techNotes.push('Aeon ★ Aha Technique: immediate Aha Instant with a fixed 20 Punchline (Punchline is not consumed); Dimension effect used.');
                    break;
                case 'himekonova':
                    simApplyActionEffects('himekonova', { ability: 'skill' }, state, entries, cfgs, lcCtx);
                    castForLog('himekonova', 'skill', 'Technique — Starcharter Cruise (auto Skill)');
                    techNotes.push('Himeko • Nova Technique: automatically uses Skill once at battle start (no SP cost).');
                    break;
                case 'cyrene':
                    simApplyActionEffects('cyrene', { ability: 'skill' }, state, entries, cfgs, lcCtx);
                    techNotes.push('Cyrene Technique: deploys her Skill\'s Zone at battle start (Dimension effect used).');
                    break;
                case 'danhengpt':
                    simApplyActionEffects('danhengpt', { ability: 'skill' }, state, entries, cfgs, lcCtx);
                    castForLog('danhengpt', 'skill', 'Technique — Earthrend (auto Skill on Bondmate)');
                    techNotes.push('Dan Heng • Permansor Terrae Technique: automatically uses Skill once on the Main Character at battle start (no SP cost).');
                    break;
                case 'cerydra':
                    simApplyActionEffects('cerydra', { ability: 'skill' }, state, entries, cfgs, lcCtx);
                    castForLog('cerydra', 'skill', 'Technique — First-Move Advantage (auto Skill)');
                    techNotes.push('Cerydra Technique: automatically uses Skill once on the Main Character at battle start (no SP cost) and grants Vici (+20 SPD).');
                    break;
                case 'phainon':
                    entries.forEach(x => {
                        if (x.def.key !== 'phainon') addEnergy(x.def.key, 25);
                    });
                    state.sp = Math.min(state.maxSp, state.sp + 1);
                    state.resources.phainon.scourge = (state.resources.phainon.scourge || 0) + 2;
                    simTriggerLcActions(state, entries, 'phainon', 'techStrike', 0, cfgs);
                    {
                        const res = simComputeEvent(ctxObj, 'phainon', 'techStrike', 0);
                        simRecord(state, 'phainon', 0, 'techStrike', 'Technique — Beginning of the End (200% ATK)', res, 'Technique');
                    }
                    techNotes.push('Phainon Technique: restores 25 Energy to allies, grants 2 Scourge + 1 SP, and deals 200% ATK DMG at battle start.');
                    break;
                case 'anaxa':
                    techNotes.push('Anaxa Technique: implants 1 Weakness for 3 turns (no effect on this Elation damage calculation).');
                    break;
                case 'theherta':
                    simAddBuff(state, 'thTechAtk', { tickKey: 'theherta', turns: 2 });
                    techNotes.push('The Herta Technique: +60% ATK for 2 turns at battle start.');
                    break;
                case 'sparkle':
                    state.sp = Math.min(state.maxSp, state.sp + 3);
                    addEnergy('sparkle', 20);
                    techNotes.push('Sparkle Technique: recovers 3 SP and gives Sparkle 20 Energy at battle start.');
                    break;
                case 'sunday':
                    state.flags.sunday.techReady = true;
                    techNotes.push('Sunday Technique: his first ability on an ally grants that ally +50% DMG for 2 turns.');
                    break;
                case 'huohuo':
                    techNotes.push('Huohuo Technique: reduces enemy ATK by 25% for 2 turns (no effect on ally damage).');
                    break;
                default:
                    break;
            }
        });
        state.techNotes = techNotes;
    }

    function simCharacterTurn(key, ctxObj) {
        const { state, cfgs, entries, lcCtx } = ctxObj;
        simTickBuffsStart(state, key);
        const choice = simChooseAction(key, state, cfgs[key], entries, lcCtx);
        let spentSp = 0;
        if (choice.spCost) {
            if (state.sp >= 1) { state.sp -= 1; spentSp = 1; }
            else {
                choice.ability = 'basic';
                choice.spCost = 0;
                choice.spGain = 1;
                choice.energy = 20;
                choice.ahaInstant = false;
            }
        }
        if (choice.spGain) state.sp = Math.min(state.maxSp, state.sp + choice.spGain);
        simApplyActionEffects(key, choice, state, entries, cfgs, lcCtx);
        simTriggerLcActions(state, entries, key, choice.ability, spentSp, cfgs);
        if (state.maxEnergy[key] > 0) {
            simGainEnergy(state, key, choice.energy || 0, cfgs);
        }
        const result = simComputeEvent(ctxObj, key, choice.ability, spentSp);
        simRecord(state, key, state.time, choice.ability, simAbilityLabel(key, choice.ability), result, choice.ahaInstant ? 'Aha Instant' : 'turn');
        if (choice.ahaInstant) state.ahaInstantUsed.add(key);
        simTriggerAssist(key, result, ctxObj);
        simAddCyreneCharge(state, 2);
        simHandlePunchline(state, entries);
        if (key === 'silverwolf' && state.flags.silverwolf.godmodeTurns > 0) state.flags.silverwolf.godmodeTurns -= 1;
        if (key === 'pearl' && state.flags.pearl.deepLearningTurns > 0) state.flags.pearl.deepLearningTurns -= 1;
        simRemoveExpiredBuffs(state);
    }

    function simulateCycle(entries, cfgs, enemy, lcCtx, baseTeamCfg) {
        const has = (k) => entries.some(e => e.def.key === k);
        const mainKey = lcCtx.mainKey;
        let maxSp = 5;
        if (has('sparkle')) maxSp += 2; // Talent: Red Herring (+2 max Skill Points)
        if (has('sparkle') && cfgs.sparkle.eidolon >= 4) maxSp += 1;
        const elationCount = entries.filter(e => e.def && !e.def.nonElation).length;
        entries.forEach(e => {
            const st = lcStates[e.def.key];
            if (st && st.lc === 'dazzled') maxSp += Math.min(elationCount, 3);
        });
        const state = {
            time: 0,
            sp: SIM_START_SP,
            maxSp,
            banger: 0,
            punchline: 0,
            ahaInstantPunchline: 0,
            ahaInstantUsed: new Set(),
            buffs: [],
            odeTargets: [],
            engagement: has('sparxie') ? (cfgs.sparxie.engagement || 0) : 0,
            fervor: has('aventurine') ? (baseTeamCfg.avFervor || 0) : 0,
            energy: {},
            maxEnergy: {},
            hp: {},
            maxHp: {},
            av: {},
            spd: {},
            transformed: {},
            techNotes: [],
            flags: {
                silverwolf: { godmodeTurns: 0 },
                pearl: { deepLearningTurns: 2 },
                sparxie: { skillUsed: false },
                cyrene: { ultUsed: false },
                evanescia: { e6Used: false },
                sunday: { techReady: false }
            },
            resources: {
                cyrene: { charge: 4, ultUses: 0, ultUsed: false },
                cerydra: { charge: 3 },
                phainon: { coreflame: 2, scourge: 0 },
                theherta: { interpretation: 20 },
                himekonova: { assistUses: 2 }
            },
            damageByChar: {},
            eventsByChar: {},
            lcStacks: {},
            enemyActions: 0
        };
        entries.forEach(e => {
            const key = e.def.key;
            const cfg = cfgs[key];
            const maxEn = MAX_ENERGY[key] !== undefined ? MAX_ENERGY[key] : (e.def.maxEnergy || 120);
            state.maxEnergy[key] = maxEn;
            let en = maxEn > 0 ? Math.floor(maxEn * 0.5) : 0;
            state.energy[key] = Math.min(maxEn, en);
            if (key === 'sunday') simGainEnergy(state, key, 25, cfgs);
            if (key === 'huohuo') simGainEnergy(state, key, 30, cfgs);
            const maxHp = (cfg.hp && cfg.hp > 0) ? cfg.hp : (e.def.baseStats.hp || SIM_BASE_HP);
            state.maxHp[key] = maxHp;
            state.hp[key] = maxHp;
            const baseSpd = cfg.spd || 100;
            let av = 10000 / baseSpd;
            if (key === 'danhengpt') av *= 0.6;
            if (key === 'aeonaha') av *= 0.7;
            state.av[key] = av;
            state.spd[key] = baseSpd;
            state.transformed[key] = false;
            state.damageByChar[key] = 0;
            state.eventsByChar[key] = [];
            state.lcStacks[key] = {};
            const lcSt = lcStates[key];
            if (lcSt && lcSt.lc === 'whenSee') {
                simAddBuff(state, `lc:${key}:fortune`, { tickKey: key, turns: 3 });
                simGainEnergy(state, key, 15, cfgs);
            }
            if (lcSt && lcSt.lc === 'worldEnd' && has('aeonaha')) simAddBuff(state, `lc:${key}:aha`, { tickKey: key, turns: Infinity });
            if (lcSt && lcSt.lc === 'lingeringTear' && state.punchline >= 10) simAddBuff(state, `lc:${key}:punch`, { tickKey: key, turns: Infinity });
            // Huohuo A2 battle-start: Divine Provision for 2 turns (E1 gives all allies +12% SPD while active).
            if (key === 'huohuo') simAddBuff(state, 'divineProvision', { tickKey: 'huohuo', turns: 2 });
        });
        state.av.__enemy = 10000 / SIM_ENEMY_SPD;
        const ctxObj = { state, entries, cfgs, enemy, lcCtx, baseTeamCfg };
        simApplyTechniques(ctxObj);
        simSyncSpeeds(state, entries, cfgs);
        simHandlePunchline(state, entries);
        simProcessUltimates(ctxObj);
        let guard = 0;
        while (guard++ < 500) {
            simSyncSpeeds(state, entries, cfgs);
            let nextKey = null;
            let minAv = Infinity;
            Object.keys(state.av).forEach(k => {
                const v = state.av[k];
                if (Number.isFinite(v) && v < minAv - 1e-9) { minAv = v; nextKey = k; }
            });
            if (!nextKey) break;
            const step = Math.max(0, minAv);
            const t = state.time + step;
            if (t > SIM_DURATION + 1e-9) break;
            state.time = t;
            Object.keys(state.av).forEach(k => { state.av[k] = Math.max(0, state.av[k] - step); });
            if (nextKey === '__enemy') {
                simTickBuffsStart(state, '__enemy');
                simEnemyTurn(state, entries, cfgs);
                simRemoveExpiredBuffs(state);
                state.av.__enemy = 10000 / SIM_ENEMY_SPD;
                simProcessUltimates(ctxObj);
            } else if (nextKey === '__demiurge') {
                const res = simComputeEvent(ctxObj, 'cyrene', 'memo', 0);
                simRecord(state, 'cyrene', state.time, 'memo', simAbilityLabel('cyrene', 'memo'), res, 'memosprite');
                state.av.__demiurge = 10000 / 160;
            } else {
                const key = nextKey;
                simCharacterTurn(key, ctxObj);
                const newSpd = Math.max(1, simEffectiveSpd(key, state, cfgs, entries));
                state.spd[key] = newSpd;
                state.av[key] = 10000 / newSpd;
                simProcessUltimates(ctxObj);
            }
        }
        const perChar = entries.map(e => {
            const key = e.def.key;
            return {
                key,
                name: e.name,
                defName: e.def.displayName,
                total: state.damageByChar[key] || 0,
                events: state.eventsByChar[key] || [],
                cfg: cfgs[key],
                def: e.def
            };
        });
        const teamTotal = perChar.reduce((s, p) => s + p.total, 0);
        const totalActions = perChar.reduce((s, p) => s + p.events.filter(ev => ev.source === 'turn' || ev.source === 'Aha Instant').length, 0);
        const simNotes = [
            'Cycle window: Cycle 0 = 0–150 AV from battle start (in HSR the first cycle is 150 AV; later cycles are 100 AV). Action AV = 10000 / SPD; actions with AV ≤ 150 are counted.',
            'Enemy RES uses the shared Base RES input for all damage types; RES PEN subtracts from it, and negative RES increases the RES multiplier at half strength.',
            'SPD changes (buffs or debuffs) rescale the remaining action value by old SPD / new SPD, so turn order follows the game.',
            'Start: 3 SP (max 5, plus Sparkle Talent +2 and E4 +1, and Dazzled by a Flowery World), 50% Max Energy, and battle-start traces (Sunday +25 Energy, Huohuo +30 Energy and Divine Provision, DHPT 40% action advance, Aeon ★ Aha 30% action advance). Energy gains use each character\'s Energy Regen Rate (100% default; enter the effective total). When She Decided to See applies its conditional rate and 15 Energy start restore; Colors for Tomorrow restores 10 Energy after Elation Skills.',
            'Starting resources: Pearl starts with Deep Learning (2 turns), Cyrene with 4 Recollection, Cerydra with 3 Charge, Phainon with 2 Coreflame, The Herta with 20 Interpretation. Certified Banger and Punchline start at 0.',
            'Techniques start active for every character. Dimension Techniques (Cyrene and Aeon ★ Aha): only the first one in team order applies. Applied: ' + ((state.techNotes || []).join(' ') || 'none.'),
            'Enemy: SPD ' + SIM_ENEMY_SPD + ' (acts at 50, 100 and 150 AV), attacks the lowest-HP ally for 10% of that ally\'s Max HP, and gives the attacked ally +5 Energy (multiplied by their Energy Regeneration Rate). Enemy debuffs tick on the enemy\'s turn.',
            'Ultimate: no AV cost, fires immediately at full Energy (or full unique resource), restores 5 Energy. Sparkle Ultimate restores 6 SP.',
            'Buff durations: team buffs owned by a character tick on that character\'s turn; single-target ally buffs tick on the target\'s turn. Buffs with no turn limit stay until the state ends (for example Phainon\'s Khaslana state and Cyrene\'s permanent Zone after her first Ultimate).',
            'Single-target buffs target the Main Character unless Cyrene has a second Ode target (then it goes to the next support ally).'
        ];
        return {
            duration: SIM_DURATION,
            perChar,
            teamTotal,
            totalActions,
            spLeft: state.sp,
            maxSp: state.maxSp,
            bangerLeft: state.banger,
            punchlineLeft: state.punchline,
            enemyActions: state.enemyActions,
            notes: simNotes,
            mainKey
        };
    }

    // ===== Main calculation =====
    function showTeamStatus(message, type) {
        teamStatusEl.textContent = message;
        teamStatusEl.className = `calc-status ${type === 'error' ? 'calc-status-error' : 'calc-status-ok'}`;
    }

    function calculateAndRender() {
        resultsSection.classList.add('hidden');
        teamStatusEl.className = 'calc-status hidden';
        teamStatusEl.textContent = '';
        for (let i = 0; i < 4; i++) {
            const d = $(`slotDamage${i}`);
            if (d) d.innerHTML = '';
        }

        const entries = team.map((slot, i) => {
            const char = slot.rosterIdx >= 0 ? roster[slot.rosterIdx] : null;
            const def = char ? matchCharacterDef(char) : null;
            const abilities = (def && def.abilities) ? def.abilities : { basic: {}, skill: {}, ult: {} };
            const ability = abilities[slot.ability] ? slot.ability : Object.keys(abilities)[0];
            return {
                slot: i,
                char,
                name: char ? getCharName(char) : '',
                ability,
                def,
                isMain: !!(team[i] && team[i].main)
            };
        });

        const picked = team.map(s => s.rosterIdx).filter(i => i >= 0);
        if (entries.some(e => !e.char)) {
            showTeamStatus(`Select 4 characters to calculate damage. (${picked.length}/4 selected)`, 'error');
            return;
        }
        if (new Set(picked).size !== picked.length) {
            showTeamStatus('Each character can only be picked once. Remove the duplicate pick.', 'error');
            return;
        }
        const unsupported = entries.filter(e => !e.def);
        if (unsupported.length > 0) {
            const names = unsupported.map(e => e.name).join(', ');
            showTeamStatus(`Calculation blocked: ${names} ${unsupported.length > 1 ? 'are' : 'is'} not yet put in the system.`, 'error');
            return;
        }

        const teamCfg = getTeamSettings();
        const enemy = getEnemySettings();
        const cfgs = {};
        entries.forEach(e => { cfgs[e.def.key] = getCharSettings(e.def.key); });
        const lcCtx = buildLcContext(entries);
        const sim = simulateCycle(entries, cfgs, enemy, lcCtx, teamCfg);

        entries.forEach(entry => {
            const r = sim.perChar.find(p => p.key === entry.def.key);
            const slotDmg = $(`slotDamage${entry.slot}`);
            if (slotDmg && r) {
                slotDmg.innerHTML = `<div class="slot-dmg-value">${fmtInt(r.total)}</div><div class="slot-dmg-label">DMG / Cycle 0 (150 AV)</div>`;
            }
        });

        renderResults(sim);
        hasCalculated = true;
    }

    function renderResults(sim) {
        resultsSection.classList.remove('hidden');
        const chips = [];
        chips.push(`<div class="calc-chip"><span>Total Team DMG / Cycle 0 (150 AV)</span><strong>${fmtInt(sim.teamTotal)}</strong></div>`);
        chips.push(`<div class="calc-chip"><span>Actions in Cycle</span><strong>${sim.totalActions}</strong></div>`);
        chips.push(`<div class="calc-chip"><span>SP Left</span><strong>${sim.spLeft} / ${sim.maxSp}</strong></div>`);
        chips.push(`<div class="calc-chip"><span>Certified Banger</span><strong>${fmtPct(sim.bangerLeft)}</strong></div>`);
        chips.push(`<div class="calc-chip"><span>Punchline</span><strong>${fmtPct(sim.punchlineLeft)}</strong></div>`);
        chips.push(`<div class="calc-chip"><span>Enemy Attacks</span><strong>${sim.enemyActions}</strong></div>`);
        const mainP = sim.perChar.find(p => p.key === sim.mainKey);
        if (mainP) chips.push(`<div class="calc-chip"><span>Main Character</span><strong>${escapeHtml(mainP.name)}</strong></div>`);
        resultsSummary.innerHTML = chips.join('');

        const row = (label, value) => `<div class="bd-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;

        resultsGrid.innerHTML = sim.perChar.map(r => {
            const events = r.events || [];
            const lastBreak = [...events].reverse().find(ev => ev.breakdown) || null;
            const b = lastBreak ? lastBreak.breakdown : null;
            const rotationRows = events.map(ev => {
                const tag = ev.source === 'ultimate' ? 'Ult' : ev.source === 'follow-up' ? 'Follow-up' : ev.source === 'memosprite' ? 'Memosprite' : ev.source === 'Technique' ? 'Technique' : ev.source === 'Aha Instant' ? 'Aha Instant' : 'Turn';
                const label = `${ev.time.toFixed(1)} AV · ${tag} · ${ev.label}`;
                const val = ev.noDamage && ev.dmg === 0 ? '—' : fmtInt(ev.dmg);
                return row(label, val);
            }).join('');
            const instanceRows = events.map(ev => {
                if (!ev.instances || ev.instances.length === 0) return '';
                const head = `<div class="bd-note" style="font-weight:600;">${ev.time.toFixed(1)} AV — ${escapeHtml(ev.label)}</div>`;
                const rows = ev.instances.map(inst => row(`${inst.label} (${fmtPct(inst.multiplier * 100)}%)`, fmtInt(inst.dmg))).join('');
                return head + rows;
            }).join('');
            let zoneRows = '';
            if (b) {
                if (b.hasAtk) zoneRows += row('ATK Used', fmtInt(b.atk));
                if (b.hasHp) zoneRows += row('HP Used', fmtInt(b.hp));
                if (b.hasDef) zoneRows += row('DEF Used', fmtInt(b.def));
                if (b.hasElation) {
                    zoneRows += row('Elation Stat Used', `${fmtPct(b.elation)}%`);
                    zoneRows += row(`${b.pocketLabel} Zone`, `${fmtPct(b.pocketStacks)} stacks = ×${b.pocketMult.toFixed(3)}`);
                }
                zoneRows += row('CRIT Rate', `${fmtPct(b.critRate)}%`);
                zoneRows += row('CRIT DMG', `${fmtPct(b.critDmgTotal)}%`);
                zoneRows += row('CRIT Zone (avg.)', `×${b.critMult.toFixed(3)}`);
                zoneRows += row('Vulnerability', `+${fmtPct(b.vuln)}%`);
                zoneRows += row('Enemy RES after RES PEN', `${fmtPct(b.enemyRes)}%`);
                zoneRows += row('RES Multiplier', `×${b.resPenMult.toFixed(3)} (${fmtPct(b.resPen)}% RES PEN)`);
            }
            const noteRows = b ? (b.notes || []).map(n => `<div class="bd-note">${escapeHtml(n)}</div>`).join('') : '';
            const subText = events.length === 0 ? 'No action in Cycle 0 (needs SPD above 66.7 or action advance)' : `${events.length} action${events.length > 1 ? 's' : ''} in Cycle 0 (150 AV)`;
            return `
                <div class="result-card">
                    <div class="result-head">
                        <div>
                            <div class="result-name">${escapeHtml(r.name)}</div>
                            <div class="result-ability">${escapeHtml(r.defName)}</div>
                        </div>
                        <div class="result-damage">${fmtInt(r.total)}</div>
                    </div>
                    <div class="result-sub">${subText}</div>
                    <details class="result-details">
                        <summary>View rotation and breakdown</summary>
                        ${rotationRows ? `<div class="bd-section">
                            <div class="bd-note" style="font-weight:600;">Rotation (time · source · ability)</div>
                            ${rotationRows}
                            <div class="bd-total"><span>Total / Cycle 0 (150 AV)</span><strong>${fmtInt(r.total)}</strong></div>
                        </div>` : ''}
                        ${instanceRows ? `<div class="bd-section">
                            <div class="bd-note" style="font-weight:600;">Damage instances</div>
                            ${instanceRows}
                        </div>` : ''}
                        ${zoneRows || noteRows ? `<div class="bd-section">
                            ${b ? '<div class="bd-note" style="font-weight:600;">Last action zones</div>' : ''}
                            ${zoneRows}
                            ${noteRows}
                        </div>` : ''}
                    </details>
                </div>
            `;
        }).join('');

        const notesHtml = (sim.notes || []).map(n => `<div class="bd-note">${escapeHtml(n)}</div>`).join('');
        resultsGrid.innerHTML += `<div class="result-card" style="grid-column: 1 / -1;"><div class="result-name">Simulation Rules</div><details class="result-details" open><summary>Cycle simulation assumptions</summary><div class="bd-section">${notesHtml}</div></details></div>`;
    }

    function renderNewCharSetupCards() {
        const host = document.getElementById('newCharSetupCards');
        if (!host) return;
        const defs = Object.values(CHARACTER_DEFS).filter(def => def.nonElation);
        host.innerHTML = defs.map(def => {
            const p = CHAR_PREFIX[def.key];
            const b = def.baseStats;
            const field = (id, label, value, step, extra) => `<div class="calc-field"><label for="${p}${id}">${label}</label><input type="number" id="${p}${id}" value="${value}" step="${step}"${extra || ''}></div>`;
            const fields = [
                field('Level', 'Level', b.level, 1),
                `<div class="calc-field"><label for="${p}Eidolon">Eidolon</label><select id="${p}Eidolon" class="calc-select">${[0, 1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === 0 ? 'selected' : ''}>E${n}</option>`).join('')}</select></div>`,
                field('Spd', 'SPD', b.spd, '0.1'),
                field('CritRate', 'CRIT Rate (%)', b.critRate, '0.1'),
                field('CritDmg', 'CRIT DMG (%)', b.critDmg, '0.1'),
                field('Atk', 'ATK', b.atk, 1),
                field('EnergyRegen', 'Energy Regen Rate (%)', 100, '0.1')
            ];
            if (def.usesHp) fields.push(field('Hp', 'Max HP', b.hp, 1));
            return `<section id="${p}ConfigSection" class="card hidden char-setup-card" data-setup-key="${def.key}">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem; margin-bottom: 0.4rem;">
                    <h2 class="calc-section-title" style="margin-bottom: 0;">${escapeHtml(def.displayName)} — Setup</h2>
                    <button type="button" class="btn secondary load-char-stats" data-key="${def.key}" style="padding: 0.5rem 1rem; font-size: 0.85rem;">Load Stats From Roster</button>
                </div>
                <p class="calc-hint" id="${p}StatSource">Stats are pre-filled from your roster when available. You can edit every value.</p>
                <div class="calc-grid">${fields.join('')}</div>
                <p class="calc-hint" style="margin-top: 0.9rem; margin-bottom: 0;">${escapeHtml(def.setupNotes || '')}</p>
            </section>`;
        }).join('');
    }
    renderNewCharSetupCards();

    // ===== Events =====
    function onConfigChange() {
        updateTeamBuffVisibility();
        if (hasCalculated) calculateAndRender();
    }

    if (calcBtn) {
        calcBtn.addEventListener('click', () => {
            hasCalculated = true;
            calculateAndRender();
        });
    }

    document.querySelectorAll('.load-char-stats').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.key;
            prefillCharacter(key);
            onConfigChange();
        });
    });

    const eidolonSelect = $('ygEidolon');
    if (eidolonSelect) {
        eidolonSelect.addEventListener('change', () => {
            const eid = Number(eidolonSelect.value) || 0;
            const mm = $('ygMerrymaking');
            if (mm) {
                const current = parseFloat(mm.value);
                const val = Number.isFinite(current) ? current : 0;
                if (eid >= 6 && val === 0) mm.value = '25';
                if (eid < 6 && val === 25) mm.value = '0';
            }
        });
    }

    const CONFIG_INPUT_IDS = [
        'ygLevel', 'ygEidolon', 'ygSpd', 'ygCritRate', 'ygCritDmg', 'ygAtk', 'ygBaseElation', 'ygRelicElation',
        'ygLcElation', 'ygMerrymaking', 'ygEnergyRegen',
        'swLevel', 'swEidolon', 'swSpd', 'swCritRate', 'swCritDmg', 'swAtk', 'swElation', 'swMmr', 'swEnergyRegen',
        'spLevel', 'spEidolon', 'spSpd', 'spCritRate', 'spCritDmg', 'spAtk', 'spElation', 'spEngagement', 'spEnergyRegen',
        'peLevel', 'peEidolon', 'peSpd', 'peCritRate', 'peCritDmg', 'peDef', 'peElation', 'peEnergyRegen',
        'avLevel', 'avEidolon', 'avSpd', 'avCritRate', 'avCritDmg', 'avAtk', 'avElation', 'avEnergyRegen',
        'evLevel', 'evEidolon', 'evSpd', 'evCritRate', 'evCritDmg', 'evAtk', 'evElation', 'evEnergyRegen',
        'mcLevel', 'mcEidolon', 'mcSpd', 'mcCritRate', 'mcCritDmg', 'mcAtk', 'mcElation', 'mcEnergyRegen',
        'ahLevel', 'ahEidolon', 'ahSpd', 'ahCritRate', 'ahCritDmg', 'ahAtk', 'ahElation', 'ahEnergyRegen',
        'hnLevel', 'hnEidolon', 'hnSpd', 'hnCritRate', 'hnCritDmg', 'hnAtk', 'hnEnergyRegen',
        'cyLevel', 'cyEidolon', 'cySpd', 'cyCritRate', 'cyCritDmg', 'cyAtk', 'cyHp', 'cyEnergyRegen',
        'dhLevel', 'dhEidolon', 'dhSpd', 'dhCritRate', 'dhCritDmg', 'dhAtk', 'dhEnergyRegen',
        'cdLevel', 'cdEidolon', 'cdSpd', 'cdCritRate', 'cdCritDmg', 'cdAtk', 'cdEnergyRegen',
        'phLevel', 'phEidolon', 'phSpd', 'phCritRate', 'phCritDmg', 'phAtk', 'phEnergyRegen',
        'anLevel', 'anEidolon', 'anSpd', 'anCritRate', 'anCritDmg', 'anAtk', 'anEnergyRegen',
        'thLevel', 'thEidolon', 'thSpd', 'thCritRate', 'thCritDmg', 'thAtk', 'thEnergyRegen',
        'skLevel', 'skEidolon', 'skSpd', 'skCritRate', 'skCritDmg', 'skAtk', 'skEnergyRegen',
        'suLevel', 'suEidolon', 'suSpd', 'suCritRate', 'suCritDmg', 'suAtk', 'suEnergyRegen',
        'huLevel', 'huEidolon', 'huSpd', 'huCritRate', 'huCritDmg', 'huAtk', 'huHp', 'huEnergyRegen',
        'enemyLevel', 'enemyBaseRes', 'enemyExtraDefIgnore', 'enemyExtraVuln', 'enemyExtraResPen', 'enemyDmgReduction'
    ];
    CONFIG_INPUT_IDS.forEach(id => {
        const node = $(id);
        if (!node) return;
        node.addEventListener('input', onConfigChange);
        node.addEventListener('change', onConfigChange);
    });

    // ===== Init =====
    async function init() {
        showRosterNotice('Loading your Honkai: Star Rail roster...', false);
        let cache = readRosterCache();
        if (!cache) {
            cache = await fetchRosterFromApi();
            if (cache && Array.isArray(cache.characters) && cache.characters.length > 0) {
                writeRosterCache(cache);
            }
        }

        if (cache && Array.isArray(cache.characters) && cache.characters.length > 0) {
            roster = cache.characters;
            team.forEach(slot => {
                if (slot.rosterIdx < 0 || slot.rosterIdx >= roster.length) slot.rosterIdx = -1;
            });
            hideRosterNotice();
        } else {
            roster = [];
            team.forEach(slot => { slot.rosterIdx = -1; });
            showRosterNotice('No roster found. Open the main page, load your Honkai: Star Rail roster, then come back here. <a href="index.html" style="color: var(--primary); font-weight: 600;">Go to the roster page</a>', true);
        }

        renderTeamSlots();
        Object.keys(CHARACTER_DEFS).forEach(key => prefillCharacter(key));
        updateTeamBuffVisibility();
    }

    init();
});
