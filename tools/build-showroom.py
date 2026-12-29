"""Build the static showroom, or use --offline to generate one self-contained HTML."""
import argparse
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'NOVA'))
from showroom.bundle import render

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--offline', action='store_true')
args = parser.parse_args()
dist = root / 'dist'
dist.mkdir(exist_ok=True)
if args.offline:
    dest = dist / 'NOVA-GEAR.html'
    dest.write_bytes(render().encode('utf-8'))
else:
    dest = dist / 'showroom'
    render(site=dest)
print('Built', dest)
