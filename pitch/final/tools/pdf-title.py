#!/usr/bin/env python3
"""Set /Title on out/deck.pdf by appending an incremental update (new Info dict + xref + trailer).

The engine's raster PDF is printed from an untitled page, so its Info title is "about:blank".
Usage: python3 tools/pdf-title.py out/deck.pdf "Care Label"
"""
import re, sys

path, title = sys.argv[1], sys.argv[2]
data = open(path, 'rb').read()
tail = data[-2048:]
size = int(re.findall(rb'/Size\s+(\d+)', tail)[-1])
root = re.findall(rb'/Root\s+(\d+\s+\d+\s+R)', tail)[-1]
prev = int(re.findall(rb'startxref\s+(\d+)', tail)[-1])
esc = title.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')

body = data if data.endswith(b'\n') else data + b'\n'
off = len(body)
obj = f'{size} 0 obj\n<</Title ({esc}) /Producer (Care Label pitch deck)>>\nendobj\n'.encode()
xref_at = off + len(obj)
xref = f'xref\n{size} 1\n{off:010d} 00000 n \n'.encode()
trailer = (b'trailer\n<</Size ' + str(size + 1).encode() + b' /Root ' + root + b' /Info ' + f'{size} 0 R'.encode()
           + b' /Prev ' + str(prev).encode() + b'>>\nstartxref\n' + str(xref_at).encode() + b'\n%%EOF\n')
open(path, 'wb').write(body + obj + xref + trailer)
print(f'{path}: /Title ({title})')
