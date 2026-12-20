# 🌧️ 사운드ON (SoundON / サウンドON) — 수면·집중 빗소리 백색소음 믹서

**11가지 자연·집중 사운드를 브라우저 안에서 실시간으로 합성해 섞어 듣는 무료 백색소음 믹서.**
외부 음원 0 · 서버 0 · 광고 0 · 가입 0 · 100% 무료. 모든 소리는 Web Audio API로 기기에서 즉석 합성되고, 저장한 조합은 이 기기의 `localStorage`에만 남습니다.

- 앱: https://kiyoung762-design.github.io/sound-on/
- 허브: [기영 허브](https://kiyoung762-design.github.io/) 28번째 앱
- 언어: `KO` / `EN` / `JA` (브라우저 언어 자동 감지, `?lang=ko|en|ja`, 헤더 전환 버튼)

## 기능

| 기능 | 내용 |
|---|---|
| 🎚️ 11종 사운드 믹서 | 🌧️ 빗소리 · ⛈️ 천둥 · 🔥 장작불 · 🌊 파도 · 🍃 숲바람 · ☕ 카페 · 🌙 밤벌레 · 📻 핑크노이즈 · 🚂 심야 기차 · ❄️ 겨울 바람 · ♨️ 계곡 물 — 각각 개별 ON/OFF 스위치 + 0~100 볼륨 슬라이더 |
| ✨ 감성 프리셋 12종 | 기존 6종(🌙 깊은 수면 · ☕ 비 오는 카페 · 🔥 캠프파이어 밤 · 🎯 집중 모드 · 🌊 바다 산책 · 🌜 자장가 핑크) + 신규 6종(🚂 심야 기차 · ❄️ 눈 오는 오두막 · ♨️ 밤 온천·계곡 · 📚 조용한 도서관 · ⛈️ 폭풍우 밤 · 🌾 여름밤 들판) (누르면 즉시 그 조합으로 재생) |
| ⏱️ 수면 타이머 | 15 / 30 / 45 / 60 / 120분 · 계속 듣기. 카운트다운 실시간 표시, 종료 10초 전부터 부드러운 페이드아웃 후 자동 정지. 같은 시간 칩을 다시 누르거나 「계속 듣기」로 취소 |
| 💾 내 조합 | 지금 믹서 상태를 이름 붙여 저장·불러오기·삭제 (`localStorage` 최대 10개, 같은 이름이면 업데이트) |
| 🌍 3개국어 | KO / EN / JA 자동 감지 + `?lang=` + 헤더 전환 버튼. EN·JA 잔존 한글 0자 |
| 🎞️ 상황별 감성 배경 | 가장 큰 소리(또는 프리셋)에 맞춰 AI 생성 장면 11종(비 오는 창가·폭풍우·벽난로·달빛 바다·안개 숲·카페·별밤 들판·오로라·밤 기차 창가·눈 오는 오두막·달빛 온천 계곡)이 1.4초 크로스페이드. 그 위에 Canvas로 빗줄기·번개·불티·달빛 윤슬·나뭇잎·커피 김·반딧불이·별빛·별똥별·황금빛 가로등 보케·눈송이·온천 수증기·먼지 입자를 60fps 실시간 합성(섞어 들으면 가장 큰 소리가 메인 배경 + 나머지 파티클 합성). 헤더 「✦ 배경」 버튼으로 숨김/표시(저장됨), `prefers-reduced-motion`에서는 정지 이미지만 |
| 🔊 실시간 합성 엔진 | 핑크·화이트·브라운 노이즈 버퍼 + 필터 + LFO + 랜덤 스케줄러(천둥·장작 타닥거림·카페 잔소리·기차 레일 덜컹거림·계곡 물방울). 외부 음원 파일 없음 |
| 📱 PWA | `manifest.json` + `sw.js` 오프라인 캐시(`soundon-shell-v3`), 아이콘 8종. 390×844 모바일 우선 UI |
| 🔒 잠금화면·알림 | Media Session API 메타데이터(제목·아티스트·앨범·커버) + play/pause/stop 핸들러 |
| 🌙 다크 디자인 | 깊은 밤하늘 다크 네이비 + 은은한 문라이트/앰버 포인트, 재생 중 펄스 링 애니메이션 |

## 11종 레이어 합성 방식

| 레이어 | 합성 |
|---|---|
| 🌧️ 빗소리 Rain | 하이패스+로우패스+피킹 핑크노이즈 바디 + 밴드패스 화이트노이즈 빗방울(느린 LFO 2겹 모듈레이션) + 이슬비 하이패스 |
| ⛈️ 천둥 Thunder | 로우패스 72Hz 브라운노이즈 상시 럼블 + 9~21초 간격 랜덤 스트라이크 엔벨뷰(6.5초, 앞머리 큰 울림 + 뒤따르는 굴림) |
| 🔥 장작불 Campfire | 로우패스 브라운노이즈 불소리 + 핑크노이즈 히스 + 랜덤 밴드패스 크래클(짧은 타닥거림 + 가끔 큰 톡) |
| 🌊 파도 Ocean | 로우패스 핑크노이즈를 0.075Hz/0.028Hz LFO로 스웰 + 컷오프 스윕 + 밴드패스 화이트노이즈 포말 |
| 🍃 숲바람 Forest Wind | 밴드패스 핑크노이즈를 0.061Hz/0.173Hz LFO로 중심주파수 스윕 + 나뭇잎 화이트노이즈 레이어 |
| ☕ 카페 Café | 로우패스·밴드패스 핑크노이즈 로우미드 앰비언스 + 느린 LFO 무르물 + 가끔 은은한 컵 소리 |
| 🌙 밤벌레 Night Crickets | 4.18kHz·4.36kHz 사인파 + 24/27Hz AM + 0.71/0.58Hz 트라이앵글 게이트(아주 낮게, 귀에 거슬리지 않게) + 밤 공기 노이즈 |
| 📻 핑크노이즈 Pink Noise | 폴 켈렛 핑크노이즈 + 하이셸프 감쇠 — 집중·수면 마스킹용 |
| 🚂 심야 기차 Night Train | 로우패스 95Hz 브라운노이즈 차체 럼블 + 밴드패스 핑크노이즈 레일 굴림(2.05Hz 리듬 스웰) + 창문 틈 바람 밴드패스 스윕 + 낮은 궤도 허밍 + 1.3~1.5초 간격 레일 덜컹거림 4연타(두 축 × 두 번) 스케줄러 |
| ❄️ 겨울 바람 Winter Wind | 밴드패스 핑크노이즈를 0.047Hz/0.131Hz LFO로 차갑게 스윕 + 하이패스 화이트노이즈 눈발 히스 + 140Hz 로우패스 브라운노이즈 겨울 밤 공기 |
| ♨️ 계곡 물 Stream | 하이패스 핑크노이즈 물살 + 밴드패스 화이트노이즈 흐름 + 2.5kHz 밴드패스 핑크노이즈 잔물결(0.77/2.11Hz LFO) + 190Hz 로우패스 브라운노이즈 깊은 물소리 + 랜덤 물방울 톡 |

## 신규 프리셋 6종 구성

| 프리셋 | 레이어 구성 | 장면 · 파티클 |
|---|---|---|
| 🚂 심야 기차 `train` | 심야 기차 70 | `train.jpg` · 창밖 황금빛 가로등 보케(`bokeh`, 창문 안쪽 클리핑) |
| ❄️ 눈 오는 오두막 `snow` | 겨울 바람 58 + 장작불 24 | `snow.jpg` · 천천히 내리는 눈송이(`snowfall`, 130개) + 창문 불빛 불티(`embers`) |
| ♨️ 밤 온천·계곡 `onsen` | 계곡 물 68 | `onsen.jpg` · 물 위로 피어오르는 수증기 5줄기(`vapor`) |
| 📚 조용한 도서관 `library` | 핑크노이즈 45 + 카페 28 | `cafe.jpg`(프리셋 장면 지정) · 스탠드 불빛 속 먼지 입자(`dust`) |
| ⛈️ 폭풍우 밤 `storm` | 천둥 82 + 빗소리 72 + 숲바람 48 | `thunder.jpg` · 거센 빗줄기 + 번개(`storm`) + 빗줄기(`rain`) + 나뭇잎(`leaves`) |
| 🌾 여름밤 들판 `summernight` | 밤벌레 62 + 숲바람 24 | `night.jpg` · 넉넉한 반딧불이(풀 50개, 0.42~1.0 세기 비례) + 나뭇잎(`leaves`) |

## 검증

```bash
# 로컬 (390×844 Playwright · KO/EN/JA 전 기능 · Web Audio AudioContext/rms · downloads/soundon-*.png 캡처)
SKIP_HUB=1 LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py

# 상황별 움직이는 배경 검증 (장면 11종 전환·크로스페이드·Canvas 픽셀 변화·번개·믹스·토글·reduced-motion·EN/JA · downloads/soundon-scene-*.png · soundon-mode-*.png)
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py

# 라이브 URL + 허브(28번째 앱) 확인
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py https://kiyoung762-design.github.io/sound-on/
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py https://kiyoung762-design.github.io/sound-on/
```

검증 항목: 11종 레이어 토글/개별 단독 출력(rms)/볼륨 슬라이더, 프리셋 12종, 프리셋 자동 재생,
수면 타이머 시작·카운트다운·취소·10초 페이드아웃·자동 정지·토스트, 내 조합 저장/불러오기/삭제/새로고침 유지/최대 10개 제한,
EN·JA 잔존 한글 0자(화면·aria-label·title·placeholder·meta), 언어 버튼 KO→EN→JA→KO 왕복, 브라우저 언어 자동 감지,
PWA(manifest·sw.js·아이콘 8종), Media Session, 콘솔 오류 0, 허브 28번째 카드.

## 파일 구조

```
sound-on/
├── index.html
├── css/app.css
├── js/
│   ├── i18n.js      # KO/EN/JA 문구 · 레이어/프리셋/타이머 메타
│   ├── scene.js     # 상황별 감성 배경 (장면 크로스페이드 + Canvas 파티클 12종)
│   ├── audio.js     # Web Audio 실시간 합성 엔진 (11 레이어 + 천둥/장작/카페/기차/물방울 스케줄러)
│   └── app.js       # 상태·UI·타이머·내 조합·i18n 적용·Media Session
├── assets/scenes/   # AI 생성 장면 이미지 11종 (720×1280 JPEG, 글자 0자)
├── manifest.json · sw.js
├── icons/           # tools/make_icons.py로 생성한 아이콘 8종
└── tools/           # make_icons.py · verify.py · verify_scene.py
```

## 고지

- 하단: `다온소프트 · 100% 무료 · 광고 없음 · 가입 없음` / `모든 소리는 기기에서 실시간으로 합성돼요 · 서버 전송 0`
- 외부 음원·이미지·저작권 자료를 전혀 사용하지 않습니다. 모든 소리는 수식(노이즈 + 필터 + LFO)으로 합성됩니다.
- 장면 배경 11종(`assets/scenes/*.jpg`)은 이 앱을 위해 새로 생성한 AI 일러스트(글자·인물 0)이며, 파티클은 모두 Canvas 코드로 그립니다.
- 저장한 조합·설정은 브라우저 `localStorage`에만 남고 어디로도 전송되지 않습니다.
