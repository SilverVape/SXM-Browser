const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

function findProjects(dir, projects = []) {
  try {
    const files = fs.readdirSync(dir);
    
    // Check if current directory is an Ableton or FL Studio Project
    let hasAls = false;
    let hasFlp = false;
    let projFile = null;
    let backupCount = 0;
    let lastModified = 0;
    
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        if (file === 'Backup') {
          // Count backups
          const backupFiles = fs.readdirSync(fullPath);
          backupCount = backupFiles.filter(f => f.endsWith('.als') || f.endsWith('.flp')).length;
        } else if (file !== 'node_modules' && file !== '.git') {
          findProjects(fullPath, projects);
        }
      } else if (file.endsWith('.als')) {
        hasAls = true;
        projFile = fullPath;
        if (stat.mtimeMs > lastModified) {
          lastModified = stat.mtimeMs;
        }
      } else if (file.endsWith('.flp')) {
        hasFlp = true;
        projFile = fullPath;
        if (stat.mtimeMs > lastModified) {
          lastModified = stat.mtimeMs;
        }
      }
    }
    
    if ((hasAls || hasFlp) && projFile) {
      // It's a project
      const name = path.basename(dir);
      const type = hasAls ? 'ableton' : 'fl-studio';
      const bpm = hasAls ? extractBPM(projFile) : null; // Parsing FLP binary is complex, skip for now
      
      // Look for a bounces/exports folder or wav files
      const wavFiles = findWavFiles(dir);

      projects.push({
        id: dir,
        name: name,
        path: dir,
        type: type,
        lastModified: lastModified,
        backupCount: backupCount,
        bpm: bpm,
        wavFiles: wavFiles
      });
    }
  } catch (err) {
    console.error('Error scanning dir:', dir, err);
  }
  return projects;
}

function extractBPM(alsPath) {
  try {
    const buffer = fs.readFileSync(alsPath);
    // Ableton files are gzipped XML
    const unzipped = zlib.gunzipSync(buffer);
    const xmlData = unzipped.toString('utf8');
    const result = parser.parse(xmlData);
    
    // Try to find tempo
    // Structure typically: Ableton -> LiveSet -> MasterTrack -> DeviceChain -> Mixer -> Tempo -> Manual -> Value
    const liveSet = result?.Ableton?.LiveSet;
    const tempoValue = liveSet?.MasterTrack?.DeviceChain?.Mixer?.Tempo?.Manual?.['@_Value'];
    
    if (tempoValue) {
      return parseFloat(tempoValue);
    }
  } catch (e) {
    console.error('Error parsing ALS for BPM', e);
  }
  return null;
}

function findWavFiles(dir) {
  const wavs = [];
  try {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (!stat.isDirectory() && file.endsWith('.wav')) {
        wavs.push({
          name: file,
          path: fullPath,
          created: stat.birthtimeMs
        });
      } else if (stat.isDirectory() && (file.toLowerCase() === 'bounce' || file.toLowerCase() === 'bounces' || file.toLowerCase() === 'export' || file.toLowerCase() === 'exports')) {
        // also check inside bounce folders
        const subFiles = fs.readdirSync(fullPath);
        for (const sub of subFiles) {
          if (sub.endsWith('.wav')) {
            const subStat = fs.statSync(path.join(fullPath, sub));
            wavs.push({
              name: sub,
              path: path.join(fullPath, sub),
              created: subStat.birthtimeMs
            });
          }
        }
      }
    }
  } catch(e) {}
  return wavs;
}

module.exports = { findProjects };
