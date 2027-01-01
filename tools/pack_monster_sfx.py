# 괴물 소리를 js/sfxdata.js 안에 base64로 넣음.
# 파일(file://)로 게임을 열어도 Web Audio 가공(음높이·울림·왜곡)이 되게 하기 위함.
# 사용: python tools/pack_monster_sfx.py
import base64, glob, json, os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
names = ['growl', 'stinger', 'scream', 'breath', 'whisper', 'twitch']
data = {}
for n in names:
    files = sorted(glob.glob(os.path.join(root, 'sfx', n + '[0-9].ogg')), key=lambda p: int(re.findall(r'(\d+)\.ogg$', p)[0]))
    data[n] = [base64.b64encode(open(p, 'rb').read()).decode('ascii') for p in files]
with open(os.path.join(root, 'js', 'sfxdata.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('// 자동 생성: tools/pack_monster_sfx.py (직접 고치지 말 것)\nG.SFXDATA = ' + json.dumps(data) + ';\n')
print({k: len(v) for k, v in data.items()})
