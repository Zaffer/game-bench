from PIL import Image, ImageStat, ImageChops
from pathlib import Path
def shot(name):
 a=Image.open(Path('.playtest')/(name+'.png')).convert('RGB')
 assert a.size==(1280,720)
 scene=a.crop((230,110,1040,530))
 assert sum(ImageStat.Stat(scene).stddev)>55
 return scene.resize((100,55))
for group in ['king','under']:
 imgs=[shot(group+str(i)) for i in range(1,5)]
 for i,a in enumerate(imgs):
  for b in imgs[:i]:
   diff=sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)
   assert diff>18,(group,i,diff)
out=[]
for p in Path('dist').glob('screen*.jpg'):
 a=Image.open(p)
 assert a.size==(1280,720) and a.format=='JPEG'
 for b in out:assert sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)>20
 out.append(a)
print('Scene variation passed.',len(out),'promo images checked.')
