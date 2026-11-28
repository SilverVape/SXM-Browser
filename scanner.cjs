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
        } else if (file !== 'node_modules' && file !== '.git' && file !== '.sxm') {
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
        name = name.replace(/#([a-zA-Z0-9_-]+)|\[([a-zA-Z0-9_-]+)\]/g, '').trim(); // strip tags and trim before suffix match
        name = name.replace(/([_\-\s]+(?:v\d+|\d+(?:_\d+)*|final|copy.*|recovered.*))$/i, '');
        return name.trim().replace(/[,\-\s]+$/, '');
      };

      const groupedProjects = {};
      for (const pFile of mainProjectFiles) {
        const base = getBaseName(pFile.name);
        if (!groupedProjects[base]) groupedProjects[base] = [];
        groupedProjects[base].push(pFile);
      }

      const groupEntries = Object.entries(groupedProjects);
      const normalizeForMatch = (str) =>
        str.toLowerCase().replace(/\.(als|flp|wav|mp3|flac)$/i, '').replace(/[^a-z0-9]+/g, ' ').trim();

      const folderAudioFiles = await findAudioFiles(dir, 0, groupEntries.length === 1 ? 2 : 0);

      for (const [baseName, groupFiles] of groupEntries) {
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
        for (const gf of groupFiles) {
          parseTags(gf.name);
        }

        const name = baseName || rawName.replace(/\.(als|flp)$/i, '');
        const type = pFile.name.toLowerCase().endsWith('.als') ? 'ableton' : 'fl-studio';
        
        let bpm = null;
        let plugins = [];
        if (bpmCache[projectId] && bpmCache[projectId].mtime === pFile.modified) {
          if (bpmCache[projectId].bpm) bpm = bpmCache[projectId].bpm;
          if (Array.isArray(bpmCache[projectId].plugins)) plugins = bpmCache[projectId].plugins;
        }
        
        // Sub-directory for .sxm isolation if there are multiple distinct projects in this folder
        const isSingleProject = groupEntries.length === 1;
        const fileBase = path.basename(pFile.name, path.extname(pFile.name));
        const isolatedSxmPath = path.join(dir, '.sxm', fileBase);
        const kshmrBasePath = (!isSingleProject && fs.existsSync(isolatedSxmPath)) ? isolatedSxmPath : path.join(dir, '.sxm');

        // For dedicated project folders, all audio in the folder belongs to this project.
        // For shared folders with multiple projects (e.g. Root Projects), only attach audio matching this project's name.
        let wavFiles = folderAudioFiles;
        let scopedProjectFiles = projectFiles;
        if (!isSingleProject) {
          const normProj = normalizeForMatch(name);
          const projTokens = normProj.split(' ').filter(t => t.length >= 3);
          wavFiles = folderAudioFiles.filter(af => {
            const normAudio = normalizeForMatch(af.name);
            if (!normProj || !normAudio) return false;
            if (normAudio.includes(normProj) || normProj.includes(normAudio)) return true;
            if (projTokens.length > 0) {
              const matches = projTokens.filter(t => normAudio.includes(t));
              return matches.length >= Math.min(2, projTokens.length);
            }
            return false;
          });
          scopedProjectFiles = projectFiles.filter(pf =>
            groupFiles.some(gf => gf.path === pf.path) ||
            (pf.path.includes(path.sep + 'Backup' + path.sep) && normalizeForMatch(pf.name).includes(normProj))
          );
        }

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
        let detectedLufs = null;
        let detectedPeakDb = null;

        const audioCachePath = path.join(kshmrBasePath, 'audioCache.json');
        if (fs.existsSync(audioCachePath) && wavFiles.length > 0) {
          try {
            const topWav = wavFiles[0];
            const cacheData = JSON.parse(await fsPromises.readFile(audioCachePath, 'utf8'));
            if (cacheData.mtime === topWav.created && cacheData.wavPath === topWav.path) {
              detectedKey = cacheData.result.key;
              detectedEnergy = cacheData.result.energy;
              detectedLufs = cacheData.result.lufs ?? null;
              detectedPeakDb = cacheData.result.peak_db ?? null;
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
          plugins: plugins,
          projectFiles: scopedProjectFiles, // Pass only this project's files & backups
          wavFiles: wavFiles,
          moodboardImages: moodboardImages,
          milestones: milestones,
          topFolder: topFolder,
          detectedKey,
          detectedEnergy,
          detectedLufs,
          detectedPeakDb,
          versions: versions
        });
      }
    }
  } catch (err) {
    console.error('Error scanning dir:', dir, err);
  }
  return projects;
}

function collectAbletonPlugins(node, pluginsSet) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectAbletonPlugins(item, pluginsSet);
    return;
  }
  if (node.PluginDesc) {
    const desc = node.PluginDesc;
    const vstName = desc?.VstPluginInfo?.PlugName?.['@_Value'];
    const vst3Name = desc?.Vst3PluginInfo?.Name?.['@_Value'];
    const auName = desc?.AuPluginInfo?.Name?.['@_Value'];
    for (const n of [vstName, vst3Name, auName]) {
      if (n && typeof n === 'string' && n.trim()) pluginsSet.add(n.trim());
    }
  }
  for (const key of Object.keys(node)) {
    if (key.startsWith('@_')) continue;
    collectAbletonPlugins(node[key], pluginsSet);
  }
}

