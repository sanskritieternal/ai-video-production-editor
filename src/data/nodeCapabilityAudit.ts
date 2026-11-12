import type { NodeKind } from './nodeSpaceBlueprints';

type AuditNode = { id: string; type: NodeKind; position: { x: number; y: number }; data: { label: string; value?: string; selected?: string; params?: Record<string, unknown> } };
export function buildNodeCapabilityAudit(imageUrl: string, videoUrl: string) {
  const nodes: AuditNode[] = [];
  const edges: Array<{id:string; source:string; sourceHandle:string; target:string; targetHandle:string}> = [];
  const add = (id: string, type: NodeKind, label: string, data: Partial<AuditNode['data']> = {}) => {
    nodes.push({id,type,position:{x: id.startsWith('source') ? 0 : 500,y:nodes.length*220},data:{label,...data}});
    return id;
  };
  const link = (source: string, sourceHandle: string, target: string, targetHandle: string) => edges.push({id:`${source}-${target}-${targetHandle}`,source,sourceHandle,target,targetHandle});
  const portrait=add('source-portrait','imageInput','Generated UGC presenter',{value:imageUrl});
  const video=add('source-video','imageInput','Generated speaking scene',{value:videoUrl});
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280"><rect width="720" height="1280" fill="#00ff00"/><rect x="60" y="1000" width="600" height="200" rx="30" fill="white"/><text x="360" y="1090" text-anchor="middle" font-family="Arial" font-size="56" fill="#164e63">SANSTAN</text><text x="360" y="1150" text-anchor="middle" font-family="Arial" font-size="30" fill="#164e63">FICTIONAL DEMO</text></svg>';
  const overlay=add('source-overlay','imageInput','Green-screen demo title',{value:`data:image/svg+xml,${encodeURIComponent(svg)}`});
  const filter=add('check-filter','filter','Local grayscale check',{params:{saturate:0,brightness:100,contrast:110}});link(portrait,'image',filter,'image');
  const sketch=add('check-sketch','sketch','Local edge-map check',{params:{strength:2}});link(portrait,'image',sketch,'image');
  const chroma=add('check-chroma','chroma','Local transparency check',{params:{keyColor:'#00ff00',tolerance:0.25}});link(overlay,'image',chroma,'image');
  const keyed=add('check-keyed-output','output','Keyed title output');link(chroma,'keyed',keyed,'image');
  const blend=add('check-blend','blend','Local UGC title composite',{params:{mode:'normal',opacity:1}});link(portrait,'image',blend,'base');link(chroma,'keyed',blend,'overlay');
  for (const type of ['upscale','openpose','depth','faceRestore','bgRemove','rife','music','sfx'] as NodeKind[]) {
    const node=add(`check-${type}`,type,`Provider check: ${type}`,type==='upscale'?{selected:'Real-ESRGAN 4x'}:{});
    link(['rife','music','sfx'].includes(type)?video:portrait,'image',node,['rife','music','sfx'].includes(type)?'video':'image');
  }
  return {nodes,edges};
}

export function buildLocalUgcFinish(imageUrl: string) {
  const graph = buildNodeCapabilityAudit(imageUrl, '');
  const localIds = new Set(['source-portrait','source-overlay','check-filter','check-sketch','check-chroma','check-keyed-output','check-blend']);
  return { nodes: graph.nodes.filter(node => localIds.has(node.id)), edges: graph.edges.filter(edge => localIds.has(edge.source) && localIds.has(edge.target)) };
}
