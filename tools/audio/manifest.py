"""merge tools/audio/.parts/{sfx,music}.json -> assets/audio/audio.json"""
import json,os
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(H))
def build():
    o={}
    for k in('sfx','music'):
        p=f'{H}/.parts/{k}.json'; o[k]=json.load(open(p)) if os.path.exists(p) else {}
    A=f'{R}/assets/audio'; json.dump(o,open(f'{A}/audio.json','w'),separators=(',',':'))
    keep={f for e in o['sfx'].values() for f in e['files']}|{f for e in o['music'].values() for f in e['stems']}
    for d in('sfx','music'):
        if os.path.isdir(f'{A}/{d}'):
            for f in os.listdir(f'{A}/{d}'):
                if f'{d}/{f}' not in keep: os.remove(f'{A}/{d}/{f}')
            print(d,round(sum(os.path.getsize(f'{A}/{d}/{f}') for f in os.listdir(f'{A}/{d}'))/1e6,2),'MB')
if __name__=='__main__': build()
