"""Compile delivery from a verified unsigned native base plus a compatible iOS Hermes export."""
import hashlib
import json
from pathlib import Path
import plistlib
import struct
import sys
import zipfile

base = Path('artifacts/Kivora-0.1.0-build15-experiments-foundation-unsigned.ipa')
fingerprint_file = Path('artifacts/native-base15-inputs.json')

def native_inputs():
    paths = [Path('package-lock.json')]
    for root in ('modules', 'plugins'):
        paths.extend(path for path in Path(root).rglob('*') if path.is_file() and path.suffix in ('.swift', '.podspec', '.json', '.cjs', '.m', '.h', '.mm'))
    values = {path.as_posix(): hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(paths)}
    config = json.loads(Path('app.json').read_text(encoding='utf-8-sig'))
    config['expo']['ios'].pop('buildNumber', None)
    values['native-config'] = hashlib.sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()
    return values

if sys.argv[1] == '--record-native-base':
    if fingerprint_file.exists():
        raise SystemExit('Native base fingerprint already exists; do not overwrite it')
    fingerprint_file.write_text(json.dumps(native_inputs(), indent=2), encoding='utf-8')
    print('Recorded native inputs for the verified EAS build 15')
    raise SystemExit(0)

export = Path(sys.argv[1])
number = sys.argv[2]
output = Path(sys.argv[3])
assert number.isdigit() and output.suffix == '.ipa' and not output.exists()
assert native_inputs() == json.loads(fingerprint_file.read_text(encoding='utf-8')), 'Native inputs changed; a new native compilation is required'
metadata = json.loads((export / 'metadata.json').read_text())['fileMetadata']['ios']
bundle = (export / metadata['bundle']).read_bytes()
with zipfile.ZipFile(base) as archive:
    old_bundle = archive.read('Payload/Kivora.app/main.jsbundle')
    assert old_bundle[:8] == bundle[:8] == bytes.fromhex('c61fbc03c103191f')
    assert struct.unpack('<I', old_bundle[8:12])[0] == struct.unpack('<I', bundle[8:12])[0], 'Hermes bytecode format mismatch'
    assert not any('_CodeSignature' in name or name.endswith('.mobileprovision') for name in archive.namelist())
    hashes = {hashlib.sha256(archive.read(info)).hexdigest() for info in archive.infolist() if not info.is_dir() and info.file_size < 3_000_000}
    for asset in metadata['assets']:
        source = export / asset['path'].replace('\\', '/')
        assert hashlib.sha256(source.read_bytes()).hexdigest() in hashes, 'Asset needs a native asset packaging pass'
    changed = []
    with zipfile.ZipFile(output, 'x') as result:
        for info in archive.infolist():
            data = archive.read(info)
            if info.filename == 'Payload/Kivora.app/main.jsbundle':
                data = bundle
                changed.append(info.filename)
            elif info.filename == 'Payload/Kivora.app/Info.plist':
                app = plistlib.loads(data)
                assert app['CFBundleIdentifier'] == 'app.xigua7648.gray5696'
                app['CFBundleVersion'] = number
                data = plistlib.dumps(app, fmt=plistlib.FMT_BINARY if data.startswith(b'bplist') else plistlib.FMT_XML)
                changed.append(info.filename)
            elif info.filename == 'Payload/Kivora.app/EXConstants.bundle/app.config':
                config = json.loads(data)
                config['ios']['buildNumber'] = number
                data = json.dumps(config, separators=(',', ':'), ensure_ascii=False).encode()
                changed.append(info.filename)
            result.writestr(info, data)
assert len(changed) == 3
with zipfile.ZipFile(base) as old, zipfile.ZipFile(output) as new:
    assert new.testzip() is None
    assert old.namelist() == new.namelist()
    for name in old.namelist():
        if name not in changed:
            assert hashlib.sha256(old.read(name)).digest() == hashlib.sha256(new.read(name)).digest(), name
print(json.dumps({'build': number, 'nativeBase': 15, 'hermesVersion': struct.unpack('<I', bundle[8:12])[0], 'changedFiles': changed, 'sizeMiB': round(output.stat().st_size/1048576, 2)}))
