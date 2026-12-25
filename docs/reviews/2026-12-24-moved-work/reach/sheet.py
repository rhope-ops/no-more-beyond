import sys; from PIL import Image
F=sys.argv[2:]; I=[Image.open(f) for f in F]; w,h=I[0].size; S=Image.new('RGB',(w*2,h*((len(I)+1)//2)))
for i,m in enumerate(I): S.paste(m,(i%2*w,i//2*h))
S.save(sys.argv[1],quality=90)
