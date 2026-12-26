import re,sys,json,glob
N={}
for f in glob.glob(sys.argv[1]+'/src/**/*.js',recursive=True):
    s=open(f,encoding='utf8').read()
    for m in re.finditer(r"import\s+([^;]*?)\s+from\s+'(three[^']*)'",s):
        st=N.setdefault(m[2],set())
        b=re.search(r'\{([^}]*)\}',m[1])
        if b:
            for x in b[1].split(','):
                x=x.strip().split(' as ')[0].strip()
                if x: st.add(x)
        for x in re.findall(r'THREE\.([A-Z]\w*)',s): N.setdefault('three',set()).add(x)
json.dump({k:sorted(v) for k,v in N.items()},open('names.json','w'))
print({k:len(v) for k,v in N.items()})
