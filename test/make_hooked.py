# python3 test/make_hooked.py test/out/hooked.stl — presek: krug Ø80 sa 6 kosih zuba; svaki zub ima zarez koji ide unazad (podsečen), pa najdalja tačka po uglu gubi zarez
import math, struct, sys
def P(r, a): return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
pts = []
for k in range(6):
    o = 60 * k
    pts.append(P(40, o + 0))
    for q in range(0, 41, 2): pts.append(P(55, o + q))
    pts.append(P(47, o + 28))
    pts.append(P(41, o + 46))
    for q in range(48, 60, 2): pts.append(P(40, o + q))
def inter(p):
    n = len(p); cnt = 0
    def ccw(A, B, C): return (C[1] - A[1]) * (B[0] - A[0]) > (B[1] - A[1]) * (C[0] - A[0])
    for i in range(n):
        A, B = p[i], p[(i + 1) % n]
        for j in range(i + 2, n):
            if i == 0 and j == n - 1: continue
            C, D = p[j], p[(j + 1) % n]
            if ccw(A, C, D) != ccw(B, C, D) and ccw(A, B, C) != ccw(A, B, D): cnt += 1
    return cnt
print('tačaka', len(pts), 'presecanja', inter(pts))
H = 60
tris = []
n = len(pts)
for k in range(n):
    a, b = pts[k], pts[(k + 1) % n]
    tris.append(((a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], H)))
    tris.append(((a[0], a[1], 0), (b[0], b[1], H), (a[0], a[1], H)))
    tris.append(((0, 0, 0), (b[0], b[1], 0), (a[0], a[1], 0)))
    tris.append(((0, 0, H), (a[0], a[1], H), (b[0], b[1], H)))
with open(sys.argv[1], 'wb') as f:
    f.write(b'\0' * 80); f.write(struct.pack('<I', len(tris)))
    for t in tris:
        f.write(struct.pack('<3f', 0, 0, 0))
        for v in t: f.write(struct.pack('<3f', *v))
        f.write(b'\0\0')
print('trouglova', len(tris))
