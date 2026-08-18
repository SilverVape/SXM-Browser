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
    
    let subDirs = [];
    
    await Promise.all(files.map(async (file) => {
      const fullPath = path.join(dir, file);
      const stat = await fsPromises.stat(fullPath).catch(()=>null);
      if (!stat) return;
      
      if (stat.isDirectory()) {
        if (file === 'Backup') {
          const backupFiles = await fsPromises.readdir(fullPath).catch(()=>[]);
          for (const bf of backupFiles) {
            if (bf.endsWith('.als') || bf.endsWith('.flp')) {
              backupCount++;
              const bs = await fsPromises.stat(path.join(fullPath, bf)).catch(()=>null);
              if (bs) projectFiles.push({ name: bf, path: path.join(fullPath, bf), modified: bs.mtimeMs });
            }
          }
        } else if (file !== 'node_modules' && file !== '.git' && file !== '.kshmr') {
          subDirs.push(fullPath);
        }
      } else if (file.endsWith('.als') || file.endsWith('.flp')) {
        if (file.endsWith('.als')) hasAls = true;
        if (file.endsWith('.flp')) hasFlp = true;
        
        projFile = fullPath;
        if (stat.mtimeMs > lastModified) lastModified = stat.mtimeMs;
        projectFiles.push({ name: file, path: fullPath, modified: stat.mtimeMs });
      }
    }));

    // Process subdirectories in parallel
    if (subDirs.length > 0) {
      await Promise.all(subDirs.map(sd => findProjects(sd, rootDir, projects, bpmCache)));
    }

    const mainProjectFiles = projectFiles.filter(f => !f.path.includes(path.sep + 'Backup' + path.sep));

    if (mainProjectFiles.length > 0) {
      // Group files by base name
      const getBaseName = (filename) => {
        let name = filename.replace(/\.(als|flp)$/i, '');
        name = name.replace(/#([a-zA-Z0-9_-]+)|\[([a-zA-Z0-9_-]+)\]/g, ''); // strip tags
        name = name.replace(/([_\-\s]+(?:v\d+|\d+(?:_\d+)*|final|copy.*|recovered.*))$/i, '');
        return name.trim().replace(/[,\-\s]+$/, '');
      };

      const groupedProjects = {};
      for (const pFile of mainProjectFiles) {
        const base = getBaseName(pFile.name);
        if (!groupedProjects[base]) groupedProjects[base] = [];
        groupedProjects[base].push(pFile);
      }

      for (const [baseName, groupFiles] of Object.entries(groupedProjects)) {
        // Sort newest first
        groupFiles.sort((a, b) => b.modified - a.modified);
        const pFile = groupFiles[0];
        const versions = groupFiles.slice(1);

        let projectId = pFile.path;

        let rawName = pFile.name;
        const tags = new Set();
        
        const parseTags = (str) => {
          str.replace(/#([a-zA-Z0-9_-]+)|\[([a-zA-Z0-9_-]+)\]/g, (match, p1, p2) => {
            if (p1) tags.add(p1.toLowerCase());
            if (p2) tags.add(p2.toLowerCase());
            return '';
          });
        };
        
        parseTags(path.basename(dir)); // Inherit tags from folder
        parseTags(rawName);

        const name = baseName || rawName.replace(/\.(als|flp)$/i, '');
        const type = pFile.name.toLowerCase().endsWith('.als') ? 'ableton' : 'fl-studio';
        
        let bpm = null;
        if (type === 'ableton') {
          if (bpmCache[projectId] && bpmCache[projectId].mtime === pFile.modified && bpmCache[projectId].bpm) {
            bpm = bpmCache[projectId].bpm;
          }
        } else if (type === 'fl-studio') {
          if (bpmCache[projectId] && bpmCache[projectId].mtime === pFile.modified && bpmCache[projectId].bpm) {
            bpm = bpmCache[projectId].bpm;
          }
        }
        
        // Look for audio files (.wav, .mp3, .flac) up to 2 levels deep
        // We do not await analyzeAudioFile here anymore to prevent blocking.
        const wavFiles = await findAudioFiles(dir);

        // Sub-directory for .kshmr isolation if there are multiple distinct projects in this folder
        const isSingleProject = mainProjectFiles.length === 1;
        const fileBase = path.basename(pFile.name, path.extname(pFile.name));
        const kshmrBasePath = isSingleProject ? path.join(dir, '.kshmr') : path.join(dir, '.kshmr', fileBase);

        // Look for moodboard images
        let moodboardImages = [];
        const moodboardDir = path.join(kshmrBasePath, 'moodboard');
        try {
          if (fs.existsSync(moodboardDir)) {
            const mbFiles = await fsPromises.readdir(moodboardDir);
            for (const mbf of mbFiles) {
              const l = mbf.toLowerCase();
              if (l.endsWith('.jpg') || l.endsWith('.jpeg') || l.endsWith('.png') || l.endsWith('.webp')) {
                moodboardImages.push(path.join(moodboardDir, mbf));
              }
            }
          }
        } catch (e) {
          console.error('Error reading moodboard dir', e);
        }

        // Look for milestones
        let milestones = [];
        const milestonesManifestPath = path.join(kshmrBasePath, 'milestones', 'manifest.json');
        try {
          if (fs.existsSync(milestonesManifestPath)) {
            const mData = await fsPromises.readFile(milestonesManifestPath, 'utf8');
            milestones = JSON.parse(mData);
          }
        } catch (e) {
          console.error('Error reading milestones manifest', e);
        }

        // Calculate top-level subfolder
        let relativePath = path.relative(rootDir, dir);
        let topFolder = relativePath.split(path.sep)[0];
        if (!topFolder || topFolder === '.' || topFolder === path.basename(dir)) {
          topFolder = 'Root Projects';
        }

        // Audio analysis cache
        let detectedKey = null;
        let detectedEnergy = null;

        const audioCachePath = path.join(kshmrBasePath, 'audioCache.json');
        if (fs.existsSync(audioCachePath) && wavFiles.length > 0) {
          try {
            const topWav = wavFiles[0];
            const cacheData = JSON.parse(await fsPromises.readFile(audioCachePath, 'utf8'));
            if (cacheData.mtime === topWav.created && cacheData.wavPath === topWav.path) {
              detectedKey = cacheData.result.key;
              detectedEnergy = cacheData.result.energy;
            }
          } catch(e) {}
        }

        projects.push({
          id: projectId,
          name: name,
          path: dir, // Keep the dir path for opening the folder
          projectFilePath: pFile.path, // Store exact file path
          type: type,
          lastModified: pFile.modified,
          backupCount: backupCount,
          tags: Array.from(tags),
          bpm: bpm,
          projectFiles: projectFiles, // Pass all project files for reference/backups
          wavFiles: wavFiles,
          moodboardImages: moodboardImages,
          milestones: milestones,
          topFolder: topFolder,
          detectedKey,
          detectedEnergy,
          versions: versions
        });
      }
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

async function analyzeAudioFile(projectDir, wavPath, lastModified) {
  try {
    const kshmrDir = path.join(projectDir, '.kshmr');
    const cachePath = path.join(kshmrDir, 'audioCache.json');
    
    // Ensure .kshmr dir exists
    if (!fs.existsSync(kshmrDir)) {
      await fsPromises.mkdir(kshmrDir, { recursive: true });
    }

    if (fs.existsSync(cachePath)) {
      const cacheData = JSON.parse(await fsPromises.readFile(cachePath, 'utf8'));
      if (cacheData.mtime === lastModified && cacheData.wavPath === wavPath) {
        return cacheData.result;
      }
    }

    const pythonPath = path.join(__dirname, 'venv', 'bin', 'python3');
    const scriptPath = path.join(__dirname, 'analyze_audio.py');
    const { stdout } = await execFileAsync(pythonPath, [scriptPath, wavPath]);
    const result = JSON.parse(stdout.trim());
    
    if (result.success) {
      await fsPromises.writeFile(cachePath, JSON.stringify({ mtime: lastModified, wavPath, result }, null, 2), 'utf8');
      return result;
    }
  } catch (e) {
    console.error('Error analyzing audio for', wavPath, e);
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

module.exports = { findProjects, analyzeAudioFile, extractBPM, extractFLPBPM };
