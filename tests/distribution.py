"""Verify that only the contents of dist are necessary for a game."""
import json,re
from pathlib import Path
from PIL import Image
folder=Path(__file__).resolve().parents[1]/'dist'
files=list(folder.rglob('*'))
assert all(f.is_file() and not f.is_symlink() for f in files)
names={f.name for f in files}
size=sum(f.stat().st_size for f in files)
assert size<20_000_000,size
info=json.loads((folder/'game.json').read_text())
assert set(info)=={'id','title','tagline'}
assert info['id']=='brinewake' and info['title']=='Brinewake'
assert len(info['tagline'])>30
assert 'Main story complete' in (folder/'AGENTS.md').read_text()
manifest=json.loads((folder/'manifest.webmanifest').read_text())
assert manifest['display']=='fullscreen' and manifest['start_url']==manifest['scope']=='./'
sw=(folder/'sw.js').read_text()
cache=re.search("cacheName='(brinewake:[0-9]+)'",sw)[1]
entries=re.findall(r"'\./([^']+)'",sw)
assert len(set(entries))==len(entries)
assert not set(entries)-names,set(entries)-names
assert all(item['src'].startswith('./') and item['src'][2:] in entries for item in manifest['icons'])
assert names-set(entries)=={'AGENTS.md','sw.js','Barlow-LICENSE.txt','Cinzel-LICENSE.txt','screen1.jpg','screen2.jpg','screen3.jpg'},names-set(entries)
for f in files:
 if f.suffix=='.js':
  for url in re.findall(r"""(?:from |import\(|new Worker\()\s*['"]([^'"]+)""",f.read_text()):
   assert url.startswith('./') and url[2:] in entries,(f,url)
 if f.suffix=='.jpg':
  with Image.open(f) as im:
   assert im.size==(1280,720) and im.format=='JPEG',(f,im.size)
   im.verify()
print(cache,'·',len(files),'files ·',size,'bytes ·',20_000_000-size,'bytes spare ·',len(entries),'cached resources')
