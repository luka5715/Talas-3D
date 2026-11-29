#!/usr/bin/env python3
"""Spaja src/index.src.html + src/core.js + src/ui.js u jedan samostalan index.html (to servira GitHub Pages)."""
import pathlib

root = pathlib.Path(__file__).parent
src = root / "src"
page = (src / "index.src.html").read_text(encoding="utf-8")
core = (src / "core.js").read_text(encoding="utf-8")
ui = (src / "ui.js").read_text(encoding="utf-8")
for name, code in (("core.js", core), ("ui.js", ui)):
    assert "</script" not in code.lower(), f"{name} sadrži </script"
out = (page.replace("<script>/*CORE*/</script>", "<script>\n" + core + "\n</script>")
           .replace("<script>/*UI*/</script>", "<script>\n" + ui + "\n</script>"))
(root / "index.html").write_text(out, encoding="utf-8")
print("index.html", len(out.encode()), "B")
