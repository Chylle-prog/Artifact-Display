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
    const DEFAULT_BANGER_STACKS = 20; // Default Certified Banger stacks for all Elation characters
    const DEFAULT_AHA_PUNCHLINE = 20; // Default Punchline counted during an Aha Instant
    const DEFAULT_CURRENT_PUNCHLINE = 10;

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
                skill: { label: 'Elation Skill' },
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
                elation: { label: 'Elation Skill (Honkai-DMG Demo)' },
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
                elation: { label: 'Elation Skill' },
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
                elation: { label: 'Elation Skill (no damage)' },
                ult: { label: 'Ultimate (no damage)' }
            }
        }
    };

    const CHAR_PREFIX = { yaoguang: 'yg', silverwolf: 'sw', sparxie: 'sp', pearl: 'pe' };
    const CHAR_STAT_IDS = {
        yaoguang: { level: 'ygLevel', eidolon: 'ygEidolon', spd: 'ygSpd', critRate: 'ygCritRate', critDmg: 'ygCritDmg', atk: 'ygAtk', source: 'ygStatSource' },
        silverwolf: { level: 'swLevel', eidolon: 'swEidolon', spd: 'swSpd', critRate: 'swCritRate', critDmg: 'swCritDmg', atk: 'swAtk', source: 'swStatSource' },
        sparxie: { level: 'spLevel', eidolon: 'spEidolon', spd: 'spSpd', critRate: 'spCritRate', critDmg: 'spCritDmg', atk: 'spAtk', source: 'spStatSource' },
        pearl: { level: 'peLevel', eidolon: 'peEidolon', spd: 'peSpd', critRate: 'peCritRate', critDmg: 'peCritDmg', def: 'peDef', source: 'peStatSource' }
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
        const blank = () => Array.from({ length: 4 }, () => ({ rosterIdx: -1, ability: 'skill' }));
        try {
            const saved = JSON.parse(localStorage.getItem('hsr_damage_team') || 'null');
            if (Array.isArray(saved) && saved.length === 4) {
                return saved.map(s => ({
                    rosterIdx: Number.isInteger(s && s.rosterIdx) ? s.rosterIdx : -1,
                    ability: ['basic', 'skill', 'elation', 'enhancedBasic', 'ult'].includes(s && s.ability) ? s.ability : 'skill'
                }));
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
            let spd, critRate, critDmg, atk, def;
            for (const k of Object.keys(obj)) {
                const rawKey = k.toLowerCase();
                const key = rawKey.replace(/[\s_]/g, '');
                if (key === 'spd' || key === 'speed') spd = parseStatEntry(obj[k], false);
                else if (key === 'critrate' || key === 'cr') critRate = parseStatEntry(obj[k], true);
                else if (key === 'critdmg' || key === 'critdamage' || key === 'cd') critDmg = parseStatEntry(obj[k], true);
                else if ((key === 'atk' || key === 'attack') && !rawKey.includes('%')) atk = parseStatEntry(obj[k], false);
                else if ((key === 'def' || key === 'defense') && !rawKey.includes('%')) def = parseStatEntry(obj[k], false);
            }
            if ([spd, critRate, critDmg, atk, def].some(v => v !== undefined)) {
                return { spd, critRate, critDmg, atk, def };
            }
        }
        if (Array.isArray(char.properties) && char.properties.length > 0) {
            let spd, critRate, critDmg, atk, def;
            for (const p of char.properties) {
                const rawName = p.name || p.property_name || (typeof p.property_type === 'string' ? p.property_type : '');
                const key = normalizeName(rawName);
                if (!key) continue;
                const val = p.value !== undefined ? p.value : (p.display !== undefined ? p.display : p.val);
                if (key === 'spd' || key === 'speed') spd = parseStatEntry(val, false);
                else if (key === 'critrate') critRate = parseStatEntry(val, true);
                else if (key === 'critdmg' || key === 'critdamage') critDmg = parseStatEntry(val, true);
                else if ((key === 'atk' || key === 'attack') && !String(rawName).includes('%')) atk = parseStatEntry(val, false);
                else if ((key === 'def' || key === 'defense') && !String(rawName).includes('%')) def = parseStatEntry(val, false);
            }
            if ([spd, critRate, critDmg, atk, def].some(v => v !== undefined)) {
                return { spd, critRate, critDmg, atk, def };
            }
        }
        return null;
    }

    function sumRelicStats(char) {
        const out = { spd: 0, critRate: 0, critDmg: 0, atkFlat: 0, atkPct: 0, defFlat: 0, defPct: 0 };
        const allRelics = [...(char.relics || []), ...(char.ornaments || [])];
        const addProp = (name, val) => {
            const rawName = String(name || '');
            const key = normalizeName(rawName);
            const n = parseNum(val);
            if (!key || !Number.isFinite(n)) return;
            if (key === 'spd' || key === 'speed') out.spd += n;
            else if (key.includes('critrate')) out.critRate += n;
            else if (key.includes('critdmg') || key.includes('critdamage')) out.critDmg += n;
            else if (key === 'atk' || key === 'attack') {
                if (rawName.includes('%')) out.atkPct += n;
                else out.atkFlat += n;
            } else if (key === 'def' || key === 'defense') {
                if (rawName.includes('%')) out.defPct += n;
                else out.defFlat += n;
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
            def: base.def * (1 + ((trace.defPct || 0) + relic.defPct) / 100) + relic.defFlat
        };
        const traceAuto = def.traceCritDmgAuto || 0;
        const traceNote = traceAuto ? ` The +${traceAuto}% CRIT DMG trace is added automatically in the formula.` : '';

        const total = readTotalStats(char);
        const hasTotal = total && [total.spd, total.critRate, total.critDmg, total.atk, total.def].some(v => v !== undefined);
        if (hasTotal) {
            const totalCritDmg = total.critDmg !== undefined ? total.critDmg : fallback.critDmg;
            return {
                level,
                eidolon,
                spd: total.spd !== undefined ? total.spd : fallback.spd,
                critRate: total.critRate !== undefined ? total.critRate : fallback.critRate,
                critDmg: Math.max(0, totalCritDmg - traceAuto),
                atk: total.atk !== undefined ? total.atk : fallback.atk,
                def: total.def !== undefined ? total.def : fallback.def,
                sourceNote: 'Pre-filled from your roster total stats.' + traceNote + ' You can edit every value.'
            };
        }

        const hasRelic = relic.spd > 0 || relic.critRate > 0 || relic.critDmg > 0 || relic.atkFlat > 0 || relic.atkPct > 0 || relic.defFlat > 0 || relic.defPct > 0;
        return {
            level,
            eidolon,
            spd: fallback.spd,
            critRate: fallback.critRate,
            critDmg: fallback.critDmg,
            atk: fallback.atk,
            def: fallback.def,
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
        if (key === 'yaoguang') {
            const mm = $('ygMerrymaking');
            if (mm) mm.value = extracted.eidolon >= 6 ? '25' : '0';
        }
        if (sourceEl) sourceEl.textContent = extracted.sourceNote;
    }

    // ===== Team slot UI =====
    function buildAbilityOptions(def, current) {
        const abilities = def ? def.abilities : {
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
            const defaultAbility = def ? Object.keys(def.abilities)[0] : 'skill';
            const selectedAbility = (def && def.abilities[slot.ability]) ? slot.ability : defaultAbility;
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
                    <select class="calc-select slot-ability-select" data-slot="${i}" ${char ? '' : 'disabled'}>
                        ${buildAbilityOptions(def, selectedAbility)}
                    </select>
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

        teamSlotsEl.querySelectorAll('.slot-ability-select').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const i = Number(e.currentTarget.dataset.slot);
                team[i].ability = e.currentTarget.value;
                saveTeamState();
                onConfigChange();
            });
        });
    }

    // ===== Inputs =====
    function getTeamSettings() {
        return {
            bangerStacks: Math.max(0, readNum('teamCertifiedBanger', DEFAULT_BANGER_STACKS)),
            ahaPunchline: Math.max(0, readNum('teamAhaPunchline', DEFAULT_AHA_PUNCHLINE)),
            currentPunchline: Math.max(0, readNum('teamCurrentPunchline', DEFAULT_CURRENT_PUNCHLINE)),
            ygUltResPen: readChecked('chkUltResPen'),
            ygSkillVuln: readChecked('chkSkillVuln'),
            ygZone: readChecked('chkYgZone'),
            greatBoon: readChecked('chkGreatBoon'),
            skillSp: readChecked('chkSkillSp'),
            sparxieA6: readChecked('chkSparxieA6')
        };
    }

    function getEnemySettings() {
        return {
            level: Math.max(1, readNum('enemyLevel', 80)),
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
        const resPen = clamp(resPenPct / 100, 0, 1);
        const dmgRedMult = 1 - clamp(enemy.dmgReduction / 100, 0, 1);
        return {
            critRate: cr * 100, critDmgTotal, critMult, vulnMult,
            defIgnore: defIgn * 100, defMult, resPen: resPen * 100,
            resPenMult: 1 - resPen, dmgRedMult
        };
    }

    function computeTeamContext(entries, cfgs, teamCfg, enemy) {
        const has = (k) => entries.some(e => e.def.key === k);
        const eid = (k) => (has(k) ? cfgs[k].eidolon : 0);
        const elationCount = entries.length;
        const charCtx = {};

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
            } else {
                const defTrace = cfg.def >= 2400 ? 32 + Math.min(Math.floor((cfg.def - 2400) / 100), 36) * 3 : 0;
                const value = cfg.elation + 10 + defTrace;
                parts.push({ label: 'Elation (base + relics + LC)', value: `${fmtPct(cfg.elation)}%` });
                parts.push({ label: 'Minor traces', value: '+10%' });
                parts.push({ label: `DEF trace A2 (DEF ${fmtInt(cfg.def)})`, value: `+${fmtPct(defTrace)}%` });
                charCtx[key] = { def: e.def, cfg, elation: value, elationParts: parts };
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

        // Step 4: team-wide damage buffs
        const vulnerability = enemy.extraVuln
            + (has('yaoguang') && teamCfg.ygSkillVuln ? ELATION_SKILL_VULN : 0)
            + (has('silverwolf') && eid('silverwolf') >= 1 ? 20 : 0);
        const sparxieE1 = (has('sparxie') && eid('sparxie') >= 1)
            ? Math.min(teamCfg.currentPunchline * 1.5, 15)
            : 0;
        const resPenBase = enemy.extraResPen
            + (has('yaoguang') && teamCfg.ygUltResPen ? ULT_RES_PEN : 0)
            + (has('silverwolf') && eid('silverwolf') >= 6 ? 20 : 0)
            + (has('pearl') && eid('pearl') >= 6 ? 20 : 0)
            + sparxieE1;
        const defIgnoreElation = enemy.extraDefIgnore + (has('yaoguang') && eid('yaoguang') >= 1 ? 20 : 0);
        const defIgnoreNormal = enemy.extraDefIgnore;
        const merrymakingTeam = (has('pearl') && eid('pearl') >= 2) ? 15 : 0;
        const critDmgTeam = (has('sparxie') && teamCfg.sparxieA6)
            ? Math.min(teamCfg.currentPunchline * 8, 80)
            : 0;

        return {
            charCtx,
            vulnerability,
            resPenBase,
            defIgnoreElation,
            defIgnoreNormal,
            merrymakingTeam,
            critDmgTeam,
            ygZoneBuff,
            bangerStacks: teamCfg.bangerStacks,
            ahaPunchline: teamCfg.ahaPunchline,
            currentPunchline: teamCfg.currentPunchline,
            hasYg: has('yaoguang'),
            ygElation: has('yaoguang') ? charCtx.yaoguang.elation : 0,
            greatBoon: has('yaoguang') && teamCfg.greatBoon,
            skillSp: teamCfg.skillSp,
            elationCount
        };
    }

    function calculateCharacter(entry, cfg, ctx, enemy) {
        const key = entry.def.key;
        const def = entry.def;
        const ability = entry.ability;
        const abilityLabel = (def.abilities[ability] && def.abilities[ability].label) || ability;
        const level = cfg.level || 80;
        const elation = ctx.charCtx[key].elation;
        const notes = [];
        const instances = [];
        let noDamage = false;
        let isAttack = true;

        // CRIT stats: build stats + permanent traces + team buffs + Silver Wolf Hidden MMR
        let critRateUsed = cfg.critRate;
        let critDmgTotal = cfg.critDmg
            + (key === 'yaoguang' ? YG_TRACE_CRIT_DMG : 0)
            + ctx.critDmgTeam
            + (key === 'sparxie' && cfg.eidolon >= 2 ? 40 : 0);
        if (key === 'silverwolf') {
            const mmr = cfg.mmr || 0;
            const rateNeeded = Math.max(0, 100 - critRateUsed);
            const rateFromMmr = Math.min(mmr * 0.40, rateNeeded);
            critRateUsed += rateFromMmr;
            const ptsForRate = rateFromMmr > 0 ? rateFromMmr / 0.40 : 0;
            const remainingPts = Math.max(0, mmr - ptsForRate);
            critDmgTotal += remainingPts * 0.80;
        }

        const resPen = ctx.resPenBase + (key === 'sparxie' && cfg.eidolon >= 6 ? 20 : 0);
        let merrymaking = ctx.merrymakingTeam + (key === 'yaoguang' ? cfg.merrymaking : 0);

        const elationZones = computeZones(critRateUsed, critDmgTotal, enemy, ctx.vulnerability, resPen, ctx.defIgnoreElation, level);
        const normalZones = computeZones(critRateUsed, critDmgTotal, enemy, ctx.vulnerability, resPen, ctx.defIgnoreNormal, level);

        const cbMult = computePunchlineZone(ctx.bangerStacks);
        let pocketLabel = 'Certified Banger';
        let pocketStacks = ctx.bangerStacks;
        let pocketMult = cbMult;

        const addElation = (label, multiplier, opts = {}) => {
            const el = opts.elation !== undefined ? opts.elation : elation;
            const zoneMult = opts.zoneMult !== undefined ? opts.zoneMult : pocketMult;
            const mm = opts.merrymaking !== undefined ? opts.merrymaking : merrymaking;
            const base = multiplier * ELATION_BASE * (1 + el / 100);
            const dmg = base * (1 + mm / 100) * zoneMult
                * elationZones.vulnMult * elationZones.critMult * elationZones.defMult
                * elationZones.resPenMult * elationZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'elation', dmg, elationUsed: el });
        };
        const addAtk = (label, multiplier) => {
            const base = multiplier * cfg.atk;
            const dmg = base * normalZones.vulnMult * normalZones.critMult * normalZones.defMult
                * normalZones.resPenMult * normalZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'atk', dmg });
        };
        const addDef = (label, multiplier) => {
            const base = multiplier * cfg.def;
            const dmg = base * normalZones.vulnMult * normalZones.critMult * normalZones.defMult
                * normalZones.resPenMult * normalZones.dmgRedMult;
            instances.push({ label, multiplier, type: 'def', dmg });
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
            if (ability === 'basic') {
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
                let pStacks = ctx.ahaPunchline;
                if (cfg.eidolon >= 4) {
                    pocketLabel = 'Punchline (E4 ×5)';
                    pStacks = ctx.ahaPunchline * 5;
                } else {
                    pocketLabel = 'Punchline';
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
            if (ability === 'basic') {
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
                pocketLabel = 'Punchline';
                pocketStacks = ctx.ahaPunchline;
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

        const total = instances.reduce((sum, i) => sum + (Number.isFinite(i.dmg) ? i.dmg : 0), 0);
        const hasElation = instances.some(i => i.type === 'elation');
        const hasAtk = instances.some(i => i.type === 'atk');
        const hasDef = instances.some(i => i.type === 'def');

        return {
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
                elation,
                elationParts: ctx.charCtx[key].elationParts,
                atk: cfg.atk,
                def: cfg.def,
                critRate: elationZones.critRate,
                critDmgTotal: elationZones.critDmgTotal,
                critMult: elationZones.critMult,
                vuln: ctx.vulnerability,
                defMultElation: elationZones.defMult,
                defIgnoreElation: elationZones.defIgnore,
                defMultNormal: normalZones.defMult,
                defIgnoreNormal: normalZones.defIgnore,
                resPen: elationZones.resPen,
                resPenMult: elationZones.resPenMult,
                dmgRedMult: elationZones.dmgRedMult,
                merrymaking,
                pocketLabel,
                pocketStacks,
                pocketMult,
                notes
            }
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
            const ability = def && !def.abilities[slot.ability] ? Object.keys(def.abilities)[0] : slot.ability;
            return {
                slot: i,
                char,
                name: char ? getCharName(char) : '',
                ability,
                def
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
        const ctx = computeTeamContext(entries, cfgs, teamCfg, enemy);

        const results = [];
        entries.forEach(entry => {
            const cfg = cfgs[entry.def.key];
            const result = calculateCharacter(entry, cfg, ctx, enemy);
            results.push(result);
            const slotDmg = $(`slotDamage${entry.slot}`);
            if (slotDmg) {
                if (result.breakdown.noDamage) {
                    slotDmg.innerHTML = `<div class="slot-dmg-value">—</div><div class="slot-dmg-label">No DMG</div>`;
                } else {
                    slotDmg.innerHTML = `<div class="slot-dmg-value">${fmtInt(result.total)}</div><div class="slot-dmg-label">Avg. DMG</div>`;
                }
            }
        });

        renderResults(results, ctx);
        hasCalculated = true;
    }

    function renderResults(results, ctx) {
        resultsSection.classList.remove('hidden');

        const chips = [];
        results.forEach(r => {
            chips.push(`<div class="calc-chip"><span>${escapeHtml(r.charName)} Elation</span><strong>${fmtPct(r.breakdown.elation)}%</strong></div>`);
        });
        if (ctx.hasYg && ctx.ygZoneBuff > 0) {
            chips.push(`<div class="calc-chip"><span>Skill Zone Team Buff</span><strong>+${fmtPct(ctx.ygZoneBuff)}% Elation</strong></div>`);
        }
        resultsSummary.innerHTML = chips.join('');

        resultsGrid.innerHTML = results.map(r => {
            const b = r.breakdown;
            const row = (label, value) => `<div class="bd-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
            const instanceRows = r.instances.map(inst => row(`${inst.label} (${fmtPct(inst.multiplier * 100)}%)`, fmtInt(inst.dmg))).join('');
            let zoneRows = '';

            if (b.hasAtk) zoneRows += row('ATK Used', fmtInt(b.atk));
            if (b.hasDef) zoneRows += row('DEF Used', fmtInt(b.def));
            if (b.hasElation) {
                zoneRows += row('Elation Stat Used', `${fmtPct(b.elation)}%`);
                (b.elationParts || []).forEach(p => zoneRows += row(`Elation build — ${p.label}`, p.value));
                if (Math.abs(b.merrymaking) > 1e-9) zoneRows += row('Merrymaking', `+${fmtPct(b.merrymaking)}%`);
                zoneRows += row(`${b.pocketLabel} Zone`, `${fmtPct(b.pocketStacks)} stacks = ×${b.pocketMult.toFixed(3)}`);
            }
            zoneRows += row('CRIT Rate', `${fmtPct(b.critRate)}%`);
            zoneRows += row('CRIT DMG', `${fmtPct(b.critDmgTotal)}%`);
            zoneRows += row('CRIT Zone (avg.)', `×${b.critMult.toFixed(3)}`);
            zoneRows += row('Vulnerability', `+${fmtPct(b.vuln)}%`);

            const bothDef = b.hasElation && (b.hasAtk || b.hasDef) && Math.abs(b.defIgnoreElation - b.defIgnoreNormal) > 1e-9;
            if (bothDef) {
                zoneRows += row('DEF Zone (Elation DMG)', `×${b.defMultElation.toFixed(3)} (ignore ${fmtPct(b.defIgnoreElation)}%)`);
                zoneRows += row('DEF Zone (ATK / DEF DMG)', `×${b.defMultNormal.toFixed(3)} (ignore ${fmtPct(b.defIgnoreNormal)}%)`);
            } else if (b.hasElation) {
                zoneRows += row('DEF Zone', `×${b.defMultElation.toFixed(3)} (ignore ${fmtPct(b.defIgnoreElation)}%)`);
            } else {
                zoneRows += row('DEF Zone', `×${b.defMultNormal.toFixed(3)} (ignore ${fmtPct(b.defIgnoreNormal)}%)`);
            }

            zoneRows += row('RES PEN Zone', `×${b.resPenMult.toFixed(3)} (${fmtPct(b.resPen)}%)`);
            zoneRows += row('DMG Reduction Zone', `×${b.dmgRedMult.toFixed(3)}`);

            const noteRows = (b.notes || []).map(n => `<div class="bd-note">${escapeHtml(n)}</div>`).join('');
            const subText = b.noDamage
                ? 'No DMG — see note'
                : (b.hasElation && !b.hasAtk && !b.hasDef ? 'Average Elation DMG' : 'Average DMG');

            return `
                <div class="result-card">
                    <div class="result-head">
                        <div>
                            <div class="result-name">${escapeHtml(r.charName)}</div>
                            <div class="result-ability">${escapeHtml(r.abilityLabel)}</div>
                        </div>
                        <div class="result-damage">${b.noDamage ? '—' : fmtInt(r.total)}</div>
                    </div>
                    <div class="result-sub">${subText}</div>
                    <details class="result-details">
                        <summary>View breakdown</summary>
                        ${instanceRows ? `<div class="bd-section">
                            ${instanceRows}
                            <div class="bd-total"><span>Total</span><strong>${fmtInt(r.total)}</strong></div>
                        </div>` : ''}
                        <div class="bd-section">
                            ${zoneRows}
                            ${noteRows}
                        </div>
                    </details>
                </div>
            `;
        }).join('');
    }

    // ===== Events =====
    function onConfigChange() {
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
        'teamCertifiedBanger', 'teamAhaPunchline', 'teamCurrentPunchline',
        'chkUltResPen', 'chkSkillVuln', 'chkYgZone', 'chkGreatBoon', 'chkSkillSp', 'chkSparxieA6',
        'ygLevel', 'ygEidolon', 'ygSpd', 'ygCritRate', 'ygCritDmg', 'ygAtk', 'ygBaseElation', 'ygRelicElation',
        'ygLcElation', 'ygMerrymaking',
        'swLevel', 'swEidolon', 'swSpd', 'swCritRate', 'swCritDmg', 'swAtk', 'swElation', 'swMmr',
        'spLevel', 'spEidolon', 'spSpd', 'spCritRate', 'spCritDmg', 'spAtk', 'spElation', 'spEngagement',
        'peLevel', 'peEidolon', 'peSpd', 'peCritRate', 'peCritDmg', 'peDef', 'peElation',
        'enemyLevel', 'enemyExtraDefIgnore', 'enemyExtraVuln', 'enemyExtraResPen', 'enemyDmgReduction'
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
    }

    init();
});
