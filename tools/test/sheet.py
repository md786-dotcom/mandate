import sys,glob
from PIL import Image
out=sys.argv[1]; fs=sys.argv[2:]
ims=[Image.open(f) for f in fs]; W=ims[0].width;H=ims[0].height
rows=(len(ims)+1)//2
m=Image.new('RGB',(W*2+10,(H+10)*rows),(60,60,60))
for i,im in enumerate(ims): m.paste(im,((i%2)*(W+10),(i//2)*(H+10)))
m.save(out)
