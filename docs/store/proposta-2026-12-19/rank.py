import re,sys,urllib.parse,subprocess
qs=sys.argv[1:]
for q in qs:
    s=subprocess.run(['curl','-sL','-A','Mozilla/5.0 (X11; Linux x86_64) Chrome/140','-H','Accept-Language: en','https://chromewebstore.google.com/search/'+urllib.parse.quote(q)+'?hl=en'],capture_output=True,text=True).stdout
    ids=[]
    for m in re.finditer(r'\./detail/([^/"?]+)/([a-p]{32})',s):
        if m.group(2) not in ids: ids.append(m.group(2))
    ours=ids.index('bioknpaeahidbelaljjohjofiloeodmb')+1 if 'bioknpaeahidbelaljjohjofiloeodmb' in ids else None
    cp=ids.index('kmhjlnokjigmnimgjjmiahlinjbcebkg')+1 if 'kmhjlnokjigmnimgjjmiahlinjbcebkg' in ids else None
    print(f'{q!r}: noi {ours}, copia {cp}, risultati {len(ids)}')
