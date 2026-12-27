"""Prepare an existing signed MV Storyboard APK for publication in myapps."""
import datetime, hashlib, json, pathlib, re, shutil, subprocess, sys
import xml.etree.ElementTree as xml

source=pathlib.Path(__file__).resolve().parent
target=source.parent
tools=pathlib.Path(sys.argv[1])
notes=sys.argv[2].strip()
root=xml.parse(source/'AndroidManifest.xml').getroot()
android='{http://schemas.android.com/apk/res/android}'
version=root.attrib[android+'versionName']
code=int(root.attrib[android+'versionCode'])
package=root.attrib['package']
apk=source/'dist'/f'MV-Storyboard-{version}.apk'
def execute(name,*args):
    return subprocess.check_output([tools/name,*args],text=True)
if not re.fullmatch(r'[0-9]+[.][0-9]+[.][0-9]+',version) or not notes or len(notes)>2000:
    raise ValueError('Check version and notes')
cert=execute('apksigner','verify','--print-certs',apk)
if 'Signer #1 certificate SHA-256 digest: 3c740c2b7566c5bd0f17dc01472b7b35122b422808c030c000e4fe9de6716bca' not in cert:
    raise ValueError('Wrong APK signer')
if package!='com.stockyandere.mvstoryboard' or not execute('aapt','dump','badging',apk).startswith(
        f"package: name='{package}' versionCode='{code}' versionName='{version}'"):
    raise ValueError('Incorrect package or version')
execute('zipalign','-c','4',apk)
history=target/'history.json'
previous=json.loads(history.read_text()) if history.exists() else []
if previous and code<=previous[0]['versionCode']:
    raise ValueError('Increase versionCode')
url='https://raw.githubusercontent.com/stockYandere/myapps/main/apps/mv-storyboard/'+apk.name
entry=dict(app='mv-storyboard',packageName=package,versionCode=code,versionName=version,
           apkUrl=url,sha256=hashlib.sha256(apk.read_bytes()).hexdigest(),size=apk.stat().st_size,
           minSdk=26,publishedAt=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),notes=notes)
if not 0<entry['size']<=16777216: raise ValueError('APK size outside updater limit')
shutil.copyfile(apk,target/apk.name)
for path,data in [(target/'latest.json',entry),(history,[entry]+previous[:29])]:
    path.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
