import sys
from PIL import Image
out=sys.argv[1]; files=sys.argv[2:]; W,H=450,300; cols=3
rows=(len(files)+cols-1)//cols
S=Image.new('RGB',(W*cols,H*rows),(0,0,0))
for i,f in enumerate(files):
    im=Image.open(f).convert('RGB'); im=im.resize((W,int(im.height*W/im.width)))
    S.paste(im.crop((0,0,W,H)),((i%cols)*W,(i//cols)*H))
S.save(out); print(out)
