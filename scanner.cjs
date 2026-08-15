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
      let projectId = dir;
      const idFilePath = path.join(dir, '.kshmr-id');
      try {
        if (fs.existsSync(idFilePath)) {
          projectId = fs.readFileSync(idFilePath, 'utf8').trim();
        } else {
          // Initialize with current dir to preserve backward compatibility in dbData.json
          fs.writeFileSync(idFilePath, projectId, 'utf8');
        }
      } catch (e) {
        console.error('Could not read/write .kshmr-id in', dir, e);
      }

      const name = path.basename(dir);
      const type = hasAls ? 'ableton' : 'fl-studio';
      const bpm = hasAls ? extractBPM(projFile) : null;
      
      // Look for audio files (.wav, .mp3, .flac) up to 2 levels deep
      const wavFiles = findAudioFiles(dir);

      // Sort project files by last modified descending
      projectFiles.sort((a, b) => b.modified - a.modified);

      // Calculate top-level subfolder
      let relativePath = path.relative(rootDir, dir);
      let topFolder = relativePath.split(path.sep)[0];
      if (!topFolder || topFolder === '.' || topFolder === name) {
        topFolder = 'Root Projects';
      }

      projects.push({
        id: projectId,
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

function findAudioFiles(dir, depth = 0, maxDepth = 2) {
  let audio = [];
  if (depth > maxDepth) return audio;
  try {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (file === 'node_modules' || file === '.git' || file === 'Backup') continue;
      
      const lowerFile = file.toLowerCase();
      if (lowerFile === 'audio' || lowerFile === 'recorded' || lowerFile === 'sliced audio' || lowerFile === 'rendered' || lowerFile === 'stems' || lowerFile === 'samples') continue;

      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      
      if (!stat.isDirectory()) {
        const ext = path.extname(file).toLowerCase();
        if (ext === '.wav' || ext === '.mp3' || ext === '.flac') {
          audio.push({
            name: file,
            path: fullPath,
            created: stat.mtimeMs // Use mtime as it's more reliable than birthtime on some OS
          });
        }
      } else {
        audio = audio.concat(findAudioFiles(fullPath, depth + 1, maxDepth));
      }
    }
  } catch(e) {}
  
  if (depth === 0) {
    // Sort by newest first
    audio.sort((a, b) => b.created - a.created);
  }
  return audio;
}

module.exports = { findProjects };
