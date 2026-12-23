#!/usr/bin/env python3
"""Real motion capture -> fight motion library for the rig.

Reads the CMU Motion Capture skeleton clips in assets/mocap/*.glb (CMU Graphics Lab database, free for any use,
mocap.cs.cmu.edu/faqs.php; GLB conversion: huggingface.co/datasets/codepawl/cmu-mocap-glb), runs forward kinematics,
and writes assets/mocap/lib.js: per clip, 30 fps joint positions in the rig's space (x = forward toward the opponent,
y = up, z = side; units = rig units, 1 m = SCALE), with the slow drift of the performer's heading and position removed
(the engine places and faces the fighter; the clip keeps every step, lunge, twist and bob), plus the strike moments
(fist or foot at full extension) found automatically so a strike's contact frame can be put on an impact.

python3 tools/mocap_build.py
"""
import glob, json, math, os, struct
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'assets', 'mocap')
FPS = 30
SCALE = 193.0          # rig units per metre: rig leg (82 + 84) / CMU leg (~0.86 m)
# rig joint -> CMU node whose origin is that joint. Mocap left -> rig -z side (index 1), right -> +z (index 0)
JOINTS = {'P': 'root', 'H0': 'rfemur', 'H1': 'lfemur', 'K0': 'rtibia', 'K1': 'ltibia', 'A0': 'rfoot', 'A1': 'lfoot',
          'T0': 'rtoes', 'T1': 'ltoes', 'NK': 'lowerneck', 'HD': 'head', 'HE': 'head_end',
          'S0': 'rhumerus', 'S1': 'lhumerus', 'E0': 'rradius', 'E1': 'lradius', 'W0': 'rwrist', 'W1': 'lwrist',
          'F0': 'rfingers_end', 'F1': 'lfingers_end'}
ORDER = list(JOINTS)


def qmul(a, b):  # (..., 4) xyzw
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                     aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def qrot(q, v):
    u = q[..., :3]; w = q[..., 3:4]
    t = 2 * np.cross(u, v)
    return v + w * t + np.cross(u, t)


def load(path):
    f = open(path, 'rb').read()
    jl = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + jl]); bin0 = 20 + jl + 8
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; assert a['componentType'] == 5126
        off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(f, '<f4', a['count'] * n, off).reshape(a['count'], n) if n > 1 else np.frombuffer(f, '<f4', a['count'], off)
    nodes = j['nodes']; par = [-1] * len(nodes)
    for i, n in enumerate(nodes):
        for c in n.get('children', []): par[c] = i
    an = j['animations'][0]; dur = max(float(acc(s['input'])[-1]) for s in an['samplers'])
    ts = np.arange(0, dur, 1 / FPS); N = len(ts)
    T = np.tile(np.array([n.get('translation', [0, 0, 0]) for n in nodes], 'f8')[None], (N, 1, 1))
    Q = np.tile(np.array([n.get('rotation', [0, 0, 0, 1]) for n in nodes], 'f8')[None], (N, 1, 1))
    for ch in an['channels']:
        s = an['samplers'][ch['sampler']]; ti = acc(s['input']).astype('f8'); v = acc(s['output']).astype('f8'); node = ch['target']['node']
        idx = np.clip(np.searchsorted(ti, ts) - 1, 0, len(ti) - 2); k = np.clip((ts - ti[idx]) / np.maximum(ti[idx + 1] - ti[idx], 1e-9), 0, 1)[:, None]
        a, b = v[idx], v[idx + 1]
        if ch['target']['path'] == 'translation': T[:, node] = a + (b - a) * k
        elif ch['target']['path'] == 'rotation':
            b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b); q = a + (b - a) * k
            Q[:, node] = q / np.linalg.norm(q, axis=1, keepdims=True)
    WP = np.zeros((N, len(nodes), 3)); WQ = np.zeros((N, len(nodes), 4))
    for i in range(len(nodes)):  # parents come first in this file
        p = par[i]
        if p < 0: WP[:, i] = T[:, i]; WQ[:, i] = Q[:, i]
        else: WP[:, i] = WP[:, p] + qrot(WQ[:, p], T[:, i]); WQ[:, i] = qmul(WQ[:, p], Q[:, i])
    name = {n['name']: i for i, n in enumerate(nodes)}
    return np.stack([WP[:, name[JOINTS[k]]] for k in ORDER], 1)   # (N, J, 3) metres, CMU space (y up, faces +z, left = +x)


