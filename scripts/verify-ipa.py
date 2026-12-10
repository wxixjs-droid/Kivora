import hashlib, json, plistlib, sys, zipfile
from pathlib import Path
p = Path(sys.argv[1])
with zipfile.ZipFile(p) as z:
    assert z.testzip() is None
    app = plistlib.loads(z.read('Payload/Kivora.app/Info.plist'))
    extension = plistlib.loads(z.read('Payload/Kivora.app/PlugIns/PacketTunnel.appex/Info.plist'))
    assert app['CFBundleVersion'] == sys.argv[2]
    assert app['CFBundleIdentifier'] == 'app.xigua7648.gray5696'
    assert extension['CFBundleIdentifier'] == 'app.xigua7648.gray5696.PacketTunnel'
    assert app['AppGroupIdentifier'] == extension['AppGroupIdentifier'] == 'group.97ded9eee08a58fc.1'
    assert extension['NSExtension']['NSExtensionPointIdentifier'] == 'com.apple.networkextension.packet-tunnel'
    assert not any('_CodeSignature' in name or name.endswith('.mobileprovision') for name in z.namelist())
    assert any(name.endswith('/main.jsbundle') for name in z.namelist())
    assert b'KivoraVpnModule' in z.read('Payload/Kivora.app/Kivora')
    assert 'Payload/Kivora.app/Assets.car' in z.namelist()
    assert p.stat().st_size <= 200_000_000
with p.open('rb') as file:
    digest = hashlib.file_digest(file, 'sha256').hexdigest().upper()
print(json.dumps({'build': app['CFBundleVersion'], 'unsigned': True, 'sizeMiB': round(p.stat().st_size / 1048576, 2), 'sha256': digest}))
