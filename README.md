# 🌧️ 사운드ON (SoundON / サウンドON) — 수면·집중 빗소리 백색소음 믹서

**15가지 자연·집중 사운드를 기기 안에서 실시간 합성·재생해 섞어 듣는 무료 백색소음 믹서.**
외부 스트리밍 0 · 서버 0 · 광고 0 · 가입 0 · 100% 무료. 11종 레이어는 Web Audio API로 기기에서 즉석 합성하고, 놀이터·밤 숲·귀뚜라미·아침 이슬 4종은 합성 위에 **CC0/퍼블릭 도메인 필드 녹음**(`assets/audio/*.mp3`, 오프라인 내장)을 얹습니다. 저장한 조합은 이 기기의 `localStorage`에만 남습니다.

- 앱: https://kiyoung762-design.github.io/sound-on/
- 허브: [기영 허브](https://kiyoung762-design.github.io/) 28번째 앱
- 언어: `KO` / `EN` / `JA` (브라우저 언어 자동 감지, `?lang=ko|en|ja`, 헤더 전환 버튼)

## 기능

| 기능 | 내용 |
|---|---|
| 🎚️ 15종 사운드 믹서 | 🌧️ 빗소리 · ⛈️ 천둥 · 🔥 장작불 · 🌊 파도 · 🍃 숲바람 · ☕ 카페 · 🌙 밤벌레 · 📻 핑크노이즈 · 🚂 심야 기차 · ❄️ 겨울 바람 · ♨️ 계곡 물 · 🛝 놀이터 · 🌲 밤 숲 · 🦗 귀뚜라미 · 💧 아침 이슬 — 각각 개별 ON/OFF 스위치 + 0~100 볼륨 슬라이더 |
| ✨ 감성 프리셋 16종 (4×4 황금 그리드) | 기존 12종 + 신규 4종(🛝 햇살 창가 · 🌲 깊은 밤 숲속 · 🦗 귀뚜라미 밤 · 💧 아침 이슬) (누르면 즉시 그 조합으로 재생) |
| ⏱️ 수면 타이머 | 15 / 30 / 45 / 60 / 120분 · 계속 듣기. 카운트다운 실시간 표시, 종료 10초 전부터 부드러운 페이드아웃 후 자동 정지. 같은 시간 칩을 다시 누르거나 「계속 듣기」로 취소 |
| 💾 내 조합 | 지금 믹서 상태를 이름 붙여 저장·불러오기·삭제 (`localStorage` 최대 10개, 같은 이름이면 업데이트) |
| 🌍 3개국어 | KO / EN / JA 자동 감지 + `?lang=` + 헤더 전환 버튼. EN·JA 잔존 한글 0자 |
| 🎞️ 상황별 감성 배경 | 가장 큰 소리(또는 프리셋)에 맞춰 AI 생성 장면 14종이 1.4초 크로스페이드. 그 위에 Canvas로 빗줄기·번개·불티·달빛 윤슬·나뭇잎·커피 김·반딧불이·별빛·별똥별·황금빛 가로등 보케·눈송이·온천 수증기·먼지 입자·창가 햇살 먼지(`sunmotes`)·달빛 안개 띠(`moonfog`)·이슬 반짝임(`dewglint`)을 60fps 실시간 합성(섞어 들으면 가장 큰 소리가 메인 배경 + 나머지 파티클 합성). 헤더 「✦ 배경」 버튼으로 숨김/표시(저장됨), `prefers-reduced-motion`에서는 정지 이미지만 |
| 🔊 합성 엔진 + CC0 자연음 | 핑크·화이트·브라운 노이즈 버퍼 + 필터 + LFO + 랜덤 스케줄러(천둥·장작·카페·기차·물방울·올빼미·이슬방울·먼 새소리) + CC0 내장 루프 6종(짧은 심리스 루프, 총 약 430KB). 외부 스트리밍 없음 |
| 📱 PWA | `manifest.json` + `sw.js` 오프라인 캐시(`soundon-shell-v4`, 장면 14종·CC0 음원 6종 포함), 아이콘 8종. 390×844 모바일 우선 UI |
| 🔒 잠금화면·알림 | Media Session API 메타데이터(제목·아티스트·앨범·커버) + play/pause/stop 핸들러 |
| 🌙 다크 디자인 | 깊은 밤하늘 다크 네이비 + 은은한 문라이트/앰버 포인트, 재생 중 펄스 링 애니메이션 |

## 15종 레이어 합성 방식

| 레이어 | 합성 |
|---|---|
| 🌧️ 빗소리 Rain | 하이패스+로우패스+피킹 핑크노이즈 바디 + 밴드패스 화이트노이즈 빗방울(느린 LFO 2겹 모듈레이션) + 이슬비 하이패스 |
| ⛈️ 천둥 Thunder | 로우패스 72Hz 브라운노이즈 상시 럼블 + 9~21초 간격 랜덤 스트라이크 엔벨로프(6.5초, 앞머리 큰 울림 + 뒤따르는 굴림) |
| 🔥 장작불 Campfire | 로우패스 브라운노이즈 불소리 + 핑크노이즈 히스 + 랜덤 밴드패스 크래클(짧은 타닥거림 + 가끔 큰 톡) |
| 🌊 파도 Ocean | 로우패스 핑크노이즈를 0.075Hz/0.028Hz LFO로 스웰 + 컷오프 스윕 + 밴드패스 화이트노이즈 포말 |
| 🍃 숲바람 Forest Wind | 밴드패스 핑크노이즈를 0.061Hz/0.173Hz LFO로 중심주파수 스윕 + 나뭇잎 화이트노이즈 레이어 |
| ☕ 카페 Café | 로우패스·밴드패스 핑크노이즈 로우미드 앰비언스 + 느린 LFO 무르물 + 가끔 은은한 컵 소리 |
| 🌙 밤벌레 Night Crickets | 4.18kHz·4.36kHz 사인파 + 24/27Hz AM + 0.71/0.58Hz 트라이앵글 게이트(아주 낮게) + 밤 공기 노이즈 |
| 📻 핑크노이즈 Pink Noise | 폴 켈렛 핑크노이즈 + 하이셸프 감쇠 — 집중·수면 마스킹용 |
| 🚂 심야 기차 Night Train | 로우패스 95Hz 브라운노이즈 차체 럼블 + 밴드패스 핑크노이즈 레일 굴림 + 창문 틈 바람 밴드패스 스윕 + 낮은 궤도 허밍 + 1.3~1.5초 간격 레일 덜컹거림 4연타 |
| ❄️ 겨울 바람 Winter Wind | 밴드패스 핑크노이즈를 0.047Hz/0.131Hz LFO로 차갑게 스윕 + 하이패스 화이트노이즈 눈발 히스 + 140Hz 로우패스 브라운노이즈 겨울 밤 공기 |
| ♨️ 계곡 물 Stream | 하이패스 핑크노이즈 물살 + 밴드패스 화이트노이즈 흐름 + 2.5kHz 밴드패스 핑크노이즈 잔물결 + 190Hz 로우패스 브라운노이즈 + 랜덤 물방울 톡 |
| 🛝 놀이터 Playground | **CC0 필드 녹음 루프**(멀리서 뛰노는 아이들·공원·새소리, 15초 심리스) + 부드러운 오후 바람 밴드패스 스윕 + 나뭇잎 히스 |
| 🌲 밤 숲 Night Forest | **CC0 숲속 풀벌레 루프**(8.7초 심리스) + 낮은 밤바람 밴드패스 스윕 + 95Hz 브라운노이즈 깊은 숲 공기 + 나뭇잎 러슬 + **CC0 올빼미 울음**(19~43초 간격, 780Hz 로우패스로 멀리서 은은하게) |
| 🦗 귀뚜라미 Crickets | **CC0 가을밤 귀뚜라미 합창 루프**(12초) + **CC0 외로운 귀뚜라미 루프**(12초, 또렷한 울음) + 옅은 밤 공기 |
| 💧 아침 이슬 Morning Dew | 새벽 공기(하이패스 핑크노이즈 + 120Hz 브라운노이즈) + **풀잎에서 톡 떨어지는 물방울**(사인 글라이드 플럭, 가끔 두 방울) + **먼 새소리**(CC0 로빈 울음 1~2마디 8~19초 간격, 샘플 없으면 합성 지저귐) |

## 신규 프리셋 4종 구성 (13~16번째)

| 프리셋 | 레이어 구성 | 장면 · 파티클 |
|---|---|---|
| 🛝 햇살 창가 `playground` | 놀이터 74 + 숲바람 18 | `playground.jpg` · 창가 햇살 빛줄기 호흡 + 황금빛 먼지·꽃가루(`sunmotes`) |
| 🌲 깊은 밤 숲속 `nightforest` | 밤 숲 78 | `nightforest.jpg` · 달빛 안개 띠(`moonfog`) + 숲속 반딧불이(`fireflies`) |
| 🦗 귀뚜라미 밤 `cricket` | 귀뚜라미 78 | `night.jpg`(별 쏟아지는 밤 들판) · 반딧불이(`fireflies`) |
| 💧 아침 이슬 `morningdew` | 아침 이슬 78 | `morningdew.jpg` · 이슬 반짝임 + 떨어지는 물방울 + 새벽 물안개(`dewglint`) |

## CC0 내장 자연음 출처·라이선스

`assets/audio/*.mp3`는 모두 **CC0 1.0 (퍼블릭 도메인)** Freesound 녹음을 짧은 심리스 루프로 다듬어 편집한 것입니다(출처 표기 의무 없음, 라이선스 확인일 2026-12-21).

| 파일 | 원본 (Freesound) | 저자 | 라이선스 | 편집 |
|---|---|---|---|---|
| `playground.mp3` (15.0s, 147KB) | [Distant suburban children playing nature sounds.wav #274988](https://freesound.org/people/myserval/sounds/274988/) | myserval | CC0 1.0 | 39.0s부터 15초 구간, 저역·고역 완만한 EQ, 1.6초 크로스페이드 루프 |
| `nightforest.mp3` (8.7s, 51KB) | [Forest At Night Ambience #719558](https://freesound.org/people/fribergmusic2024/sounds/719558/) | fribergmusic2024 | CC0 1.0 | 풀벌레만 있는 3개 구간(3.55–9.95s·20.05–21.9s·25.85–27.95s) 연결, 0.9초 크로스페이드 루프 |
| `owl.mp3` (3.0s, 18KB) | [owl.wav #398734](https://freesound.org/people/Anthousai/sounds/398734/) | Anthousai | CC0 1.0 | 0.72–3.72s, 180–900Hz 필터로 멀리 들리는 울음 |
| `cricket-chorus.mp3` (12.0s, 118KB) | [Night Insects in September - Midwest US (loop) #825635](https://freesound.org/people/NickTayloe/sounds/825635/) | NickTayloe | CC0 1.0 | 12초 구간 1.6초 크로스페이드 루프, 900Hz 하이패스 |
| `cricket-lone.mp3` (12.0s, 94KB) | [LoneCricketSeptember2013.wav #198545](https://freesound.org/people/kvgarlic/sounds/198545/) | kvgarlic | CC0 1.0 | 37.44s부터 12초, 1.1–6kHz 밴드, 0.5초 크로스페이드 루프 |
| `bird.mp3` (3.0s, 18KB) | [robin2.wav #683399](https://freesound.org/people/Joker313/sounds/683399/) | Joker313 | CC0 1.0 | 1.5–5.5kHz 필터, 0.9~1.7초씩 잘라 먼 새소리로 |

아침 이슬의 물방울 소리와 새소리 폴백, 그리고 나머지 11종 레이어는 모두 Web Audio 합성입니다.

## 검증

```bash
# 로컬 (390×844 Playwright · KO/EN/JA 전 기능 · Web Audio AudioContext/rms · CC0 샘플 로드 · downloads/soundon-*.png 캡처)
SKIP_HUB=1 LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py

# 상황별 움직이는 배경 검증 (장면 14종 전환·크로스페이드·Canvas 픽셀 변화·번개·믹스·토글·reduced-motion·EN/JA · downloads/soundon-scene-*.png · soundon-mode-*.png)
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py

# 라이브 URL + 허브(28번째 앱) 확인
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py https://kiyoung762-design.github.io/sound-on/
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py https://kiyoung762-design.github.io/sound-on/
```

검증 항목: 15종 레이어 토글/개별 단독 출력(rms)/볼륨 슬라이더, 프리셋 16종(4×4) 클릭 전환·장면·파티클, CC0 샘플 6종 로드·루프 연결,
수면 타이머 시작·카운트다운·취소·10초 페이드아웃·자동 정지·토스트, 내 조합 저장/불러오기/삭제/새로고침 유지/최대 10개 제한,
EN·JA 잔존 한글 0자(화면·aria-label·title·placeholder·meta), 언어 버튼 KO→EN→JA→KO 왕복, 브라우저 언어 자동 감지,
PWA(manifest·sw.js v4·아이콘 8종), Media Session, 콘솔 오류 0, 허브 28번째 카드.

## 파일 구조

```
sound-on/
├── index.html
├── css/app.css
├── js/
│   ├── i18n.js      # KO/EN/JA 문구 · 레이어(15)/프리셋(16)/타이머 메타
│   ├── scene.js     # 상황별 감성 배경 (장면 14종 크로스페이드 + Canvas 파티클 15종)
│   ├── audio.js     # Web Audio 합성 엔진 (15 레이어 + CC0 샘플 로더 + 스케줄러)
│   └── app.js       # 상태·UI·타이머·내 조합·i18n 적용·Media Session
├── assets/scenes/   # AI 생성 장면 이미지 14종 (720×1280 JPEG, 글자 0자)
├── assets/audio/    # CC0 내장 자연음 6종 (짧은 심리스 루프·원샷 MP3, 약 430KB)
├── manifest.json · sw.js
├── icons/           # tools/make_icons.py로 생성한 아이콘 8종
└── tools/           # make_icons.py · verify.py · verify_scene.py
```

## 고지

- 하단: `다온소프트 · 100% 무료 · 광고 없음 · 가입 없음` / `모든 소리는 기기 안에서 합성·재생돼요 (CC0 자연음 일부 내장) · 서버 전송 0`
- 외부 스트리밍·서버·저작권 자료를 사용하지 않습니다. 11종 레이어는 수식(노이즈 + 필터 + LFO)으로 합성하고, 놀이터·밤 숲·귀뚜라미·아침 이슬의 자연음 부분은 CC0 1.0(퍼블릭 도메인) Freesound 녹음을 앱 안에 내장합니다(위 출처 표 참고).
- 장면 배경 14종(`assets/scenes/*.jpg`)은 이 앱을 위해 새로 생성한 AI 일러스트(글자·인물 0)이며, 파티클은 모두 Canvas 코드로 그립니다.
- 저장한 조합·설정은 브라우저 `localStorage`에만 남고 어디로도 전송되지 않습니다.
