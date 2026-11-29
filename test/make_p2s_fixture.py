#!/usr/bin/env python3
"""Pravi test/p2s_fixture.gcode.3mf iz pravog Bambu Studio fajla za P2S (abažur V12, nije u repou).

Zadržava zaglavlje, CONFIG_BLOCK, start i kraj štampača i uvode slojeva (layer_change_gcode, ventilatori, M73)
tačno kako ih piše Bambu Studio 02.09. Geometriju modela zamenjuje sintetičkim dnom sa rupom (7 slojeva)
i zidom (još 5 slojeva), pa u fajlu nema ničega od originalnog modela. Z u kraju se pomera na novi vrh.

Upotreba: python3 -I make_p2s_fixture.py <V12.gcode.3mf> <izlaz.gcode.3mf>"""
import hashlib, math, re, sys, zipfile

CX = CY = 128.0
W = 0.52
R_OUT = 70.0 - W / 2
R_IN = R_OUT - W * 0.95
R_HOLE = 55.8 / 2 + W / 2
NL, N_BOTTOM = 12, 7
A_FIL = math.pi * 0.875 ** 2


def e_for(length, h):
    return W * h * length / A_FIL


def circle(r, h, n=240, a0=0.0):
    pts = [(CX + r * math.cos(a0 + 2 * math.pi * k / n), CY + r * math.sin(a0 + 2 * math.pi * k / n)) for k in range(n + 1)]
    seg = 2 * math.pi * r / n
    return pts, [f"G1 X{x:.3f} Y{y:.3f} E{e_for(seg, h):.5f}" for x, y in pts[1:]]


