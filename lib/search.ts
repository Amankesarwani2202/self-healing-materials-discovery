export type Material = { [key: string]: unknown } & {
  id: string; material: string; mechanism: string; stimulus: string;
  healingTemperature: string; healingTime: string; healingEfficiency: string;
  paperTitle: string; doi: string; evidence: string; matchScore?: number | null;
  matchType?: string; checks?: { label: string; status: string; weight: number }[];
  coverage?: string;
};
export type Criterion = { key: string; label: string; value: string | number | string[]; weight: number; property?: string };

export const MECH: Record<string, string[]> = {
  "metal-ligand coordination": ["metal-ligand coordination","metal ligand coordination","metal–ligand coordination","coordination bond","coordination interaction","ligand interaction","ligand interactions","metal coordination","fe3+-catechol coordination","fe3+ coordination","iron-catechol coordination","zinc coordination","catechol coordination","metal chelation","coordination chemistry"],
  "hydrogen bonding": ["hydrogen bond","hydrogen bonding","h-bond","h bond","hydrogen-bonding"],
  "disulfide exchange": ["disulfide","disulfide exchange","disulphide","s-s bond","thiol-disulfide exchange","thiol disulfide"],
  "imine/schiff base": ["imine","schiff base","schiff-base","dynamic imine","c=n bond"],
  "boronic ester": ["boronic ester","boronate","boronate ester","boronic acid"],
  "diels-alder": ["diels-alder","diels alder","d-a reaction"],
  "transesterification": ["transesterification","ester exchange","trans-esterification"],
  "ionic interactions": ["ionic interaction","ionic interactions","ion-dipole","ion dipole","ionic bond","electrostatic interaction","polyelectrolyte"],
  "π–π stacking": ["π–π","pi-pi stacking","pi pi stacking","aromatic stacking","pi stacking"],
  "chain interdiffusion": ["chain interdiffusion","chain diffusion","polymer interdiffusion","chain entanglement"],
  "dynamic covalent bonds": ["dynamic covalent","covalent exchange","dynamic bond","reversible covalent"],
  "hydrophobic interactions": ["hydrophobic interaction","hydrophobic association"],
  "metal coordination": ["metal coordination","coordination crosslink"],
  "host-guest interaction": ["host-guest","host guest","supramolecular host guest","cyclodextrin"],
  "reversible hydrogen bonding": ["reversible hydrogen bond","multiple hydrogen bonds"]
};
const VOCAB: Record<string,string[]> = {
  Flexibility:["flexible","flexibility","stretchable","stretching","elastic","elastomeric","soft","ductile","deformable","compliant"],
  Stimulus:["autonomous","self-healing","room temperature","room temp","ambient temperature","ambient","light","uv","ultraviolet","visible light","water","moisture","humidity","pressure","mechanical","heat","thermal","ph","pH","electric","electrical","magnetic","near infrared","nir"],
  Application:["wearable electronics","wearable sensors","soft robotics","robotics","coatings","biomedical","sensors","electronics","adhesives","aerospace","automotive","energy storage","batteries","tissue engineering","drug delivery","protective coating","conductive","3d printing"],
  Polymer:["polyurethane","polyurea","polyacrylate","polyacrylamide","polyvinyl alcohol","pva","polyethylene glycol","peg","polydimethylsiloxane","pdms","epoxy","hydrogel","elastomer","rubber","thermoplastic","thermoset","polymer","composite","supramolecular polymer"],
  Property:["conductive","electrical conductivity","thermal conductivity","mechanical strength","tensile strength","fracture","toughness","adhesion","anti-corrosion","anticorrosion","transparency","biocompatible","biodegradable","recyclable"]
};
const STOP = new Set(["a","an","and","or","the","for","with","that","this","find","show","me","material","materials","self","healing","heal","heals","polymer","polymers","based","using","which","can","has","have","from","below","under","above","over","at","least","more","than","less","maximum","minimum","of","in","on","to","by","after","within","atmost"]);
export const norm = (v: unknown) => String(v ?? "").toLowerCase().normalize("NFKC").replace(/[–—−]/g,"-").replace(/[’']/g,"'").replace(/[^\p{L}\p{N}%°+.-]+/gu," ").replace(/\s+/g," ").trim();
export const numeric = (v: unknown): number | null => { const m=String(v ?? "").replace(/,/g,"").match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };

function editDistance(a:string,b:string):number {
  if(Math.abs(a.length-b.length)>2)return 3;
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur;}
  return prev[b.length];
}
function fuzzyPhrase(haystack:string,needle:string):boolean {
  if(!needle)return false;
  if(haystack.includes(needle))return true;
  const words=needle.split(" ").filter(Boolean);
  if(words.length===1){return haystack.split(" ").includes(needle);}
  const candidates=haystack.split(" ");
  return words.every(word=>candidates.some(w=>w===word||(word.length>=5&&w.length>=5&&editDistance(w,word)<=1)));
}
function fuzzyToken(haystack:string,token:string):boolean {
  if(!token)return false;
  return haystack.split(" ").some(word=>word===token||(token.length>=5&&word.length>=5&&editDistance(word,token)<=1));
}
export function matchesText(value:unknown,query:string):boolean {
  const hay=norm(value), q=norm(query);
  if(!q)return true;
  return q.split(" ").filter(Boolean).some(token=>fuzzyToken(hay,token)) || fuzzyPhrase(hay,q);
}
function aliasHits(q:string, aliases:string[]):boolean { return aliases.some(a=>fuzzyPhrase(q,norm(a))); }

export function parseQuery(input: string): Criterion[] {
  const q=norm(input), out: Criterion[]=[];
  if(!q)return out;
  const mechanisms=Object.entries(MECH).filter(([,a])=>aliasHits(q,a)).map(([k])=>k);
  if(mechanisms.length) out.push({key:"Mechanism",label:"Healing mechanism",value:mechanisms,weight:2});
  const temp=q.match(/(?:≤|<=|below|under|less than|at most|no more than|up to|maximum(?: of)?)\s*(-?\d+(?:\.\d+)?)\s*°?\s*c\b/);
  if(temp) out.push({key:"Temperature",label:"Maximum healing temperature",value:Number(temp[1]),weight:1.5});
  const eff=q.match(/(?:≥|>=|at least|minimum(?: of)?|min(?:imum)?|over|above|greater than)\s*(\d+(?:\.\d+)?)\s*%/);
  if(eff){ const prop=(q.includes("strength")&&!q.includes("elongation"))||q.includes("strength restoration")?"Tensile Strength":q.includes("elongation recovery")?"Elongation":undefined; out.push({key:"Efficiency",label:"Minimum healing efficiency / recovery",value:Number(eff[1]),weight:1.5,property:prop}); }
  const tm=q.match(/(?:within|under|less than|in|at most)\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|days?)\b/);
  if(tm) out.push({key:"Time",label:"Maximum healing time",value:Number(tm[1])*(tm[2].startsWith("day")?24:1),weight:1});
  for(const [key,words] of Object.entries(VOCAB)){const hits=words.filter(w=>aliasHits(q,[w]));if(hits.length)out.push({key,label:key==="Polymer"?"Polymer family":key==="Property"?"Material property":key,value:hits,weight:key==="Polymer"?1.25:1});}
  const known=[...Object.values(MECH).flat(),...Object.values(VOCAB).flat(),"room temperature","room temp","ambient temperature","tensile strength recovery","strength recovery","elongation recovery"];
  const leftovers=q.split(" ").filter(w=>w.length>=3&&!STOP.has(w)&&!/^\d/.test(w)&&!known.some(k=>norm(k)===w));
  if(leftovers.length)out.push({key:"Keyword",label:"Additional keywords",value:[...new Set(leftovers)],weight:.75});
  return out;
}
function get(m:Material,key:string){
  if(key==="Mechanism")return m.mechanism;
  if(key==="Temperature")return numeric(m.healingTemperature);
  if(key==="Efficiency")return numeric(m.healingEfficiency);
  if(key==="Time")return numeric(m.healingTime);
  if(key==="Flexibility")return m.flexibility;
  if(key==="Stimulus")return m.stimulus;
  if(key==="Application")return m.application;
  if(key==="Polymer")return m.polymerFamily;
  if(key==="Property")return [m.tensileStrength,m.elongation,m.advantages,m.limitations].join(" ");
  if(key==="Keyword")return Object.entries(m).filter(([k])=>!["matchScore","checks"].includes(k)).map(([,v])=>String(v??"")).join(" ");
  return m.application;
}
function assess(m:Material,c:Criterion):string{
  const actual=get(m,c.key), target=c.value;
  if(c.key==="Keyword"){\n    const evidence=norm(get(m,c.key));\n    return (target as string[]).every(token=>fuzzyToken(evidence,norm(token)))?"Match":"No match";\n  }\n  if(c.key==="Mechanism"){
    const evidence=norm([m.mechanism,m.notes,m.evidence,m.advantages,m.limitations].join(" "));
    return (target as string[]).some(k=>MECH[k].some(a=>fuzzyPhrase(evidence,norm(a))))?"Match":(!actual||["other","not reported","not stated","unknown","n/a"].includes(norm(actual)))?"Not reported":"No match";
  }
  if(["Temperature","Efficiency","Time"].includes(c.key)){
    if(actual===null||actual===undefined||actual==="")return "Not reported";
    if(c.key==="Efficiency"&&c.property){const measured=norm(m.efficiencyProperty),wanted=norm(c.property);if(!measured)return "Not reported";if(!measured.includes(wanted)&&!wanted.includes(measured))return "No match";}
    return (c.key==="Efficiency"?Number(actual)>=Number(target):Number(actual)<=Number(target))?"Match":"No match";
  }
  if(!String(actual??"").trim())return "Not reported";
  const a=norm(actual), aliases=target as string[];
  return aliases.some(x=>fuzzyPhrase(a,norm(x)))?"Match":"No match";
}
export function rankMaterials(data:Material[],criteria:Criterion[],required:string[]=[]):Material[]{
  if(!criteria.length)return data.map(m=>({...m,matchScore:null,matchType:"Not searched",checks:[],coverage:"—"}));
  return data.map(m=>{const checks=criteria.map(c=>({label:c.label,status:assess(m,c),weight:c.weight}));const reported=checks.filter(x=>x.status!=="Not reported");const denominator=reported.reduce((s,x)=>s+x.weight,0);const matched=reported.filter(x=>x.status==="Match").reduce((s,x)=>s+x.weight,0);const score=denominator?Math.round(100*matched/denominator):null;const states=checks.map(x=>x.status);const type=states.every(x=>x==="Match")?"Exact match":states.some(x=>x==="Match")&&states.every(x=>x==="Match"||x==="Not reported")?"Potential match · incomplete data":states.some(x=>x==="Match")?"Partial match":states.every(x=>x==="Not reported")?"Insufficient reported data":"No matching criteria";return {...m,matchScore:score,matchType:type,checks,coverage:`${reported.length}/${checks.length}`};}).filter(m=>!required.some(label=>m.checks?.some(c=>c.label===label&&c.status==="No match"))).sort((a,b)=>(b.matchScore??-1)-(a.matchScore??-1)||(numeric(b.healingEfficiency)??-1)-(numeric(a.healingEfficiency)??-1));
}
export const display = (v:unknown,suffix="") => { const value=String(v??""); return value.trim()?value+suffix:"Not reported"; };
export const doiLink = (v:unknown) => { const value=String(v??"").trim(); return !value?"":value.startsWith("http")?value:`https://doi.org/${value}`; };
