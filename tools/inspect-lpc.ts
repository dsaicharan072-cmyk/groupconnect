import fs from 'fs';
import path from 'path';

const DEFINITIONS_DIR = path.resolve('tools/lpc-generator/sheet_definitions');

const SAFE_LICENSES = ['CC0', 'CC-BY', 'OGA-BY'];

function isSafeLicense(licenses: string[]) {
  if (!licenses || !Array.isArray(licenses)) return false;
  return licenses.some(lic => {
    const upper = lic.toUpperCase();
    return upper.includes('CC0') || upper.includes('CC-BY ') || upper.includes('OGA-BY') || upper.startsWith('CC-BY') && !upper.includes('SA');
  });
}

const results: any[] = [];

function scanDir(dir: string) {
  const files = fs.readdirSync(dir);
  for (const f of files) {
    const fullPath = path.join(dir, f);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      scanDir(fullPath);
    } else if (f.endsWith('.json') && !f.startsWith('meta_')) {
      try {
        const content = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        const credits = content.credits || [];
        const licenses = new Set<string>();
        for (const cred of credits) {
          if (cred.licenses) {
            for (const l of cred.licenses) licenses.add(l);
          }
        }
        const licenseArr = Array.from(licenses);
        const safe = isSafeLicense(licenseArr);
        results.push({
          file: path.relative(DEFINITIONS_DIR, fullPath),
          name: content.name,
          safe,
          licenses: licenseArr,
          layer1: content.layer_1,
          credits,
        });
      } catch (err) {
        // ignore parse errors
      }
    }
  }
}

scanDir(DEFINITIONS_DIR);

console.log(`Total definition files found: ${results.length}`);
const safeResults = results.filter(r => r.safe);
console.log(`Safe files (with CC0/CC-BY/OGA-BY option): ${safeResults.length}`);

// Group by category (top folder)
const byCat: Record<string, any[]> = {};
for (const r of safeResults) {
  const cat = r.file.split(path.sep)[0];
  if (!byCat[cat]) byCat[cat] = [];
  byCat[cat].push(r);
}

for (const [cat, list] of Object.entries(byCat)) {
  console.log(`- Category ${cat}: ${list.length} safe definitions`);
}

fs.writeFileSync('tools/lpc-safe-definitions.json', JSON.stringify(safeResults, null, 2));
