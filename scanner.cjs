const fs = require('fs');
const fsPromises = require('fs').promises;
const path = require('path');
const zlib = require('zlib');
const util = require('util');
const { XMLParser } = require('fast-xml-parser');
const { execFile } = require('child_process');

const gunzip = util.promisify(zlib.gunzip);
const execFileAsync = util.promisify(execFile);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
});

async function findProjects(dir, rootDir = dir, projects = [], bpmCache = {}) {
  try {
    const files = await fsPromises.readdir(dir);
    
    let hasAls = false;
    let hasFlp = false;
    let projFile = null;
    let backupCount = 0;
    let lastModified = 0;
    let projectFiles = []; // Track all .als/.flp files
    
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = await fsPromises.stat(fullPath);
      
      if (stat.isDirectory()) {
        if (file === 'Backup') {
          // Count backups and add them to projectFiles
          const backupFiles = await fsPromises.readdir(fullPath);
          for (const bf of backupFiles) {
            if (bf.endsWith('.als') || bf.endsWith('.flp')) {
              backupCount++;
              const bs = await fsPromises.stat(path.join(fullPath, bf));
              projectFiles.push({
                name: bf,
                path: path.join(fullPath, bf),
                modified: bs.mtimeMs
              });
            }
          }
        } else if (file !== 'node_modules' && file !== '.git') {
          await findProjects(fullPath, rootDir, projects, bpmCache);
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
          fs.writeFileSync(idFilePath, projectId, 'utf8');
        }
      } catch (e) {
        console.error('Could not read/write .kshmr-id in', dir, e);
      }

      const name = path.basename(dir);
      const type = hasAls ? 'ableton' : 'fl-studio';
      
      let bpm = null;
      if (hasAls) {
        if (bpmCache[projectId] && bpmCache[projectId].mtime === lastModified && bpmCache[projectId].bpm) {
          bpm = bpmCache[projectId].bpm;
        } else {
          bpm = await extractBPM(projFile);
          bpmCache[projectId] = { mtime: lastModified, bpm };
        }
      } else if (hasFlp) {
        if (bpmCache[projectId] && bpmCache[projectId].mtime === lastModified && bpmCache[projectId].bpm) {
          bpm = bpmCache[projectId].bpm;
        } else {
          bpm = await extractFLPBPM(projFile);
          bpmCache[projectId] = { mtime: lastModified, bpm };
        }
      }
      
      // Look for audio files (.wav, .mp3, .flac) up to 2 levels deep
      const wavFiles = await findAudioFiles(dir);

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

async function extractBPM(alsPath) {
  try {
    const buffer = await fsPromises.readFile(alsPath);
    // Ableton files are gzipped XML
    const unzipped = await gunzip(buffer);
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

async function extractFLPBPM(flpPath) {
  try {
    const pythonPath = process.platform === 'win32' ? 'python' : 'python3';
    // If the app is packaged, __dirname might point inside app.asar. We may need to ensure flp_parser.py is accessible.
    // However, during dev this works fine.
    const scriptPath = path.join(__dirname, 'flp_parser.py');
    const { stdout } = await execFileAsync(pythonPath, [scriptPath, flpPath]);
    const result = JSON.parse(stdout.trim());
    if (result.bpm) {
      return parseFloat(result.bpm);
    }
  } catch (e) {
    console.error('Error parsing FLP for BPM', e);
  }
  return null;
}

async function findAudioFiles(dir, depth = 0, maxDepth = 2) {
  let audio = [];
  if (depth > maxDepth) return audio;
  try {
    const files = await fsPromises.readdir(dir);
    for (const file of files) {
      if (file === 'node_modules' || file === '.git' || file === 'Backup') continue;
      
      const lowerFile = file.toLowerCase();
      if (lowerFile === 'audio' || lowerFile === 'recorded' || lowerFile === 'sliced audio' || lowerFile === 'rendered' || lowerFile === 'stems' || lowerFile === 'samples') continue;

      const fullPath = path.join(dir, file);
      const stat = await fsPromises.stat(fullPath);
      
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
        const subAudio = await findAudioFiles(fullPath, depth + 1, maxDepth);
        audio = audio.concat(subAudio);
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
