"""Lista o extrae archivos de un .zip remoto usando peticiones HTTP Range,
para descargar solo las partes necesarias (ahorro de datos).
Uso:
  python -I zipremoto.py list URL
  python -I zipremoto.py get URL DESTINO patron1 [patron2 ...]   (patrones: subcadenas de la ruta)
"""
import sys, struct, zlib, urllib.request, os, fnmatch

UA = {'User-Agent': 'Mozilla/5.0 (zip-range-reader)'}
total_bytes = 0

def rng(url, start, end):
    global total_bytes
    req = urllib.request.Request(url, headers={**UA, 'Range': f'bytes={start}-{end}'})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
        if r.status != 206:
            raise SystemExit(f'El servidor no acepta Range (status {r.status}); habría que bajar todo.')
    total_bytes += len(data)
    return data

def size_of(url):
    # GET de 1 byte (las URL firmadas no siempre aceptan HEAD); el total viene en Content-Range
    req = urllib.request.Request(url, headers={**UA, 'Range': 'bytes=0-0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        cr = r.headers.get('Content-Range', '')
        return int(cr.split('/')[-1]), 'bytes'

def central_dir(url):
    size, ar = size_of(url)
    tail = rng(url, max(0, size - 65557), size - 1)
    i = tail.rfind(b'PK\x05\x06')
    if i < 0: raise SystemExit('No encontré el directorio del zip')
    _, _, _, _, n, cd_size, cd_off, _ = struct.unpack('<IHHHHIIH', tail[i:i + 22])
    if cd_off == 0xFFFFFFFF:  # zip64
        j = tail.rfind(b'PK\x06\x06')
        n, cd_size, cd_off = struct.unpack('<QQQ', tail[j + 32:j + 56])
    cd = rng(url, cd_off, cd_off + cd_size - 1)
    entries, p = [], 0
    while p < len(cd) and cd[p:p + 4] == b'PK\x01\x02':
        (_, _, _, _, method, _, _, crc, csize, usize, nl, el, cl, _, _, _, off) = struct.unpack('<IHHHHHHIIIHHHHHII', cd[p:p + 46])
        name = cd[p + 46:p + 46 + nl].decode('utf-8', 'replace')
        extra = cd[p + 46 + nl:p + 46 + nl + el]
        q = 0
        while q < len(extra):
            hid, hl = struct.unpack('<HH', extra[q:q + 4])
            if hid == 1:
                vals = extra[q + 4:q + 4 + hl]; k = 0
                if usize == 0xFFFFFFFF: usize = struct.unpack('<Q', vals[k:k + 8])[0]; k += 8
                if csize == 0xFFFFFFFF: csize = struct.unpack('<Q', vals[k:k + 8])[0]; k += 8
                if off == 0xFFFFFFFF: off = struct.unpack('<Q', vals[k:k + 8])[0]; k += 8
            q += 4 + hl
        entries.append(dict(name=name, method=method, csize=csize, usize=usize, off=off))
        p += 46 + nl + el + cl
    return size, entries

def extract(url, e, dest):
    # una sola petición por archivo (cabecera local + datos, con margen) para caber en URLs que vencen rápido
    blob = rng(url, e['off'], e['off'] + 30 + 1024 + e['csize'])
    nl, el = struct.unpack('<HH', blob[26:30])
    start = 30 + nl + el
    data = blob[start:start + e['csize']]
    if e['method'] == 8: data = zlib.decompress(data, -15)
    elif e['method'] != 0: raise SystemExit(f'Compresión no soportada ({e["method"]}) en {e["name"]}')
    out = os.path.join(dest, e['name'].replace('/', os.sep))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'wb') as f: f.write(data)
    return out

if __name__ == '__main__':
    cmd, url = sys.argv[1], sys.argv[2]
    size, entries = central_dir(url)
    if cmd == 'list':
        print(f'ZIP total: {size/1e6:.1f} MB, {len(entries)} archivos')
        for e in entries:
            if not e['name'].endswith('/'): print(f"{e['csize']/1e6:8.2f} MB  {e['name']}")
    else:
        dest, pats = sys.argv[3], sys.argv[4:]
        sel = [e for e in entries if not e['name'].endswith('/') and any(fnmatch.fnmatch(e['name'], p) for p in pats)]
        need = sum(e['csize'] for e in sel)
        sel = [e for e in sel if not os.path.exists(os.path.join(dest, e['name'].replace('/', os.sep)))]
        need = sum(e['csize'] for e in sel)
        print(f'Seleccionados {len(sel)} archivos nuevos, {need/1e6:.2f} MB comprimidos')
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=max(1, len(sel))) as ex:
            for out in ex.map(lambda e: extract(url, e, dest), sel): print('  ->', out)
    print(f'Datos usados en esta llamada: {total_bytes/1e6:.2f} MB')
