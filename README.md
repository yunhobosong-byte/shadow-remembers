# 그림자는 기억한다

빛이 닿는 곳만 안전한 어둠의 숲. 밤마다 사냥하러 오는 「그것」은 너의 습관을 배운다.

- 2D 픽셀 · 위에서 보는 서바이벌 (그림 파일 없이 코드로 그린 픽셀)
- 낮: 나무 · 돌 · 고철 · 기름 · 풀 · 산딸기를 모아 횃불 · 모닥불 · 벽 · 문 · 덫 · 램프를 만든다
- 밤: 「그것」이 깨어난다. 자주 다니는 길, 자주 숨는 곳, 같은 덫, 같은 빛은 금방 들킨다 (일지에 기록됨)
- 그것이 떨어뜨린 흔적으로 연구 → 섬광탄 · 기름 램프 · 등불 개량 · 자외선 등 · 빛 감옥
- 빛 감옥에 가두면 기억을 물려받은 다음 세대가 깨어난다
- 자동 저장 (새벽 · 침대 · 90초마다)

## 실행

`index.html`을 Chrome / Edge로 열면 된다.

## 조작

WASD 이동 · Shift 뛰기(시끄러움) · E 캐기/사용/숨기 · F 등불 · R 등불 기름 · Q 먹기 · C 만들기 · 1~9 고르기 · Space 놓기/찌르기 · G 섬광탄 · J 일지 · Esc 메뉴

## 효과음 출처
- RPG Audio by Kenney (www.kenney.nl), CC0 — `sfx/` 의 고철 · 사물함 · 덤불 · 도끼 소리
- 배경음악: "Insistent: background loop" by yd (낮, sfx/music_day.ogg), "Abandoned passages (horror ambience loop)" by congusbongus (밤, sfx/music_night.ogg) — OpenGameArt, CC0
- 괴물 소리: "80 CC0 creature SFX" by rubberduck, "Monster snarls" by Darsycho — OpenGameArt, CC0 (sfx/growl·stinger·scream·breath·whisper·twitch)
- 괴물 소리 가공: js/sfxdata.js 는 tools/pack_monster_sfx.py 로 sfx 폴더의 괴물 소리를 묶어 만든 파일 (소리를 바꾸면 다시 실행)
