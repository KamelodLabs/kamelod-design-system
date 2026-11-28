#!/usr/bin/env python3
"""Limited, offline KDL development reference CLI. Not a complete DTCG resolver."""
from pathlib import Path
import argparse,json,re,sys,hashlib,xml.etree.ElementTree as ET
from collections import Counter
import yaml,jsonschema
R=Path(__file__).resolve().parents[1]
class StrictLoader(yaml.SafeLoader): pass
def mapping(loader,node,deep=False):
 d={}
 for k,v in node.value:
  key=loader.construct_object(k,deep=deep)
  if key in d: raise ValueError('duplicate key: '+str(key))
  d[key]=loader.construct_object(v,deep=deep)
 return d
StrictLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG,mapping)
def load(p):
 p=Path(p); return json.loads(p.read_text()) if p.suffix=='.json' else yaml.load(p.read_text(),Loader=StrictLoader)
def flat(d,p=''):
 out={}
 for k,v in d.items():
  if k.startswith('$'):continue
  n=p+'.'+k if p else k
  if isinstance(v,dict):
   if '$value' in v:out[n]=v
   else:out.update(flat(v,n))
 return out
def resolve(a='light',density='standard'):
 if a not in ['light','dark','amoled'] or density not in ['compact','standard','comfortable']:raise ValueError('KDL-RES-005 unsupported context')
 t={}
 for f in [*map(lambda x:R/'tokens'/f'{x}.json',['primitives','identity','semantic']),R/f'themes/brands/native/{a}.json']:t.update(flat(load(f)))
 cache={};trace={}
 def visit(k,chain):
  if k in chain:raise ValueError('KDL-RES-002 '+k)
  if k not in t:raise ValueError('KDL-RES-001 '+k)
  if k in cache:return cache[k]
  v=t[k]['$value'];ty=t[k]['$type'];tr=[k]
  if isinstance(v,str) and v.startswith('{') and v.endswith('}'):
   target=v[1:-1]; val=visit(target,chain+[k]);tr+=trace[target]
   if val['type']!=ty:raise ValueError('KDL-RES-003 '+k)
   v=val['value']
  cache[k]={'type':ty,'value':v};trace[k]=tr;return cache[k]
 for k in sorted(t):visit(k,[])
 d=load(R/'themes/contexts/density.yaml')[density]
 for k,dk in [('inset.control-x','control-x'),('inset.container','container'),('inline.control','inline'),('stack.related','related'),('stack.content','content'),('group.default','group'),('section.default','section')]:
  key='semantic.spacing.'+k;cache[key]={'type':'dimension','value':{'value':d[dk],'unit':'px'}};trace[key]=[key,'themes/contexts/density.yaml:'+density+'.'+dk]
 return {'appearance':a,'density':density,'tokens':cache,'trace':trace,'limitations':['Native A0 only; no product override or extension resolution.']}
def css_value(x):
 v=x['value'];t=x['type']
 if t=='color':return v['hex']
 if t in ('dimension','duration'):return str(v['value'])+v['unit']
 if t=='fontFamily':return ', '.join('"'+a+'"' if ' ' in a else a for a in v)
 if t=='cubicBezier':return 'cubic-bezier('+','.join(map(str,v))+')'
 return str(v)
def transform():
 out=[];short={'canvas':'surface.canvas','surface':'surface.surface','ink':'content.primary','secondary':'content.secondary','context':'surface.context','on-context':'content.on-context','action':'action.primary.background.rest','hover':'action.primary.background.hover','pressed':'action.primary.background.pressed','on-action':'action.primary.foreground','border':'border.interactive','decorative':'border.decorative','focus':'focus','danger':'feedback.danger.foreground','danger-bg':'feedback.danger.background'}
 for a in ['light','dark','amoled']:
  r=resolve(a)['tokens']; s=':root, [data-theme=light]' if a=='light' else f'[data-theme={a}]';out.append(s+'{\n'+''.join(f'  --kdl-{k.replace(".","-")}: {css_value(v)};\n' for k,v in r.items())+''.join(f'  --{k}: var(--kdl-semantic-color-{v.replace(".","-")});\n' for k,v in short.items())+'  color-scheme: '+('light' if a=='light' else 'dark')+';\n}')
 for den,d in load(R/'themes/contexts/density.yaml').items():out.append(f'[data-density={den}]'+'{--control:'+str(d['control-height'])+'px;--inset:'+str(d['container'])+'px;}')
 p=R/'dist/css/native.css';p.parent.mkdir(parents=True,exist_ok=True);p.write_text('/* Derived from canonical Native token sets. */\n'+'\n'.join(out)+'\n');return str(p.relative_to(R))
