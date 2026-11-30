# python3 test/make_hooked.py test/out/hooked.stl [uvrtanje u stepenima]
# presek: krug Ø80 sa 6 kosih zuba; svaki zub ima zarez koji ide unazad (podsečen), pa najdalja tačka po uglu gubi zarez.
# Sa uvrtanjem (npr. 60) presek se okreće po visini, pa podsečeni zub prelazi preko +X ose.
import math, struct, sys
def P(r, a): return (r, a)
prof = []
for k in range(6):
    o = 60 * k
    prof.append(P(40, o + 0))
    for q in range(0, 41, 2): prof.append(P(55, o + q))
    prof.append(P(47, o + 28))
    prof.append(P(41, o + 46))
    for q in range(48, 60, 2): prof.append(P(40, o + q))
H = 60
TW = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
NZ = 120 if TW else 1
n = len(prof)
def ring(k):
    z = H * k / NZ; rot = math.radians(TW * k / NZ)
    return [(r * math.cos(math.radians(a) + rot), r * math.sin(math.radians(a) + rot), z) for r, a in prof]
R = [ring(k) for k in range(NZ + 1)]
tris = []
for k in range(NZ):
    a, b = R[k], R[k + 1]
    for i in range(n):
        j = (i + 1) % n
        tris.append((a[i], a[j], b[j])); tris.append((a[i], b[j], b[i]))
for i in range(n):
    j = (i + 1) % n
    tris.append(((0, 0, 0), R[0][j], R[0][i])); tris.append(((0, 0, H), R[NZ][i], R[NZ][j]))
with open(sys.argv[1], 'wb') as f:
    f.write(b'\0' * 80); f.write(struct.pack('<I', len(tris)))
    for t in tris:
        f.write(struct.pack('<3f', 0, 0, 0))
        for v in t: f.write(struct.pack('<3f', *v))
        f.write(b'\0\0')
print('trouglova', len(tris), 'uvrtanje', TW)