def smooth(x, sec):  # centred moving average along axis 0
    r = max(1, int(sec * FPS / 2)); k = np.ones(2 * r + 1) / (2 * r + 1)
    pad = np.concatenate([np.repeat(x[:1], r, 0), x, np.repeat(x[-1:], r, 0)])
    return np.stack([np.convolve(pad[:, i], k, 'valid') for i in range(x.shape[1])], 1)


def to_rig(J):
    J = J.copy(); ix = {k: i for i, k in enumerate(ORDER)}
    # heading of the hips + shoulders (performer's forward in the ground plane), unwrapped and slowly smoothed
    side = (J[:, ix['H1']] - J[:, ix['H0']]) + (J[:, ix['S1']] - J[:, ix['S0']])   # toward the performer's left
    fwd = np.stack([-side[:, 2], np.zeros(len(J)), side[:, 0]], 1)                  # up x left = forward (left +x -> forward +z)
    head = np.unwrap(np.arctan2(fwd[:, 0], fwd[:, 2]))                               # 0 = facing +z
    hs = smooth(head[:, None], 1.2)[:, 0]
    root = J[:, ix['P'], [0, 2]]; rs = smooth(root, 1.2)
    c, s = np.cos(-hs), np.sin(-hs)
    X = J[..., 0] - rs[:, None, 0]; Z = J[..., 2] - rs[:, None, 1]
    x2 = c[:, None] * X + s[:, None] * Z; z2 = -s[:, None] * X + c[:, None] * Z      # rotate about y by -heading
    rig = np.stack([z2, J[..., 1], -x2], -1) * SCALE                                  # CMU (x, y, z) -> rig (z, y, -x)
    return rig


def strikes(R):
    ix = {k: i for i, k in enumerate(ORDER)}; out = []
    P = R[:, ix['P']]
    for limb, j, base in [('fist0', 'W0', 'S0'), ('fist1', 'W1', 'S1'), ('foot0', 'A0', 'H0'), ('foot1', 'A1', 'H1')]:
        ext = R[:, ix[j], 0] - P[:, 0]                                                   # how far forward the fist / foot is
        if limb.startswith('foot'): ext = ext + .6 * (R[:, ix[j], 1] - P[:, 1] + 90)      # kicks: forward and up
        vel = np.gradient(ext) * FPS
        thr = 80 if limb.startswith('fist') else 110
        for i in range(3, len(ext) - 3):
            if ext[i] > thr and ext[i] >= ext[i - 3:i + 4].max() and vel[max(0, i - 6):i].max() > 350:
                if not out or out[-1]['limb'] != limb or i / FPS - out[-1]['t'] > .35:
                    out.append({'t': round(i / FPS, 3), 'limb': limb, 'ext': int(ext[i]), 'spd': int(vel[max(0, i - 6):i].max())})
    return sorted(out, key=lambda e: e['t'])


def main():
    lib = {}
    for p in sorted(glob.glob(os.path.join(SRC, '*_skeleton.glb'))):
        cid = os.path.basename(p).replace('_skeleton.glb', '')
        R = to_rig(load(p)); ev = strikes(R)
        lib[cid] = {'n': len(R), 'strikes': ev, 'f': np.round(R).astype(int).reshape(len(R), -1).tolist()}
        print(f'{cid:55s} {len(R) / FPS:6.1f}s  strikes {len(ev)}')
    out = os.path.join(SRC, 'lib.js')
    with open(out, 'w') as fh:
        fh.write('// generated by tools/mocap_build.py from CMU Motion Capture Database clips (mocap.cs.cmu.edu)\n')
        fh.write('window.MOCAP=' + json.dumps({'fps': FPS, 'joints': ORDER, 'clips': lib}, separators=(',', ':')) + ';\n')
    print(out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
