# 🌧️ 사운드ON (SoundON / サウンドON) — 수면·집중 빗소리 백색소음 믹서

**18가지 자연·집중 사운드를 기기 안에서 합성·재생해 섞어 듣는 무료 백색소음 믹서.**
외부 스트리밍 0 · 서버 0 · 광고 0 · 가입 0 · 100% 무료. **v5**에서는 귀에 거슬리는 합성 핑크노이즈를 걷어내고, 🌧️ 빗소리 · ⛈️ 천둥 · 🌊 파도 · ☕ 카페 · ♨️ 계곡 물 · 📚 도서관 · 🐚 포근한 파도 · 😴 수면 앰비언트는 **Freesound CC0 1.0 실제 녹음**과 **가사 없는 따뜻한 카페 재즈 피아노**로 채웠습니다(`assets/audio/*.mp3` 15종, 오프라인 내장). 놀이터·밤 숲·귀뚜라미·아침 이슬의 필드 녹음과 함께, 실제 녹음이 로드되면 기존 합성 레이어는 자동으로 아주 옅은 보강용으로만 남습니다. 저장한 조합은 이 기기의 `localStorage`에만 남습니다. **v6**에서는 앱을 열면 가장 먼저 만나는 **9:16 풀블리드 감성 표지**(달빛 호수·빗방울 맺힌 통창·노란 무드등·황금빛 소리 물결)를 더했습니다 — `시작하기`를 누르면 부드럽게 페이드아웃하며 기존 16모드 메인으로 들어가고(무음 진입), 탭 세션당 1회만 표시되며 헤더 「❖ 표지」 버튼으로 언제든 다시 볼 수 있습니다. **v7**에서는 실청취 피드백을 반영해 **깊은 수면**에서 빗소리를 완전히 빼고 수면 앰비언트만(84), **카페 음악**(옛 비 오는 카페)은 조용한 카페 재즈 피아노만(78), **자장가 파도**·**집중 모드**에서도 빗소리를 빼고, **눈 오는 오두막**은 장작불 68 + 겨울 바람 18로 창문 닫힌 따뜻한 방처럼 다듬었습니다(빗소리·카페·바람 레이어는 믹서에 그대로 남아 원할 때 직접 켤 수 있음). **v8**에서는 "집중 모드하고 카페하고 왜 같아?" 피드백을 반영해 **집중 모드**에서 카페 피아노를 완전히 빼고 실제 열람실 녹음(`library_real.mp3`) **도서관 92 단독**으로 바꿨습니다 — 카페 음악(카페 재즈 피아노 78)과 완전히 다른 소리입니다.

