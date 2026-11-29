#!/usr/bin/env python3
"""Sintetički Bambu-sličan .gcode.3mf (P2S, vase mode, dno 1.6 mm sa rupom) za testiranje.
Struktura prati ono što znamo o Bambu G-kodu; pravi fajl iz Bambu Studija može da se razlikuje."""
import hashlib, io, math, sys, zipfile

CX, CY, R_OUT, R_HOLE = 128.0, 128.0, 69.79, 28.1
LAYER, FIRST = 0.28, 0.2
A_FIL = math.pi * 0.875 ** 2
W = 0.42


def e_for(length, h):
    return W * h * length / A_FIL


def circle(r, z, h, n=180, start=0.0):
    out = []
    pts = [(CX + r * math.cos(start + 2 * math.pi * k / n), CY + r * math.sin(start + 2 * math.pi * k / n)) for k in range(n + 1)]
    out.append(f"G1 X{pts[0][0]:.3f} Y{pts[0][1]:.3f} F30000")
    out.append("G1 E.8 F1800")
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        out.append(f"G1 X{x1:.3f} Y{y1:.3f} E{e_for(math.hypot(x1-x0, y1-y0), h):.5f}")
    out.append("G1 E-.8 F1800")
    return out


def arc_circle(r, h):
    # 4 G3 četvrt-luka (CCW), I/J od početne tačke do centra
    out = [f"G1 X{CX + r:.3f} Y{CY:.3f} F30000", "G1 E.8 F1800"]
    pts = [(CX + r, CY), (CX, CY + r), (CX - r, CY), (CX, CY - r), (CX + r, CY)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        out.append(f"G3 X{x1:.3f} Y{y1:.3f} I{CX - x0:.3f} J{CY - y0:.3f} E{e_for(math.pi * r / 2, h):.5f}")
    out.append("G1 E-.8 F1800")
    return out


def main(path):
    L = []
    z_list = [FIRST] + [round(FIRST + LAYER * k, 3) for k in range(1, 6)]  # 0.2 .. 1.6
    spiral_layers = 34
    total_layers = len(z_list) + spiral_layers
    top = z_list[-1] + spiral_layers * LAYER
    L += ["; HEADER_BLOCK_START", "; BambuStudio 02.03.00.70", "; model printing time: 41m 5s; total estimated time: 47m 12s",
          f"; total layer number: {total_layers}", "; filament_density: 1.24", "; filament_diameter: 1.75",
          f"; max_z_height: {top:.2f}", "; HEADER_BLOCK_END", ""]
    L += ["; CONFIG_BLOCK_START", "; layer_height = 0.28", "; initial_layer_print_height = 0.2", "; nozzle_diameter = 0.4",
          "; filament_diameter = 1.75", "; filament_density = 1.24", "; filament_max_volumetric_speed = 21",
          "; machine_max_speed_z = 12,12", "; printable_height = 256", "; printable_area = 0x0,256x0,256x256,0x256",
          "; outer_wall_line_width = 0.42", "; outer_wall_acceleration = 5000", "; spiral_mode = 1",
          "; use_relative_e_distances = 1", "; printer_model = Bambu Lab P2S", '; filament_settings_id = "Bambu PLA Basic @BBL P2S"',
          "; CONFIG_BLOCK_END", ""]
    L += ["; EXECUTABLE_BLOCK_START", "M73 P0 R47", "M201 X12000 Y12000 Z1500 E5000", ";===== machine: P2S =====", "G28", "M83", "G90",
          "G1 X18 Y1 Z0.8 F18000", "G1 Z0.4", "G1 X240 E15 F2000", "G1 E-.8 F1800", "; MACHINE_START_GCODE_END",
          "; filament start gcode", "M106 P3 S150", "G90", "G21", "M83 ; use relative distances for extrusion", "M981 S1 P20000 ;open spaghetti detector"]
    rem = 46
    for li, z in enumerate(z_list):
        h = FIRST if li == 0 else LAYER
        L += ["; CHANGE_LAYER", f"; Z_HEIGHT: {z}", f"; LAYER_HEIGHT: {h}", f"; layer num/total_layer_count: {li+1}/{total_layers}",
              "M622.1 S1", "M1002 judge_flag timelapse_record_flag", "M622 J1", "M623", "; update layer progress",
              f"M73 L{li+1}", f"M991 S0 P{li} ;notify layer change", f"G1 Z{z+0.4:.3f} F600", f"G1 Z{z:.3f}",
              "; start printing object, unique label id: 77", "M624 AQAAAAAAAAA=", "; FEATURE: Outer wall", f"; LINE_WIDTH: {W}"]
        L += arc_circle(R_OUT, h) if li == len(z_list) - 1 else circle(R_OUT, z, h)
        L += ["; FEATURE: Outer wall"] + circle(R_HOLE, z, h, n=90)
        L += ["; FEATURE: Bottom surface", f"G1 X{CX-60:.3f} Y{CY+35:.3f} F30000", "G1 E.8 F1800",
              f"G1 X{CX+60:.3f} Y{CY+35:.3f} E{e_for(120, h):.5f}", f"G1 X{CX+60:.3f} Y{CY-35:.3f} F30000",
              f"G1 X{CX-60:.3f} Y{CY-35:.3f} E{e_for(120, h):.5f}", "G1 E-.8 F1800",
              "; stop printing object, unique label id: 77", "M625", f"G1 Z{z+0.4:.3f} F600", f"M73 P{2*(li+1)} R{rem}"]
        rem -= 1
    # spirala
    z = z_list[-1]
    for k in range(spiral_layers):
        li = len(z_list) + k
        L += ["; CHANGE_LAYER", f"; Z_HEIGHT: {z+LAYER:.2f}", f"; LAYER_HEIGHT: {LAYER}", f"M73 L{li+1}", f"M991 S0 P{li} ;notify layer change"]
        if k == 0:
            L += [f"G1 X{CX+R_OUT:.3f} Y{CY:.3f} F30000", f"G1 Z{z:.3f}", "G1 E.8 F1800"]
        L += ["; start printing object, unique label id: 77", "M624 AQAAAAAAAAA=", "; FEATURE: Outer wall"]
        n = 180
        for j in range(1, n + 1):
            a = 2 * math.pi * j / n
            x, y = CX + R_OUT * math.cos(a), CY + R_OUT * math.sin(a)
            zz = z + LAYER * j / n
            L.append(f"G1 X{x:.3f} Y{y:.3f} Z{zz:.3f} E{e_for(2*math.pi*R_OUT/n, LAYER):.5f}")
        z += LAYER
        L += ["; stop printing object, unique label id: 77", "M625"]
        if k % 3 == 0:
            L.append(f"M73 P{min(95, 14 + k*2)} R{max(2, rem)}")
            rem -= 1
    L += ["G1 E-.8 F1800", "M106 S0", "M106 P2 S0", "M981 S0 P20000 ; close spaghetti detector", "; FEATURE: Custom",
          "; filament end gcode ", "M106 P3 S0", ";===== date: 20250916 =====", "M400 ; wait for buffer to clear", "G92 E0 ; zero the extruder",
          "G1 E-0.8 F1800 ; retract", f"G1 Z{top+0.5:.2f} F900 ; lower z a little", "G1 X65 Y245 F12000 ; move to safe pos", "G1 Y265 F3000",
          "M140 S0 ; turn off bed", "M106 S0 ; turn off fan", "G1 X100 F12000 ; wipe", "M400", f"G1 Z{top+100:.2f} F600", f"G1 Z{top+98:.2f}",
          "M400 P100", "M17 R ; restore z current", "M220 S100  ; Reset feedrate magnitude", "M73.2   R1.0 ;Reset left time magnitude",
          "M17 X0.8 Y0.8 Z0.5 ; lower motor current to 45% power", "M73 P100 R0", "; EXECUTABLE_BLOCK_END", ""]
    gcode = "\n".join(L).encode()
    slice_info = f'''<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="slicer"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="nozzle_diameters" value="0.4"/>
    <metadata key="prediction" value="2832"/>
    <metadata key="weight" value="15.81"/>
    <object identify_id="77" name="abazur.stl" skipped="false" />
    <filament id="1" tray_info_idx="GFA00" type="PLA" color="#FFFFFF" used_m="5.30" used_g="15.81" />
  </plate>
</config>
'''
    png = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                        "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types/>')
        z.writestr("_rels/.rels", '<?xml version="1.0"?><Relationships/>')
        z.writestr("3D/3dmodel.model", '<?xml version="1.0"?><model/>')
        z.writestr("Metadata/plate_1.gcode", gcode)
        z.writestr("Metadata/plate_1.gcode.md5", hashlib.md5(gcode).hexdigest().upper())
        z.writestr("Metadata/slice_info.config", slice_info)
        z.writestr("Metadata/plate_1.png", png)
        z.writestr("Metadata/model_settings.config", '<?xml version="1.0"?><config/>')
    print("fixture:", path, len(gcode), "B gcode, top", round(top, 2))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "fixture.gcode.3mf")
