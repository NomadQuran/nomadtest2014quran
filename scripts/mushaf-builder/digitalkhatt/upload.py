"""Upload generated Madina pages; install pointers only after every upload succeeds.
DK_EDITION=old-madina uploads the Madani 1405 bundles."""
import gzip
import os
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OLD = os.environ.get('DK_EDITION') == 'old-madina'
PREFIX = 'old-madina' if OLD else 'new-madina'
SOURCE = Path('/tmp/digitalkhatt-old-pages' if OLD else '/tmp/digitalkhatt-pages')
STAGE = Path('/tmp/digitalkhatt-old-pointers' if OLD else '/tmp/digitalkhatt-pointers')
PROJECT = Path(__file__).resolve().parents[3] / 'src/assets/digitalkhatt'
STAGE.mkdir(parents=True, exist_ok=True)


def upload(start):
    pages = {
        str(page): {
            'svg': (SOURCE / f'{page}.svg').read_text(),
            'meta': json.loads((SOURCE / f'{page}.json').read_text()),
        }
        for page in range(start, min(start + 10, 605))
    }
    filename = f'{PREFIX}-{start:03d}.json.gz'
    source = SOURCE / filename
    with gzip.open(source, 'wt', compresslevel=9) as handle:
        json.dump(pages, handle, separators=(',', ':'))
    pointer = STAGE / f'{filename}.asset.json'
    with pointer.open('w') as handle:
        subprocess.run(['lovable-assets', 'create', '--file', str(source), '--content-type', 'application/gzip'], stdout=handle, check=True)
    if json.loads(pointer.read_text())['size'] <= 0:
        raise ValueError(f'Empty page bundle {start}')
    return pointer


if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        completed = list(pool.map(upload, range(1, 605, 10)))
    PROJECT.mkdir(parents=True, exist_ok=True)
    for pointer in completed:
        (PROJECT / pointer.name).write_text(pointer.read_text())
    print(f'Installed {len(completed)} verified asset pointers for all 604 pages')