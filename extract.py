import sys,io,zipfile,json,subprocess,resource
resource.setrlimit(resource.RLIMIT_AS,(768*1024**2,)*2)
resource.setrlimit(resource.RLIMIT_CPU,(25,25))
data=sys.stdin.buffer.read()
ext=sys.argv[1]
def run(args,content=data):
    return subprocess.check_output(args,input=content,timeout=22).decode()
if ext=='pdf':
    text=run(['pdftotext','-','-'])
elif ext=='docx':
    from xml.etree import ElementTree as ET
    z=zipfile.ZipFile(io.BytesIO(data))
    assert z.getinfo('word/document.xml').file_size<10000000
    text='\n'.join(''.join(p.itertext()) for p in ET.fromstring(z.read('word/document.xml')).findall('.//{*}p'))
elif ext=='ipynb':
    text='\n'.join(''.join(c['source']) for c in json.loads(data)['cells'])
elif ext in ('png','jpg','jpeg'):
    text=run(['tesseract','stdin','stdout','-l','eng'])
else:
    text=data.decode('utf-8-sig')
print(text.strip()[:50001])
