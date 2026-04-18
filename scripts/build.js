const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');

// 1. dist 안 파일들 강제 삭제 (PowerShell 사용)
if (fs.existsSync(distDir)) {
  try {
    execSync(`powershell -Command "Remove-Item -Path '${distDir}\\*' -Force -Recurse"`, { stdio: 'inherit' });
  } catch (e) {}
}

// 2. parcel build (src/*.html 자동 감지)
const srcHtmlFiles = fs.readdirSync(path.join(__dirname, '..', 'src'))
  .filter(f => f.endsWith('.html'))
  .map(f => `src/${f}`)
  .join(' ');

try {
  execSync(`npx parcel build ${srcHtmlFiles} --dist-dir dist --no-cache`, {
    stdio: 'inherit',
  });
} catch (e) {}

// 3. 해시 제거 리네임
const files = fs.readdirSync(distDir);

files.forEach(file => {
  const match = file.match(/^(.+?)\.[a-f0-9]{8}(\.(css|js|css\.map|js\.map))$/);
  if (match) {
    const newName = match[1] + match[2];
    fs.renameSync(path.join(distDir, file), path.join(distDir, newName));
  }
});

// 4. HTML 안의 해시 경로 제거
const htmlFiles = fs.readdirSync(distDir).filter(f => f.endsWith('.html'));
const referencedAssets = new Set();

htmlFiles.forEach(htmlFile => {
  const htmlPath = path.join(distDir, htmlFile);
  let content = fs.readFileSync(htmlPath, 'utf8');
  content = content.replace(/([a-zA-Z0-9_-]+)\.[a-f0-9]{8}\.(css|js)/g, '$1.$2');
  fs.writeFileSync(htmlPath, content);

  const matches = content.matchAll(/(?:href|src)="\.?\/?([^"]+\.(css|js))"/g);
  for (const m of matches) referencedAssets.add(path.basename(m[1]));
});

// 5. css/, js/ 폴더로 분류 이동
const cssDir = path.join(distDir, 'css');
const jsDir  = path.join(distDir, 'js');
fs.mkdirSync(cssDir, { recursive: true });
fs.mkdirSync(jsDir,  { recursive: true });

fs.readdirSync(distDir).forEach(file => {
  const src = path.join(distDir, file);
  if (fs.statSync(src).isDirectory()) return;

  if (file.endsWith('.css')) {
    fs.renameSync(src, path.join(cssDir, file));
  } else if (file.endsWith('.js')) {
    fs.renameSync(src, path.join(jsDir, file));
  } else if (!file.endsWith('.html')) {
    try { fs.unlinkSync(src); } catch (e) {}
  }
});

// 6. HTML 경로 css/, js/ 로 업데이트
fs.readdirSync(distDir).filter(f => f.endsWith('.html')).forEach(htmlFile => {
  const htmlPath = path.join(distDir, htmlFile);
  let content = fs.readFileSync(htmlPath, 'utf8');
  content = content.replace(/([a-zA-Z0-9_-]+)\.css/g, 'css/$1.css');
  content = content.replace(/([a-zA-Z0-9_-]+)\.js/g,  'js/$1.js');
  fs.writeFileSync(htmlPath, content);
});

console.log('\ndist 최종 파일:');
console.log('  ' + fs.readdirSync(distDir).filter(f => f.endsWith('.html')).join(', '));
if (fs.existsSync(cssDir)) console.log('  css/', fs.readdirSync(cssDir).join(', '));
if (fs.existsSync(jsDir))  console.log('  js/ ', fs.readdirSync(jsDir).join(', '));
console.log('\n✅ Build complete!');
