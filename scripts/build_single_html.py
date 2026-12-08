"""
Pack the web build into ONE self-contained HTML file (all JavaScript, the font
and the icon inlined) so PRESTIGMA can be shared and played from a single link.

Usage:  python3 scripts/build_single_html.py
Output: dist-single/prestigma.html
"""
import base64
import glob
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = "/tmp/prestigma-single-export"

env = dict(os.environ, EXPO_SINGLE_FILE="1", CI="1")
subprocess.run(["npx", "expo", "export", "--platform", "web", "--output-dir", OUT_DIR], cwd=ROOT, env=env, check=True)

html = open(os.path.join(OUT_DIR, "index.html")).read()
bundles = re.findall(r'<script src="([^"]+)" defer></script>', html)
assert len(bundles) == 1, f"expected one bundle, found {bundles}"
js = open(os.path.join(OUT_DIR, bundles[0].lstrip("/"))).read().replace("</script", "<\\/script")

font_path = glob.glob(os.path.join(ROOT, "assets/fonts/SpaceMono-Regular.ttf"))[0]
font_b64 = base64.b64encode(open(font_path, "rb").read()).decode()
icon_b64 = base64.b64encode(open(os.path.join(ROOT, "assets/images/favicon.png"), "rb").read()).decode()

head_extra = f"""
    <meta name="claude:search" content="PRESTIGMA is a dark, analytical puzzle game about probability, patterns and statistical reasoning. Players predict number sequences, complete visual matrices, judge whether scatter plots show signal or noise, find anomalies, run probability simulations and solve a hospital-ward investigation case. Similar to brain-training and statistics learning games." />
    <meta name="theme-color" content="#090C16" />
    <link rel="icon" type="image/png" href="data:image/png;base64,{icon_b64}" />
    <link rel="apple-touch-icon" href="data:image/png;base64,{icon_b64}" />
    <style>
      @font-face {{ font-family: 'SpaceMono'; src: url(data:font/ttf;base64,{font_b64}) format('truetype'); font-display: swap; }}
      html, body {{ background: #090C16; }}
    </style>
    <script>
      // The app's router expects to start at "/". When the file is hosted at
      // another path, reset it (keeping any #hash) before the app boots.
      try {{ if (location.pathname !== '/') history.replaceState(null, '', '/' + location.hash); }} catch (e) {{}}
    </script>"""

html = html.replace('<link rel="icon" href="/favicon.ico"/>', head_extra)
html = html.replace(f'<script src="{bundles[0]}" defer></script>', f"<script>{js}</script>")
html = html.replace('<meta httpEquiv="X-UA-Compatible" content="IE=edge" />', "")

os.makedirs(os.path.join(ROOT, "dist-single"), exist_ok=True)
out = os.path.join(ROOT, "dist-single", "prestigma.html")
with open(out, "w") as f:
    f.write(html)
print(f"wrote {out} ({os.path.getsize(out) / 1e6:.2f} MB)")
