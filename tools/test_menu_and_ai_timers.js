/**
 * Automated Verification Test for In-Game Menu / Resume and AI Attack Delay Timers
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('=== Running Menu Resume & AI Attack Timers Test ===');

// Setup mock DOM & Three.js environment
class MockElement {
    constructor(id = '', tagName = 'div') {
        this.id = id;
        this.tagName = tagName;
        this.style = { display: 'none' };
        this.children = [];
        this.classList = {
            add: (c) => this._classes.add(c),
            remove: (c) => this._classes.delete(c),
            toggle: (c, v) => v ? this._classes.add(c) : this._classes.delete(c),
            contains: (c) => this._classes.has(c)
        };
        this._classes = new Set();
        this.innerHTML = '';
        this.textContent = '';
        this.value = 'medium';
    }
    addEventListener() {}
    removeEventListener() {}
    getContext() {
        return {
            clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {},
            arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, closePath() {},
            save() {}, restore() {}, setLineDash() {}
        };
    }
    appendChild(c) { this.children.push(c); return c; }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    closest() { return null; }
}

const elements = {
    'start-menu': new MockElement('start-menu'),
    'ingame-pause-modal': new MockElement('ingame-pause-modal'),
    'start-card': new MockElement('start-card'),
    'resume-game-btn': new MockElement('resume-game-btn'),
    'pause-players-list': new MockElement('pause-players-list'),
    'match-clock': new MockElement('match-clock'),
    'tactical-message': new MockElement('tactical-message'),
    'resource-display': new MockElement('resource-display'),
    'generals-command-bar': new MockElement('generals-command-bar'),
    'cb-squad-container': new MockElement('cb-squad-container'),
    'cb-active-cards-bar': new MockElement('cb-active-cards-bar'),
    'cb-watermark-logo': new MockElement('cb-watermark-logo'),
    'generals-powers-column': new MockElement('generals-powers-column'),
    'btn-repair': new MockElement('btn-repair'),
    'btn-sell': new MockElement('btn-sell')
};

class MockVector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new MockVector3(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
    normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    lengthSq() { return this.x*this.x + this.y*this.y + this.z*this.z; }
    length() { return Math.sqrt(this.lengthSq()); }
    multiplyScalar(s) { this.x*=s; this.y*=s; this.z*=s; return this; }
    addVectors(a,b) { this.x=a.x+b.x; this.y=a.y+b.y; this.z=a.z+b.z; return this; }
    distanceToSquared(v) { const dx=this.x-v.x, dy=this.y-v.y, dz=this.z-v.z; return dx*dx+dy*dy+dz*dz; }
}

elements['zh-options-modal'] = new MockElement('zh-options-modal');
elements['zh-options-modal'].hidden = true;

const keyListeners = [];

const mockWindow = {
    addEventListener: (event, handler) => {
        if (event === 'keydown') keyListeners.push(handler);
    },
    removeEventListener: () => {},
    getComputedStyle: (el) => el.style,
    innerWidth: 1920,
    innerHeight: 1080,
    mpSlots: [],
    spSlots: []
};

const mockDocument = {
    getElementById: (id) => elements[id] || (elements[id] = new MockElement(id)),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => new MockElement('', tag),
    activeElement: null,
    body: new MockElement('body', 'body')
};

const mockTHREE = {
    Vector3: MockVector3,
    Vector2: class { constructor(x=0,y=0){this.x=x;this.y=y;} },
    Raycaster: class { setFromCamera(){} intersectObjects(){return [];} },
    LineDashedMaterial: class {},
    BufferGeometry: class { setFromPoints(){return this;} },
    Line: class { constructor(){this.position=new MockVector3();} }
};

// Read assembled files
const code11 = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '11_sidebar.js'), 'utf8');
const code13 = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '13_ai.js'), 'utf8');

const sandbox = {
    window: mockWindow,
    document: mockDocument,
    THREE: mockTHREE,
    console: console,
    Math: Math,
    Date: Date,
    performance: { now: () => Date.now() },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    setInterval: setInterval,
    clearInterval: clearInterval,
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    selectedFaction: 'usa',
    playerResources: 10000,
    isMultiplayerActive: false,
    isMatchActive: false,
    matchStartTime: 0,
    units: [],
    structures: [],
    enemyUnits: [],
    enemyStructures: [],
    selectedStructure: null,
    selectedSupplyPoint: null,
    blueprintMesh: null,
    pendingSuperweapon: null,
    activeGeneralPower: null,
    attackMoveMode: false,
    guardModeActive: false,
    deselectAll: () => {
        sandbox.units.forEach(u => u.selected = false);
        sandbox.selectedStructure = null;
        sandbox.selectedSupplyPoint = null;
    },
    showNotification: () => {},
    playUSASound: () => {},
    recenterBase: () => {},
    controlGroups: {},
    playerTeamId: 1,
    aiDifficultyLevel: 'medium',
    simRandom: Math.random,
    aiDecisionTimer: 0,
    currentMapSize: 800,
    getTerrainHeight: () => 0,
    getGroundIntersectPoint: () => new MockVector3(),
    isFriendly: (a, b) => {
        const tA = a.teamId !== undefined ? a.teamId : (a.team !== undefined ? a.team : 1);
        const tB = b.teamId !== undefined ? b.teamId : (b.team !== undefined ? b.team : 2);
        return tA === tB;
    },
    getSpawnPointsForMap: () => [
        { id: 1, x: -100, z: -100 },
        { id: 2, x: 100, z: 100 },
        { id: 3, x: -100, z: 100 },
        { id: 4, x: 100, z: -100 }
    ],
    spSlots: [
        { id: 1, name: 'Player (You)', isPlayer: true, isHuman: true, active: true, team: 1, faction: 'usa', spawnId: 1, difficulty: 'medium' },
        { id: 2, name: 'AI Opponent 1', isPlayer: false, isHuman: false, active: true, team: 2, faction: 'china', spawnId: 2, difficulty: 'easy' },
        { id: 3, name: 'AI Opponent 2', isPlayer: false, isHuman: false, active: true, team: 2, faction: 'gla', spawnId: 3, difficulty: 'medium' },
        { id: 4, name: 'AI Opponent 3', isPlayer: false, isHuman: false, active: true, team: 2, faction: 'usa', spawnId: 4, difficulty: 'hard' }
    ]
};
mockWindow.spSlots = sandbox.spSlots;

const ctx = vm.createContext(sandbox);

// Execute modules
vm.runInContext(code11, ctx);
vm.runInContext(code13, ctx);

console.log('✓ Successfully loaded 11_sidebar.js and 13_ai.js in test VM');

// TEST 1: IN-GAME MENU AND RESUME BEHAVIOR
console.log('\n--- Test 1: In-Game Menu & Resume Functionality ---');
sandbox.isMatchActive = true;
sandbox.matchStartTime = Date.now();
elements['start-menu'].style.display = 'none';
elements['ingame-pause-modal'].style.display = 'none';

// Open menu via toggleInGameMenu()
sandbox.toggleInGameMenu();
if (elements['start-menu'].style.display !== 'flex' || elements['ingame-pause-modal'].style.display !== 'flex') {
    throw new Error('Test 1 Failed: toggleInGameMenu did not display pause modal when match is active!');
}
console.log('✓ toggleInGameMenu() opened in-game pause modal while match active');

// Verify player list populated
const tableHtml = elements['pause-players-list'].innerHTML;
if (!tableHtml.includes('Player (You)') || !tableHtml.includes('AI Opponent 1') || !tableHtml.includes('USA') || !tableHtml.includes('CHINA')) {
    throw new Error('Test 1 Failed: Pause modal player list did not render expected players and armies: ' + tableHtml);
}
console.log('✓ In-game pause modal table correctly rendered Player & AI commanders');

// Resume game via resumeGame()
sandbox.resumeGame();
if (elements['start-menu'].style.display !== 'none' || elements['ingame-pause-modal'].style.display !== 'none') {
    throw new Error('Test 1 Failed: resumeGame() did not close the menu!');
}
if (!sandbox.isMatchActive) {
    throw new Error('Test 1 Failed: Match was reset when closing menu!');
}
console.log('✓ resumeGame() cleanly closed modal, match state fully preserved');

// TEST 2: ESCAPE AND TAB KEY NAVIGATION
console.log('\n--- Test 2: Escape and Tab Hotkeys ---');
const triggerKey = (key) => {
    keyListeners.forEach(fn => fn({
        key: key,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        preventDefault: () => {}
    }));
};

// Press Tab while game active: should open in-game menu
triggerKey('Tab');
if (elements['start-menu'].style.display !== 'flex') {
    throw new Error('Test 2 Failed: Tab key did not open in-game menu!');
}
console.log('✓ Tab key opened in-game menu');

// Press Escape while menu is open: should resume game!
triggerKey('Escape');
if (elements['start-menu'].style.display !== 'none') {
    throw new Error('Test 2 Failed: Escape key did not close in-game menu!');
}
console.log('✓ Escape key closed in-game menu and returned to game');

// Select a unit, press Escape: current behaviour opens the options menu
// even when units remain selected (11_sidebar.js Escape handler).
sandbox.units = [{
    selected: true,
    health: 500,
    mesh: { position: new MockVector3() },
    targetPosition: new MockVector3()
}];
triggerKey('Escape');
if (elements['zh-options-modal'].hidden !== false) {
    throw new Error('Test 2 Failed: Escape with a selection did not open the options menu!');
}
if (!sandbox.units[0].selected) {
    throw new Error('Test 2 Failed: Escape deselected the unit (selection should be preserved)!');
}
console.log('\u2713 Escape opened options menu with selection preserved');

// Press Escape again: should close the options menu
triggerKey('Escape');
if (elements['zh-options-modal'].hidden !== true) {
    throw new Error('Test 2 Failed: Escape did not close the options menu!');
}
console.log('\u2713 Escape closed options menu');

// Press Escape while completely idle: should open the options menu
sandbox.units = [];
triggerKey('Escape');
if (elements['zh-options-modal'].hidden !== false) {
    throw new Error('Test 2 Failed: Escape while idle did not open the options menu!');
}
console.log('\u2713 Escape while idle opened options menu');

// Press Escape again: should close it
triggerKey('Escape');
if (elements['zh-options-modal'].hidden !== true) {
    throw new Error('Test 2 Failed: Escape did not close open options menu!');
}
console.log('\u2713 Escape toggled options menu closed');

// TEST 3: AI ATTACK DELAY TIMERS (current 13_ai.js attackDelays: Easy 135s / Medium 85s / Hard 60s)
console.log('\n--- Test 3: AI Attack Timers (Easy 135s, Medium 85s, Hard 60s) ---');

// Initialize AI commanders
sandbox.initAICommanders();
const commanders = sandbox.window.aiCommanders || sandbox.aiCommanders;
console.log(`Initialized ${Object.keys(commanders).length} AI commanders`);

// Verify difficulty assignment
const easyCmd = commanders['ai_2'];
const medCmd = commanders['ai_3'];
const hardCmd = commanders['ai_4'];

if (!easyCmd || easyCmd.difficulty !== 'easy') throw new Error('AI 2 is not easy!');
if (!medCmd || medCmd.difficulty !== 'medium') throw new Error('AI 3 is not medium!');
if (!hardCmd || hardCmd.difficulty !== 'hard') throw new Error('AI 4 is not hard!');

console.log('✓ Commanders registered with respective difficulties: Easy, Medium, Hard');

// Add discovered player base to all AI commanders
const playerBasePos = new MockVector3(-100, 0, -100);
[easyCmd, medCmd, hardCmd].forEach(c => {
    c.discoveredEnemyBases.push({
        position: playerBasePos.clone(),
        faction: 'usa',
        teamId: 1
    });
    c.discoveredEnemyTargets.push({
        netId: 'TARGET_BASE_1',
        position: playerBasePos.clone(),
        type: 'center',
        teamId: 1,
        isStructure: true
    });
});

sandbox.hostileStructures = [{
    netId: 'TARGET_BASE_1',
    position: playerBasePos,
    health: 2000,
    teamId: 1
}];
sandbox.structures = sandbox.hostileStructures;

// Create combat units for each commander
let unitSeq = 0;
const makeUnit = (ownerId, x, z) => ({
    netId: 'unit_' + (++unitSeq),
    ownerId: ownerId,
    teamId: 2,
    health: 400,
    scanRange: 15,
    isScout: false,
    combatTarget: null,
    mesh: { position: new MockVector3(x, 0, z) },
    targetPosition: new MockVector3(x, 0, z)
});

sandbox.enemyUnits = [
    makeUnit('ai_2', 100, 100), // Easy scout
    makeUnit('ai_2', 105, 105), // Easy combat tank
    makeUnit('ai_3', -100, 100), // Medium scout
    makeUnit('ai_3', -95, 105),  // Medium combat tank
    makeUnit('ai_4', 100, -100), // Hard scout
    makeUnit('ai_4', 105, -95)   // Hard combat tank
];
// Wave assembly only releases a full strike team (maxStrikeTeamSize:
// easy 5 / medium 8 / hard 11), so pad each commander to 12 combat units.
[['ai_2', 100, 100], ['ai_3', -100, 100], ['ai_4', 100, -100]].forEach(([owner, bx, bz]) => {
    for (let i = 0; i < 10; i++) sandbox.enemyUnits.push(makeUnit(owner, bx + i, bz + i));
});

// Helper to simulate time passage and AI tick
const simulateAITick = (elapsedSeconds) => {
    const fixedNow = 1000000000;
    sandbox.Date.now = () => fixedNow;
    sandbox.matchStartTime = fixedNow - (elapsedSeconds * 1000);
    [easyCmd, medCmd, hardCmd].forEach(c => {
        c.matchStartTime = sandbox.matchStartTime;
    });
    sandbox.aiDecisionTimer = 100; // Force decision execution
    sandbox.processEnemyAIEngine();
};

// Scenario A: At 50s - ALL AIs still inside their attack delay, NO attacks launched!
simulateAITick(50);
const unitEasy = sandbox.enemyUnits[1]; // Combat tank
const unitMed = sandbox.enemyUnits[3];  // Combat tank
const unitHard = sandbox.enemyUnits[5]; // Combat tank

if (unitEasy.combatTarget || unitEasy.targetPosition.distanceTo(playerBasePos) < 50) {
    throw new Error('Easy AI attacked at 50s! Delay is 135s.');
}
if (unitMed.combatTarget || unitMed.targetPosition.distanceTo(playerBasePos) < 50) {
    throw new Error('Medium AI attacked at 50s! Delay is 85s.');
}
if (unitHard.combatTarget || unitHard.targetPosition.distanceTo(playerBasePos) < 50) {
    throw new Error('Hard AI attacked at 50s! Delay is 60s.');
}
console.log('✓ At 50s: Easy (135s), Medium (85s), Hard (60s) all holding base defense, offensive suppressed');

// Scenario B: At 65s - Hard AI (60s threshold) should ATTACK, Easy & Medium still HOLD!
simulateAITick(65);
if (unitEasy.combatTarget || unitEasy.targetPosition.distanceTo(playerBasePos) < 50) {
    throw new Error('Easy AI attacked at 65s! Should hold until 135s.');
}
if (unitMed.combatTarget || unitMed.targetPosition.distanceTo(playerBasePos) < 50) {
    throw new Error('Medium AI attacked at 65s! Should hold until 85s.');
}
if (!unitHard.combatTarget && unitHard.targetPosition.distanceTo(playerBasePos) > 50) {
    throw new Error('Hard AI failed to attack after 60s expired!');
}
console.log('✓ At 65s: Hard AI unlocked and launched offensive attack wave! Easy and Medium holding defense.');

// Scenario C: At 90s - Medium AI (85s threshold) should now ALSO ATTACK! Easy still holds.
simulateAITick(90);
if (unitEasy.combatTarget || unitEasy.targetPosition.distanceTo(playerBasePos) < 50) {
    throw new Error('Easy AI attacked at 90s! Should hold until 135s.');
}
if (!unitMed.combatTarget && unitMed.targetPosition.distanceTo(playerBasePos) > 50) {
    throw new Error('Medium AI failed to attack after 85s expired!');
}
console.log('✓ At 90s: Medium AI unlocked and launched offensive assault! Easy AI still holding defense.');

// Scenario D: At 140s - Easy AI (135s threshold) should now FINALLY ATTACK!
simulateAITick(140);
if (!unitEasy.combatTarget && unitEasy.targetPosition.distanceTo(playerBasePos) > 50) {
    throw new Error('Easy AI failed to attack after 135s expired!');
}
console.log('✓ At 140s: Easy AI unlocked and launched offensive attack wave!');

console.log('\n======================================================');
console.log('✓ ALL TESTS PASSED: In-Game Menu, Esc/Tab, and AI Attack Delays verified!');
console.log('======================================================');

// Game modules register timers in the sandbox; exit explicitly so CI does not hang.
process.exit(0);
