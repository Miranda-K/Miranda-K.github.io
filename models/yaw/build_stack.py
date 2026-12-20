"""Convert the yaw-stack STLs (models/yaw/source/) into one compact binary for the browser.

Output: models/yaw-stack.bin
  uint32 json_len | json (utf-8, space padded to 4 bytes) | int16 positions | uint16 indices
Each part keeps one decimated mesh; identical screws/dowels are stored once with a list of offsets.
Positions are quantized to int16 inside each part's bounding box (min + q * scale).
Units: mm, Y up, origin at the bearing's centre axis / bearing bottom.

Run:  python models/yaw/build_stack.py   (needs trimesh, numpy, fast-simplification)
"""
import json, pathlib, struct
import numpy as np
import trimesh
import fast_simplification

HERE = pathlib.Path(__file__).parent
SRC = HERE / 'source'
OUT = HERE.parent / 'yaw-stack.bin'
P = 'yaw redesign assembly - '

PARTS = [  # id, files, target triangles per mesh
    ('bearing', ['Igus slew bearing - PRT_01_30_1-2'], 7000),
    ('m4', [f'CS M4 35mm-{i}' for i in (5, 6, 7, 8)], 466),
    ('plate', ['mkstoppingpalte-1'], 4400),
    ('gear', ['57545K785_Metal Worm Gear-1'], 11000),
    ('dowels', ['dowel pin-1', 'dowel pin-2'], 304),
    ('bedplate', ['bedplate connector plate^yaw redesign assembly-1'], 1900),
    ('m8', [f'91290A214_Black-Oxide Alloy Steel Socket Head Screw(1)-{i}' for i in (1, 2, 3, 4)], 1400),
    ('corner', [f'91290A434_Black-Oxide Alloy Steel Socket Head Screw-{i}' for i in (1, 5, 6, 7)], 1400),
]


def load(name):
    m = trimesh.load_mesh(SRC / f'{P}{name}.STL')
    m.merge_vertices()
    return m


bearing = load(PARTS[0][1][0])
cx, cz = (bearing.bounds[0][[0, 2]] + bearing.bounds[1][[0, 2]]) / 2
y0 = bearing.bounds[0][1]
origin = np.array([cx, y0, cz])

meta, pos_chunks, idx_chunks = [], [], []
v_off = i_off = 0
for pid, files, target in PARTS:
    # group meshes that are pure translations of each other; anything else gets its own piece
    groups = []
    for m in (load(f) for f in files):
        for b, offs in groups:
            # same size bounding box -> same fastener; only its position differs
            # (a screw spun about its own axis looks the same, so a translation is enough)
            d = m.bounds.mean(0) - b.bounds.mean(0)
            if np.allclose(m.extents, b.extents, atol=0.05) and abs(m.volume - b.volume) < 0.01 * abs(b.volume):
                offs.append(d)
                break
        else:
            groups.append((m, [np.zeros(3)]))
    for base, offsets in groups:
        if len(base.faces) > target:
            # high aggressiveness wrecks the gear teeth, so step down until the shape holds (bounds within 0.3 mm)
            for agg in (6, 5, 4, 3):
                v, f = fast_simplification.simplify(base.vertices.astype(np.float32), base.faces.astype(np.int32),
                                                    1 - target / len(base.faces), agg=agg)
                t = trimesh.Trimesh(v, f, process=True)
                if np.abs(t.bounds - base.bounds).max() < 0.3:
                    base = t
                    break
        base.vertices -= origin
        lo, hi = base.bounds
        scale = np.maximum(hi - lo, 1e-6) / 65535
        q = np.round((base.vertices - lo) / scale - 32768).astype(np.int16)
        faces = base.faces.astype(np.uint16)
        assert len(base.vertices) < 65536
        meta.append({
            'id': pid, 'min': lo.round(4).tolist(), 'scale': scale.tolist(),
            'offsets': [o.round(3).tolist() for o in offsets],
            'v': [v_off, len(q)], 'i': [i_off, faces.size],
        })
        pos_chunks.append(q.tobytes())
        idx_chunks.append(faces.tobytes())
        v_off += len(q)
        i_off += faces.size
        print(f'{pid:9s} x{len(offsets)}  {len(base.faces):6d} tris  y {lo[1]:6.1f}..{hi[1]:6.1f}')

pos = b''.join(pos_chunks)
pos += b'\0' * (-len(pos) % 4)
head = json.dumps({'parts': meta, 'posBytes': len(pos)}).encode()
head += b' ' * (-len(head) % 4)
OUT.write_bytes(struct.pack('<I', len(head)) + head + pos + b''.join(idx_chunks))
print(f'wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB)')
