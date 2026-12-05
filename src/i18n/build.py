import json,re,sys,os
base=os.path.dirname(os.path.abspath(__file__)); root=os.path.dirname(base)
runs=json.load(open(base+'/runs.json',encoding='utf-8'))
d={}
for f in sorted(os.listdir(base)):
    if f.startswith('tr') and f.endswith('.tsv'):
        for l in open(base+'/'+f,encoding='utf-8'):
            l=l.rstrip('\n')
            if not l: continue
            i,e=l.split('\t',1); d[runs[int(i)]]=e
# extra entries (key -> en), file extra.json
if os.path.exists(base+'/extra.json'):
    d.update(json.load(open(base+'/extra.json',encoding='utf-8')))
rules=open(base+'/rules.js',encoding='utf-8').read().rstrip().rstrip(',')
src=open(base+'/i18n.src.js',encoding='utf-8').read()
gen=src.replace('__DICT__',json.dumps(d,ensure_ascii=False,separators=(',',':'))).replace('__RULES__',rules)
open(base+'/i18n.gen.js','w',encoding='utf-8').write(gen)
def inject(path):
    s=open(path,encoding='utf-8').read()
    if '/*I18N-BEGIN*/' in s:
        s=re.sub(r'/\*I18N-BEGIN\*/.*?/\*I18N-END\*/',lambda m:gen,s,flags=re.S)
    else:
        if path.endswith('lab-hub.html'): s=s.replace('<script>\n','<script>\n'+gen+'\n',1) if '<script>\n' in s else s.replace('<script>','<script>\n'+gen+'\n',1)
        else: sys.exit('no marker in '+path)
    open(path,'w',encoding='utf-8').write(s)
inject(root+'/lab-hub.html')
print('entries',len(d),'gen bytes',len(gen))

inject(root+'/cloud/student.html')
print('student injected')
