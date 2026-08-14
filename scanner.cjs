const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

function findProjects(dir, rootDir = dir, projects = []) {
  try {
    const files = fs.readdirSync(dir);
    
    let hasAls = false;
    let hasFlp = false;
    let projFile = null;
    let backupCount = 0;
    let lastModified = 0;
    let projectFiles = []; // Track all .als/.flp files
    
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        if (file === 'Backup') {
          // Count backups and add them to projectFiles
          const backupFiles = fs.readdirSync(fullPath);
          for (const bf of backupFiles) {
            if (bf.endsWith('.als') || bf.endsWith('.flp')) {
              backupCount++;
              const bs = fs.statSync(path.join(fullPath, bf));
              projectFiles.push({
                name: bf,
                path: path.join(fullPath, bf),
                modified: bs.mtimeMs
              });
            }
          }
        } else if (file !== 'node_modules' && file !== '.git') {
          findProjects(fullPath, rootDir, projects);
        }
      } else if (file.endsWith('.als') || file.endsWith('.flp')) {
        if (file.endsWith('.als')) hasAls = true;
        if (file.endsWith('.flp')) hasFlp = true;
        
        projFile = fullPath;
        if (stat.mtimeMs > lastModified) {
          lastModified = stat.mtimeMs;
        }
        
        projectFiles.push({
          name: file,
          path: fullPath,
          modified: stat.mtimeMs
        });
      }
    }
    
    if ((hasAls || hasFlp) && projFile) {
      // It's a project
      const name = path.basename(dir);
      const type = hasAls ? 'ableton' : 'fl-studio';
      const bpm = hasAls ? extractBPM(projFile) : null;
      
      // Look for a bounces/exports folder or wav files
      const wavFiles = findWavFiles(dir);

      // Sort project files by last modified descending
      projectFiles.sort((a, b) => b.modified - a.modified);

      // Calculate top-level subfolder
      let relativePath = path.relative(rootDir, dir);
      let topFolder = relativePath.split(path.sep)[0];
      if (!topFolder || topFolder === '.' || topFolder === name) {
        topFolder = 'Root Projects';
      }

      projects.push({
        id: dir,
        name: name,
        folder: topFolder,
        path: dir,
        type: type,
        lastModified: lastModified,
        backupCount: backupCount,
        bpm: bpm,
        wavFiles: wavFiles,
        projectFiles: projectFiles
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