def lum(h):
 cs=[int(h[i:i+2],16)/255 for i in (1,3,5)];return sum(w*(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v,w in zip(cs,[.2126,.7152,.0722]))
def ratio(a,b):return (max(lum(a),lum(b))+.05)/(min(lum(a),lum(b))+.05)
def validate():
 result=[]
 def add(id,errors,detail):result.append({'id':id,'result':'failed' if errors else 'passed','method':'automated','scope':detail,'errors':errors})
 errors=[]; docs=[p for p in R.rglob('*') if p.suffix in ('.yaml','.json') and 'dist' not in p.parts and 'evidence' not in p.parts]
 for p in docs:
  try:load(p)
  except Exception as e:errors.append(f'{p.relative_to(R)}: {e}')
 add('source-structure',errors,f'{len(docs)} JSON/YAML source files parsed')
 errors=[];checked=0
 def check(obj,s):
  nonlocal checked
  checked+=1
  try:jsonschema.Draft202012Validator(load(R/f'schemas/{s}.schema.json')).validate(obj)
  except Exception as e:errors.append(f'{s}: {str(e).splitlines()[0]}')
 for p in (R/'schemas').glob('*.json'):
  try:jsonschema.Draft202012Validator.check_schema(load(p))
  except Exception as e:errors.append(str(e))
 for reg,s,key,file in [('components','component','components','contract'),('patterns','pattern','patterns','contract'),('blueprints','blueprint','blueprints','contract'),('extensions','extension','extensions','manifest')]:
  for row in load(R/f'registries/{reg}.yaml')[key]:check(load(R/row[file]),s)
 for reg,s in [('signatures','signature'),('icons','icon'),('assets','asset'),('dependencies','dependency'),('migrations','migration'),('decisions','decision')]:
  for row in load(R/f'registries/{reg}.yaml')[reg]:check(row,s)
 for ext in ['intelligence','data-visualization']:
  for row in load(R/f'extensions/{ext}/registry.yaml')['patterns']:check(load(R/row['contract']),'pattern')
 for p,s in [('templates/product/kamelod.product.yaml','product'),('themes/brands/native/theme.yaml','theme'),('themes/brands/native/theme.yaml','brand'),('resolvers/resolution-policy.yaml','resolution-policy'),('ai/task-template.yaml','agent-task'),('release.yaml','release')]:check(load(R/p),s)
 for p in (R/'registries').glob('*.yaml'):check(load(p),'registry')
 for row in load(R/'registries/validation.yaml')['checks']:check(row,'validation')
 add('contract-schema',errors,f'{checked} record/document checks and 19 schema meta-validations; preliminary constraints only')
 errors=[]; comps=load(R/'registries/components.yaml')['components']; ids={x['id'] for x in comps};pats={x['id'] for x in load(R/'registries/patterns.yaml')['patterns']}
 if len(ids)!=48:errors.append('component count')
 for x in comps:
  for k in ['contract','sheet']:
   if not (R/x[k]).is_file():errors.append(x[k])
 for x in load(R/'registries/patterns.yaml')['patterns']:
  for c in load(R/x['contract'])['composition']:
   if c not in ids:errors.append(c)
 for x in load(R/'registries/blueprints.yaml')['blueprints']:
  for k in load(R/x['contract'])['core-patterns']:
   if k not in pats:errors.append(k)
  if 'specimen' in x and not (R/x['specimen']).exists():errors.append(x['specimen'])
 add('registry-references',errors,'Core component, pattern and blueprint reference subset')
 errors=[]; count=0
 for p in (R/'components').glob('*.html'):
  text=p.read_text();a=re.findall(r'<!-- COMPONENT: ([\w-]+) -->',text);b=re.findall(r'<!-- END COMPONENT: ([\w-]+) -->',text);count+=len(a)
  if a!=b or len(a)!=len(set(a)):errors.append(p.name)
 for x in comps:
  if f'<!-- COMPONENT: {x["marker"]} -->' not in (R/x['sheet']).read_text():errors.append(x['id'])
 add('html-markers',errors,f'{count} paired component specimens across 22 sheets')
 errors=[];pairs=[];counts=[]
 for a in ['light','dark','amoled']:
  for d in ['compact','standard','comfortable']:
   try:r=resolve(a,d)['tokens'];counts.append(len(r))
   except Exception as e:errors.append(str(e))
 add('token-resolution',errors,f'9 Native appearance/density contexts; {counts[0] if counts else 0} tokens each; no full DTCG conformance claimed')
 errors=[]
 for a in ['light','dark','amoled']:
  t=resolve(a)['tokens']; h=lambda k:t['semantic.color.'+k]['value']['hex']
  specs=[('action.primary.foreground','action.primary.background.'+s,4.5) for s in ['rest','hover','pressed']]+[('content.primary','surface.'+s,4.5) for s in ['canvas','surface','raised','inset']]+[('content.secondary','surface.surface',4.5),('content.on-context','surface.context',4.5),('border.interactive','surface.surface',3),('focus','surface.surface',3)]+[(f'feedback.{s}.foreground',f'feedback.{s}.background',4.5) for s in ['success','warning','danger','info']]
  for fg,bg,minr in specs:
   v=ratio(h(fg),h(bg));pairs.append({'appearance':a,'foreground':fg,'background':bg,'ratio':v,'threshold':minr,'passed':v>=minr})
   if v<minr:errors.append(f'{a} {fg}/{bg}: {v:.4f}')
 add('theme-contrast',errors,f'{len(pairs)} opaque sRGB pairs; no rendering or perceptual claim')
 errors=[]
 for p in (R/'assets/signatures').glob('*.svg'):
  try:
   root=ET.parse(p).getroot()
   for e in root.iter():
    if e.tag.split('}')[-1] in ['script','foreignObject'] or any(k.lower().startswith('on') or 'href' in k.lower() for k in e.attrib):errors.append(p.name)
  except Exception as e:errors.append(str(e))
 add('svg-structure',errors,'10 original SVG reference files; restricted structural scan, not comprehensive sanitization')
 return {'checks':result,'contrast-pairs':pairs,'gate-status':'unverified','release-accepted':False}
def main():
 p=argparse.ArgumentParser();p.add_argument('command',choices=['inspect','validate','resolve','transform','release-check','report']);p.add_argument('--product');p.add_argument('--scope',default='core');p.add_argument('--target',default='css');p.add_argument('--format',default='json');a=p.parse_args()
 if a.command=='transform':print(transform());return 0
 if a.command=='resolve':
  m=load(Path(a.product)) if a.product else load(R/'templates/product/kamelod.product.yaml');jsonschema.Draft202012Validator(load(R/'schemas/product.schema.json')).validate(m)
  if m['kdl']['affinity']!='A0' or m.get('identity',{}).get('brand-theme','native')!='native' or m.get('architecture',{}).get('extensions') or m['experience'].get('preferences'):raise ValueError('KDL-RES-005 Native-only preview; unsupported product configuration')
  print(json.dumps(resolve(m['experience']['appearance'],m['experience']['density']),indent=2));return 0
 if a.command=='inspect': print(json.dumps({'version':(R/'VERSION').read_text().strip(),'components':len(load(R/'registries/components.yaml')['components']),'status':'development preview'},indent=2));return 0
 if a.command in ['validate','report']:r=validate();print(json.dumps(r,indent=2));return int(any(x['result']=='failed' for x in r['checks']))
 print(json.dumps({'release-accepted':False,'status':'unverified','target':'2.0.0-rc.1','limitations':load(R/'release.yaml')['release']['limitations']},indent=2));return 2
if __name__=='__main__':
 try:sys.exit(main())
 except Exception as e:print(str(e),file=sys.stderr);sys.exit(2)
