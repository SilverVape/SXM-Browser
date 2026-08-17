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
    
    // BPM usually 2-3 digits, optionally followed by bpm
    const bpmMatch = firstPart.match(/\b(\d{2,3})(?:\s*bpm)?\b/i);
    if (bpmMatch) {
       tags.push(`BPM: ${bpmMatch[1]}`);
       baseName = baseName.replace(bpmMatch[0], '');
    }
    
    // Keys like C#min, Dmaj, Amin, F#m
    const keyMatch = firstPart.match(/\b([A-G][#b]?(?:min|maj|m|M|major|minor))\b/i);
    if (keyMatch) {
       tags.push(`Key: ${keyMatch[1]}`);
       baseName = baseName.replace(keyMatch[0], '');
    }
    
    baseName = baseName.trim();
    
    for (let i = 1; i < commaParts.length; i++) {
       tags.push(commaParts[i]);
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

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setDimensions({ width, height });
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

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
        project: p,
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
  }, [projects]);

  const handleNodeClick = (node: any) => {
    if (node.group === 'project') {
      onProjectClick(node.project);
    } else {
      // It's a tag, maybe center the camera on it
      if (graphRef.current) {
        graphRef.current.centerAt(node.x, node.y, 1000);
        graphRef.current.zoom(8, 2000);
      }
    }
  };

  const paintNode = (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const label = node.name;
    const fontSize = node.group === 'project' ? 12/globalScale : 10/globalScale;
    ctx.font = `${fontSize}px Inter, sans-serif`;
    
    // Draw Node
    ctx.beginPath();
    const radius = node.group === 'project' ? 6 : 3;
    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
    
    if (node.group === 'project') {
      // Accent color for projects, maybe change by rating?
      let color = '#4F46E5'; // default accent
      if (node.rating === 'GOLD') color = '#fbbf24';
      if (node.rating === 'SILVER') color = '#9ca3af';
      
      ctx.fillStyle = color;
      ctx.fill();
      
      // Glow effect
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0; // reset
    } else {
      ctx.fillStyle = '#6b7280';
      ctx.fill();
    }

    // Draw Label if close enough
    if (globalScale > 1.5 || node.group === 'project') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = node.group === 'project' ? '#ffffff' : '#9ca3af';
      const textY = node.y + radius + (fontSize/2) + 2;
      ctx.fillText(label, node.x, textY);
    }
  };

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', background: 'transparent', position: 'relative' }}>
      <ForceGraph2D
        ref={graphRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={graphData}
        nodeLabel="fullName"
        nodeCanvasObject={paintNode}
        onNodeClick={handleNodeClick}
        linkColor={() => 'rgba(255, 255, 255, 0.1)'}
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
