#!/usr/bin/env python3
# Menyusun ulang site/index.html dari dev/ (head + style.css + mid + src/*.js + tail). Jalankan: python3 dev/assemble.py
import glob,os
d=os.path.dirname(os.path.abspath(__file__)); r=lambda p:open(os.path.join(d,p),encoding='utf8').read()
js='\n'.join(open(f,encoding='utf8').read() for f in sorted(glob.glob(os.path.join(d,'src','*.js'))))
out=r('head.html')+r('style.css')+r('mid.html')+js+r('tail.html')
open(os.path.join(d,'..','site','index.html'),'w',encoding='utf8').write(out); print('index.html',len(out))
