#!/usr/bin/env python3
"""Spaja src/index.src.html + src/core.js + src/ui/*.js u jedan samostalan index.html (to servira GitHub Pages)."""
import pathlib

root = pathlib.Path(__file__).parent
src = root / "src"
page = (src / "index.src.html").read_text(encoding="utf-8")
core = (src / "core.js").read_text(encoding="utf-8")
catalog = (src / "catalog.json").read_text(encoding="utf-8")
ui = "const CATALOG = " + catalog + ";\n" + "\n".join((src / "ui" / f).read_text(encoding="utf-8") for f in ("help.js", "base.js", "compute.js", "view.js", "tplw.js", "tools.js", "filament.js", "shape.js", "review.js", "gallery.js", "layout.js", "studio.js"))
for name, code in (("core.js", core), ("ui", ui)):
    assert "</script" not in code.lower(), f"{name} sadrži </script"
assert '<script id="core">/*CORE*/</script>' in page and "<script>/*UI*/</script>" in page
out = (page.replace('<script id="core">/*CORE*/</script>', '<script id="core">\n' + core + "\n</script>")
           .replace("<script>/*UI*/</script>", "<script>\n{\n" + ui + "\n}\n</script>"))
(root / "index.html").write_text(out, encoding="utf-8")
print("index.html", len(out.encode()), "B")
