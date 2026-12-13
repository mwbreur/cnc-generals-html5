/**
 * Build script for Command & Conquer: Generals HTML5 Edition
 * Assembles the modular source files into index.html for GitHub Pages.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execSync } = require('child_process');

function getBuildVersionLabel() {
    let commit = (process.env.GITHUB_SHA || '').trim().slice(0, 7);
    if (!commit) {
        try {
            commit = execSync('git rev-parse --short HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8').trim();
        } catch (_) {
            commit = 'local';
        }
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}Z`;
    return `${commit} · ${stamp}`;
}
const buildVersionLabel = getBuildVersionLabel();

const srcDir = path.join(__dirname, 'src');
const pagesOutput = path.join(__dirname, 'index.html');

console.log('=== Building C&C Generals HTML5 ===');
const startTime = Date.now();

// 1. Read Template, CSS, and HTML Body
const template = fs.readFileSync(path.join(srcDir, 'index_template.html'), 'utf8');
for (const marker of ['/* {{CSS_CONTENT}} */', '<!-- {{BODY_CONTENT}} -->', '// {{JS_CONTENT}}']) {
    if (!template.includes(marker)) {
        throw new Error(`Missing required template placeholder ${marker} in src/index_template.html`);
    }
}
const css = fs.readFileSync(path.join(srcDir, 'css', 'style.css'), 'utf8');
const body = fs.readFileSync(path.join(srcDir, 'html', 'body.html'), 'utf8')
    .replace(/\{\{BUILD_VERSION\}\}/g, () => buildVersionLabel);

// 2. Read and stitch handwritten JS modules (src/js) + generated data blobs (src/generated -> cached assets/data)
const jsDir = path.join(srcDir, 'js');
const genDir = path.join(srcDir, 'generated');
const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
const EXTERNAL_DATA_FILES = new Set(['02b_w3d_models.js', '07b_tournament_desert.js', '10b_cameos.js']);
const genFiles = fs.existsSync(genDir)
    ? fs.readdirSync(genDir).filter(f => f.endsWith('.js')).sort()
    : [];
const dataOutDir = path.join(__dirname, 'assets', 'data');
const dataStageDir = path.join(__dirname, 'assets', '.data-build-staging');
const dataBackupDir = path.join(__dirname, 'assets', '.data-build-backup');
const htmlStagePath = pagesOutput + '.tmp';
const generatedData = new Map();

console.log(`Assembling ${jsFiles.length} handwritten JS modules + ${genFiles.length} generated data bundles:`);
let assembledJS = '';
let fullSyntaxCheckJS = '';
const externalTags = [];
genFiles.forEach(file => {
    const filePath = path.join(genDir, file);
    const content = fs.readFileSync(filePath, 'utf8');
    fullSyntaxCheckJS += `\n// --- GENERATED DATA: ${file} ---\n` + content + '\n';
    generatedData.set(file, content);
    const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
    externalTags.push(`<script src="assets/data/${file}?v=${hash}"></script>`);
    console.log(`  ~ ${file} (${(content.length / 1024).toFixed(1)} KB -> cached assets/data/${file}?v=${hash})`);
});
jsFiles.forEach(file => {
    const filePath = path.join(jsDir, file);
    const content = fs.readFileSync(filePath, 'utf8');
    fullSyntaxCheckJS += `\n// --- MODULE: ${file} ---\n` + content + '\n';
    console.log(`  + ${file} (${(content.length / 1024).toFixed(1)} KB)`);
    assembledJS += `\n// --- MODULE: ${file} ---\n` + content + '\n';
});

