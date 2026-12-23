import sys
from PIL import Image
out,w,h,cols,*fs=sys.argv[1:];w,h,cols=int(w),int(h),int(cols)
im=Image.new('RGB',(cols*w,h*((len(fs)+cols-1)//cols)),(24,27,36))
for i,f in enumerate(fs):
    a=Image.open(f).convert('RGBA');a.thumbnail((w,h));im.paste(a,(i%cols*w,i//cols*h),a)
im.save(out)