def main(src, dst):
    zin = zipfile.ZipFile(src)
    lines = zin.read("Metadata/plate_1.gcode").decode().split("\n")
    slice_info = zin.read("Metadata/slice_info.config").decode()
    first = next(i for i, s in enumerate(lines) if s == "; CHANGE_LAYER")
    layer_idx = [i for i, s in enumerate(lines) if s == "; CHANGE_LAYER"]
    last_extr = max(i for i in range(len(lines) - 400, len(lines)) if re.match(r"^G1 X[-\d.]+ Y[-\d.]+ E\d*\.?\d+", lines[i]))
    z_list = [round(0.2 + 0.24 * k, 2) for k in range(NL)]
    top = z_list[-1]
    old_top = 209.96

    out = []
    for s in lines[:first]:
        if s.startswith("; total layer number:"):
            s = f"; total layer number: {NL}"
        elif s.startswith("; max_z_height:"):
            s = f"; max_z_height: {top:.2f}"
        elif s.startswith("; filament_settings_id ="):
            s = re.sub(r'"AzureFilm PETG[^"]*"', '"AzureFilm PETG HS @BBL P2S"', s)
        out.append(s)

    prev_end = None
    for k in range(NL):
        a, b = layer_idx[k], layer_idx[k + 1]
        blk = lines[a:b]
        z, h = z_list[k], (0.2 if k == 0 else 0.24)
        out += ["; CHANGE_LAYER", f"; Z_HEIGHT: {z}", f"; LAYER_HEIGHT: {h}"]
        # brisanje prethodnog sloja (kao Bambu: posle oznake sloja)
        if prev_end is None:
            out.append("G1 E-.8 F1800")
        else:
            ang = math.atan2(prev_end[1] - CY, prev_end[0] - CX) + 2.0 / R_OUT
            out += ["; WIPE_START", "G1 F6300", f"G1 X{CX + R_OUT * math.cos(ang):.3f} Y{CY + R_OUT * math.sin(ang):.3f} E-.76", "; WIPE_END", "G1 E-.04 F1800"]
        # uvod sloja iz originala: od layer_change_gcode do prvog XY pokreta
        j = next(i for i, s in enumerate(blk) if s.startswith(";======== P2S layer_change gcode"))
        for s in blk[j:]:
            if re.match(r"^G[0-3] .*X", s) or s.startswith("; FEATURE:"):
                break
            out.append(s)
        a0 = 0.3 * k
        pts, ext = circle(R_OUT, h, a0=a0)
        out += [f"G1 X{pts[0][0]:.3f} Y{pts[0][1]:.3f} F60000", f"G1 Z{z:.2f}", "G1 E.8 F1800", "; FEATURE: Outer wall", f"; LINE_WIDTH: {W}", "G1 F3600"] + ext
        pts2, ext2 = circle(R_IN, h, a0=a0)
        out += [f"G1 X{pts2[0][0]:.3f} Y{pts2[0][1]:.3f} F60000", "; FEATURE: Inner wall", f"; LINE_WIDTH: {W}", "G1 F6000"] + ext2
        prev_end = pts2[-1]
        if k < N_BOTTOM:
            ph, exth = circle(R_HOLE, h, n=120, a0=a0)
            out += ["G1 E-.8 F1800", f"G1 X{ph[0][0]:.3f} Y{ph[0][1]:.3f} F60000", "G1 E.8 F1800", "; FEATURE: Outer wall", "G1 F3600"] + exth
            out += ["; FEATURE: Bottom surface" if k in (0, N_BOTTOM - 1) else "; FEATURE: Internal solid infill", "; LINE_WIDTH: 0.42", "G1 F6000"]
            for q, yy in enumerate((-50, -40, 40, 50)):
                xx = math.sqrt(max(0.0, (R_IN - 1) ** 2 - yy ** 2))
                x0, x1 = (CX - xx, CX + xx) if q % 2 == 0 else (CX + xx, CX - xx)
                out += [f"G1 X{x0:.3f} Y{CY + yy:.3f} F60000", f"G1 X{x1:.3f} Y{CY + yy:.3f} E{e_for(2 * xx, h):.5f}"]
            prev_end = (x1, CY + 50)
        out.append(f"; layer {k + 1} gotov")

    # kraj iz originala; Z (apsolutni G0–G3) pomeren za novi vrh, brisanje na sintetičkim koordinatama
    delta = top - old_top
    absolute = True
    end = lines[last_extr + 1:]
    for s in end:
        code = s.split(";")[0].strip()
        if re.match(r"^G91\b", code):
            absolute = False
        elif re.match(r"^G90\b", code):
            absolute = True
        if re.match(r"^G1 X[-\d.]+ Y[-\d.]+ E-", s):
            ang = math.atan2(prev_end[1] - CY, prev_end[0] - CX) + 1.0 / R_OUT
            s = re.sub(r"X[-\d.]+ Y[-\d.]+", f"X{CX + R_IN * math.cos(ang):.3f} Y{CY + R_IN * math.sin(ang):.3f}", s)
        elif absolute and re.match(r"^G[0-3]\b", code) and re.search(r"Z-?\d*\.?\d+", code):
            s = re.sub(r"Z(-?\d*\.?\d+)", lambda m: f"Z{float(m.group(1)) + delta:.2f}", s, count=1)
        out.append(s)

    gcode = "\n".join(out).encode()
    si = re.sub(r'name="[^"]*"', 'name="Talas test"', slice_info)
    model = ('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" '
             'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n <metadata name="Title">Talas test</metadata>\n'
             ' <resources>\n </resources>\n <build/>\n</model>\n')
    png = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                        "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
        for n in ("[Content_Types].xml", "_rels/.rels", "Metadata/_rels/model_settings.config.rels", "Metadata/filament_sequence.json"):
            z.writestr(n, zin.read(n))
        z.writestr("3D/3dmodel.model", model)
        z.writestr("Metadata/plate_1.png", png)
        z.writestr("Metadata/plate_1_small.png", png)
        z.writestr("Metadata/model_settings.config", zin.read("Metadata/model_settings.config").decode().replace("V12 Deep Waves - Scarf", "Talas test"))
        z.writestr("Metadata/plate_1.gcode.md5", hashlib.md5(gcode).hexdigest().upper())
        z.writestr("Metadata/plate_1.gcode", gcode)
        z.writestr("Metadata/slice_info.config", si)
    print("fixture:", dst, len(gcode), "B gcode,", len(out), "linija, vrh", top)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