// 3. Assemble the web build (CRLF-safe replacement without $ pattern interpretation)
const scriptAnchorRe = /<script>\r?\n\/\/ \{\{JS_CONTENT\}\}/;
if (!scriptAnchorRe.test(template)) {
    console.error('✗ Build FAILED: template missing <script>\\n// {{JS_CONTENT}} anchor!');
    process.exit(1);
}
const webHtml = template
    .replace('/* {{CSS_CONTENT}} */', () => css)
    .replace('<!-- {{BODY_CONTENT}} -->', () => body)
    .replace(scriptAnchorRe, () => `${externalTags.join('\n')}\n<script>\n// {{JS_CONTENT}}`)
    .replace('// {{JS_CONTENT}}', () => assembledJS);

// 4. Static lint & JavaScript syntax validation before saving
const { lintModules } = require('./tools/lint_js');
const lintRes = lintModules();
if (lintRes.errors.length > 0) {
    console.error('✗ Build FAILED due to JS lint errors:');
    lintRes.errors.forEach(e => console.error('  -', e));
    process.exit(1);
}
console.log(`✓ JS Lint PASSED (${lintRes.filesChecked} modules, ${lintRes.funcCount} top-level functions, 0 duplicates/leaks)`);

console.log('Validating JavaScript syntax with Node VM...');
try {
    new vm.Script(fullSyntaxCheckJS);
    console.log('✓ Syntax validation PASSED for the web build (0 errors)');
} catch (err) {
    console.error('✗ Build FAILED due to syntax error in assembled JS:');
    console.error(err);
    process.exit(1);
}

// 5. Validate generated data in memory before touching the previous working build.
const actualDataFiles = Array.from(generatedData.keys()).sort();
const expectedDataFiles = Array.from(EXTERNAL_DATA_FILES).sort();
if (actualDataFiles.length !== expectedDataFiles.length || actualDataFiles.some((f, i) => f !== expectedDataFiles[i])) {
    throw new Error(`Build FAILED: unexpected generated bundle list: ${JSON.stringify(actualDataFiles)}`);
}
for (const df of actualDataFiles) {
    const sz = Buffer.byteLength(generatedData.get(df), 'utf8');
    if (sz < 1024) throw new Error(`Build FAILED: generated assets/data/${df} is unexpectedly small (${sz} bytes)`);
}

// Stage and verify all outputs before replacing the previous working build.
fs.rmSync(dataStageDir, { recursive: true, force: true });
fs.rmSync(dataBackupDir, { recursive: true, force: true });
fs.mkdirSync(dataStageDir, { recursive: true });
try {
    for (const df of actualDataFiles) fs.writeFileSync(path.join(dataStageDir, df), generatedData.get(df), 'utf8');
    const stagedFiles = fs.readdirSync(dataStageDir).sort();
    if (stagedFiles.length !== expectedDataFiles.length || stagedFiles.some((f, i) => f !== expectedDataFiles[i])) {
        throw new Error(`Staged asset verification failed: ${JSON.stringify(stagedFiles)}`);
    }
    fs.writeFileSync(htmlStagePath, webHtml, 'utf8');
    const hadPreviousData = fs.existsSync(dataOutDir);
    if (hadPreviousData) fs.renameSync(dataOutDir, dataBackupDir);
    try {
        fs.renameSync(dataStageDir, dataOutDir);
        fs.renameSync(htmlStagePath, pagesOutput);
        fs.rmSync(dataBackupDir, { recursive: true, force: true });
    } catch (commitError) {
        fs.rmSync(dataOutDir, { recursive: true, force: true });
        if (hadPreviousData && fs.existsSync(dataBackupDir)) fs.renameSync(dataBackupDir, dataOutDir);
        throw commitError;
    }
} catch (error) {
    fs.rmSync(dataStageDir, { recursive: true, force: true });
    fs.rmSync(htmlStagePath, { force: true });
    throw error;
}
const duration = Date.now() - startTime;
const webSizeKB = (webHtml.length / 1024).toFixed(1);

console.log(`✓ SUCCESS: Built ${pagesOutput} (Ready for GitHub Pages!)`);
console.log(`  Web build: ${webSizeKB} KB | External bundles: ${actualDataFiles.join(', ')} | Build time: ${duration}ms`);
