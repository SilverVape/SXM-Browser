import React, { useMemo, useRef, useEffect, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import type { Project } from '../App';

interface ProjectGraphProps {
  projects: Project[];
  onProjectClick: (project: Project) => void;
}

export function parseProjectMetadata(name: string) {
  const parts = name.split(' - ');
  const prefix = parts.length > 1 ? parts[0].trim() : '';
  const rest = parts.length > 1 ? parts.slice(1).join(' - ') : name;

  const tags: string[] = [];
  
  const ratingMatch = rest.match(/\(([^)]+)\)/);
  let rating = null;
  if (ratingMatch) {
    rating = ratingMatch[1].trim();
    tags.push(`Tier: ${rating}`);
  }
  
  let cleanedRest = rest.replace(/\([^)]+\)/g, '').trim();
  const commaParts = cleanedRest.split(',').map(s => s.trim()).filter(Boolean);
  
  let baseName = rest;

  if (commaParts.length > 0) {
    const firstPart = commaParts[0];
    baseName = firstPart;

    // Extract BPM and Key across all comma parts (guarding against percentages like 100%)
    const extractBpmAndKey = (segment: string, stripFromBase: boolean) => {
      let remaining = segment;
      const bpmMatch = remaining.match(/\b(\d{2,3})\s*bpm\b/i) || (stripFromBase ? remaining.match(/\b(\d{2,3})(?!%)\b/) : null);
      if (bpmMatch) {
        tags.push(`BPM: ${bpmMatch[1]}`);
        remaining = remaining.replace(bpmMatch[0], '');
      }
      const keyMatch = remaining.match(/\b([A-G][#b]?(?:min|maj|m|M|major|minor))\b/i);
      if (keyMatch) {
        tags.push(`Key: ${keyMatch[1]}`);
        remaining = remaining.replace(keyMatch[0], '');
      }
      return remaining.trim();
    };

    baseName = extractBpmAndKey(firstPart, true);

    for (let i = 1; i < commaParts.length; i++) {
      const part = commaParts[i];
      const isBpm = /^\d{2,3}(?:\s*bpm)?$/i.test(part);
      const isKey = /^[A-G][#b]?(?:min|maj|m|M|major|minor)$/i.test(part);
      if (isBpm) {
        tags.push(`BPM: ${part.replace(/\s*bpm/i, '').trim()}`);
      } else if (isKey) {
        tags.push(`Key: ${part}`);
      } else {
        tags.push(part);
      }
    }
  }

  return {
    prefix,
    baseName: baseName || prefix || 'Untitled',
    rating,
    tags
  };
}

export const ProjectGraph: React.FC<ProjectGraphProps> = ({ projects, onProjectClick }) => {
  const graphRef = useRef<any>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [themeColors, setThemeColors] = useState({
    text: '#f0f7fd',
    muted: '#7ca8c4',
    accent: '#38bdf8',
    link: 'rgba(255, 255, 255, 0.14)',
    font: 'Inter, sans-serif',
  });

  // Update theme colors in state on theme switch so ForceGraph2D redraws with the active palette/font
  useEffect(() => {
    const syncColors = () => {
      const style = getComputedStyle(document.body);
      const isLight = document.body.classList.contains('theme-te');
      setThemeColors({
        text: style.getPropertyValue('--text-main').trim() || '#f0f7fd',
        muted: style.getPropertyValue('--text-muted').trim() || '#7ca8c4',
        accent: style.getPropertyValue('--accent').trim() || '#38bdf8',
        link: style.getPropertyValue('--overlay-2').trim() || (isLight ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.14)'),
        font: style.getPropertyValue('--font-body').trim() || 'Inter, sans-serif',
      });
    };
    syncColors();
    const obs = new MutationObserver(syncColors);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      const w = Math.round(width);
      const h = Math.round(height);
      if (w > 0 && h > 0) {
        setDimensions(prev => (Math.abs(prev.width - w) > 2 || Math.abs(prev.height - h) > 2) ? { width: w, height: h } : prev);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Only rebuild force graph when project IDs or names actually change (not on background BPM/LUFS updates)
  const projectMapRef = useRef<Map<string, Project>>(new Map());
  projectMapRef.current = new Map(projects.map(p => [p.id, p]));
  const graphSignature = useMemo(() => projects.map(p => `${p.id}|${p.name}`).join('\n'), [projects]);

  const graphData = useMemo(() => {
    const nodes: any[] = [];
    const links: any[] = [];
    const tagMap = new Map<string, any>();

    projects.forEach(p => {
      const meta = parseProjectMetadata(p.name);
      const projectNode = {
        id: p.id,
        name: meta.baseName,
        fullName: p.name,
        group: 'project',
        val: 5,
        rating: meta.rating
      };
      nodes.push(projectNode);

      meta.tags.forEach(tag => {
        const tagId = `tag-${tag}`;
        if (!tagMap.has(tagId)) {
          const tagNode = {
            id: tagId,
            name: tag,
            group: 'tag',
            val: 2
          };
          tagMap.set(tagId, tagNode);
          nodes.push(tagNode);
        }

        links.push({
          source: projectNode.id,
          target: tagId
        });
      });
    });

    return { nodes, links };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphSignature]);

  const handleNodeClick = (node: any) => {
    if (node.group === 'project') {
      const latestProj = projectMapRef.current.get(node.id);
      if (latestProj) onProjectClick(latestProj);
    } else {
      if (graphRef.current) {
        graphRef.current.centerAt(node.x, node.y, 600);
        graphRef.current.zoom(4, 600);
      }
    }
  };

  const paintNode = (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const label = node.name;
    const fontSize = node.group === 'project' ? 12 / globalScale : 10 / globalScale;
    ctx.font = `${fontSize}px ${themeColors.font}`;

    // Draw Node
    ctx.beginPath();
    const radius = node.group === 'project' ? 6 : 3;
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);

    if (node.group === 'project') {
      let color = themeColors.accent;
      if (node.rating === 'GOLD') color = '#fbbf24';
      if (node.rating === 'SILVER') color = '#9ca3af';

      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.fillStyle = themeColors.muted;
      ctx.fill();
    }

    // Draw Label if close enough
    if (globalScale > 1.5 || node.group === 'project') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = node.group === 'project' ? themeColors.text : themeColors.muted;
      const textY = node.y + radius + (fontSize / 2) + 2;
      ctx.fillText(label, node.x, textY);
    }
  };

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', background: 'transparent', position: 'relative', overflow: 'hidden' }}>
      <ForceGraph2D
        ref={graphRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={graphData}
        cooldownTicks={120}
        d3AlphaDecay={0.04}
        nodeLabel="fullName"
        nodeCanvasObject={paintNode}
        onNodeClick={handleNodeClick}
        linkColor={() => themeColors.link}
        linkWidth={1}
        backgroundColor="transparent"
      />
      {/* Edge Gradient Overlay */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, transparent 70%, var(--bg-color) 100%)'
      }} />
      <div style={{ position: 'absolute', top: 20, left: 20, pointerEvents: 'none' }}>
        <h2 style={{ margin: 0, fontFamily: 'var(--font-heading)', fontSize: '24px' }}>Project Mind Map</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: 4 }}>
          {graphData.nodes.filter(n => n.group === 'project').length} Projects • {graphData.nodes.filter(n => n.group === 'tag').length} Tags
        </p>
      </div>
    </div>
  );
};