- 앱: https://kiyoung762-design.github.io/sound-on/
- 허브: [기영 허브](https://kiyoung762-design.github.io/) 28번째 앱
- 언어: `KO` / `EN` / `JA` (브라우저 언어 자동 감지, `?lang=ko|en|ja`, 헤더 전환 버튼)

## 기능

| 기능 | 내용 |
|---|---|
| 🎚️ 18종 사운드 믹서 | 🌧️ 빗소리 · ⛈️ 천둥 · 🔥 장작불 · 🌊 파도 · 🍃 숲바람 · ☕ 카페 · 🌙 밤벌레 · 🐚 포근한 파도 · 🚂 심야 기차 · ❄️ 겨울 바람 · ♨️ 계곡 물 · 🛝 놀이터 · 🌲 밤 숲 · 🦗 귀뚜라미 · 💧 아침 이슬 · 🎹 카페 음악 · 📚 도서관 · 😴 수면 앰비언트 — 각각 개별 ON/OFF 스위치 + 0~100 볼륨 슬라이더 |
| ✨ 감성 프리셋 16종 (4×4 황금 그리드) | 깊은 수면 · 카페 음악 · 캠프파이어 밤 · 집중 모드 · 바다 산책 · 자장가 파도 · 심야 기차 · 눈 오는 오두막 · 밤 온천·계곡 · 조용한 도서관 · 폭풍우 밤 · 여름밤 들판 · 햇살 창가 · 깊은 밤 숲속 · 귀뚜라미 밤 · 아침 이슬 (누르면 즉시 그 조합으로 재생) |
| 🖼️ 풀블리드 감성 표지 | 9:16 AI 일러스트(`assets/cover/cover.jpg`, 글자 0자)가 첫 화면을 꽉 채움. 별빛 반짝임·숨쉬는 무드등 빛·떠오르는 빛 입자 미세 CSS 애니메이션, `사운드ON`/`SoundON`/`サウンドON` 로고 + 서브카피 + 글래스모피즘 `시작하기` 버튼(KO/EN/JA 연동). `시작하기`·ESC로 페이드아웃 후 메인 진입(소리 자동재생 0), `sessionStorage` 기준 탭 세션당 1회, 헤더 「❖ 표지」 버튼으로 다시 열기, 뒤 화면 `inert` 처리, `prefers-reduced-motion` 정지 |
| ⏱️ 수면 타이머 | 15 / 30 / 45 / 60 / 120분 · 계속 듣기. 카운트다운 실시간 표시, 종료 10초 전부터 부드러운 페이드아웃 후 자동 정지. 같은 시간 칩을 다시 누르거나 「계속 듣기」로 취소 |
| 💾 내 조합 | 지금 믹서 상태를 이름 붙여 저장·불러오기·삭제 (`localStorage` 최대 10개, 같은 이름이면 업데이트) |
| 🌍 3개국어 | KO / EN / JA 자동 감지 + `?lang=` + 헤더 전환 버튼. EN·JA 잔존 한글 0자 |
| 🎞️ 상황별 감성 배경 | 가장 큰 소리(또는 프리셋)에 맞춰 AI 생성 장면 14종이 1.4초 크로스페이드. 그 위에 Canvas로 빗줄기·번개·불티·달빛 윤슬·나뭇잎·커피 김·반딧불이·별빛·별똥별·황금빛 가로등 보케·눈송이·온천 수증기·먼지 입자·창가 햇살 먼지(`sunmotes`)·달빛 안개 띠(`moonfog`)·이슬 반짝임(`dewglint`)을 60fps 실시간 합성. 헤더 「✦ 배경」 버튼으로 숨김/표시(저장됨), `prefers-reduced-motion`에서는 정지 이미지만 |
| 🔊 실제 녹음·음악 + 합성 엔진 | **CC0 1.0 실제 녹음·음악 내장 15종(총 약 3.7MB)** + 노이즈 버퍼·필터·LFO·랜덤 스케줄러(장작불·기차·밤벌레·아침 이슬 물방울/새소리). 외부 스트리밍 없음 |
| 📱 PWA | `manifest.json` + `sw.js` 오프라인 캐시(`soundon-shell-v8`, 표지 1장·장면 14종·내장 음원 15종 포함), 아이콘 8종. 390×844 모바일 우선 UI |
| 🔒 잠금화면·알림 | Media Session API 메타데이터(제목·아티스트·앨범·커버) + play/pause/stop 핸들러 |
| 🌙 다크 디자인 | 깊은 밤하늘 다크 네이비 + 은은한 문라이트/앰버 포인트, 재생 중 펄스 링 애니메이션 |

## 18종 레이어 — 실제 녹음 vs 합성

| 레이어 | 소리 |
|---|---|
| 🌧️ 빗소리 Rain | **실제 CC0 빗소리 루프** `rain_real.mp3`(창문 빗방울 #845591 + 열린 창 굵은 빗소리 #630424 2겹) + 로드 전 폴백/보강 10% 합성 |
| ⛈️ 천둥 Thunder | **실제 CC0 천둥소리 루프** `thunder_real.mp3`(밤 천둥 폭풍 #704603, 60초에 우렁찬 천둥 4번) + 로드 전 폴백 8% 합성 럼블 |
| 🔥 장작불 Campfire | 로우패스 브라운노이즈 불소리 + 핑크노이즈 히스 + 랜덤 밴드패스 크래클(짧은 타닥거림 + 가끔 큰 톡) |
| 🌊 파도 Ocean | **실제 CC0 바다 파도 루프** `ocean_real.mp3`(Calm ocean waves #578524) + 로드 전 폴백 6% 합성 스웰 |
| 🍃 숲바람 Forest Wind | 밴드패스 핑크노이즈를 0.061Hz/0.173Hz LFO로 중심주파수 스윕 + 나뭇잎 화이트노이즈 레이어 |
| ☕ 카페 Café | **실제 CC0 카페 웅성거림 루프** `cafe_ambient.mp3`(calm cafeteria #324668 — 대화·식기 소리) + 로드 전 폴백 5% 합성 + 가끔 은은한 컵 소리 |
| 🌙 밤벌레 Night Crickets | 4.18kHz·4.36kHz 사인파 + 24/27Hz AM + 0.71/0.58Hz 트라이앵글 게이트(아주 낮게) + 밤 공기 노이즈 |
| 🐚 포근한 파도 Gentle Waves | **실제 CC0 잔잔한 밤 파도 루프** `gentle_waves.mp3`(Ocean at night #555121, 1.8kHz 로우패스로 따뜻하게) — 옛 합성 핑크노이즈 자리를 대신함 (로드 전 폴백 4% 합성) |
| 🚂 심야 기차 Night Train | 로우패스 95Hz 브라운노이즈 차체 럼블 + 밴드패스 핑크노이즈 레일 굴림 + 창문 틈 바람 밴드패스 스윕 + 낮은 궤도 허밍 + 1.3~1.5초 간격 레일 덜컹거림 4연타 |
| ❄️ 겨울 바람 Winter Wind | 밴드패스 핑크노이즈를 0.047Hz/0.131Hz LFO로 차갑게 스윕 + 하이패스 화이트노이즈 눈발 히스 + 140Hz 로우패스 브라운노이즈 겨울 밤 공기 |
| ♨️ 계곡 물 Stream | **실제 CC0 시냇물 루프** `stream_real.mp3`(Small brook #584269 — 돌 사이 졸졸) + 로드 전 폴백 8% 합성 |
| 🛝 놀이터 Playground | **CC0 필드 녹음 루프**(멀리서 뛰노는 아이들·공원·새소리, 15초 심리스) + 부드러운 오후 바람 밴드패스 스윕 + 나뭇잎 히스 |
| 🌲 밤 숲 Night Forest | **CC0 숲속 풀벌레 루프**(8.7초 심리스) + 낮은 밤바람 밴드패스 스윕 + 95Hz 브라운노이즈 깊은 숲 공기 + 나뭇잎 러슬 + **CC0 올빼미 울음**(19~43초 간격) |
| 🦗 귀뚜라미 Crickets | **CC0 가을밤 귀뚜라미 합창 루프**(12초) + **CC0 외로운 귀뚜라미 루프**(12초) + 옅은 밤 공기 |
| 💧 아침 이슬 Morning Dew | 새벽 공기 + **풀잎에서 톡 떨어지는 물방울** + **먼 새소리**(CC0 로빈 울음 1~2마디 8~19초 간격) |
| 🎹 카페 음악 Café Music | **가사 없는 카페 재즈 피아노 루프** `cafe_jazz.mp3`(71초, 펠트 피아노·브러시·따뜻한 재즈, 3.5초 크로스페이드 루프) |
| 📚 도서관 Library | **실제 CC0 열람실 루프** `library_real.mp3` = 조용한 대학 도서관 공기(#620683) + 책장 넘기기(stijn #43668·#43671·#43667) + 연필 사각사각(#630422) |
| 😴 수면 앰비언트 Sleep Ambient | **따뜻하고 몽환적인 수면 패드 루프** `sleep_ambient.mp3`(74초 — 저음 패드 + 잔잔한 밤 파도 #555121, 가사 없음) |

## v7 프리셋 밸런스 (실청취 피드백 — 빗소리 제거·바람 줄임)

| 프리셋 | 구성 | 비고 |
|---|---|---|
| 🌙 깊은 수면 `sleep` | 수면 앰비언트 84 | 빗소리 완전 제거 — 따뜻한 수면 앰비언트만 |
| ☕ 카페 음악 `raincafe` | 카페 음악 78 | 옛 「비 오는 카페」 — 빗소리·웅성거림 제거, 조용한 카페 재즈 피아노만 |
| 🎯 집중 모드 `focus` | 도서관 92 | **v8** — 카페 피아노 완전 제거, 실제 열람실 녹음(`library_real.mp3`) 단독으로 또렷하게 (카페 음악과 완전히 다른 소리) |
| 🌊 바다 산책 `ocean` | 파도 72 + 숲바람 20 | 실제 바다 파도 |
| 🌜 자장가 파도 `lullaby` | 포근한 파도 72 + 수면 앰비언트 52 | 빗소리 제거 — 실제 밤 파도 + 수면 패드 |
| ❄️ 눈 오는 오두막 `snow` | 겨울 바람 18 + 장작불 68 | 창문 닫힌 오두막 — 장작불이 주인공, 겨울 바람은 은은하게 |
| ♨️ 밤 온천·계곡 `onsen` | 계곡 물 76 | 실제 시냇물 졸졸 |
| 📚 조용한 도서관 `library` | 도서관 78 | 실제 열람실·책장·연필 |
| ⛈️ 폭풍우 밤 `storm` | 천둥 82 + 빗소리 66 | 실제 천둥 + 굵은 폭우 (비를 기대하는 프리셋은 유지) |

나머지 프리셋(캠프파이어 밤 · 심야 기차 · 여름밤 들판 · 햇살 창가 · 깊은 밤 숲속 · 귀뚜라미 밤 · 아침 이슬)은 그대로이며, 빗소리(`rain`)·카페(`cafe`)·겨울 바람(`snow`) 레이어는 삭제하지 않고 18종 믹서에 그대로 남아 원할 때 직접 켤 수 있습니다.

## CC0 내장 녹음·음악 출처·라이선스

`assets/audio/*.mp3` 중 Freesound 녹음은 모두 **CC0 1.0 (퍼블릭 도메인)** 이며 각 사운드 페이지에서 라이선스를 직접 확인했습니다(확인일 2026-12-21). `cafe_jazz.mp3`·`sleep_ambient.mp3`의 패드는 이 앱을 위해 새로 생성한 **가사 없는 기악 연주**(음악 생성 도구)로 저작권 제3자 소재가 없습니다.

| 파일 | 원본 (Freesound / 생성) | 저자 | 편집 |
|---|---|---|---|
| `rain_real.mp3` (24.0s, 241KB) | [Stereo Interior Rain on Window (loopable) #845591](https://freesound.org/people/AderuMoro/sounds/845591/) + [Rain (Heavy)_From open window #630424](https://freesound.org/people/KaleidacousticsAudio/sounds/630424/) | AderuMoro · KaleidacousticsAudio | 110–136.5s·35–61.5s 구간, 두 겹 62:45, 하이패스 55Hz·부드러운 하이셸프, 2초 등파워 크로스페이드 루프, 리미터 |
| `thunder_real.mp3` (60.0s, 480KB) | [Thunderstorm with rain (loop) #704603](https://freesound.org/people/VKProduktion/sounds/704603/) | VKProduktion | 16–78.5s 구간, 하이패스 25Hz, 2.5초 크로스페이드 루프, 리미터(우렁찬 천둥 4번) |
| `ocean_real.mp3` (32.0s, 256KB) | [Calm ocean waves #578524](https://freesound.org/people/SamsterBirdies/sounds/578524/) | SamsterBirdies | 30–64.5s 구간, 5kHz 하이셸프 -1.5dB, 2.5초 크로스페이드 루프 |
| `gentle_waves.mp3` (36.0s, 289KB) | [Ocean (night, Thailand) #555121](https://freesound.org/people/wolfdoctor/sounds/555121/) | wolfdoctor | 4–42.5s 구간, 1.8kHz 로우패스로 따뜻하게, 2.5초 크로스페이드 루프 |
| `cafe_ambient.mp3` (36.0s, 289KB) | [Cafe, cafeteria, people, porcelain… #324668](https://freesound.org/people/kentspublicdomain/sounds/324668/) | kentspublicdomain | 0–38.5s 구간, 하이패스 70Hz, 2.5초 크로스페이드 루프 |
| `stream_real.mp3` (22.0s, 221KB) | [Small brook, stream, water sound #584269](https://freesound.org/people/SamsterBirdies/sounds/584269/) | SamsterBirdies | 37–61.5s 구간, 하이패스 110Hz·5kHz -1.5dB, 2.5초 크로스페이드 루프 |
| `library_real.mp3` (32.0s, 256KB) | [Quiet library ambience #620683](https://freesound.org/people/xkeril/sounds/620683/) + [Pencil on paper #630422](https://freesound.org/people/KaleidacousticsAudio/sounds/630422/) + [Page6 #43671](https://freesound.org/people/stijn/sounds/43671/)·[Page2 #43668](https://freesound.org/people/stijn/sounds/43668/)·[Page1 #43667](https://freesound.org/people/stijn/sounds/43667/) | xkeril · KaleidacousticsAudio · stijn | 열람실 공기 140–174s(2초 크로스페이드 루프) + 연필 2구간(34–40.75s·99.5–106.25s) + 책장 넘기기 3번 합성 |
| `cafe_jazz.mp3` (71.0s, 711KB) | 이 앱을 위해 생성한 기악 카페 재즈 피아노(가사·보컬 0) | 음악 생성 도구 | 저역 정리·1.1kHz/4.5kHz 하이셸프, 3.5초 크로스페이드 루프 |
| `sleep_ambient.mp3` (74.0s, 593KB) | 이 앱을 위해 생성한 수면 앰비언트 패드(가사 0) + [Ocean #555121](https://freesound.org/people/wolfdoctor/sounds/555121/) 잔물결 | 음악 생성 도구 · wolfdoctor | 패드 EQ(저역 정리·0.35/0.9/2.5kHz 보강) + 1.5kHz 파도 레이어, 4초 크로스페이드 루프 |
| `playground.mp3` (15.0s, 147KB) | [Distant suburban children playing nature sounds.wav #274988](https://freesound.org/people/myserval/sounds/274988/) | myserval | 39.0s부터 15초 구간, 완만한 EQ, 1.6초 크로스페이드 루프 |
| `nightforest.mp3` (8.7s, 51KB) | [Forest At Night Ambience #719558](https://freesound.org/people/fribergmusic2024/sounds/719558/) | fribergmusic2024 | 풀벌레만 있는 3개 구간 연결, 0.9초 크로스페이드 루프 |
| `owl.mp3` (3.0s, 18KB) | [owl.wav #398734](https://freesound.org/people/Anthousai/sounds/398734/) | Anthousai | 0.72–3.72s, 180–900Hz 필터로 멀리 들리는 울음 |
| `cricket-chorus.mp3` (12.0s, 118KB) | [Night Insects in September - Midwest US (loop) #825635](https://freesound.org/people/NickTayloe/sounds/825635/) | NickTayloe | 12초 구간 1.6초 크로스페이드 루프, 900Hz 하이패스 |
| `cricket-lone.mp3` (12.0s, 94KB) | [LoneCricketSeptember2013.wav #198545](https://freesound.org/people/kvgarlic/sounds/198545/) | kvgarlic | 37.44s부터 12초, 1.1–6kHz 밴드, 0.5초 크로스페이드 루프 |
| `bird.mp3` (3.0s, 18KB) | [robin2.wav #683399](https://freesound.org/people/Joker313/sounds/683399/) | Joker313 | 1.5–5.5kHz 필터, 0.9~1.7초씩 잘라 먼 새소리로 |

장작불·숲바람·밤벌레·심야 기차·겨울 바람과, 실제 녹음이 로드되기 전 폴백용 합성(빗소리·천둥·파도·카페·포근한 파도·계곡 물·도서관의 옅은 바탕)은 Web Audio 합성입니다.

## 검증

```bash
# 로컬 (390×844 Playwright · KO/EN/JA 전 기능 · Web Audio AudioContext/rms · 내장 샘플 15종 로드 · downloads/soundon-*.png 캡처)
SKIP_HUB=1 LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py

# 상황별 움직이는 배경 검증 (장면 14종 전환·크로스페이드·Canvas 픽셀 변화·번개·믹스·토글·reduced-motion·EN/JA · downloads/soundon-scene-*.png · soundon-mode-*.png)
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py

# 풀블리드 감성 표지 검증 (모바일 390×844 + 데스크톱 1280×720 · 표지→메인 페이드아웃 · sessionStorage · 다시 열기 · ESC · KO/EN/JA · 금지어 0 · downloads/soundon_cover_m.png · soundon_cover_d.png · soundon_main_m.png)
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_cover.py

# 라이브 URL + 허브(28번째 앱) 확인
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify.py https://kiyoung762-design.github.io/sound-on/
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_scene.py https://kiyoung762-design.github.io/sound-on/
LD_LIBRARY_PATH=$PWD/.sysroot/root/usr/lib/x86_64-linux-gnu python3 sound-on/tools/verify_cover.py https://kiyoung762-design.github.io/sound-on/
```

검증 항목: 풀블리드 표지 렌더(모바일·데스크톱)·`시작하기` 페이드아웃·무음 진입·탭 세션당 1회·헤더 재열기·ESC·KO/EN/JA 표지 문구, 18종 레이어 토글/개별 단독 출력(rms)/볼륨 슬라이더, 프리셋 16종(4×4) 클릭 전환·장면·파티클, 내장 샘플 15종 로드·루프 연결,
깊은 수면·카페 음악·집중 모드·바다 산책·자장가 파도·밤 온천·계곡·도서관·폭풍우 밤·눈 오는 오두막 프리셋의 실제 오디오 활성 볼륨·출력(rms), v7 네 프리셋(깊은 수면·카페 음악·집중 모드·자장가 파도)에서 빗소리 꺼짐(on=false·목표음량 0),
수면 타이머 시작·카운트다운·취소·10초 페이드아웃·자동 정지·토스트, 내 조합 저장/불러오기/삭제/새로고침 유지/최대 10개 제한,
EN·JA 잔존 한글 0자(화면·aria-label·title·placeholder·meta), 언어 버튼 KO→EN→JA→KO 왕복, 브라우저 언어 자동 감지,
PWA(manifest·sw.js v7·아이콘 8종), Media Session, 콘솔 오류 0, 허브 28번째 카드.

## 파일 구조

```
sound-on/
├── index.html
├── css/app.css
├── js/
│   ├── i18n.js      # KO/EN/JA 문구 · 레이어(18)/프리셋(16)/타이머 메타
│   ├── scene.js     # 상황별 감성 배경 (장면 14종 크로스페이드 + Canvas 파티클 15종)
│   ├── audio.js     # Web Audio 합성 엔진 (18 레이어 + 내장 샘플 로더 15종 + 스케줄러)
│   └── app.js       # 상태·UI·타이머·내 조합·i18n 적용·Media Session
├── assets/cover/    # AI 생성 풀블리드 표지 cover.jpg (756×1344 9:16 JPEG, 글자 0자)
├── assets/scenes/   # AI 생성 장면 이미지 14종 (720×1280 JPEG, 글자 0자)
├── assets/audio/    # CC0 내장 실제 녹음·음악 15종 (심리스 루프·원샷 MP3, 약 3.7MB)
├── manifest.json · sw.js
├── icons/           # tools/make_icons.py로 생성한 아이콘 8종
└── tools/           # make_icons.py · verify.py · verify_scene.py · verify_cover.py
```

## 고지

- 하단: `다온소프트 · 100% 무료 · 광고 없음 · 가입 없음` / `모든 소리는 기기 안에서 합성·재생돼요 (CC0 자연음 일부 내장) · 서버 전송 0`
- 외부 스트리밍·서버·저작권 자료를 사용하지 않습니다. 빗소리·천둥·파도·카페·계곡·도서관·포근한 파도·수면 앰비언트·놀이터·밤 숲·귀뚜라미·아침 이슬의 실제 소리는 CC0 1.0(퍼블릭 도메인) Freesound 녹음을 앱 안에 내장하고(위 출처 표 참고), 카페 재즈·수면 패드는 이 앱을 위해 새로 생성한 가사 없는 기악입니다. 장작불·숲바람·밤벌레·심야 기차·겨울 바람은 수식(노이즈 + 필터 + LFO)으로 합성합니다.
- 장면 배경 14종(`assets/scenes/*.jpg`)은 이 앱을 위해 새로 생성한 AI 일러스트(글자·인물 0)이며, 파티클은 모두 Canvas 코드로 그립니다.
- 저장한 조합·설정은 브라우저 `localStorage`에만 남고 어디로도 전송되지 않습니다.