async function extractAbletonMeta(alsPath) {
  try {
    const buffer = await fsPromises.readFile(alsPath);
    // Ableton files are gzipped XML
    const unzipped = await gunzip(buffer);
    const xmlData = unzipped.toString('utf8');
    const result = parser.parse(xmlData);

    const liveSet = result?.Ableton?.LiveSet;
    const tempoValue = liveSet?.MasterTrack?.DeviceChain?.Mixer?.Tempo?.Manual?.['@_Value'];
    const bpm = tempoValue ? parseFloat(tempoValue) : null;

    const pluginsSet = new Set();
    if (liveSet) collectAbletonPlugins(liveSet, pluginsSet);

    return { bpm, plugins: Array.from(pluginsSet).sort() };
  } catch (e) {
    console.error('Error parsing ALS metadata', e);
  }
  return { bpm: null, plugins: [] };
}

async function extractBPM(alsPath) {
  const { bpm } = await extractAbletonMeta(alsPath);
  return bpm;
}

// Pure-JS portable FLP binary tempo parser (works without Python/pyflp)
async function extractFLPBPMNative(flpPath) {
  try {
    const buf = await fsPromises.readFile(flpPath);
    if (buf.length < 22 || buf.toString('ascii', 0, 4) !== 'FLhd') return null;
    const headerLen = buf.readUInt32LE(4);
    let offset = 8 + headerLen;
    if (offset + 8 > buf.length || buf.toString('ascii', offset, offset + 4) !== 'FLdt') return null;
    const dataLen = buf.readUInt32LE(offset + 4);
    offset += 8;
    const end = Math.min(buf.length, offset + dataLen);

    let bpm = null;
    while (offset < end) {
      const eventId = buf[offset++];
      if (eventId < 64) {
        offset += 1;
      } else if (eventId < 128) {
        if (offset + 2 > end) break;
        const val = buf.readUInt16LE(offset);
        offset += 2;
        if (eventId === 66 && val > 0) bpm = val; // Legacy word tempo
      } else if (eventId < 192) {
        if (offset + 4 > end) break;
        const val = buf.readUInt32LE(offset);
        offset += 4;
        if (eventId === 156 && val > 0) bpm = Math.round((val / 1000) * 100) / 100; // FL 11+ fine tempo (BPM * 1000)
      } else {
        // Variable-length event
        let len = 0;
        let shift = 0;
        while (offset < end) {
          const byte = buf[offset++];
          len |= (byte & 0x7f) << shift;
          if ((byte & 0x80) === 0) break;
          shift += 7;
        }
        offset += len;
      }
    }
    return bpm;
  } catch (e) {
    return null;
  }
}

async function extractFLPMeta(flpPath) {
  let bpm = null;
  let plugins = [];
  try {
    const pythonPath = process.platform === 'win32' ? 'python' : 'python3';
    const scriptPath = path.join(__dirname, 'flp_parser.py');
    const { stdout } = await execFileAsync(pythonPath, [scriptPath, flpPath]);
    const result = JSON.parse(stdout.trim());
    if (result.bpm) bpm = parseFloat(result.bpm);
    if (Array.isArray(result.plugins)) plugins = result.plugins;
  } catch (e) {
    // Fallback to pure-JS binary parser below
  }
  if (!bpm) {
    bpm = await extractFLPBPMNative(flpPath);
  }
  return { bpm, plugins };
}

async function extractFLPBPM(flpPath) {
  const { bpm } = await extractFLPMeta(flpPath);
  return bpm;
}

async function analyzeAudioFile(projectDir, wavPath, lastModified) {
  try {
    const kshmrDir = path.join(projectDir, '.sxm');
    const cachePath = path.join(kshmrDir, 'audioCache.json');
    
    // Ensure .sxm dir exists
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
      if (lowerFile === 'sliced audio' || lowerFile === 'stems' || lowerFile === 'samples') continue;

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
      } else if (depth < maxDepth) {
        // Do not descend into subdirectories that contain their own DAW project files
        const subEntries = await fsPromises.readdir(fullPath).catch(() => []);
        const isChildProjectDir = subEntries.some(f => f.toLowerCase().endsWith('.als') || f.toLowerCase().endsWith('.flp'));
        if (!isChildProjectDir) {
          const subAudio = await findAudioFiles(fullPath, depth + 1, maxDepth);
          audio = audio.concat(subAudio);
        }
      }
    }
  } catch(e) {}
  
  if (depth === 0) {
    // Sort by newest first
    audio.sort((a, b) => b.created - a.created);
  }
  return audio;
}

module.exports = { findProjects, analyzeAudioFile, extractBPM, extractFLPBPM, extractAbletonMeta, extractFLPMeta, extractFLPBPMNative };
