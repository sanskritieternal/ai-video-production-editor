// Build-time only. Production source is read and transformed in memory, never written.
import { build } from 'esbuild';
import ts from 'typescript';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const out = path.join(here,'layout-suite');
await mkdir(out,{recursive:true});
const states = [];
const styles = new Map();
const sources = new Map();
const navVariables = /^(activePhase|section|sheet|tab|activeTab|scriptInputMode|conceptEntityTab|conceptCharacterSubtab|conceptEnvironmentSubtab|conceptPropSubtab|conceptBrandingSubtab|mode|monView|compositingView|compositeTab|pageMode|browserTab|generateTool|collection|primaryMode|centerTab|scopeMode|isAdding|showMoodboard|styleRefsOpen|isScriptImportOpen|isStylePresetOpen)$/;
const bundle = path.join(here,'.layout-suite-render.cjs');
await build({entryPoints:[path.join(here,'layout-suite-entry.tsx')],outfile:bundle,bundle:true,platform:'node',format:'cjs',packages:'external',jsx:'automatic',logLevel:'silent',
  define:{'import.meta.env':JSON.stringify({DEV:false,PROD:true,MODE:'review',BASE_URL:'/'})},
  loader:{'.png':'dataurl','.jpg':'dataurl','.jpeg':'dataurl','.webp':'dataurl','.svg':'dataurl','.woff2':'dataurl','.glb':'dataurl'},
  plugins:[{name:'review-only',setup(b){
    b.onResolve({filter:/\?url$/},args=>({path:args.path,namespace:'review-url'}));
    b.onLoad({filter:/.*/,namespace:'review-url'},()=>({contents:'export default ""',loader:'js'}));
    b.onResolve({filter:/^pdfjs-dist/},args=>({path:args.path,namespace:'review-pdf'}));
    b.onLoad({filter:/.*/,namespace:'review-pdf'},()=>({contents:'export const GlobalWorkerOptions={}; export const getDocument=()=>{throw Error("PDF processing disabled in static review")}',loader:'js'}));
    b.onLoad({filter:/\.css$/},async args=>{styles.set(args.path,await readFile(args.path,'utf8'));return {contents:'',loader:'js'};});
    b.onLoad({filter:/\.[tj]sx?$/},async args=>{
      if(!args.path.startsWith(path.join(root,'src')))return;
      let text=await readFile(args.path,'utf8');
      const rel=path.relative(root,args.path).replaceAll('\\','/');
      sources.set(rel,createHash('sha256').update(text).digest('hex'));
      text=text.replace(/import\.meta\.glob\([^;]+\);/g,';');
      const source=ts.createSourceFile(args.path,text,ts.ScriptTarget.Latest,true,args.path.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
      const edits=[];
      const setters = new Map();
      const visit=n=>{
        if(ts.isVariableDeclaration(n)&&ts.isArrayBindingPattern(n.name)&&n.initializer&&ts.isCallExpression(n.initializer)&&/^(useState|useHistoryState|React\.useState)$/.test(n.initializer.expression.getText(source))){
          const variable=n.name.elements[0]?.name?.getText(source);
          const init=n.initializer.arguments[0];
          if(variable&&init){
            const key=rel+':'+variable;
            states.push({key,file:rel,variable,type:n.initializer.typeArguments?.[0]?.getText(source)||'',initial:init.getText(source),setter:n.name.elements[1]?.name?.getText(source)||''});
            if(navVariables.test(variable))setters.set(n.name.elements[1]?.name?.getText(source),key);
            edits.push({start:init.getStart(source),end:init.end,text:'globalThis.__layoutSeed('+JSON.stringify(key)+',()=>('+init.getText(source)+'))'});
          }
        }
        ts.forEachChild(n,visit);
      };
      visit(source);
      if(rel==='src/components/ProjectWorldbuildingPanel.tsx')setters.set('setSection',rel+':section');
      const mark=n=>{
        if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n)){
          const a=n.attributes.properties.find(a=>ts.isJsxAttribute(a)&&a.name.getText(source)==='onClick');
          const mappings=[];
          if(a){
            const find=c=>{
              if(ts.isCallExpression(c)&&setters.has(c.expression.getText(source))&&c.arguments.length){
                const value=c.arguments[0];
                if(ts.isStringLiteral(value)||value.kind===ts.SyntaxKind.TrueKeyword||value.kind===ts.SyntaxKind.FalseKeyword||ts.isPropertyAccessExpression(value))mappings.push([setters.get(c.expression.getText(source)),value.getText(source)]);
              }
              ts.forEachChild(c,find);
            };find(a);
          }
          if(mappings.length){
            const attr=' data-review-nav={JSON.stringify({'+mappings.map(([k,v])=>JSON.stringify(k)+':'+v).join(',')+'})}';
            const pos=n.end-(ts.isJsxSelfClosingElement(n)?2:1);
            edits.push({start:pos,end:pos,text:attr});
          }
        }
        ts.forEachChild(n,mark);
      };mark(source);
      let contents=text;
      for(const e of edits.sort((a,b)=>b.start-a.start))contents=contents.slice(0,e.start)+e.text+contents.slice(e.end);
      return {contents,loader:args.path.endsWith('x')?'tsx':'ts'};
    });
  }}]});
const overrides={
 'src/App.tsx:user':{id:'layout-review-user',name:'Review',email:'review@example.invalid',role:'director'},
 'src/App.tsx:authStatus':'signed_in','src/App.tsx:uiMode':'pro','src/App.tsx:theme':'light',
 'src/App.tsx:showOnboarding':false,'src/App.tsx:isAssistantVisible':false,
 'src/App.tsx:activeWorkspace':'LOCAL_AI',
};
const used=new Set();
globalThis.__layoutSeed=(key,original)=>{used.add(key);return Object.hasOwn(overrides,key)?overrides[key]:original();};
globalThis.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{},clear:()=>{}};
globalThis.fetch=()=>{throw Error('Network is disabled in static layout rendering');};
const {createRequire}=await import('node:module');
const require=createRequire(import.meta.url);
require.extensions['.css']=(module,filename)=>{styles.set(filename,readFileSync(filename,'utf8'));module.exports={};};
const {renderApp}=require(bundle);
const suite = await import('./layout-suite-generator.mjs');
await suite.generate({root,here,out,states,styles,sources,overrides,used,renderApp,navVariables});
await unlink(bundle);
